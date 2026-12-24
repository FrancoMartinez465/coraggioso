/**
 * Achica la foto antes de subirla: las del celular pesan varios MB y harían lento el catálogo.
 * Siempre devuelve un JPG, que se ve en todos los navegadores.
 */
export async function prepararFoto(archivo: File, ladoMaximo: number): Promise<Blob> {
  let imagen: ImageBitmap;
  try {
    imagen = await createImageBitmap(archivo);
  } catch {
    throw new Error('No pudimos leer la foto. Probá con una imagen JPG, PNG o WebP.');
  }

  const escala = Math.min(1, ladoMaximo / Math.max(imagen.width, imagen.height));
  const lienzo = document.createElement('canvas');
  lienzo.width = Math.max(1, Math.round(imagen.width * escala));
  lienzo.height = Math.max(1, Math.round(imagen.height * escala));
  const contexto = lienzo.getContext('2d');
  if (!contexto) throw new Error('No pudimos preparar la foto en este navegador.');
  // El JPG no tiene transparencia: sin fondo blanco, un PNG recortado quedaría en negro.
  contexto.fillStyle = '#fff';
  contexto.fillRect(0, 0, lienzo.width, lienzo.height);
  contexto.imageSmoothingQuality = 'high';
  contexto.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
  imagen.close();

  const foto = await new Promise<Blob | null>((resolver) => lienzo.toBlob(resolver, 'image/jpeg', 0.85));
  if (!foto) throw new Error('No pudimos preparar la foto. Probá con otra imagen.');
  return foto;
}
