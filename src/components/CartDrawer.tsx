import { useCart } from '../context/CartContext';
import { leerPedidoReciente } from '../lib/pedidoReciente';
import { formatPrice } from '../lib/formatPrice';
import { describirVariante } from '../lib/pedidos';
import { MAX_UNIDADES_PEDIDO } from '../lib/reglasPedido';
import { Cantidad } from './Cantidad';
import { Dialogo } from './Dialogo';
import { IconoBolsa, IconoCerrar, IconoQuitar } from './Iconos';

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
      className="entra-lateral m-0 ml-auto h-dvh max-h-none w-full max-w-md bg-neutral-100 sm:rounded-l-3xl"
    >
      <div className="flex h-full flex-col">
        <div className="flex h-16 shrink-0 items-center justify-between bg-white pl-5 pr-3">
          <h2 id="cart-title" className="titulo text-xl">
            Tu carrito{totalItems > 0 && <span className="text-neutral-500"> ({totalItems})</span>}
          </h2>
          <button
            type="button"
            onClick={closeCart}
            aria-label="Cerrar carrito"
            className="btn-icono"
          >
            <IconoCerrar className="h-6 w-6" />
          </button>
        </div>

        {items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-5 px-8 text-center">
            <span className="flex h-20 w-28 items-center justify-center rounded-[50%] bg-white">
              <IconoBolsa className="h-8 w-8" />
            </span>
            <div>
              <p className="titulo text-xl">Tu carrito está vacío</p>
              <p className="mt-2 text-neutral-600">Todavía no agregaste productos.</p>
            </div>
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
            <div className="flex-1 overflow-y-auto overscroll-contain p-3 sm:p-4">
              {hayStockInsuficiente && (
                <p role="alert" className="aviso aviso-atencion mb-3">
                  Cambió el stock de algún producto. Ajustá la cantidad o quitá los agotados para continuar.
                </p>
              )}
              {(superaLimite || unidadesRestantes === 0) && (
                <p role="status" className="aviso aviso-atencion mb-3">
                  El máximo es de {MAX_UNIDADES_PEDIDO} unidades por pedido.
                  {superaLimite ? ' Quitá algunas para continuar.' : ' Si necesitás más, escribinos.'}
                </p>
              )}
              <ul className="space-y-3">
                {items.map((item) => (
                  <li key={item.key} className="panel flex gap-3.5 p-3">
                    <img
                      src={item.producto.imagen_url}
                      alt=""
                      className="foto aspect-[4/5] w-22 shrink-0 self-start"
                    />
                    <div className="flex min-w-0 flex-1 flex-col">
                      <div className="flex items-start justify-between gap-3">
                        <h3 className="nombre font-medium leading-snug">{item.producto.nombre}</h3>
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
                      <div className="mt-auto flex items-center justify-between pt-3">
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
                          className="btn-icono"
                        >
                          <IconoQuitar />
                        </button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-t-3xl bg-white px-5 pt-4 sm:rounded-tr-none pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
              <div className="mb-4 flex items-baseline justify-between">
                <span>Total</span>
                <span className="text-2xl font-semibold tabular-nums">{formatPrice(subtotal)}</span>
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
