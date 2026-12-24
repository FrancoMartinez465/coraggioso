// Estos valores tienen que coincidir con los de la base (migración 20261224063000_order_rules.sql).
export const MAX_UNIDADES_PEDIDO = 10;
export const HORAS_PARA_TRANSFERIR = 48;

/** Momento en que un pedido por transferencia sin aviso de pago se cancela solo. */
export function vencimientoTransferencia(creado: string | number): number {
  return new Date(creado).getTime() + HORAS_PARA_TRANSFERIR * 60 * 60 * 1000;
}
