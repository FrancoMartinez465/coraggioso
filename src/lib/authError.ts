export function mensajeDeErrorAuth(mensaje: string): string {
  const normalizado = mensaje.toLowerCase();
  if (
    normalizado.includes('email rate limit exceeded') ||
    normalizado.includes('over_email_send_rate_limit') ||
    normalizado.includes('too many requests') ||
    normalizado.includes('429')
  ) {
    return 'Supabase limitó temporalmente el envío de correos. Esperá un rato antes de volver a intentarlo.';
  }
  return mensaje;
}
