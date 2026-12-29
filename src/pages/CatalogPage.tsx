import { useEffect, useMemo, useState } from 'react';
import { CATEGORIAS_PRODUCTO, supabase, type Producto } from '../lib/supabase';
import { normalizarTexto } from '../lib/texto';
import { useAlVolver } from '../hooks/useAlVolver';
import { abrirProducto, cerrarProducto, filtrarCategoria, type FiltroCategoria } from '../hooks/useRuta';
import { ProductCard } from '../components/ProductCard';
import { ProductDialog } from '../components/ProductDialog';
import { IconoBanco, IconoBuscar, IconoEnvio, IconoLocal, IconoWhatsapp } from '../components/Iconos';
import { CueroConLogo, Isotipo } from '../components/Logo';
import { crearLinkWhatsapp } from '../lib/whatsapp';
import { subscribeToVariantStockChanges } from '../lib/stockRealtime';

interface OpcionFiltroCategoria {
  id: FiltroCategoria;
  etiqueta: string;
  cantidad: number;
  /** Foto de un producto de la categoría. */
  foto?: string;
}

const linkConsulta = crearLinkWhatsapp('Hola, quiero hacer una consulta.');

const datosTienda = [
  { Icono: IconoLocal, titulo: 'Retiro', detalle: 'En punto' },
  { Icono: IconoEnvio, titulo: 'Envíos', detalle: 'Córdoba Capital' },
  { Icono: IconoBanco, titulo: 'Pagos', detalle: 'Transferencia o efectivo' },
  ...(linkConsulta ? [{ Icono: IconoWhatsapp, titulo: 'WhatsApp', detalle: 'Te asesoramos', link: linkConsulta }] : []),
];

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
        foto: productos.find((producto) => producto.categoria === categoria)?.imagen_url,
      })).filter((opcion) => opcion.cantidad > 0 || opcion.id === categoriaSeleccionada),
    ];
    const sinCategoria = productos.filter((producto) => !producto.categoria).length;
    if (sinCategoria > 0) {
      opciones.push({ id: 'sin_categoria', etiqueta: 'Otros', cantidad: sinCategoria, foto: productos.find((producto) => !producto.categoria)?.imagen_url });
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
        {/* Celular: el logo entero y el texto debajo. PC: el texto va sobre el cuero, al pie. */}
        <CueroConLogo encuadre="12 170 1146 470" className="block aspect-[1146/470] w-full lg:hidden" />
        <div className="relative mx-auto hidden max-w-[100rem] lg:block">
          <CueroConLogo encuadre="12 215 1146 509" className="block aspect-[1146/509] w-full" />
          {/* En monitores muy anchos el cuero se funde con los costados negros. */}
          <div className="absolute inset-y-0 left-0 hidden w-24 bg-linear-to-r from-neutral-950 to-transparent min-[100rem]:block" />
          <div className="absolute inset-y-0 right-0 hidden w-24 bg-linear-to-l from-neutral-950 to-transparent min-[100rem]:block" />
        </div>
        <div className="absolute inset-x-0 bottom-0 hidden h-[30%] bg-linear-to-t from-neutral-950 to-transparent lg:block" />
        <div className="inset-x-0 bottom-0 mx-auto max-w-[90rem] px-5 pb-7 pt-5 sm:px-8 lg:absolute lg:flex lg:items-end lg:justify-between lg:gap-8 lg:pb-9">
          <div>
            <h1 className="titulo text-[1.75rem] sm:text-4xl">Menos ruido. Más estilo.</h1>
            <p className="mt-2 leading-relaxed text-neutral-300">
              Marroquinería con identidad para acompañarte todos los días.
            </p>
          </div>
          <button
            type="button"
            onClick={() => document.getElementById('productos')?.scrollIntoView({ behavior: 'smooth' })}
            className="btn btn-claro mt-5 w-full shrink-0 sm:w-auto lg:mt-0"
          >
            Ver la colección
          </button>
        </div>
      </section>

      <section aria-label="Entregas, pagos y contacto" className="border-b border-neutral-200">
        <ul className="mx-auto grid max-w-[90rem] auto-cols-fr grid-flow-col gap-1 px-2 py-5 sm:px-8 lg:py-6">
          {datosTienda.map(({ Icono, titulo, detalle, link }) => {
            const contenido = (
              <>
                <Icono className="h-6 w-6 shrink-0 lg:h-7 lg:w-7" />
                <span>
                  <span className="block text-[13px] font-semibold sm:text-sm">{titulo}</span>
                  <span className="mt-0.5 block text-xs leading-snug text-neutral-600 sm:text-sm">{detalle}</span>
                </span>
              </>
            );
            const clase = 'flex flex-col items-center gap-2 text-center lg:flex-row lg:justify-center lg:gap-3.5 lg:text-left';
            return (
              <li key={titulo}>
                {link
                  ? <a href={link} target="_blank" rel="noopener noreferrer" className={`${clase} underline-offset-4 hover:underline`}>{contenido}</a>
                  : <div className={clase}>{contenido}</div>}
              </li>
            );
          })}
        </ul>
      </section>

      <section id="productos" className="mx-auto max-w-[90rem] scroll-mt-14 px-4 pb-16 pt-8 sm:px-8 sm:pb-28 lg:scroll-mt-18 lg:pt-14">
        {productoId && !cargando && !error && !productoAbierto && (
          <p role="status" className="aviso mb-8">
            Ese producto ya no está disponible. Mirá el resto de la colección.
          </p>
        )}

        <h2 className="titulo text-2xl sm:text-4xl">La colección</h2>

        <div className="mb-6 mt-5 lg:mb-10 lg:mt-8 lg:flex lg:items-end lg:justify-between lg:gap-10">
          {/* Óvalos con la proporción de las letras del logotipo. */}
          <div
            role="group"
            aria-label="Filtrar productos por categoría"
            className="sin-barra -mx-4 flex gap-2 overflow-x-auto px-4 py-1 sm:-mx-8 sm:gap-4 sm:px-8 lg:mx-0 lg:min-w-0 lg:px-1"
          >
            {opcionesCategoria.map((opcion) => (
              <button
                key={opcion.id}
                type="button"
                aria-pressed={categoriaSeleccionada === opcion.id}
                onClick={() => filtrarCategoria(opcion.id)}
                className="group w-21 shrink-0 text-center text-[13px] text-neutral-600 hover:text-neutral-950 focus-visible:outline-offset-0 aria-pressed:font-semibold aria-pressed:text-neutral-950 sm:w-32 sm:text-[15px]"
              >
                <span className="block rounded-[50%] border-2 border-transparent p-[3px] group-hover:border-neutral-300 group-aria-pressed:border-neutral-950">
                  <span className="flex aspect-[43/31] items-center justify-center overflow-hidden rounded-[50%] bg-neutral-950 text-white">
                    {opcion.foto
                      ? <img src={opcion.foto} alt="" className="h-full w-full object-cover object-[50%_68%]" />
                      : <Isotipo className="w-1/2" />}
                  </span>
                </span>
                <span className="mt-1.5 block">
                  {opcion.etiqueta}
                  {!cargando && !error && <span className="ml-1 font-normal tabular-nums text-neutral-600">{opcion.cantidad}</span>}
                </span>
              </button>
            ))}
          </div>

          <div className="mt-5 grid grid-cols-[1fr_10.5rem] gap-2 lg:mt-0 lg:w-[30rem] lg:shrink-0 lg:grid-cols-[1fr_12rem]">
            <label className="relative">
              <span className="sr-only">Buscar productos</span>
              <IconoBuscar className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-neutral-600" />
              <input
                id="buscar"
                type="search"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar"
                className="campo scroll-mt-20 rounded-full pl-11"
              />
            </label>
            <label>
              <span className="sr-only">Ordenar productos</span>
              <select value={orden} onChange={(e) => setOrden(e.target.value as Orden)} className="campo rounded-full">
                <option value="recientes">Más recientes</option>
                <option value="menor_precio">Menor precio</option>
                <option value="mayor_precio">Mayor precio</option>
              </select>
            </label>
          </div>
        </div>

        {cargando ? (
          <div role="status" className="grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-6 md:grid-cols-3 lg:grid-cols-4">
            <span className="sr-only">Cargando productos...</span>
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="animate-pulse">
                <div className="aspect-[4/5] rounded-2xl bg-neutral-200" />
                <div className="mt-4 h-4 w-2/3 rounded-full bg-neutral-200" />
                <div className="mt-2 h-4 w-1/3 rounded-full bg-neutral-200" />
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
          <div className="grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-6 sm:gap-y-14 md:grid-cols-3 lg:grid-cols-4">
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
