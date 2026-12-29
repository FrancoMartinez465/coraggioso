import { useEffect, useState } from 'react';
import { supabase, type EstadoPedido, type Perfil } from '../lib/supabase';
import { formatPrice } from '../lib/formatPrice';
import {
  describirVariante,
  estadoPedidoVisual,
  etiquetaPedido,
  formatFecha,
  referenciaPedido,
} from '../lib/pedidos';
import { vencimientoTransferencia } from '../lib/reglasPedido';
import { crearLinkWhatsapp } from '../lib/whatsapp';
import { navegar } from '../hooks/useRuta';
import { CabeceraCuenta } from '../components/CabeceraCuenta';
import { PagoTransferencia } from '../components/PagoTransferencia';

/** Recorrido de un pedido, para mostrar cuánto avanzó. */
const etapas: EstadoPedido[] = ['pendiente', 'pagado', 'preparando', 'entregado'];

interface PedidoHistorial {
  id: string;
  metodo_pago: string;
  tipo_entrega: string;
  direccion_envio: string | null;
  total: number;
  estado: EstadoPedido;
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
  const [ahora] = useState(() => Date.now());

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

  const marcarInformada = (id: string) => {
    setPedidos((actuales) =>
      actuales.map((p) =>
        p.id === id ? { ...p, transferencia_informada_at: new Date().toISOString() } : p
      )
    );
  };

  return (
    <section className="mx-auto max-w-3xl px-3 pb-12 pt-6 sm:px-6 sm:pb-24 sm:pt-12">
      <CabeceraCuenta titulo="Mis pedidos" actual="pedidos" perfil={perfil} />

      <div className="space-y-3 sm:space-y-4">
        {cargando ? (
          <div role="status" className="space-y-3 sm:space-y-4">
            {[1, 2].map((n) => (
              <div key={n} className="panel h-44 animate-pulse" />
            ))}
            <span className="sr-only">Cargando pedidos...</span>
          </div>
        ) : error ? (
          <p role="alert" className="aviso aviso-error">{error}</p>
        ) : pedidos.length === 0 ? (
          <div className="panel px-6 py-14 text-center">
            <h2 className="titulo text-xl">Todavía no hay pedidos</h2>
            <p className="mt-1 text-neutral-600">Cuando hagas una compra, vas a poder seguirla desde acá.</p>
            <button type="button" onClick={() => navegar('catalogo')} className="btn btn-primario mt-6 w-full max-w-72">
              Ver la colección
            </button>
          </div>
        ) : (
          pedidos.map((p) => {
            const estado = estadoPedidoVisual[p.estado];
            const esperaTransferencia = p.metodo_pago === 'transferencia' && p.estado === 'pendiente';
            return (
              <article key={p.id} className="panel p-4 sm:p-8">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="titulo text-lg">Pedido {referenciaPedido(p.id)}</h2>
                    <p className="mt-0.5 text-sm text-neutral-600">{formatFecha(p.created_at)}</p>
                  </div>
                  <span className={`insignia shrink-0 ${estado?.estilo ?? ''}`}>
                    {esperaTransferencia
                      ? p.transferencia_informada_at ? 'Verificando pago' : 'Pendiente de pago'
                      : estado?.etiqueta ?? p.estado}
                  </span>
                </div>

                {p.estado !== 'cancelado' && (
                  <div aria-hidden="true" className="mt-4 grid grid-cols-4 gap-1.5">
                    {etapas.map((etapa, indice) => (
                      <span key={etapa} className={`h-1 rounded-full ${indice <= etapas.indexOf(p.estado) ? 'bg-neutral-950' : 'bg-neutral-200'}`} />
                    ))}
                  </div>
                )}

                <ul className="mt-4 divide-y divide-neutral-200 border-b border-neutral-200">
                  {p.pedido_items.map((it) => (
                    <li key={it.id} className="flex items-start justify-between gap-3 py-3 text-sm">
                      <div className="min-w-0">
                        <p className="nombre font-medium">{it.nombre_producto}</p>
                        <p className="text-neutral-600">{describirVariante(it)} · ×{it.cantidad}</p>
                      </div>
                      <span className="shrink-0 tabular-nums">{formatPrice(it.precio_unitario * it.cantidad)}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-4 flex items-end justify-between gap-4">
                  <p className="text-sm leading-relaxed text-neutral-600">
                    {etiquetaPedido(p.metodo_pago)}
                    <br />
                    {etiquetaPedido(p.tipo_entrega)}
                    {p.tipo_entrega === 'envio' && p.direccion_envio ? `: ${p.direccion_envio}` : ''}
                  </p>
                  <p className="shrink-0 text-xl font-semibold tabular-nums">{formatPrice(Number(p.total))}</p>
                </div>

                {esperaTransferencia && (p.transferencia_informada_at ? (
                  <p className="aviso aviso-atencion mt-4">
                    Avisaste que transferiste el {formatFecha(p.transferencia_informada_at)}. La tienda todavía debe verificar la acreditación.
                  </p>
                ) : (
                  <>
                    {vencimientoTransferencia(p.created_at) > ahora && (
                      <p className="aviso aviso-atencion mt-4">
                        Tenés hasta el <strong>{formatFecha(vencimientoTransferencia(p.created_at))}</strong> para transferir y avisarnos. Después, el pedido se cancela solo.
                      </p>
                    )}
                    <details className="mt-4">
                      <summary className="btn btn-secundario w-full list-none [&::-webkit-details-marker]:hidden">
                        Ver datos para transferir
                      </summary>
                      <div className="mt-4">
                        <PagoTransferencia
                          pedidoId={p.id}
                          monto={Number(p.total)}
                          whatsappUrl={crearLinkWhatsapp(
                            `Hola, soy ${perfil.nombre ?? perfil.email}. Te envío el comprobante del pedido ${referenciaPedido(p.id)} por ${formatPrice(Number(p.total))}.`
                          )}
                          onInformada={() => marcarInformada(p.id)}
                        />
                      </div>
                    </details>
                  </>
                ))}
              </article>
            );
          })
        )}
      </div>
    </section>
  );
}
