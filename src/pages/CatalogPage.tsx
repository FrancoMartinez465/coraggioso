import { useEffect, useMemo, useState } from 'react';
import { CATEGORIAS_PRODUCTO, supabase, type Producto } from '../lib/supabase';
import { normalizarTexto } from '../lib/texto';
import { useAlVolver } from '../hooks/useAlVolver';
import { abrirProducto, cerrarProducto, filtrarCategoria, type FiltroCategoria } from '../hooks/useRuta';
import { ProductCard } from '../components/ProductCard';
import { ProductDialog } from '../components/ProductDialog';
import { IconoBuscar } from '../components/Iconos';
import { CueroConLogo } from '../components/Logo';
import { subscribeToVariantStockChanges } from '../lib/stockRealtime';

interface OpcionFiltroCategoria {
  id: FiltroCategoria;
  etiqueta: string;
  cantidad: number;
}

type Orden = 'recientes' | 'menor_precio' | 'mayor_precio';

const comparadores: Record<Orden, ((a: Producto, b: Producto) => number) | null> = {
  recientes: null,
  menor_precio: (a, b) => a.precio - b.precio,
  mayor_precio: (a, b) => b.precio - a.precio,
};

interface CatalogPageProps {
  productoId: string | null;
  categoria: FiltroCategoria;
}

