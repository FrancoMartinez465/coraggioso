const numeroTienda =
  ((import.meta.env.VITE_STORE_WHATSAPP as string | undefined) ?? '').replace(/\D/g, '');

export const whatsappConfigurado = /^\d{10,15}$/.test(numeroTienda);

export function crearLinkWhatsapp(mensaje: string): string | null {
  return whatsappConfigurado
    ? `https://wa.me/${numeroTienda}?text=${encodeURIComponent(mensaje)}`
    : null;
}

/** Arma el link solo si el número se puede interpretar con seguridad como argentino o internacional. */
export function crearLinkWhatsappCliente(telefono: string, mensaje: string): string | null {
  const digitos = telefono.replace(/\D/g, '').replace(/^0+/, '');
  const numero = digitos.length === 10
    ? `549${digitos}`
    : /^54\d{10,11}$/.test(digitos) ? digitos.replace(/^54(?!9)/, '549') : null;
  return numero ? `https://wa.me/${numero}?text=${encodeURIComponent(mensaje)}` : null;
}
