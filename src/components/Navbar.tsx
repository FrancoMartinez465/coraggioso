import { useEffect, useRef } from 'react';
import type { Perfil } from '../lib/supabase';
import { useCart } from '../context/CartContext';
import { verCategoria, type RutaApp } from '../hooks/useRuta';
import { IconoBolsa, IconoCuenta, IconoFlecha } from './Iconos';
import { Logotipo } from './Logo';

interface NavbarProps {
  rutaActual: RutaApp;
  onNavigate: (ruta: RutaApp) => void;
  perfil: Perfil | null;
  onLogout: () => void;
}

export function Navbar({ rutaActual, onNavigate, perfil, onLogout }: NavbarProps) {
  const { totalItems, openCart } = useCart();
  const menuPerfilRef = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const cerrarAlHacerClickAfuera = (event: PointerEvent) => {
      if (event.target instanceof Node && !menuPerfilRef.current?.contains(event.target)) {
        if (menuPerfilRef.current) menuPerfilRef.current.open = false;
      }
    };

    const cerrarConEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && menuPerfilRef.current?.open) {
        menuPerfilRef.current.open = false;
        menuPerfilRef.current.querySelector('summary')?.focus();
      }
    };

    document.addEventListener('pointerdown', cerrarAlHacerClickAfuera);
    document.addEventListener('keydown', cerrarConEscape);
    return () => {
      document.removeEventListener('pointerdown', cerrarAlHacerClickAfuera);
      document.removeEventListener('keydown', cerrarConEscape);
    };
  }, []);

  const navegarDesdeMenu = (ruta: RutaApp) => {
    if (menuPerfilRef.current) menuPerfilRef.current.open = false;
    onNavigate(ruta);
  };

  const inicialPerfil = (perfil?.nombre?.trim().charAt(0) || perfil?.email.charAt(0) || 'P').toUpperCase();

  const itemMenu = (ruta: RutaApp, texto: string) => (
    <button
      type="button"
      onClick={() => navegarDesdeMenu(ruta)}
      aria-current={rutaActual === ruta ? 'page' : undefined}
      className="min-h-11 w-full rounded-lg px-3 text-left text-sm text-neutral-800 hover:bg-neutral-100 aria-[current=page]:font-semibold"
    >
      {texto}
    </button>
  );

  return (
    <header className="sticky top-0 z-30 bg-neutral-950 text-white">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-5 sm:h-18 sm:px-8">
        <button
          type="button"
          onClick={() => {
            onNavigate('catalogo');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          aria-label="Coraggioso, ir al inicio"
          className="flex min-h-11 items-center focus-visible:outline-white"
        >
          <Logotipo className="h-[18px] translate-y-[3px] sm:h-[22px]" />
        </button>

        <nav aria-label="Principal" className="ml-6 mr-auto hidden md:block">
          <button
            type="button"
            onClick={() => verCategoria(null)}
            className="min-h-11 rounded-full px-4 text-sm font-medium hover:bg-white/10 focus-visible:outline-white"
          >
            Colección
          </button>
        </nav>

        <div className="-mr-2 flex items-center gap-1 sm:gap-2">
          {perfil ? (
            <details ref={menuPerfilRef} className="relative">
              <summary
                aria-label={`Abrir menú de ${perfil.nombre || 'mi cuenta'}`}
                className="flex min-h-11 list-none items-center gap-2 rounded-full px-1.5 text-sm hover:bg-white/10 focus-visible:outline-white sm:pr-3 [&::-webkit-details-marker]:hidden"
              >
                <span
                  aria-hidden="true"
                  className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full bg-white text-sm font-semibold text-neutral-950"
                >
                  {perfil.avatar_url ? (
                    <img src={perfil.avatar_url} alt="" className="h-full w-full object-cover" />
                  ) : inicialPerfil}
                </span>
                <span className="hidden max-w-32 truncate font-medium sm:inline">
                  {perfil.nombre || 'Mi cuenta'}
                </span>
                <IconoFlecha className="hidden h-4 w-4 sm:block" />
              </summary>
              <div className="absolute right-0 top-full z-50 mt-2 w-64 overflow-hidden rounded-xl bg-white text-neutral-950 shadow-xl ring-1 ring-black/10">
                <div className="border-b border-neutral-200 px-5 py-4">
                  <p className="truncate text-sm font-semibold">{perfil.nombre || 'Mi cuenta'}</p>
                  <p className="mt-0.5 truncate text-sm text-neutral-600">{perfil.email}</p>
                </div>
                <div className="p-2">
                  {itemMenu('perfil', 'Editar perfil')}
                  {itemMenu('pedidos', 'Mis pedidos')}
                  {perfil.rol === 'admin' && itemMenu('admin', 'Administración')}
                  <button
                    type="button"
                    onClick={() => {
                      if (menuPerfilRef.current) menuPerfilRef.current.open = false;
                      onLogout();
                    }}
                    className="min-h-11 w-full rounded-lg px-3 text-left text-sm text-neutral-600 hover:bg-neutral-100"
                  >
                    Cerrar sesión
                  </button>
                </div>
              </div>
            </details>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('login')}
              aria-label="Ingresar a mi cuenta"
              className="inline-flex h-11 min-w-11 items-center justify-center gap-2 rounded-full text-sm font-medium hover:bg-white/10 focus-visible:outline-white sm:px-4"
            >
              <IconoCuenta />
              <span className="hidden sm:inline">Ingresar</span>
            </button>
          )}

          <button
            type="button"
            onClick={openCart}
            aria-label={`Abrir carrito (${totalItems} ${totalItems === 1 ? 'producto' : 'productos'})`}
            className="relative inline-flex h-11 min-w-11 items-center justify-center gap-2 rounded-full text-sm font-medium hover:bg-white/10 focus-visible:outline-white sm:px-4"
          >
            <IconoBolsa />
            <span className="hidden sm:inline">Carrito</span>
            {totalItems > 0 && (
              <span className="absolute right-0 top-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-white px-1.5 text-xs font-semibold tabular-nums text-neutral-950 sm:static">
                {totalItems}
              </span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
