import { vencimientoTransferencia } from './reglasPedido';
import type { MetodoPago } from './supabase';

export interface PedidoReciente {
  id: string;
  total: number;
  metodoPago: MetodoPago;
  whatsappUrl: string | null;
  transferenciaInformada: boolean;
  creado: number;
}

// Se guarda solo en esta pestaña: si el celular la recarga mientras el cliente está en la app
// del banco, al volver sigue viendo los datos para transferir.
const CLAVE = 'coraggioso_pedido_reciente';

export function leerPedidoReciente(): PedidoReciente | null {
  try {
    const valor: unknown = JSON.parse(sessionStorage.getItem(CLAVE) ?? 'null');
    if (
      typeof valor === 'object' && valor !== null
      && 'id' in valor && typeof valor.id === 'string'
      && 'total' in valor && typeof valor.total === 'number'
      && 'metodoPago' in valor
      && 'creado' in valor && typeof valor.creado === 'number'
    ) {
      const pedido = valor as PedidoReciente;
      const vencido = pedido.metodoPago === 'transferencia'
        && !pedido.transferenciaInformada
        && vencimientoTransferencia(pedido.creado) <= Date.now();
      // Ya cancelado: mostrar los datos bancarios haría transferir por un pedido que no existe más.
      return vencido ? null : pedido;
    }
  } catch {
    // Dato ilegible o almacenamiento bloqueado: se sigue sin pedido reciente.
  }
  return null;
}

export function guardarPedidoReciente(pedido: PedidoReciente | null) {
  try {
    if (pedido) sessionStorage.setItem(CLAVE, JSON.stringify(pedido));
    else sessionStorage.removeItem(CLAVE);
  } catch {
    // Sin almacenamiento, el pedido se sigue mostrando mientras no se recargue la página.
  }
}
