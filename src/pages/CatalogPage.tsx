import { useEffect, useMemo, useState } from 'react';
import { CATEGORIAS_PRODUCTO, supabase, type CategoriaProducto, type Producto } from '../lib/supabase';
import { ProductCard } from '../components/ProductCard';
import logoCoraggioso from '../../logo.jpeg';
import { subscribeToVariantStockChanges } from '../lib/stockRealtime';

type FiltroCategoria = CategoriaProducto | 'todas' | 'sin_categoria';

interface OpcionFiltroCategoria {
  id: FiltroCategoria;
  etiqueta: string;
  cantidad: number;
}

export function CatalogPage() {
  const [productos, setProductos] = useState<Producto[]>([]);
  const [busqueda, setBusqueda] = useState('');
  const [categoriaSeleccionada, setCategoriaSeleccionada] = useState<FiltroCategoria>('todas');
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let activo = true;

    async function cargarCatalogo() {
      setCargando(true);
      const { data, error: err } = await supabase
        .from('productos')
        .select('id, nombre, categoria, descripcion, precio, imagen_url, activo, variantes(id, producto_id, talle, color, stock)')
        .eq('activo', true)
        .order('created_at', { ascending: false });

      if (!activo) return;

      if (err) {
        setError('No pudimos cargar el catálogo. Revisá tu conexión.');
      } else {
        setProductos((data as Producto[]) ?? []);
        setError(null);
      }
      setCargando(false);
    }

    cargarCatalogo();
    return () => {
      activo = false;
    };
  }, []);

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
    const q = busqueda.trim().toLowerCase();
    return productos.filter((p) => {
      const coincideCategoria = categoriaSeleccionada === 'todas'
        || (categoriaSeleccionada === 'sin_categoria' ? !p.categoria : p.categoria === categoriaSeleccionada);
      const coincideBusqueda = !q
        || p.nombre.toLowerCase().includes(q)
        || (p.descripcion?.toLowerCase().includes(q) ?? false);
      return coincideCategoria && coincideBusqueda;
    });
  }, [productos, busqueda, categoriaSeleccionada]);

  const opcionesCategoria = useMemo<OpcionFiltroCategoria[]>(() => {
    const opciones: OpcionFiltroCategoria[] = [
      { id: 'todas', etiqueta: 'Todos', cantidad: productos.length },
      ...CATEGORIAS_PRODUCTO.map((categoria) => ({
        id: categoria,
        etiqueta: categoria,
        cantidad: productos.filter((producto) => producto.categoria === categoria).length,
      })),
    ];
    const sinCategoria = productos.filter((producto) => !producto.categoria).length;
    if (sinCategoria > 0) {
      opciones.push({ id: 'sin_categoria', etiqueta: 'Sin categoría', cantidad: sinCategoria });
    }
    return opciones;
  }, [productos]);

  return (
    <div className="pb-16">
      <section className="overflow-hidden border-b border-neutral-800 bg-neutral-950 text-white">
        <div className="mx-auto grid max-w-7xl items-center gap-9 px-5 py-10 sm:px-8 sm:py-14 md:grid-cols-[1fr_0.9fr] lg:gap-16 lg:py-16">
          <div className="max-w-2xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-neutral-400 sm:text-xs">
              Diseño independiente <span className="px-1.5 text-neutral-600">/</span> Córdoba Capital
            </p>
            <h1 className="mt-5 text-5xl font-semibold leading-[0.98] tracking-[-0.06em] sm:text-6xl lg:text-7xl">
              Menos ruido.
              <br />
              Más estilo.
            </h1>
            <p className="mt-5 max-w-md text-sm leading-relaxed text-neutral-300 sm:text-base">
              Marroquinería con identidad para acompañarte todos los días. Encontrá tu próxima favorita.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-4">
              <a
                href="#productos"
                className="inline-flex min-h-12 items-center gap-3 rounded-full bg-white px-5 text-sm font-semibold text-neutral-950 transition hover:bg-neutral-200"
              >
                Ver colección <span aria-hidden="true">↓</span>
              </a>
              <span className="inline-flex items-center gap-2 text-xs font-medium text-neutral-300">
                <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-4 w-4">
                  <path d="M16 8.3c0 4.1-6 9-6 9s-6-4.9-6-9a6 6 0 1 1 12 0Z" stroke="currentColor" strokeWidth="1.4" />
                  <circle cx="10" cy="8" r="2" stroke="currentColor" strokeWidth="1.4" />
                </svg>
                Envíos en Córdoba Capital
              </span>
            </div>
          </div>

          <div className="mx-auto w-full max-w-[540px]">
            <img
              src={logoCoraggioso}
              alt="Logo de Coraggioso sobre una textura negra"
              className="aspect-[1.42] w-full rounded-2xl border border-white/10 object-cover shadow-2xl shadow-black/40"
            />
          </div>
        </div>
      </section>

      <section id="productos" className="max-w-7xl mx-auto px-5 sm:px-8 pt-12 sm:pt-16">
        <div className="mb-6 flex flex-col gap-5 sm:mb-7 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-neutral-500">
              Marroquinería
            </p>
            <div className="mt-2 flex items-baseline gap-3">
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-neutral-950">
                La colección
              </h2>
              {!cargando && !error && (
                <span className="text-sm text-neutral-500">{filtrados.length} productos</span>
              )}
            </div>
          </div>

          <label className="relative block w-full sm:max-w-sm sm:flex-1">
            <span className="sr-only">Buscar productos</span>
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500"
            >
              <circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="1.5" />
              <path d="m16 16 4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
            <input
              type="search"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar productos"
              className="h-12 w-full rounded-2xl border border-neutral-300 bg-white pl-11 pr-4 text-sm text-neutral-900 shadow-sm placeholder:text-neutral-500 transition focus:border-neutral-900 focus:outline-none focus:ring-1 focus:ring-neutral-900"
            />
          </label>
        </div>

        <div className="mb-8 rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm sm:p-5">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.16em] text-neutral-500">
            Explorá por categoría
          </p>
          <div role="group" aria-label="Filtrar productos por categoría" className="flex flex-wrap gap-2">
            {opcionesCategoria.map((opcion) => {
              const seleccionada = categoriaSeleccionada === opcion.id;
              return (
                <button
                  key={opcion.id}
                  type="button"
                  aria-pressed={seleccionada}
                  onClick={() => setCategoriaSeleccionada(opcion.id)}
                  className={`inline-flex min-h-10 items-center gap-2 rounded-full border px-4 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-offset-2 ${
                    seleccionada
                      ? 'border-neutral-950 bg-neutral-950 text-white shadow-sm'
                      : 'border-neutral-200 bg-neutral-50 text-neutral-700 hover:border-neutral-400 hover:bg-white'
                  }`}
                >
                  <span>{opcion.etiqueta}</span>
                  <span className={`text-xs ${seleccionada ? 'text-neutral-300' : 'text-neutral-400'}`}>
                    {opcion.cantidad}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

      {cargando ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 sm:gap-6">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="overflow-hidden bg-white animate-pulse">
              <div className="aspect-[4/5] bg-neutral-200" />
              <div className="pt-4 space-y-3">
                <div className="h-4 bg-neutral-200 rounded w-2/3" />
                <div className="h-3 bg-neutral-200 rounded w-1/2" />
                <div className="h-10 bg-neutral-200 rounded-xl" />
              </div>
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="p-6 border border-neutral-300 bg-white text-neutral-800 text-sm">
          {error}
        </div>
      ) : filtrados.length === 0 ? (
        <div className="p-10 border border-neutral-200 bg-white text-center text-neutral-600 text-sm">
          {productos.length === 0
            ? 'Todavía no hay productos publicados en la tienda.'
            : 'No encontramos productos que coincidan con tu búsqueda.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-5 gap-y-10 sm:gap-x-6 sm:gap-y-12">
          {filtrados.map((producto) => (
            <ProductCard key={producto.id} producto={producto} />
          ))}
        </div>
      )}
      </section>
    </div>
  );
}