export function CatalogPage({ productoId, categoria }: CatalogPageProps) {
  const [productos, setProductos] = useState<Producto[]>([]);
  const [busqueda, setBusqueda] = useState('');
  const [categoriaSeleccionada, setCategoriaSeleccionada] = useState(categoria);
  // Con una ficha abierta se conserva el filtro que había detrás.
  if (!productoId && categoria !== categoriaSeleccionada) setCategoriaSeleccionada(categoria);
  const [orden, setOrden] = useState<Orden>('recientes');
  const [intento, setIntento] = useState(0);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let activo = true;

    async function cargarCatalogo() {
      const { data, error: err } = await supabase
        .from('productos')
        .select('id, nombre, categoria, descripcion, precio, imagen_url, activo, variantes(id, producto_id, talle, color, stock)')
        .eq('activo', true)
        .order('created_at', { ascending: false });

      if (!activo) return;

      if (err) {
        // Si ya hay productos en pantalla, una actualización fallida no los reemplaza por un error.
        setError('No pudimos cargar el catálogo. Revisá tu conexión.');
      } else {
        setProductos((data as Producto[]) ?? []);
        setError(null);
      }
      setCargando(false);
    }

    void cargarCatalogo();
    return () => {
      activo = false;
    };
  }, [intento]);

  // El celular corta el tiempo real en segundo plano: al volver se actualizan precios y stock.
  useAlVolver(() => setIntento((n) => n + 1));

  useEffect(() => {
    return subscribeToVariantStockChanges('catalogo-stock', (varianteId, stock) => {
      setProductos((actuales) =>
        actuales.map((producto) => ({
          ...producto,
          variantes: producto.variantes?.map((variante) =>
            variante.id === varianteId
              ? { ...variante, stock }
              : variante
          ),
        }))
      );
    });
  }, []);

  const filtrados = useMemo(() => {
    const q = normalizarTexto(busqueda);
    const resultado = productos.filter((p) => {
      const coincideCategoria = categoriaSeleccionada === 'todas'
        || (categoriaSeleccionada === 'sin_categoria' ? !p.categoria : p.categoria === categoriaSeleccionada);
      const coincideBusqueda = !q
        || normalizarTexto(p.nombre).includes(q)
        || normalizarTexto(p.descripcion ?? '').includes(q);
      return coincideCategoria && coincideBusqueda;
    });
    const comparar = comparadores[orden];
    return comparar ? resultado.sort(comparar) : resultado;
  }, [productos, busqueda, categoriaSeleccionada, orden]);

  const opcionesCategoria = useMemo<OpcionFiltroCategoria[]>(() => {
    const opciones: OpcionFiltroCategoria[] = [
      { id: 'todas', etiqueta: 'Todos', cantidad: productos.length },
      ...CATEGORIAS_PRODUCTO.map((categoria) => ({
        id: categoria,
        etiqueta: categoria,
        cantidad: productos.filter((producto) => producto.categoria === categoria).length,
      })).filter((opcion) => opcion.cantidad > 0 || opcion.id === categoriaSeleccionada),
    ];
    const sinCategoria = productos.filter((producto) => !producto.categoria).length;
    if (sinCategoria > 0) {
      opciones.push({ id: 'sin_categoria', etiqueta: 'Otros', cantidad: sinCategoria });
    }
    return opciones;
  }, [productos, categoriaSeleccionada]);

  const productoAbierto = productoId
    ? productos.find((producto) => producto.id === productoId)
    : undefined;
  const hayFiltros = busqueda.trim() !== '' || categoriaSeleccionada !== 'todas';

  return (
    <>
      <section className="bg-neutral-950 text-center text-white">
        <div className="relative mx-auto max-w-[120rem]">
          <CueroConLogo encuadre="12 170 1146 470" className="block aspect-[1146/470] max-h-[42rem] w-full" />
          <div className="absolute inset-x-0 bottom-0 h-[12%] bg-linear-to-t from-neutral-950 to-transparent" />
        </div>
        <div className="relative px-5 pb-14 pt-6 sm:pb-20 sm:pt-8">
          <h1 className="titulo text-4xl sm:text-5xl">Menos ruido. Más estilo.</h1>
          <p className="mx-auto mt-4 max-w-md leading-relaxed text-neutral-300">
            Marroquinería con identidad para acompañarte todos los días.
          </p>
          <button
            type="button"
            onClick={() => document.getElementById('productos')?.scrollIntoView({ behavior: 'smooth' })}
            className="btn btn-claro mt-8 w-full max-w-72"
          >
            Ver la colección
          </button>
        </div>
      </section>

      <section id="productos" className="mx-auto max-w-[90rem] scroll-mt-16 px-3 pb-20 pt-14 sm:px-8 sm:pb-32 sm:pt-20">
        {productoId && !cargando && !error && !productoAbierto && (
          <p role="status" className="aviso mx-auto mb-8 max-w-xl text-center">
            Ese producto ya no está disponible. Mirá el resto de la colección.
          </p>
        )}

        <h2 className="titulo text-center text-3xl sm:text-4xl">La colección</h2>

        <div
          role="group"
          aria-label="Filtrar productos por categoría"
          className="mx-auto mt-6 flex flex-wrap justify-center gap-x-5 sm:mt-8 sm:gap-x-9"
        >
          {opcionesCategoria.map((opcion) => (
            <button
              key={opcion.id}
              type="button"
              aria-pressed={categoriaSeleccionada === opcion.id}
              onClick={() => filtrarCategoria(opcion.id)}
              className="min-h-11 border-b border-transparent text-[15px] text-neutral-600 hover:text-neutral-950 aria-pressed:border-neutral-950 aria-pressed:text-neutral-950"
            >
              {opcion.etiqueta}
              {!cargando && !error && <span className="ml-1 text-xs tabular-nums">({opcion.cantidad})</span>}
            </button>
          ))}
        </div>

        <div className="mx-auto mb-8 mt-6 grid max-w-xl grid-cols-2 sm:mb-14 sm:mt-8">
          <label className="relative">
            <span className="sr-only">Buscar productos</span>
            <IconoBuscar className="pointer-events-none absolute left-3.5 top-1/2 z-10 h-5 w-5 -translate-y-1/2" />
            <input
              type="search"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar"
              className="campo pl-11"
            />
          </label>
          <label className="-ml-px">
            <span className="sr-only">Ordenar productos</span>
            <select value={orden} onChange={(e) => setOrden(e.target.value as Orden)} className="campo">
              <option value="recientes">Más recientes</option>
              <option value="menor_precio">Menor precio</option>
              <option value="mayor_precio">Mayor precio</option>
            </select>
          </label>
        </div>

        {cargando ? (
          <div role="status" className="grid grid-cols-2 gap-x-3 gap-y-10 sm:gap-x-6 md:grid-cols-3 lg:grid-cols-4">
            <span className="sr-only">Cargando productos...</span>
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="animate-pulse">
                <div className="aspect-[4/5] bg-neutral-200" />
                <div className="mx-auto mt-4 h-4 w-2/3 bg-neutral-200" />
                <div className="mx-auto mt-2 h-4 w-1/3 bg-neutral-200" />
              </div>
            ))}
          </div>
        ) : error && productos.length === 0 ? (
          <div role="alert" className="py-16 text-center">
            <p className="text-neutral-700">{error}</p>
            <button type="button" onClick={() => {
                setCargando(true);
                setIntento((n) => n + 1);
              }} className="btn btn-secundario mt-5">
              Reintentar
            </button>
          </div>
        ) : filtrados.length === 0 ? (
          <div className="py-16 text-center">
            <p className="text-neutral-700">
              {productos.length === 0
                ? 'Todavía no hay productos publicados en la tienda.'
                : busqueda.trim()
                  ? 'No encontramos productos que coincidan con tu búsqueda.'
                  : 'Todavía no hay productos en esta categoría.'}
            </p>
            {hayFiltros && (
              <button
                type="button"
                onClick={() => {
                  setBusqueda('');
                  filtrarCategoria('todas');
                }}
                className="btn btn-secundario mt-5"
              >
                Ver todos los productos
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-x-3 gap-y-10 sm:gap-x-6 sm:gap-y-16 md:grid-cols-3 lg:grid-cols-4">
            {filtrados.map((producto) => (
              <ProductCard key={producto.id} producto={producto} onAbrir={abrirProducto} />
            ))}
          </div>
        )}
      </section>

      {productoAbierto && (
        <ProductDialog key={productoAbierto.id} producto={productoAbierto} onClose={cerrarProducto} />
      )}
    </>
  );
}
