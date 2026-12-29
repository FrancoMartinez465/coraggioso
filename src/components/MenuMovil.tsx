import type { ReactNode } from 'react';
import { CATEGORIAS_PRODUCTO, type Perfil } from '../lib/supabase';
import { navegar, verCategoria } from '../hooks/useRuta';
import { Dialogo } from './Dialogo';
import { IconoAjustes, IconoBolsa, IconoCerrar, IconoCuenta, IconoFlecha, IconoSalir } from './Iconos';

interface MenuMovilProps {
  perfil: Perfil | null;
  onClose: () => void;
  onLogout: () => void;
}

export function MenuMovil({ perfil, onClose, onLogout }: MenuMovilProps) {
  const elegir = (accion: () => void) => () => {
    onClose();
    accion();
  };

  const categoria = (texto: string, accion: () => void) => (
    <li key={texto}>
      <button type="button" onClick={elegir(accion)} className="titulo flex min-h-14 w-full items-center justify-between text-left text-2xl">
        {texto}
        <IconoFlecha className="h-5 w-5 -rotate-90 text-neutral-500" />
      </button>
    </li>
  );

  const cuenta = (icono: ReactNode, texto: string, accion: () => void) => (
    <li>
      <button type="button" onClick={elegir(accion)} className="flex min-h-12 w-full items-center gap-3 text-left">
        {icono}
        {texto}
      </button>
    </li>
  );

  return (
    <Dialogo
      tituloId="menu-titulo"
      onClose={onClose}
      className="entra-abajo m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-y-auto overscroll-contain rounded-t-3xl bg-white"
    >
      <div className="px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-4">
        <div className="flex items-center justify-between">
          <h2 id="menu-titulo" className="text-sm text-neutral-600">Menú</h2>
          <button type="button" onClick={onClose} aria-label="Cerrar menú" className="btn-icono -mr-2">
            <IconoCerrar className="h-6 w-6" />
          </button>
        </div>
        <ul className="mt-1">
          {categoria('Toda la colección', () => verCategoria(null))}
          {CATEGORIAS_PRODUCTO.map((opcion) => categoria(opcion, () => verCategoria(opcion)))}
        </ul>
        <ul className="mt-4 border-t border-neutral-200 pt-3">
          {perfil ? (
            <>
              {cuenta(<IconoBolsa />, 'Mis pedidos', () => navegar('pedidos'))}
              {cuenta(<IconoCuenta />, 'Mi perfil', () => navegar('perfil'))}
              {perfil.rol === 'admin' && cuenta(<IconoAjustes />, 'Administración', () => navegar('admin'))}
              {cuenta(<IconoSalir />, 'Cerrar sesión', onLogout)}
            </>
          ) : cuenta(<IconoCuenta />, 'Ingresar o crear cuenta', () => navegar('login'))}
        </ul>
      </div>
    </Dialogo>
  );
}
