import { useEffect, useRef, useState } from 'react';
import type { Producto } from '../lib/supabase';
import { useCart } from '../context/CartContext';
import { formatPrice } from '../lib/formatPrice';
import { IconoBolsa, IconoTilde } from './Iconos';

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
    <article className="group relative flex flex-col">
      <div className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-neutral-200">
        <img
          src={producto.imagen_url}
          alt=""
          loading="lazy"
          className={`h-full w-full object-cover transition duration-700 motion-safe:group-hover:scale-[1.04] ${sinStock ? 'opacity-50' : ''}`}
        />
        {sinStock && <span className="insignia absolute left-2.5 top-2.5 border-transparent bg-white">Agotado</span>}
      </div>
      <div className="flex flex-1 flex-col pb-3 pt-3">
        <p className="text-[13px] text-neutral-600">
          {[producto.categoria, colores > 1 && `${colores} colores`].filter(Boolean).join(' · ')}
        </p>
        <h3 className="mt-0.5 text-[15px] font-medium leading-snug sm:text-base">
          {/* El botón cubre toda la tarjeta, así se puede tocar en cualquier parte. */}
          <button
            type="button"
            onClick={() => onAbrir(producto.id)}
            className="text-left underline-offset-4 after:absolute after:inset-0 group-hover:underline"
          >
            <span className="nombre">{producto.nombre}</span>
          </button>
        </h3>
        <p className="mt-auto pt-1 text-lg font-semibold tabular-nums">{formatPrice(Number(producto.precio))}</p>
      </div>
      <button
        type="button"
        disabled={sinStock}
        onClick={agregar}
        aria-label={`${unica ? 'Agregar al carrito' : 'Elegir opción de'} ${producto.nombre}`}
        className={`btn relative z-10 w-full px-1 ${agregado ? 'btn-primario' : 'btn-secundario'}`}
      >
        {!sinStock && (agregado ? <IconoTilde className="h-4.5 w-4.5" /> : unica && <IconoBolsa className="h-4.5 w-4.5" />)}
        <span aria-live="polite">
          {sinStock ? 'Agotado' : agregado ? 'Agregado' : unica ? 'Agregar' : 'Elegir opción'}
        </span>
      </button>
    </article>
  );
}
