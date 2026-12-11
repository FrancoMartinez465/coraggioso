import { useEffect, useRef } from 'react';
import type { Perfil } from '../lib/supabase';
import { useCart } from '../context/CartContext';

export type RutaApp = 'catalogo' | 'checkout' | 'pedidos' | 'perfil' | 'login' | 'admin';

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

  return (
    <header className="sticky top-0 z-30 border-b border-neutral-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex min-h-[104px] max-w-7xl flex-wrap items-center justify-between gap-x-3 px-4 py-2 sm:h-[88px] sm:min-h-0 sm:flex-nowrap sm:gap-5 sm:px-8 sm:py-0">
        <button
          type="button"
          onClick={() => {
            onNavigate('catalogo');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          aria-label="Ir al inicio de Coraggioso"
          className="order-1 shrink-0 cursor-pointer text-[12px] font-semibold tracking-[0.12em] text-neutral-950 sm:order-none sm:text-lg sm:tracking-[0.16em]"
        >
          CORAGGIOSO<span className="text-neutral-400">.</span>
        </button>

        <nav
          aria-label="Navegación principal"
          className="order-3 flex w-full items-center justify-center gap-2 overflow-x-auto no-scrollbar sm:order-none sm:w-auto"
        >
          <button
            type="button"
            onClick={() => {
              onNavigate('catalogo');
              window.setTimeout(() => {
                document.getElementById('productos')?.scrollIntoView({ behavior: 'smooth' });
              }, 0);
            }}
            className={`min-h-11 px-3 py-2 text-xs font-medium transition sm:text-sm ${
              rutaActual === 'catalogo'
                ? 'text-neutral-950 underline underline-offset-[7px] decoration-1'
                : 'text-neutral-600 hover:text-neutral-950'
            }`}
          >
            Catálogo
          </button>
          <span className="hidden h-4 border-l border-neutral-200 sm:block" aria-hidden="true" />
          <span className="hidden text-xs font-medium tracking-wide text-neutral-500 sm:block">
            CÓRDOBA CAPITAL
          </span>
        </nav>

        <div className="order-2 ml-auto flex items-center gap-2 sm:order-none sm:ml-0">
          {perfil ? (
            <details ref={menuPerfilRef} className="relative">
              <summary
                aria-label={`Abrir menú de ${perfil.nombre || 'mi cuenta'}`}
                className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-full border border-neutral-200 py-1 pl-1 pr-2 text-sm text-neutral-800 transition hover:border-neutral-400 sm:pr-3"
              >
                <span
                  aria-hidden="true"
                  className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-neutral-950 text-sm font-semibold text-white"
                >
                  {perfil.avatar_url ? (
                    <img src={perfil.avatar_url} alt="" className="h-full w-full object-cover" />
                  ) : inicialPerfil}
                </span>
                <span className="hidden max-w-32 truncate font-medium sm:inline">
                  {perfil.nombre || 'Mi cuenta'}
                </span>
                <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="hidden h-4 w-4 sm:block">
                  <path d="m5 7.5 5 5 5-5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </summary>
              <div className="absolute right-0 top-full z-50 mt-2 w-64 overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-xl">
                <div className="border-b border-neutral-100 px-4 py-4">
                  <p className="truncate text-sm font-semibold text-neutral-950">
                    {perfil.nombre || 'Mi cuenta'}
                  </p>
                  <p className="mt-1 truncate text-xs text-neutral-500">{perfil.email}</p>
                </div>
                <div className="p-2">
                  <button
                    type="button"
                    onClick={() => navegarDesdeMenu('perfil')}
                    className={`min-h-11 w-full rounded-lg px-3 text-left text-sm transition hover:bg-neutral-100 hover:text-neutral-950 ${
                      rutaActual === 'perfil' ? 'font-semibold text-neutral-950' : 'text-neutral-700'
                    }`}
                  >
                    Editar perfil
                  </button>
                  <button
                    type="button"
                    onClick={() => navegarDesdeMenu('pedidos')}
                    className="min-h-11 w-full rounded-lg px-3 text-left text-sm text-neutral-700 transition hover:bg-neutral-100 hover:text-neutral-950"
                  >
                    Mis pedidos
                  </button>
                  {perfil.rol === 'admin' && (
                    <button
                      type="button"
                      onClick={() => navegarDesdeMenu('admin')}
                      className="min-h-11 w-full rounded-lg px-3 text-left text-sm text-neutral-700 transition hover:bg-neutral-100 hover:text-neutral-950"
                    >
                      Administración
                    </button>
                  )}
                  <div className="my-1 border-t border-neutral-100" />
                  <button
                    type="button"
                    onClick={() => {
                      if (menuPerfilRef.current) menuPerfilRef.current.open = false;
                      onLogout();
                    }}
                    className="min-h-11 w-full rounded-lg px-3 text-left text-sm text-neutral-600 transition hover:bg-neutral-100 hover:text-neutral-950"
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
              className="inline-flex h-11 items-center gap-2 rounded-full border border-neutral-200 px-3 text-sm font-medium text-neutral-800 transition hover:border-neutral-900 hover:text-neutral-950 sm:px-4"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5">
                <circle cx="12" cy="8" r="3.5" stroke="currentColor" strokeWidth="1.5" />
                <path d="M5 20a7 7 0 0 1 14 0" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
              <span className="hidden sm:inline">Ingresar</span>
            </button>
          )}

          <button
            type="button"
            onClick={openCart}
            aria-label={`Abrir carrito (${totalItems} ${totalItems === 1 ? 'producto' : 'productos'})`}
            className="relative inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-neutral-900 text-neutral-950 transition hover:bg-neutral-950 hover:text-white active:scale-[0.99] sm:w-auto sm:gap-2 sm:px-4 sm:py-2.5 sm:text-sm sm:font-medium"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5">
              <path
                d="M3 4h2l2.2 11.1a2 2 0 0 0 2 1.6h8.6a2 2 0 0 0 1.9-1.4L21 8H6"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="10" cy="20" r="1" fill="currentColor" />
              <circle cx="18" cy="20" r="1" fill="currentColor" />
            </svg>
            <span className="hidden sm:inline">Carrito</span>
            <span className="absolute -right-1 -top-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-neutral-950 px-1 text-[10px] font-semibold text-white sm:static sm:bg-white sm:text-xs sm:text-neutral-950">
              {totalItems}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}