import { Fragment, type ReactNode } from 'react';
import { CATEGORIAS_PRODUCTO, type Perfil } from '../lib/supabase';
import { navegar, verCategoria } from '../hooks/useRuta';
import { Dialogo } from './Dialogo';
import { IconoCerrar } from './Iconos';
import { Logotipo } from './Logo';

interface MenuMovilProps {
  perfil: Perfil | null;
  onClose: () => void;
  onLogout: () => void;
}

export function MenuMovil({ perfil, onClose, onLogout }: MenuMovilProps) {
  const item = (texto: ReactNode, accion: () => void, grande = false) => (
    <li className="border-b border-white/15">
      <button
        type="button"
        onClick={() => {
          onClose();
          accion();
        }}
        className={`w-full text-center focus-visible:outline-white ${grande ? 'titulo min-h-16 text-2xl' : 'min-h-14'}`}
      >
        {texto}
      </button>
    </li>
  );

  return (
    <Dialogo
      tituloId="menu-titulo"
      onClose={onClose}
      className="entra-izquierda m-0 h-dvh max-h-none w-full max-w-none bg-neutral-950 text-white sm:max-w-md"
    >
      <div className="flex min-h-full flex-col px-5 pb-[calc(2rem+env(safe-area-inset-bottom))]">
        <div className="-mx-2 flex h-16 items-center">
          <button type="button" onClick={onClose} aria-label="Cerrar menú" className="flex h-11 w-11 items-center justify-center focus-visible:outline-white">
            <IconoCerrar className="h-6 w-6" />
          </button>
        </div>
        <h2 id="menu-titulo" className="sr-only">Menú</h2>
        <ul className="mt-4 border-t border-white/15">
          {item('Colección', () => verCategoria(null), true)}
          {CATEGORIAS_PRODUCTO.map((categoria) => (
            <Fragment key={categoria}>{item(categoria, () => verCategoria(categoria), true)}</Fragment>
          ))}
        </ul>
        <ul className="mt-10 border-t border-white/15 text-neutral-300">
          {perfil ? (
            <>
              {item('Mis pedidos', () => navegar('pedidos'))}
              {item('Mi perfil', () => navegar('perfil'))}
              {perfil.rol === 'admin' && item('Administración', () => navegar('admin'))}
              {item('Cerrar sesión', onLogout)}
            </>
          ) : item('Ingresar o crear cuenta', () => navegar('login'))}
        </ul>
        <Logotipo className="mx-auto mt-auto w-44 pt-12" />
      </div>
    </Dialogo>
  );
}
