import { useSyncExternalStore } from 'react';

const RUTAS = ['catalogo', 'checkout', 'pedidos', 'perfil', 'login', 'admin'] as const;
export type RutaApp = (typeof RUTAS)[number];

const EVENTO = 'coraggioso:ruta';

function suscribir(avisar: () => void) {
  window.addEventListener('popstate', avisar);
  window.addEventListener('hashchange', avisar);
  window.addEventListener(EVENTO, avisar);
  return () => {
    window.removeEventListener('popstate', avisar);
    window.removeEventListener('hashchange', avisar);
    window.removeEventListener(EVENTO, avisar);
  };
}

function ir(hash: string, reemplazar = false) {
  if (window.location.hash === hash) return;
  if (reemplazar) window.history.replaceState(null, '', hash);
  else window.history.pushState({ interna: true }, '', hash);
  window.dispatchEvent(new Event(EVENTO));
}

export function navegar(ruta: RutaApp) {
  ir(ruta === 'catalogo' ? '#/' : `#/${ruta}`);
}

export function abrirProducto(id: string) {
  ir(`#/producto/${encodeURIComponent(id)}`);
}

export function cerrarProducto() {
  // Si se llegó desde el catálogo se vuelve atrás; con un link directo no hay a dónde volver.
  if ((window.history.state as { interna?: boolean } | null)?.interna) window.history.back();
  else ir('#/', true);
}

/** La ruta vive en el hash: funcionan "atrás", recargar y compartir, sin configurar el servidor. */
export function useRuta(): { ruta: RutaApp; productoId: string | null } {
  const hash = useSyncExternalStore(suscribir, () => window.location.hash);
  const [seccion, id] = hash.replace(/^#\/?/, '').split('/');

  if (seccion === 'producto' && id) {
    try {
      return { ruta: 'catalogo', productoId: decodeURIComponent(id) };
    } catch {
      return { ruta: 'catalogo', productoId: null };
    }
  }
  return { ruta: RUTAS.find((ruta) => ruta === seccion) ?? 'catalogo', productoId: null };
}
