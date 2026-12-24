const entero = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 0 });
const conCentavos = new Intl.NumberFormat('es-AR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatPrice(amount: number): string {
  return `$\u00a0${(Number.isInteger(amount) ? entero : conCentavos).format(amount)}`;
}
