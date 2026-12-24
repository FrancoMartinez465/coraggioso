import { useMemo, useState } from 'react';
import type { Producto } from '../lib/supabase';
import { useCart } from '../context/CartContext';
import { formatPrice } from '../lib/formatPrice';
import { esTalleUnico } from '../lib/pedidos';
import { MAX_UNIDADES_PEDIDO } from '../lib/reglasPedido';
import { crearLinkWhatsapp } from '../lib/whatsapp';
import { Cantidad } from './Cantidad';
import { Dialogo } from './Dialogo';
import { IconoCerrar, IconoTilde } from './Iconos';

interface ProductDialogProps {
  producto: Producto;
  onClose: () => void;
}

export function ProductDialog({ producto, onClose }: ProductDialogProps) {
  const { addItem, openCart, items, unidadesRestantes } = useCart();
  const variantes = useMemo(() => producto.variantes ?? [], [producto.variantes]);
  const colores = [...new Set(variantes.map((v) => v.color))];

  const [varianteId, setVarianteId] = useState(
    () => (variantes.find((v) => v.stock > 0) ?? variantes[0])?.id ?? ''
  );
  const [cantidadElegida, setCantidadElegida] = useState(1);
  const [agregado, setAgregado] = useState(false);
  const [linkCopiado, setLinkCopiado] = useState(false);

  const variante = variantes.find((v) => v.id === varianteId) ?? variantes[0];
  const delColor = variantes.filter((v) => v.color === variante?.color);
  const mostrarTalles = delColor.some((v) => !esTalleUnico(v.talle));

  const enCarrito = items.find((item) => item.variante.id === variante?.id)?.cantidad ?? 0;
  const sinReservar = Math.max(0, (variante?.stock ?? 0) - enCarrito);
  const disponibles = Math.min(sinReservar, unidadesRestantes);
  const cantidad = Math.max(1, Math.min(cantidadElegida, disponibles));

  const elegirVariante = (id: string) => {
    setVarianteId(id);
    setCantidadElegida(1);
    setAgregado(false);
  };

  const elegirColor = (color: string) => {
    const opciones = variantes.filter((v) => v.color === color);
    const elegida = opciones.find((v) => v.talle === variante?.talle && v.stock > 0)
      ?? opciones.find((v) => v.stock > 0)
      ?? opciones[0];
    if (elegida) elegirVariante(elegida.id);
  };

  const agregar = () => {
    if (!variante || disponibles <= 0) return;
    addItem(producto, variante, cantidad);
    setCantidadElegida(1);
    setAgregado(true);
  };

  const url = `${window.location.origin}${window.location.pathname}#/producto/${encodeURIComponent(producto.id)}`;
  const linkConsulta = crearLinkWhatsapp(`Hola, quiero consultar por ${producto.nombre}: ${url}`);

  const compartir = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ title: `${producto.nombre} — Coraggioso`, url });
      } else {
        await navigator.clipboard.writeText(url);
        setLinkCopiado(true);
      }
    } catch {
      // La persona cerró el menú de compartir o el navegador no lo permite.
    }
  };

  return (
    <Dialogo
      tituloId="producto-titulo"
      onClose={onClose}
      className="entra-abajo m-0 mt-auto max-h-[94dvh] w-full max-w-none overflow-y-auto overscroll-contain bg-white sm:m-auto sm:max-w-5xl"
    >
      <div className="relative grid sm:grid-cols-2">
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar producto"
          className="absolute right-3 top-3 z-10 flex h-11 w-11 items-center justify-center bg-white hover:bg-neutral-950 hover:text-white"
        >
          <IconoCerrar />
        </button>
        <img
          src={producto.imagen_url}
          alt={producto.nombre}
          className="aspect-[6/5] h-full w-full bg-neutral-100 object-cover sm:aspect-[4/5]"
        />

        <div className="flex flex-col gap-6 p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] text-center sm:p-12">
          <div>
            <h2 id="producto-titulo" className="titulo text-2xl sm:text-3xl">{producto.nombre}</h2>
            <p className="mt-3 text-xl tabular-nums">{formatPrice(Number(producto.precio))}</p>
          </div>

          {producto.descripcion && (
            <p className="whitespace-pre-line leading-relaxed text-neutral-700">{producto.descripcion}</p>
          )}

          {variante && (
            <div>
              <p className="mb-2 text-sm">
                <span className="text-neutral-600">Color:</span> <strong>{variante.color}</strong>
              </p>
              {colores.length > 1 && (
                <div role="group" aria-label="Elegir color" className="mx-auto grid max-w-sm grid-cols-2 gap-2">
                  {colores.map((color) => (
                    <button
                      key={color}
                      type="button"
                      aria-pressed={color === variante.color}
                      onClick={() => elegirColor(color)}
                      className="opcion"
                    >
                      {color}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {mostrarTalles && (
            <div>
              <p className="mb-2 text-sm text-neutral-600">Tamaño o variante</p>
              <div role="group" aria-label="Elegir variante" className="mx-auto grid max-w-sm grid-cols-2 gap-2">
                {delColor.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    aria-pressed={v.id === variante?.id}
                    disabled={v.stock <= 0}
                    onClick={() => elegirVariante(v.id)}
                    className="opcion"
                  >
                    {v.talle}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            {linkConsulta && (
              <a href={linkConsulta} target="_blank" rel="noopener noreferrer" className="enlace">
                Consultar
              </a>
            )}
            <button type="button" onClick={() => void compartir()} className={`enlace ${linkConsulta ? '' : 'col-span-2'}`}>
              {linkCopiado ? 'Link copiado' : 'Compartir'}
            </button>
          </div>

          <div className="sticky bottom-0 -mx-5 -mb-5 mt-auto space-y-3 border-t border-neutral-200 bg-white px-5 py-4 sm:static sm:m-0 sm:mt-auto sm:border-0 sm:p-0">
            {(variante?.stock ?? 0) > 0 && (variante?.stock ?? 0) <= 3 && (
              <p className="text-sm font-medium ">
                {variante?.stock === 1 ? 'Última unidad' : `Últimas ${variante?.stock} unidades`}
              </p>
            )}
            <div className="flex gap-3">
              {disponibles > 1 && (
                <Cantidad
                  valor={cantidad}
                  max={disponibles}
                  nombre={producto.nombre}
                  onChange={(valor) => setCantidadElegida(Math.max(1, valor))}
                />
              )}
              <button type="button" disabled={disponibles <= 0} onClick={agregar} className="btn btn-primario min-w-0 flex-1 px-2 whitespace-nowrap">
                {(variante?.stock ?? 0) <= 0
                  ? 'Agotado'
                  : disponibles <= 0
                    ? sinReservar <= 0 ? 'Ya tenés todo el stock' : `Máximo ${MAX_UNIDADES_PEDIDO} por pedido`
                    : 'Agregar al carrito'}
              </button>
            </div>
            <div aria-live="polite">
              {agregado && (
                <div className="grid grid-cols-2 items-center border border-neutral-950 text-[15px]">
                  <span className="flex items-center justify-center gap-2 font-medium"><IconoTilde className="h-4 w-4" /> Agregado</span>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      openCart();
                    }}
                    className="btn btn-primario"
                  >
                    Ver carrito
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </Dialogo>
  );
}
