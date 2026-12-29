import type { ReactNode } from 'react';
import type { Perfil } from '../lib/supabase';
import { useCart } from '../context/CartContext';
import type { RutaApp } from '../hooks/useRuta';
import { IconoBolsa, IconoCuenta, IconoInicio, IconoMenu } from './Iconos';

interface BarraMovilProps {
  rutaActual: RutaApp;
  perfil: Perfil | null;
  onNavigate: (ruta: RutaApp) => void;
  onInicio: () => void;
  onMenu: () => void;
}

/** Navegación principal del celular: siempre a mano, abajo de la pantalla. */
export function BarraMovil({ rutaActual, perfil, onNavigate, onInicio, onMenu }: BarraMovilProps) {
  const { totalItems, openCart } = useCart();

  const item = (texto: string, icono: ReactNode, accion: () => void, activo = false, etiqueta?: string) => (
    <button
      type="button"
      onClick={accion}
      aria-label={etiqueta}
      aria-current={activo ? 'page' : undefined}
      className="flex h-16 flex-col items-center justify-center gap-1 text-xs text-neutral-600 focus-visible:-outline-offset-2 aria-[current=page]:font-semibold aria-[current=page]:text-neutral-950"
    >
      <span className="relative">{icono}</span>
      {texto}
    </button>
  );

  return (
    <nav
      aria-label="Principal"
      className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-neutral-200 bg-white pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      {item('Inicio', <IconoInicio className="h-6 w-6" />, onInicio, rutaActual === 'catalogo')}
      {item('Menú', <IconoMenu className="h-6 w-6" />, onMenu, false, 'Abrir menú')}
      {item(
        'Carrito',
        <>
          <IconoBolsa className="h-6 w-6" />
          {totalItems > 0 && (
            <span className="absolute -right-2.5 -top-1.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-neutral-950 px-1 text-xs font-semibold tabular-nums text-white">
              {totalItems}
            </span>
          )}
        </>,
        openCart,
        false,
        `Abrir carrito (${totalItems} ${totalItems === 1 ? 'producto' : 'productos'})`
      )}
      {item(
        perfil ? 'Cuenta' : 'Ingresar',
        perfil?.avatar_url
          ? <img src={perfil.avatar_url} alt="" className="h-6 w-6 rounded-full object-cover" />
          : <IconoCuenta className="h-6 w-6" />,
        () => onNavigate(perfil ? 'pedidos' : 'login'),
        ['login', 'pedidos', 'perfil', 'admin'].includes(rutaActual)
      )}
    </nav>
  );
}
