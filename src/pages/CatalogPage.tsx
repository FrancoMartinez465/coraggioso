import { useEffect, useMemo, useState } from 'react';
import { CATEGORIAS_PRODUCTO, supabase, type Producto } from '../lib/supabase';
import { normalizarTexto } from '../lib/texto';
import { useAlVolver } from '../hooks/useAlVolver';
import { abrirProducto, cerrarProducto, filtrarCategoria, type FiltroCategoria } from '../hooks/useRuta';
import { ProductCard } from '../components/ProductCard';
import { ProductDialog } from '../components/ProductDialog';
import { IconoBuscar, IconoFlecha } from '../components/Iconos';
import logoCoraggioso from '../../logo.jpeg';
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
      <section className="relative overflow-hidden bg-neutral-950 text-white">
        {/* La foto se funde con el fondo negro: hacia abajo en celular, hacia la izquierda en PC. */}
        <img
          src={logoCoraggioso}
          alt="Coraggioso"
          fetchPriority="high"
          className="w-full scale-[1.02] [mask-image:linear-gradient(to_bottom,black_70%,transparent)] md:absolute md:inset-y-0 md:right-0 md:h-full md:w-[58%] md:object-cover md:[mask-image:linear-gradient(to_right,transparent,black_11%)]"
        />
        <div className="relative mx-auto max-w-7xl px-5 pb-9 pt-1 sm:px-8 md:py-28 lg:py-36">
          <div className="md:max-w-[40%]">
            <h1 className="titulo text-4xl sm:text-5xl lg:text-[3.4rem]">
              Menos ruido.
              <br />
              Más estilo.
            </h1>
            <p className="mt-4 max-w-sm leading-relaxed text-neutral-300 sm:mt-6">
              Marroquinería con identidad para acompañarte todos los días.
            </p>
            <button
              type="button"
              onClick={() => document.getElementById('productos')?.scrollIntoView({ behavior: 'smooth' })}
              className="btn mt-6 bg-white text-neutral-950 hover:bg-neutral-200 focus-visible:outline-white sm:mt-8"
            >
              Ver la colección <IconoFlecha className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>

      <section id="productos" className="mx-auto max-w-7xl scroll-mt-16 px-5 pb-20 pt-10 sm:px-8 sm:pb-28 sm:pt-16">
        {productoId && !cargando && !error && !productoAbierto && (
          <p role="status" className="aviso aviso-atencion mb-6">
            Ese producto ya no está disponible. Mirá el resto de la colección.
          </p>
        )}

        <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <h2 className="titulo text-3xl sm:text-4xl">La colección</h2>
          <div className="flex gap-2.5">
            <label className="relative min-w-0 flex-1 md:w-72">
              <span className="sr-only">Buscar productos</span>
              <IconoBuscar className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-neutral-500" />
              <input
                type="search"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar"
                className="campo pl-11"
              />
            </label>
            <label>
              <span className="sr-only">Ordenar productos</span>
              <select value={orden} onChange={(e) => setOrden(e.target.value as Orden)} className="campo w-auto">
                <option value="recientes">Recientes</option>
                <option value="menor_precio">Menor precio</option>
                <option value="mayor_precio">Mayor precio</option>
              </select>
            </label>
          </div>
        </div>

        <div
          role="group"
          aria-label="Filtrar productos por categoría"
          className="sin-barra -mx-5 mb-7 mt-5 flex gap-2 overflow-x-auto px-5 py-1 sm:mx-0 sm:mb-10 sm:flex-wrap sm:px-0"
        >
          {opcionesCategoria.map((opcion) => (
            <button
              key={opcion.id}
              type="button"
              aria-pressed={categoriaSeleccionada === opcion.id}
              onClick={() => filtrarCategoria(opcion.id)}
              className="chip"
            >
              {opcion.etiqueta}
              {!cargando && !error && <span className="text-xs tabular-nums opacity-65">{opcion.cantidad}</span>}
            </button>
          ))}
        </div>

        {cargando ? (
          <div role="status" className="grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-6 md:grid-cols-3 lg:grid-cols-4">
            <span className="sr-only">Cargando productos...</span>
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="animate-pulse">
                <div className="aspect-[4/5] bg-neutral-200" />
                <div className="mt-3 h-4 w-2/3 bg-neutral-200" />
                <div className="mt-2 h-4 w-1/3 bg-neutral-200" />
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
          <div className="grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-6 sm:gap-y-12 md:grid-cols-3 lg:grid-cols-4">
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
