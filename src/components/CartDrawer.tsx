import { useCart } from '../context/CartContext';
import { leerPedidoReciente } from '../lib/pedidoReciente';
import { formatPrice } from '../lib/formatPrice';
import { describirVariante } from '../lib/pedidos';
import { MAX_UNIDADES_PEDIDO } from '../lib/reglasPedido';
import { Cantidad } from './Cantidad';
import { Dialogo } from './Dialogo';
import { IconoCerrar } from './Iconos';

interface CartDrawerProps {
  onCheckout: () => void;
  onVerCatalogo: () => void;
}

export function CartDrawer({ onCheckout, onVerCatalogo }: CartDrawerProps) {
  const { items, totalItems, subtotal, hayStockInsuficiente, superaLimite, unidadesRestantes, isOpen, closeCart, updateQty, removeItem } = useCart();

  if (!isOpen) return null;

  const pedidoReciente = items.length === 0 ? leerPedidoReciente() : null;

  return (
    <Dialogo
      tituloId="cart-title"
      onClose={closeCart}
      className="entra-lateral m-0 ml-auto h-dvh max-h-none w-full max-w-md bg-white"
    >
      <div className="flex h-full flex-col">
        <div className="grid h-16 grid-cols-[2.75rem_1fr_2.75rem] items-center border-b border-neutral-300 px-3">
          <h2 id="cart-title" className="titulo col-start-2 text-center text-lg">
            Tu carrito{totalItems > 0 && <span className="text-neutral-500"> ({totalItems})</span>}
          </h2>
          <button
            type="button"
            onClick={closeCart}
            aria-label="Cerrar carrito"
            className="flex h-11 w-11 items-center justify-center hover:bg-neutral-950 hover:text-white"
          >
            <IconoCerrar />
          </button>
        </div>

        {items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-5 px-8 text-center">
            <p className="text-neutral-600">Todavía no agregaste productos.</p>
            <button
              type="button"
              onClick={() => {
                closeCart();
                onVerCatalogo();
              }}
              className="btn btn-primario w-full max-w-72"
            >
              Ver la colección
            </button>
            {pedidoReciente && (
              <button
                type="button"
                onClick={() => {
                  closeCart();
                  onCheckout();
                }}
                className="btn btn-secundario w-full max-w-72"
              >
                Ver mi último pedido
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto overscroll-contain px-5">
              {hayStockInsuficiente && (
                <p role="alert" className="aviso aviso-atencion mt-4">
                  Cambió el stock de algún producto. Ajustá la cantidad o quitá los agotados para continuar.
                </p>
              )}
              {(superaLimite || unidadesRestantes === 0) && (
                <p role="status" className="aviso aviso-atencion mt-4">
                  El máximo es de {MAX_UNIDADES_PEDIDO} unidades por pedido.
                  {superaLimite ? ' Quitá algunas para continuar.' : ' Si necesitás más, escribinos.'}
                </p>
              )}
              <ul className="divide-y divide-neutral-200">
                {items.map((item) => (
                  <li key={item.key} className="flex gap-4 py-5">
                    <img
                      src={item.producto.imagen_url}
                      alt=""
                      className="aspect-[4/5] w-22 shrink-0 self-start bg-neutral-100 object-cover"
                    />
                    <div className="flex min-w-0 flex-1 flex-col">
                      <div className="flex items-start justify-between gap-3">
                        <h3 className="font-semibold leading-snug">{item.producto.nombre}</h3>
                        <span className="shrink-0 font-semibold tabular-nums">
                          {formatPrice(item.producto.precio * item.cantidad)}
                        </span>
                      </div>
                      <p className="mt-0.5 text-sm text-neutral-600">{describirVariante(item.variante)}</p>
                      {item.variante.stock <= 0 ? (
                        <p className="mt-1 text-sm font-medium text-red-700">Agotado</p>
                      ) : item.cantidad > item.variante.stock ? (
                        <p className="mt-1 text-sm font-medium text-red-700">
                          {item.variante.stock === 1 ? 'Queda 1 unidad' : `Quedan ${item.variante.stock} unidades`}
                        </p>
                      ) : null}
                      <div className="mt-3 flex items-center justify-between">
                        {item.variante.stock > 0 ? (
                          <Cantidad
                            valor={item.cantidad}
                            max={Math.min(item.variante.stock, item.cantidad + unidadesRestantes)}
                            nombre={item.producto.nombre}
                            onChange={(cantidad) => updateQty(item.key, cantidad)}
                          />
                        ) : <span />}
                        <button
                          type="button"
                          onClick={() => removeItem(item.key)}
                          aria-label={`Quitar ${item.producto.nombre} del carrito`}
                          className="enlace"
                        >
                          Quitar
                        </button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <div className="border-t border-neutral-200 px-5 pt-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
              <div className="mb-4 flex items-baseline justify-between">
                <span>Total</span>
                <span className="text-xl font-semibold tabular-nums">{formatPrice(subtotal)}</span>
              </div>
              <button
                type="button"
                disabled={hayStockInsuficiente || superaLimite}
                onClick={() => {
                  closeCart();
                  onCheckout();
                }}
                className="btn btn-primario w-full"
              >
                Continuar compra
              </button>
            </div>
          </>
        )}
      </div>
    </Dialogo>
  );
}
