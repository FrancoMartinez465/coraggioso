import { useSyncExternalStore } from 'react';
import { CATEGORIAS_PRODUCTO, type CategoriaProducto } from '../lib/supabase';

const RUTAS = ['catalogo', 'checkout', 'pedidos', 'perfil', 'login', 'admin'] as const;
export type RutaApp = (typeof RUTAS)[number];

export type FiltroCategoria = CategoriaProducto | 'todas' | 'sin_categoria';
const FILTROS: readonly FiltroCategoria[] = [...CATEGORIAS_PRODUCTO, 'sin_categoria'];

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
  if (reemplazar) window.history.replaceState(window.history.state, '', hash);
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

const hashCategoria = (categoria: FiltroCategoria | null) =>
  categoria && categoria !== 'todas' ? `#/categoria/${categoria}` : '#/';

/** Cambia el filtro sin sumar un paso a "atrás". */
export function filtrarCategoria(categoria: FiltroCategoria) {
  ir(hashCategoria(categoria), true);
}

/** Va a los productos de una categoría desde cualquier página. */
export function verCategoria(categoria: CategoriaProducto | null) {
  ir(hashCategoria(categoria));
  // Espera a que el catálogo esté en pantalla y se haya acomodado el desplazamiento.
  window.setTimeout(() => document.getElementById('productos')?.scrollIntoView(), 60);
}

interface Ruta {
  ruta: RutaApp;
  productoId: string | null;
  categoria: FiltroCategoria;
}

/** La ruta vive en el hash: funcionan "atrás", recargar y compartir, sin configurar el servidor. */
export function useRuta(): Ruta {
  const hash = useSyncExternalStore(suscribir, () => window.location.hash);
  const [seccion, id] = hash.replace(/^#\/?/, '').split('/');

  if (seccion === 'producto' && id) {
    try {
      return { ruta: 'catalogo', productoId: decodeURIComponent(id), categoria: 'todas' };
    } catch {
      return { ruta: 'catalogo', productoId: null, categoria: 'todas' };
    }
  }
  return {
    ruta: RUTAS.find((ruta) => ruta === seccion) ?? 'catalogo',
    productoId: null,
    categoria: (seccion === 'categoria' && FILTROS.find((filtro) => filtro === id)) || 'todas',
  };
}
