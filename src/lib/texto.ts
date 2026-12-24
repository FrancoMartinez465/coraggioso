/** Ignora mayúsculas y tildes, para que "cordon" encuentre "Cordón". */
export const normalizarTexto = (texto: string) =>
  texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();
