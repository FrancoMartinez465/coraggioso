const formatter = new Intl.NumberFormat('es-AR', {
  maximumFractionDigits: 2,
});

export function formatPrice(amount: number): string {
  return `ARS ${formatter.format(amount)}`;
}
