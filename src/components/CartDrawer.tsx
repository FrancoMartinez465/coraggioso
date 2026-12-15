import { useCart } from '../context/CartContext';
import { formatPrice } from '../lib/formatPrice';

interface CartDrawerProps {
  onCheckout: () => void;
}

export function CartDrawer({ onCheckout }: CartDrawerProps) {
  const { items, totalItems, subtotal, isOpen, closeCart, updateQty, removeItem } = useCart();
  const hayStockInsuficiente = items.some((item) => item.cantidad > item.variante.stock);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button
        type="button"
        onClick={closeCart}
        aria-label="Cerrar carrito"
        className="fixed inset-0 cursor-default bg-black/45 backdrop-blur-[1px]"
      />

      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="cart-title"
        className="relative z-10 flex h-screen h-[100dvh] w-full max-w-md flex-col bg-white shadow-2xl"
      >
        <div className="px-4 sm:px-6 h-16 border-b border-neutral-200 flex items-center justify-between">
          <div>
            <h2 id="cart-title" className="text-lg font-bold text-neutral-900">Tu carrito</h2>
            <p className="text-xs text-neutral-500">
              {totalItems} {totalItems === 1 ? 'producto' : 'productos'}
            </p>
          </div>
          <button
            type="button"
            onClick={closeCart}
            className="w-9 h-9 rounded-lg flex items-center justify-center text-neutral-600 hover:bg-neutral-100 cursor-pointer"
            aria-label="Cerrar carrito"
          >
            ✕
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {hayStockInsuficiente && (
            <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs leading-relaxed text-amber-900">
              El stock de uno o más productos cambió. Ajustá la cantidad o quitá los productos agotados para continuar.
            </p>
          )}
          {items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <p className="text-neutral-500 text-sm">Todavía no agregaste productos al carrito.</p>
              <button
                type="button"
                onClick={closeCart}
                className="mt-4 px-4 py-2.5 rounded-xl bg-neutral-900 text-white text-sm font-semibold cursor-pointer"
              >
                Ver catálogo
              </button>
            </div>
          ) : (
            items.map((item) => (
              <div
                key={item.key}
                className="flex gap-3.5 p-3 rounded-2xl border border-neutral-200 bg-neutral-50/50"
              >
                <img
                  src={item.producto.imagen_url}
                  alt={item.producto.nombre}
                  className="w-20 h-24 rounded-xl object-cover bg-neutral-200 shrink-0"
                />

                <div className="flex-1 min-w-0 flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-semibold text-sm text-neutral-900 truncate">
                        {item.producto.nombre}
                      </h3>
                      <button
                        type="button"
                        onClick={() => removeItem(item.key)}
                        className="text-xs text-neutral-400 hover:text-red-600 cursor-pointer"
                      >
                        Quitar
                      </button>
                    </div>
                    <p className="text-xs text-neutral-500 mt-0.5">
                      Variante {item.variante.talle} · {item.variante.color}
                    </p>
                    <p className="mt-1 text-xs text-neutral-500">
                      {formatPrice(item.producto.precio)} c/u
                    </p>
                  </div>

                  <div className="flex items-center justify-between mt-3">
                    <div className="inline-flex items-center border border-neutral-300 rounded-lg bg-white">
                      <button
                        type="button"
                        onClick={() => updateQty(item.key, item.cantidad - 1)}
                        className="w-8 h-8 flex items-center justify-center text-neutral-700 hover:bg-neutral-100 cursor-pointer"
                      >
                        −
                      </button>
                      <span className="px-2.5 text-xs font-semibold text-neutral-900">
                        {item.cantidad}
                      </span>
                      <button
                        type="button"
                        disabled={item.cantidad >= item.variante.stock}
                        onClick={() => updateQty(item.key, item.cantidad + 1)}
                        className="w-8 h-8 flex items-center justify-center text-neutral-700 hover:bg-neutral-100 disabled:opacity-40 cursor-pointer"
                      >
                        +
                      </button>
                    </div>

                    <span className="font-bold text-sm text-neutral-900">
                      {formatPrice(item.producto.precio * item.cantidad)}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {items.length > 0 && (
          <div className="space-y-3 border-t border-neutral-200 bg-white p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:p-6">
            <div className="flex items-center justify-between">
              <span className="text-sm text-neutral-600">Total</span>
              <span className="text-xl font-bold text-neutral-900">
                {formatPrice(subtotal)}
              </span>
            </div>

            <button
              type="button"
              disabled={hayStockInsuficiente}
              onClick={() => {
                closeCart();
                onCheckout();
              }}
              className="w-full h-12 rounded-xl bg-neutral-900 text-white text-sm font-semibold hover:bg-neutral-800 active:scale-[0.99] transition disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
            >
              Continuar compra
            </button>
            <button
              type="button"
              onClick={closeCart}
              className="w-full h-10 rounded-xl border border-neutral-300 bg-white text-sm font-semibold text-neutral-800 hover:bg-neutral-50 cursor-pointer"
            >
              Seguir explorando
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}