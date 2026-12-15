import { useEffect, useMemo, useRef, useState } from 'react';
import type { Producto, Variante } from '../lib/supabase';
import { useCart } from '../context/CartContext';
import { formatPrice } from '../lib/formatPrice';

interface ProductCardProps {
  producto: Producto;
}

export function ProductCard({ producto }: ProductCardProps) {
  const { addItem, closeCart, items } = useCart();
  const variantes = useMemo(() => producto.variantes ?? [], [producto.variantes]);

  const colores = useMemo(
    () => Array.from(new Set(variantes.map((v) => v.color))),
    [variantes]
  );

  const varianteInicial = useMemo(
    () => variantes.find((v) => v.stock > 0) ?? variantes[0] ?? null,
    [variantes]
  );

  const [colorSel, setColorSel] = useState<string>(varianteInicial?.color ?? 'Único');
  const [varianteSelId, setVarianteSelId] = useState<string>(varianteInicial?.id ?? '');
  const [agregado, setAgregado] = useState(false);
  const timeoutRef = useRef<number | null>(null);

  useEffect(() => () => {
    if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current);
  }, []);

  const variantesDelColor = useMemo(
    () => variantes.filter((v) => v.color === colorSel),
    [variantes, colorSel]
  );

  const varianteActiva: Variante | undefined = useMemo(
    () =>
      variantesDelColor.find((v) => v.id === varianteSelId) ??
      variantesDelColor.find((v) => v.stock > 0) ??
      variantesDelColor[0],
    [variantesDelColor, varianteSelId]
  );

  const handleSelectColor = (color: string) => {
    setColorSel(color);
    const disp = variantes.find((v) => v.color === color && v.stock > 0) ?? variantes.find((v) => v.color === color);
    if (disp) setVarianteSelId(disp.id);
  };

  const sinStockTotal = variantes.every((v) => v.stock <= 0);
  const cantidadEnCarrito = varianteActiva
    ? items.find((item) => item.key === `${producto.id}:${varianteActiva.id}`)?.cantidad ?? 0
    : 0;
  const stockCompletoEnCarrito = Boolean(varianteActiva) && cantidadEnCarrito >= (varianteActiva?.stock ?? 0);

  const agregarAlCarrito = () => {
    if (!varianteActiva || varianteActiva.stock <= 0 || stockCompletoEnCarrito) return;
    addItem(producto, varianteActiva, 1);
    closeCart();
    setAgregado(true);
    if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current);
    timeoutRef.current = window.setTimeout(() => setAgregado(false), 3000);
  };

  return (
    <article className="group flex flex-col">
      <div className="relative aspect-[4/5] overflow-hidden bg-neutral-100">
        <img
          src={producto.imagen_url}
          alt={producto.nombre}
          loading="lazy"
          className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]"
        />
        {sinStockTotal && (
          <span className="absolute left-3 top-3 bg-white px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-neutral-900">
            Sin stock
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col justify-between gap-4 pt-4">
        <div>
          {producto.categoria && (
            <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-neutral-500">
              {producto.categoria}
            </p>
          )}
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-medium text-neutral-950 text-base leading-snug">
              {producto.nombre}
            </h3>
            <span className="shrink-0 text-sm font-semibold text-neutral-950">
              {formatPrice(Number(producto.precio))}
            </span>
          </div>

          {producto.descripcion && (
            <p className="mt-1.5 text-xs leading-relaxed text-neutral-500 line-clamp-2">
              {producto.descripcion}
            </p>
          )}
        </div>

        <div className="space-y-2.5">
          {colores.length > 1 && (
            <div>
              <span className="mb-1.5 block text-[10px] font-semibold uppercase tracking-[0.16em] text-neutral-500">
                Color
              </span>
              <div className="flex flex-wrap gap-1.5">
                {colores.map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => handleSelectColor(color)}
                    className={`px-2.5 py-1 rounded-full text-xs font-medium border transition cursor-pointer ${
                      colorSel === color
                        ? 'border-neutral-950 bg-neutral-950 text-white'
                        : 'border-neutral-300 text-neutral-700 hover:border-neutral-950'
                    }`}
                  >
                    {color}
                  </button>
                ))}
              </div>
            </div>
          )}

          {variantesDelColor.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-neutral-500">
                  Variante
                </span>
                {varianteActiva && varianteActiva.stock > 0 && (
                  <span className="text-[11px] text-neutral-500">
                    {varianteActiva.stock} disp.
                  </span>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {variantesDelColor.map((v) => {
                  const agotado = v.stock <= 0;
                  const activo = varianteActiva?.id === v.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      disabled={agotado}
                      onClick={() => setVarianteSelId(v.id)}
                      className={`min-w-10 h-9 px-2.5 rounded-lg text-xs font-semibold border transition ${
                        agotado
                          ? 'border-neutral-200 bg-neutral-100 text-neutral-400 line-through cursor-not-allowed'
                          : activo
                            ? 'border-neutral-950 bg-neutral-950 text-white cursor-pointer'
                            : 'border-neutral-300 text-neutral-800 hover:border-neutral-950 cursor-pointer'
                      }`}
                    >
                      {v.talle}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <button
            type="button"
            disabled={!varianteActiva || varianteActiva.stock <= 0 || stockCompletoEnCarrito}
            onClick={agregarAlCarrito}
            className={`w-full h-11 border text-sm font-medium active:scale-[0.99] transition cursor-pointer disabled:cursor-not-allowed ${
              agregado
                ? 'border-neutral-300 bg-neutral-100 text-neutral-900'
                : 'border-neutral-950 bg-neutral-950 text-white hover:bg-white hover:text-neutral-950 disabled:border-neutral-200 disabled:bg-neutral-100 disabled:text-neutral-500'
            }`}
          >
            {!varianteActiva || varianteActiva.stock <= 0
              ? 'Agotado'
              : stockCompletoEnCarrito
                ? 'Stock agregado'
                : agregado
                  ? 'Agregado ✓'
                  : 'Agregar al carrito'}
          </button>
          {agregado && (
            <p role="status" className="text-center text-xs text-neutral-600">
              Agregado al carrito. Podés seguir explorando.
            </p>
          )}
        </div>
      </div>
    </article>
  );
}