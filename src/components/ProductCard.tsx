import type { Producto } from '../lib/supabase';
import { formatPrice } from '../lib/formatPrice';

interface ProductCardProps {
  producto: Producto;
  onAbrir: (id: string) => void;
}

export function ProductCard({ producto, onAbrir }: ProductCardProps) {
  const variantes = producto.variantes ?? [];
  const sinStock = variantes.every((v) => v.stock <= 0);
  const colores = new Set(variantes.map((v) => v.color)).size;

  return (
    <article className="group relative">
      <div className="relative aspect-[4/5] overflow-hidden bg-neutral-100">
        <img
          src={producto.imagen_url}
          alt=""
          loading="lazy"
          className={`h-full w-full object-cover transition duration-500 motion-safe:group-hover:scale-[1.03] ${sinStock ? 'opacity-55' : ''}`}
        />
        {sinStock && (
          <span className="absolute left-2.5 top-2.5 rounded-full bg-neutral-950 px-3 py-1 text-xs font-medium text-white">
            Agotado
          </span>
        )}
      </div>
      <h3 className="mt-3 text-[15px] font-medium leading-snug sm:text-base">
        {/* El botón cubre toda la tarjeta, así se puede tocar en cualquier parte. */}
        <button
          type="button"
          onClick={() => onAbrir(producto.id)}
          className="text-left underline-offset-4 after:absolute after:inset-0 group-hover:underline"
        >
          {producto.nombre}
        </button>
      </h3>
      <p className="mt-1 font-semibold tabular-nums">{formatPrice(Number(producto.precio))}</p>
      {colores > 1 && <p className="mt-0.5 text-sm text-neutral-600">{colores} colores</p>}
    </article>
  );
}
