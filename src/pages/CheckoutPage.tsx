import { useState, type FormEvent } from 'react';
import { supabase, type MetodoPago, type Perfil, type TipoEntrega } from '../lib/supabase';
import { useCart } from '../context/CartContext';
import { TransferQRBox } from '../components/TransferQRBox';
import { formatPrice } from '../lib/formatPrice';

interface CheckoutPageProps {
  perfil: Perfil | null;
  onSuccess: () => void;
  onBack: () => void;
}

export function CheckoutPage({ perfil, onSuccess, onBack }: CheckoutPageProps) {
  const { items, subtotal, clearCart } = useCart();

  const [nombre, setNombre] = useState(perfil?.nombre ?? '');
  const [telefono, setTelefono] = useState(perfil?.telefono ?? '');
  const [email, setEmail] = useState(perfil?.email ?? '');
  const [tipoEntrega, setTipoEntrega] = useState<TipoEntrega>('retiro');
  const [direccion, setDireccion] = useState(perfil?.direccion ?? '');
  const [metodoPago, setMetodoPago] = useState<MetodoPago>('transferencia');
  const [notas, setNotas] = useState('');

  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pedidoCreadoId, setPedidoCreadoId] = useState<string | null>(null);

  if (pedidoCreadoId) {
    return (
      <section className="max-w-xl mx-auto px-3 sm:px-6 py-10">
        <div className="rounded-2xl border border-neutral-200 bg-white p-6 sm:p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto text-xl font-bold">
            ✓
          </div>
          <h1 className="text-2xl font-bold text-neutral-900">¡Pedido registrado!</h1>
          <p className="text-sm text-neutral-600">
            Código de orden: <span className="font-mono font-semibold">{pedidoCreadoId.slice(0, 8)}</span>
          </p>
          <p className="text-xs text-neutral-500">
            Nos vamos a comunicar por WhatsApp al teléfono que ingresaste para coordinar la entrega y confirmar el pago.
          </p>
          <button
            type="button"
            onClick={onSuccess}
            className="w-full h-11 rounded-xl bg-neutral-900 text-white text-sm font-semibold cursor-pointer"
          >
            Volver a la tienda
          </button>
        </div>
      </section>
    );
  }

  if (items.length === 0) {
    return (
      <section className="max-w-xl mx-auto px-3 sm:px-6 py-12 text-center space-y-4">
        <p className="text-neutral-600 text-sm">No tenés prendas en el carrito para finalizar la compra.</p>
        <button
          type="button"
          onClick={onBack}
          className="px-5 py-2.5 rounded-xl bg-neutral-900 text-white text-sm font-semibold cursor-pointer"
        >
          Ir al catálogo
        </button>
      </section>
    );
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!nombre.trim() || !telefono.trim()) {
      setError('Completá tu nombre y teléfono de contacto.');
      return;
    }
    if (tipoEntrega === 'envio' && !direccion.trim()) {
      setError('Ingresá la dirección para el envío.');
      return;
    }

    setEnviando(true);
    setError(null);

    const { data: pedido, error: errPedido } = await supabase
      .from('pedidos')
      .insert({
        user_id: perfil?.id ?? null,
        cliente_nombre: nombre.trim(),
        cliente_telefono: telefono.trim(),
        cliente_email: email.trim() || null,
        metodo_pago: metodoPago,
        tipo_entrega: tipoEntrega,
        direccion_envio: tipoEntrega === 'envio' ? direccion.trim() : null,
        notas: notas.trim() || null,
        total: subtotal,
      })
      .select('id')
      .single();

    if (errPedido || !pedido) {
      setError('No pudimos registrar tu pedido. Intentá nuevamente.');
      setEnviando(false);
      return;
    }

    const itemsPayload = items.map((item) => ({
      pedido_id: pedido.id,
      producto_id: item.producto.id,
      variante_id: item.variante.id,
      nombre_producto: item.producto.nombre,
      talle: item.variante.talle,
      color: item.variante.color,
      cantidad: item.cantidad,
      precio_unitario: item.producto.precio,
    }));

    const { error: errItems } = await supabase.from('pedido_items').insert(itemsPayload);

    if (errItems) {
      setError('El pedido se creó pero hubo un problema guardando el detalle.');
      setEnviando(false);
      return;
    }

    clearCart();
    setEnviando(false);
    setPedidoCreadoId(pedido.id);
  };

  return (
    <section className="max-w-5xl mx-auto px-3 sm:px-6 py-6 sm:py-10">
      <button
        type="button"
        onClick={onBack}
        className="text-sm text-neutral-600 hover:text-neutral-900 mb-4 cursor-pointer"
      >
        ← Volver al catálogo
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8">
        <form onSubmit={handleSubmit} className="lg:col-span-7 space-y-6 bg-white p-4 sm:p-6 rounded-2xl border border-neutral-200">
          <h1 className="text-xl sm:text-2xl font-bold text-neutral-900">Completar compra</h1>

          <div className="space-y-3">
            <h2 className="text-sm font-semibold text-neutral-800">1. Datos de contacto</h2>
            <input
              type="text"
              required
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="Nombre y apellido *"
              className="w-full h-11 px-3.5 rounded-xl border border-neutral-300 text-sm"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="tel"
                required
                value={telefono}
                onChange={(e) => setTelefono(e.target.value)}
                placeholder="Teléfono / WhatsApp *"
                className="w-full h-11 px-3.5 rounded-xl border border-neutral-300 text-sm"
              />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email (opcional)"
                className="w-full h-11 px-3.5 rounded-xl border border-neutral-300 text-sm"
              />
            </div>
          </div>

          <div className="space-y-3">
            <h2 className="text-sm font-semibold text-neutral-800">2. Entrega</h2>
            <div className="grid grid-cols-2 gap-2.5">
              {(['retiro', 'envio'] as TipoEntrega[]).map((tipo) => (
                <button
                  key={tipo}
                  type="button"
                  onClick={() => setTipoEntrega(tipo)}
                  className={`h-11 rounded-xl border text-sm font-semibold transition cursor-pointer ${
                    tipoEntrega === tipo
                      ? 'border-neutral-900 bg-neutral-900 text-white'
                      : 'border-neutral-300 text-neutral-700 hover:border-neutral-500'
                  }`}
                >
                  {tipo === 'retiro' ? 'Retiro en punto' : 'Envío a domicilio'}
                </button>
              ))}
            </div>

            {tipoEntrega === 'envio' && (
              <input
                type="text"
                required
                value={direccion}
                onChange={(e) => setDireccion(e.target.value)}
                placeholder="Calle, número, barrio / ciudad *"
                className="w-full h-11 px-3.5 rounded-xl border border-neutral-300 text-sm"
              />
            )}
          </div>

          <div className="space-y-3">
            <h2 className="text-sm font-semibold text-neutral-800">3. Método de pago</h2>
            <div className="grid grid-cols-3 gap-2">
              {([
                { id: 'transferencia', label: 'Transferencia' },
                { id: 'efectivo', label: 'Efectivo' },
                { id: 'tarjeta', label: 'Tarjeta' },
              ] as { id: MetodoPago; label: string }[]).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMetodoPago(m.id)}
                  className={`h-11 rounded-xl border text-xs sm:text-sm font-semibold transition cursor-pointer ${
                    metodoPago === m.id
                      ? 'border-neutral-900 bg-neutral-900 text-white'
                      : 'border-neutral-300 text-neutral-700 hover:border-neutral-500'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {metodoPago === 'transferencia' && <TransferQRBox monto={subtotal} />}

            {metodoPago === 'efectivo' && (
              <p className="p-3.5 rounded-xl bg-neutral-50 border border-neutral-200 text-xs text-neutral-600">
                Abonás en efectivo al retirar o recibir tu pedido.
              </p>
            )}

            {metodoPago === 'tarjeta' && (
              <p className="p-3.5 rounded-xl bg-neutral-50 border border-neutral-200 text-xs text-neutral-600">
                No pedimos datos de tu tarjeta acá. Coordinamos el cobro con posnet o link de pago al confirmar tu orden.
              </p>
            )}
          </div>

          <div>
            <textarea
              rows={2}
              value={notas}
              onChange={(e) => setNotas(e.target.value)}
              placeholder="Notas adicionales para el pedido (opcional)"
              className="w-full p-3.5 rounded-xl border border-neutral-300 text-sm"
            />
          </div>

          {error && (
            <p className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={enviando}
            className="w-full h-12 rounded-xl bg-neutral-900 text-white text-sm font-semibold hover:bg-neutral-800 disabled:opacity-50 cursor-pointer"
          >
            {enviando ? 'Confirmando pedido...' : `Confirmar pedido (${formatPrice(subtotal)})`}
          </button>
        </form>

        <aside className="lg:col-span-5">
          <div className="bg-white p-4 sm:p-6 rounded-2xl border border-neutral-200 space-y-4 sticky top-20">
            <h2 className="text-base font-bold text-neutral-900">Resumen del pedido</h2>
            <div className="divide-y divide-neutral-100">
              {items.map((item) => (
                <div key={item.key} className="py-3 flex justify-between gap-3 text-sm">
                  <div>
                    <p className="font-medium text-neutral-900">
                      {item.producto.nombre} <span className="text-neutral-500">×{item.cantidad}</span>
                    </p>
                    <p className="text-xs text-neutral-500">
                      Talle {item.variante.talle} · {item.variante.color}
                    </p>
                  </div>
                  <span className="font-semibold text-neutral-900 shrink-0">
                    {formatPrice(item.producto.precio * item.cantidad)}
                  </span>
                </div>
              ))}
            </div>
            <div className="pt-3 border-t border-neutral-200 flex items-center justify-between">
              <span className="font-medium text-neutral-700">Total a pagar</span>
              <span className="text-xl font-bold text-neutral-900">
                {formatPrice(subtotal)}
              </span>
            </div>
          </div>
        </aside>
      </div>
    </section>
  );
}