import { useEffect, useState } from 'react';
import { supabase, type Perfil } from '../lib/supabase';
import { formatPrice } from '../lib/formatPrice';

interface PedidoHistorial {
  id: string;
  metodo_pago: string;
  tipo_entrega: string;
  direccion_envio: string | null;
  total: number;
  estado: string;
  created_at: string;
  transferencia_informada_at: string | null;
  pedido_items: {
    id: string;
    nombre_producto: string;
    talle: string;
    color: string;
    cantidad: number;
    precio_unitario: number;
  }[];
}

export function OrdersHistoryPage({ perfil }: { perfil: Perfil }) {
  const [pedidos, setPedidos] = useState<PedidoHistorial[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let activo = true;

    async function cargar() {
      setCargando(true);
      setError(null);
      const { data, error: errorCarga } = await supabase
        .from('pedidos')
        .select('id, metodo_pago, tipo_entrega, direccion_envio, total, estado, created_at, transferencia_informada_at, pedido_items(id, nombre_producto, talle, color, cantidad, precio_unitario)')
        .eq('user_id', perfil.id)
        .order('created_at', { ascending: false });

      if (!activo) return;
      if (errorCarga) {
        setError('No pudimos cargar tus pedidos. Revisá tu conexión e intentá nuevamente.');
      } else {
        setPedidos((data as PedidoHistorial[]) ?? []);
      }
      setCargando(false);
    }

    void cargar();
    return () => {
      activo = false;
    };
  }, [perfil.id]);

  const estadoVisual: Record<string, { etiqueta: string; estilo: string }> = {
    pendiente: { etiqueta: 'Pendiente', estilo: 'bg-amber-100 text-amber-900' },
    pagado: { etiqueta: 'Pagado', estilo: 'bg-sky-100 text-sky-900' },
    preparando: { etiqueta: 'Preparando', estilo: 'bg-violet-100 text-violet-900' },
    entregado: { etiqueta: 'Entregado', estilo: 'bg-emerald-100 text-emerald-900' },
    cancelado: { etiqueta: 'Cancelado', estilo: 'bg-neutral-200 text-neutral-700' },
  };

  return (
    <section className="max-w-4xl mx-auto px-3 sm:px-6 py-6 sm:py-10 space-y-6">
      <div className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-7">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-neutral-500">Tu cuenta</p>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-neutral-900">Mis pedidos</h1>
            <p className="mt-1 text-sm text-neutral-500">Consultá el estado y los detalles de tus compras.</p>
          </div>
          {!cargando && !error && pedidos.length > 0 && (
            <span className="rounded-full bg-neutral-100 px-3 py-1.5 text-xs font-semibold text-neutral-700">
              {pedidos.length} {pedidos.length === 1 ? 'pedido' : 'pedidos'}
            </span>
          )}
        </div>
      </div>

      {cargando ? (
        <div role="status" className="space-y-3">
          {[1, 2].map((n) => (
            <div key={n} className="h-36 animate-pulse rounded-2xl border border-neutral-200 bg-white" />
          ))}
          <span className="sr-only">Cargando pedidos...</span>
        </div>
      ) : error ? (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">
          {error}
        </div>
      ) : pedidos.length === 0 ? (
        <div className="rounded-2xl border border-neutral-200 bg-white px-6 py-12 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-neutral-100 text-lg text-neutral-600" aria-hidden="true">
            0
          </div>
          <h2 className="mt-4 font-semibold text-neutral-900">Todavía no hay pedidos</h2>
          <p className="mt-1 text-sm text-neutral-500">Cuando hagas una compra, vas a poder seguirla desde acá.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {pedidos.map((p) => {
            const estado = estadoVisual[p.estado] ?? {
              etiqueta: p.estado,
              estilo: 'bg-neutral-100 text-neutral-700',
            };
            return (
            <article key={p.id} className="overflow-hidden rounded-2xl border border-neutral-200 bg-white">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-neutral-100 p-4 sm:p-5">
                <div className="space-y-1">
                  <p className="font-mono text-sm font-semibold text-neutral-900">Pedido #{p.id.slice(0, 8)}</p>
                  <p className="text-xs text-neutral-500">
                    {new Date(p.created_at).toLocaleString('es-AR', { dateStyle: 'medium', timeStyle: 'short' })}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`rounded-full px-3 py-1.5 text-xs font-semibold ${estado.estilo}`}>
                    {p.estado === 'pendiente' && p.metodo_pago === 'transferencia'
                      ? p.transferencia_informada_at
                        ? 'Aviso enviado · pendiente'
                        : 'Pendiente de pago'
                      : estado.etiqueta}
                  </span>
                  <span className="text-lg font-bold text-neutral-950">{formatPrice(Number(p.total))}</span>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 px-4 pt-4 sm:px-5">
                <span className="rounded-lg bg-neutral-100 px-2.5 py-1.5 text-xs text-neutral-700">
                  Pago: <strong className="capitalize">{p.metodo_pago}</strong>
                </span>
                <span className="rounded-lg bg-neutral-100 px-2.5 py-1.5 text-xs text-neutral-700">
                  Entrega: <strong className="capitalize">{p.tipo_entrega}</strong>
                </span>
              </div>

              {p.metodo_pago === 'transferencia' && p.estado === 'pendiente' && p.transferencia_informada_at && (
                <p className="mx-4 mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs leading-relaxed text-amber-900 sm:mx-5">
                  Avisaste que transferiste el {new Date(p.transferencia_informada_at).toLocaleString('es-AR')}. La tienda todavía debe verificar la acreditación en Bancor.
                </p>
              )}

              {p.tipo_entrega === 'envio' && p.direccion_envio && (
                <p className="mx-4 mt-3 text-xs text-neutral-600 sm:mx-5">
                  <span className="font-semibold text-neutral-800">Dirección:</span> {p.direccion_envio}
                </p>
              )}

              <ul className="mx-4 mb-4 mt-3 divide-y divide-neutral-100 rounded-xl border border-neutral-100 bg-neutral-50 px-3 sm:mx-5">
                {p.pedido_items.map((it) => (
                  <li key={it.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-neutral-900">{it.nombre_producto}</p>
                      <p className="mt-0.5 text-xs text-neutral-500">
                        Variante {it.talle} · {it.color} · Cantidad {it.cantidad}
                      </p>
                    </div>
                    <span className="shrink-0 font-semibold text-neutral-800">
                      {formatPrice(it.precio_unitario * it.cantidad)}
                    </span>
                  </li>
                ))}
              </ul>
            </article>
            );
          })}
        </div>
      )}
    </section>
  );
}