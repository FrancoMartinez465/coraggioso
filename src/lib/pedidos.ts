import { supabase, type EstadoPedido } from './supabase';

export const estadoPedidoVisual: Record<EstadoPedido, { etiqueta: string; estilo: string }> = {
  pendiente: { etiqueta: 'Pendiente', estilo: 'bg-amber-100 text-amber-900' },
  pagado: { etiqueta: 'Pagado', estilo: 'bg-sky-100 text-sky-900' },
  preparando: { etiqueta: 'Preparando', estilo: 'bg-violet-100 text-violet-900' },
  entregado: { etiqueta: 'Entregado', estilo: 'bg-emerald-100 text-emerald-900' },
  cancelado: { etiqueta: 'Cancelado', estilo: 'bg-neutral-200 text-neutral-700' },
};

const etiquetas: Record<string, string> = {
  efectivo: 'Efectivo',
  transferencia: 'Transferencia',
  tarjeta: 'Tarjeta',
  envio: 'Envío a domicilio',
  retiro: 'Retiro en punto',
};

export function etiquetaPedido(valor: string): string {
  return etiquetas[valor] ?? valor;
}

export function referenciaPedido(id: string): string {
  return `#${id.slice(0, 8)}`;
}

export function formatFecha(fecha: string): string {
  return new Date(fecha).toLocaleString('es-AR', {
    dateStyle: 'medium',
    timeStyle: 'short',
    hourCycle: 'h23',
  });
}

/** Los productos sin variantes se guardan como "ÚNICO": ese dato no le sirve a quien compra. */
export function describirVariante({ talle, color }: { talle: string; color: string }): string {
  return esTalleUnico(talle) ? color : `${talle} · ${color}`;
}

export function esTalleUnico(talle: string): boolean {
  return ['ÚNICO', 'UNICO'].includes(talle.trim().toUpperCase());
}

/** Registra que el cliente dice haber transferido. No confirma el pago. */
export async function registrarAvisoTransferencia(pedidoId: string): Promise<boolean> {
  try {
    const { data, error } = await supabase.functions.invoke('report-bank-transfer', {
      body: { orderId: pedidoId },
    });
    if (error) console.error('No se pudo registrar el aviso de transferencia.', error);
    return !error && data?.reportado === true;
  } catch (error) {
    console.error('Falló la solicitud para registrar el aviso de transferencia.', error);
    return false;
  }
}
