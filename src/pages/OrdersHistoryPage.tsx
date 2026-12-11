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

  useEffect(() => {
    async function cargar() {
      const { data } = await supabase
        .from('pedidos')
        .select('id, metodo_pago, tipo_entrega, direccion_envio, total, estado, created_at, pedido_items(id, nombre_producto, talle, color, cantidad, precio_unitario)')
        .eq('user_id', perfil.id)
        .order('created_at', { ascending: false });

      setPedidos((data as PedidoHistorial[]) ?? []);
      setCargando(false);
    }
    cargar();
  }, [perfil.id]);

  return (
    <section className="max-w-4xl mx-auto px-3 sm:px-6 py-6 sm:py-10 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-neutral-900">Mis pedidos</h1>
        <p className="text-sm text-neutral-500">Historial de compras realizadas con tu cuenta.</p>
      </div>

      {cargando ? (
        <p className="text-sm text-neutral-500">Cargando pedidos...</p>
      ) : pedidos.length === 0 ? (
        <div className="p-8 rounded-2xl border border-neutral-200 bg-white text-center text-sm text-neutral-500">
          Todavía no registraste pedidos con esta cuenta.
        </div>
      ) : (
        <div className="space-y-4">
          {pedidos.map((p) => (
            <article key={p.id} className="rounded-2xl border border-neutral-200 bg-white p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 pb-3">
                <div>
                  <span className="text-xs font-mono text-neutral-500">#{p.id.slice(0, 8)}</span>
                  <p className="text-xs text-neutral-500">
                    {new Date(p.created_at).toLocaleDateString('es-AR')} · Pago: <strong className="capitalize">{p.metodo_pago}</strong> · <span className="capitalize">{p.tipo_entrega}</span>
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-neutral-100 text-neutral-800 capitalize">
                    {p.estado}
                  </span>
                  <span className="font-bold text-neutral-900">
                    {formatPrice(Number(p.total))}
                  </span>
                </div>
              </div>

              <ul className="space-y-1.5 text-sm">
                {p.pedido_items.map((it) => (
                  <li key={it.id} className="flex justify-between text-neutral-700">
                    <span>
                      {it.nombre_producto} ({it.talle} · {it.color}) ×{it.cantidad}
                    </span>
                    <span className="font-medium">
                      {formatPrice(it.precio_unitario * it.cantidad)}
                    </span>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}