const numeroTienda =
  ((import.meta.env.VITE_STORE_WHATSAPP as string | undefined) ?? '').replace(/\D/g, '');

export const whatsappConfigurado = /^\d{10,15}$/.test(numeroTienda);

export function crearLinkWhatsapp(mensaje: string): string | null {
  return whatsappConfigurado
    ? `https://wa.me/${numeroTienda}?text=${encodeURIComponent(mensaje)}`
    : null;
}
