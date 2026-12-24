import type { MetodoPago } from './supabase';

export interface PedidoReciente {
  id: string;
  total: number;
  metodoPago: MetodoPago;
  whatsappUrl: string | null;
  transferenciaInformada: boolean;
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
    ) {
      return valor as PedidoReciente;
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
