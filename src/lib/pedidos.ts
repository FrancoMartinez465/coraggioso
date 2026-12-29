import { supabase, type EstadoPedido } from './supabase';

export const estadoPedidoVisual: Record<EstadoPedido, { etiqueta: string; estilo: string }> = {
  pendiente: { etiqueta: 'Pendiente', estilo: 'border-neutral-400 bg-white text-neutral-950' },
  pagado: { etiqueta: 'Pagado', estilo: 'border-neutral-200 bg-neutral-200 text-neutral-950' },
  preparando: { etiqueta: 'Preparando', estilo: 'border-neutral-600 bg-neutral-600 text-white' },
  entregado: { etiqueta: 'Entregado', estilo: 'bg-neutral-950 text-white' },
  cancelado: { etiqueta: 'Cancelado', estilo: 'border-neutral-300 bg-white text-neutral-500 line-through' },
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

export function formatFecha(fecha: string | number): string {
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
