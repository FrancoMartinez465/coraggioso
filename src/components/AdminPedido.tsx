import type { EstadoPedido } from '../lib/supabase';
import { formatPrice } from '../lib/formatPrice';
import {
  describirVariante,
  estadoPedidoVisual,
  etiquetaPedido,
  formatFecha,
  referenciaPedido,
} from '../lib/pedidos';
import { vencimientoTransferencia } from '../lib/reglasPedido';
import { crearLinkWhatsappCliente } from '../lib/whatsapp';
import { IconoWhatsapp, IconoTelefono } from './Iconos';

export interface PedidoAdmin {
  id: string;
  cliente_nombre: string;
  cliente_telefono: string;
  metodo_pago: string;
  tipo_entrega: string;
  direccion_envio: string | null;
  notas: string | null;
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
  }[];
}

const DIA_MS = 24 * 60 * 60 * 1000;

function avisoTransferencia(pedido: PedidoAdmin, ahora: number): string {
  if (pedido.transferencia_informada_at) {
    return `Transferencia informada el ${formatFecha(pedido.transferencia_informada_at)}. Verificá el monto, la fecha y la referencia en Bancor antes de marcar como pagado.`;
  }
  const vence = vencimientoTransferencia(pedido.created_at);
  if (vence > ahora) {
    return `El cliente todavía no avisó que transfirió. Si no avisa, se cancela solo el ${formatFecha(vence)} y el stock vuelve a la venta. Si ves el dinero en Bancor, marcalo como pagado.`;
  }
  const dias = Math.floor((ahora - new Date(pedido.created_at).getTime()) / DIA_MS);
  if (dias >= 2) {
    return `Hace ${dias} días que espera la transferencia y sus unidades siguen reservadas. Consultale al cliente o cancelá el pedido para liberar el stock.`;
  }
  return 'El cliente todavía no avisó que transfirió. Verificá en Bancor que el dinero esté acreditado antes de marcar como pagado.';
}

interface AdminPedidoProps {
  pedido: PedidoAdmin;
  ahora: number;
  guardando: boolean;
  onCambiarEstado: (estado: EstadoPedido) => void;
}

export function AdminPedido({ pedido: p, ahora, guardando, onCambiarEstado }: AdminPedidoProps) {
  const estado = estadoPedidoVisual[p.estado];
  const linkWhatsapp = crearLinkWhatsappCliente(
    p.cliente_telefono,
    `Hola ${p.cliente_nombre}, te escribimos de Coraggioso por tu pedido ${referenciaPedido(p.id)}.`
  );

  return (
    <article className="panel p-4 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="titulo break-words text-lg">{p.cliente_nombre}</h2>
          <p className="text-sm text-neutral-600">
            {referenciaPedido(p.id)} · {formatFecha(p.created_at)}
          </p>
          <p className="text-sm text-neutral-600">{p.cliente_telefono}</p>
        </div>
        <div className="shrink-0 text-right">
          <span className={`insignia ${estado.estilo}`}>
            {estado.etiqueta}
          </span>
          <p className="mt-2 text-lg font-semibold tabular-nums">{formatPrice(Number(p.total))}</p>
        </div>
      </div>

      <div className={`mt-4 grid gap-3 ${linkWhatsapp ? 'grid-cols-2' : ''}`}>
        <a href={`tel:${p.cliente_telefono.replace(/[^\d+]/g, '')}`} className="btn btn-suave px-2">
          <IconoTelefono /> Llamar
        </a>
        {linkWhatsapp && (
          <a href={linkWhatsapp} target="_blank" rel="noopener noreferrer" className="btn btn-suave px-2">
            <IconoWhatsapp /> WhatsApp
          </a>
        )}
      </div>

      {p.metodo_pago === 'transferencia' && p.estado === 'pendiente' && (
        <p className="aviso aviso-atencion mt-4">{avisoTransferencia(p, ahora)}</p>
      )}

      <ul className="mt-4 divide-y divide-neutral-200 border-y border-neutral-200">
        {p.pedido_items.map((it) => (
          <li key={it.id} className="flex items-center justify-between gap-3 py-3 text-sm">
            <p>
              <span className="nombre font-medium">{it.nombre_producto}</span>{' '}
              <span className="text-neutral-600">{describirVariante(it)}</span>
            </p>
            <span className="shrink-0 font-semibold tabular-nums">×{it.cantidad}</span>
          </li>
        ))}
      </ul>

      <div className="mt-4 grid gap-4 sm:grid-cols-2 sm:items-end sm:gap-3">
        <div className="text-sm leading-relaxed text-neutral-700">
          <p>{etiquetaPedido(p.metodo_pago)}</p>
          <p>{etiquetaPedido(p.tipo_entrega)}{p.direccion_envio ? `: ${p.direccion_envio}` : ''}</p>
          {p.notas && <p className="break-words">Nota: {p.notas}</p>}
        </div>
        <label>
          <span className="etiqueta">Cambiar estado</span>
          <select
            value={p.estado}
            disabled={guardando}
            onChange={(e) => onCambiarEstado(e.target.value as EstadoPedido)}
            className="campo"
          >
            {(Object.keys(estadoPedidoVisual) as EstadoPedido[]).map((id) => (
              <option key={id} value={id}>{estadoPedidoVisual[id].etiqueta}</option>
            ))}
          </select>
        </label>
      </div>
    </article>
  );
}
