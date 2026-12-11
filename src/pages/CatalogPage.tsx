import { useEffect, useMemo, useState } from 'react';
import { supabase, type Producto } from '../lib/supabase';
import { ProductCard } from '../components/ProductCard';

export function CatalogPage() {
  const [productos, setProductos] = useState<Producto[]>([]);
  const [busqueda, setBusqueda] = useState('');
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let activo = true;

    async function cargarCatalogo() {
      setCargando(true);
      const { data, error: err } = await supabase
        .from('productos')
        .select('id, nombre, descripcion, precio, imagen_url, activo, variantes(id, producto_id, talle, color, stock)')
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

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    if (!q) return productos;
    return productos.filter(
      (p) =>
        p.nombre.toLowerCase().includes(q) ||
        (p.descripcion && p.descripcion.toLowerCase().includes(q))
    );
  }, [productos, busqueda]);

  return (
    <div className="pb-16">
      <section className="border-b border-neutral-200 bg-white">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-14 sm:py-20 lg:py-24">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-neutral-500">
            Coraggioso · Indumentaria
          </p>
          <div className="mt-5 grid gap-6 md:grid-cols-[1fr_auto] md:items-end">
            <div>
              <h1 className="max-w-3xl text-4xl sm:text-6xl lg:text-7xl font-semibold leading-[0.98] tracking-[-0.06em] text-neutral-950">
                Menos ruido.
                <br />
                Más estilo.
              </h1>
              <p className="mt-5 max-w-md text-sm sm:text-base leading-relaxed text-neutral-600">
                Prendas para acompañarte todos los días. Encontrá tu próxima favorita.
              </p>
            </div>
            <a
              href="#productos"
              className="inline-flex w-fit items-center gap-3 border-b border-neutral-900 pb-2 text-sm font-medium text-neutral-900 transition hover:gap-5"
            >
              Explorar colección <span aria-hidden="true">↓</span>
            </a>
          </div>
        </div>
      </section>

      <section id="productos" className="max-w-7xl mx-auto px-5 sm:px-8 pt-12 sm:pt-16">
        <div className="mb-7 flex flex-col gap-5 sm:mb-9 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-neutral-500">
              Hecho para usar
            </p>
            <div className="mt-2 flex items-baseline gap-3">
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-neutral-950">
                La colección
              </h2>
              {!cargando && !error && (
                <span className="text-sm text-neutral-500">{filtrados.length} prendas</span>
              )}
            </div>
          </div>

          <label className="relative block w-full sm:w-80">
            <span className="sr-only">Buscar prendas</span>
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
              placeholder="Buscar una prenda"
              className="h-12 w-full rounded-full border border-neutral-300 bg-white pl-11 pr-4 text-sm text-neutral-900 placeholder:text-neutral-500 transition focus:border-neutral-900 focus:outline-none focus:ring-1 focus:ring-neutral-900"
            />
          </label>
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
            ? 'Todavía no hay prendas publicadas en la tienda.'
            : 'No encontramos prendas que coincidan con tu búsqueda.'}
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