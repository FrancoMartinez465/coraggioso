import { useEffect, useRef, useState } from 'react';
import type { Producto } from '../lib/supabase';
import { useCart } from '../context/CartContext';
import { formatPrice } from '../lib/formatPrice';

interface ProductCardProps {
  producto: Producto;
  onAbrir: (id: string) => void;
}

export function ProductCard({ producto, onAbrir }: ProductCardProps) {
  const { addItem, items, unidadesRestantes } = useCart();
  const [agregado, setAgregado] = useState(false);
  const espera = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(espera.current), []);

  const variantes = producto.variantes ?? [];
  const sinStock = variantes.every((v) => v.stock <= 0);
  const unica = variantes.length === 1 ? variantes[0] : null;
  const enCarrito = unica ? items.find((item) => item.variante.id === unica.id)?.cantidad ?? 0 : 0;
  const colores = new Set(variantes.map((v) => v.color)).size;

  const agregar = () => {
    // Con varias opciones, o si no se pueden sumar más unidades, se resuelve en la ficha.
    if (!unica || enCarrito >= unica.stock || unidadesRestantes <= 0) {
      onAbrir(producto.id);
      return;
    }
    addItem(producto, unica);
    setAgregado(true);
    window.clearTimeout(espera.current);
    espera.current = window.setTimeout(() => setAgregado(false), 2000);
  };

  return (
    <article className="group relative flex flex-col text-center">
      <div className="relative aspect-[4/5] overflow-hidden bg-neutral-100">
        <img
          src={producto.imagen_url}
          alt=""
          loading="lazy"
          className={`h-full w-full object-cover transition duration-700 motion-safe:group-hover:scale-[1.04] ${sinStock ? 'opacity-50' : ''}`}
        />
      </div>
      <div className="flex flex-1 flex-col px-1 pb-4 pt-4">
        <h3 className="text-[15px] font-medium leading-snug sm:text-base">
          {/* El botón cubre toda la tarjeta, así se puede tocar en cualquier parte. */}
          <button
            type="button"
            onClick={() => onAbrir(producto.id)}
            className="underline-offset-4 after:absolute after:inset-0 group-hover:underline"
          >
            {producto.nombre}
          </button>
        </h3>
        <p className="mt-1 tabular-nums">{formatPrice(Number(producto.precio))}</p>
        <p className="mt-0.5 min-h-5 text-sm text-neutral-600">{colores > 1 ? `${colores} colores` : ''}</p>
      </div>
      <button
        type="button"
        disabled={sinStock}
        onClick={agregar}
        aria-label={`${unica ? 'Agregar al carrito' : 'Elegir opción de'} ${producto.nombre}`}
        className="btn btn-secundario relative z-10 w-full px-1"
      >
        <span aria-live="polite">
          {sinStock ? 'Agotado' : agregado ? 'Agregado' : unica ? 'Agregar' : 'Elegir opción'}
        </span>
      </button>
    </article>
  );
}
