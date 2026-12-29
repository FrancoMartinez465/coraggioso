import { useEffect, useRef, useState } from 'react';
import { CATEGORIAS_PRODUCTO, type Perfil } from '../lib/supabase';
import { useCart } from '../context/CartContext';
import { verCategoria, type FiltroCategoria, type RutaApp } from '../hooks/useRuta';
import { crearLinkWhatsapp } from '../lib/whatsapp';
import { BarraMovil } from './BarraMovil';
import { IconoBolsa, IconoBuscar, IconoCuenta, IconoWhatsapp, IconoVolver } from './Iconos';
import { Isotipo } from './Logo';
import { MenuMovil } from './MenuMovil';

interface NavbarProps {
  rutaActual: RutaApp;
  categoria: FiltroCategoria;
  onNavigate: (ruta: RutaApp) => void;
  perfil: Perfil | null;
  onLogout: () => void;
}

const linkConsulta = crearLinkWhatsapp('Hola, quiero hacer una consulta.');
const icono = 'inline-flex h-11 min-w-11 items-center justify-center gap-2 rounded-full text-sm focus-visible:outline-white';

export function Navbar({ rutaActual, categoria, onNavigate, perfil, onLogout }: NavbarProps) {
  const { totalItems, openCart } = useCart();
  const [menuAbierto, setMenuAbierto] = useState(false);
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

  const enCompra = rutaActual === 'checkout';

  const irAlInicio = () => {
    onNavigate('catalogo');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const buscar = () => {
    const enfocar = () => document.getElementById('buscar')?.focus();
    if (rutaActual === 'catalogo') {
      enfocar();
      return;
    }
    onNavigate('catalogo');
    window.setTimeout(enfocar, 60);
  };

  const itemMenu = (texto: string, accion: () => void, ruta?: RutaApp) => (
    <button
      type="button"
      onClick={() => {
        if (menuPerfilRef.current) menuPerfilRef.current.open = false;
        accion();
      }}
      aria-current={ruta && rutaActual === ruta ? 'page' : undefined}
      className="min-h-11 w-full rounded-xl px-3 text-left text-sm hover:bg-neutral-100 aria-[current=page]:font-semibold"
    >
      {texto}
    </button>
  );

  return (
    <>
      <header className="sticky top-0 z-30 bg-neutral-950 text-white">
        {/* Tres columnas con lados iguales: el isotipo queda siempre en el eje de la página. */}
        <div className="mx-auto grid h-14 max-w-[90rem] grid-cols-[1fr_auto_1fr] items-center px-2 sm:px-8 lg:h-18">
          <div>
            {enCompra ? (
              <button type="button" onClick={() => onNavigate('catalogo')} aria-label="Volver a la tienda" className={`${icono} lg:hidden`}>
                <IconoVolver className="h-6 w-6" />
              </button>
            ) : (
              <button type="button" onClick={buscar} aria-label="Buscar productos" className={`${icono} lg:hidden`}>
                <IconoBuscar className="h-6 w-6" />
              </button>
            )}
            <nav aria-label="Colección" className="-ml-3 hidden lg:flex">
              {[null, ...CATEGORIAS_PRODUCTO].map((opcion) => (
                <button
                  key={opcion ?? 'todas'}
                  type="button"
                  onClick={() => verCategoria(opcion)}
                  aria-current={rutaActual === 'catalogo' && opcion !== null && categoria === opcion ? 'page' : undefined}
                  className="min-h-11 px-3 text-sm decoration-1 underline-offset-8 hover:underline focus-visible:outline-white aria-[current=page]:underline"
                >
                  {opcion ?? 'Colección'}
                </button>
              ))}
            </nav>
          </div>

          <button
            type="button"
            onClick={irAlInicio}
            aria-label="Coraggioso, ir al inicio"
            className="flex min-h-11 items-center px-3 focus-visible:outline-white"
          >
            <Isotipo className="h-8 lg:h-9" />
          </button>

          <div className="flex items-center justify-end lg:gap-4">
            {perfil ? (
              <details ref={menuPerfilRef} className="relative hidden lg:block">
                <summary
                  aria-label={`Abrir menú de ${perfil.nombre || 'mi cuenta'}`}
                  className={`${icono} list-none [&::-webkit-details-marker]:hidden`}
                >
                  {perfil.avatar_url
                    ? <img src={perfil.avatar_url} alt="" className="h-7 w-7 rounded-full object-cover" />
                    : <IconoCuenta />}
                  <span className="max-w-32 truncate">{perfil.nombre || 'Mi cuenta'}</span>
                </summary>
                <div className="absolute right-0 top-full z-50 mt-3 w-64 rounded-2xl bg-white p-2 text-neutral-950 shadow-xl ring-1 ring-black/10">
                  <p className="truncate px-3 pb-2 pt-1.5 text-sm text-neutral-600">{perfil.email}</p>
                  {itemMenu('Mis pedidos', () => onNavigate('pedidos'), 'pedidos')}
                  {itemMenu('Mi perfil', () => onNavigate('perfil'), 'perfil')}
                  {perfil.rol === 'admin' && itemMenu('Administración', () => onNavigate('admin'), 'admin')}
                  {itemMenu('Cerrar sesión', onLogout)}
                </div>
              </details>
            ) : (
              <button type="button" onClick={() => onNavigate('login')} aria-label="Ingresar a mi cuenta" className={`${icono} max-lg:hidden`}>
                <IconoCuenta />
                Ingresar
              </button>
            )}

            {!enCompra && linkConsulta && (
              <a href={linkConsulta} target="_blank" rel="noopener noreferrer" aria-label="Escribir por WhatsApp" className={`${icono} lg:hidden`}>
                <IconoWhatsapp className="h-6 w-6" />
              </a>
            )}

            {/* En el celular el carrito está en la barra de abajo, que se oculta durante la compra. */}
            <button
              type="button"
              onClick={openCart}
              aria-label={`Abrir carrito (${totalItems} ${totalItems === 1 ? 'producto' : 'productos'})`}
              className={`${icono} relative ${enCompra ? '' : 'max-lg:hidden'}`}
            >
              <IconoBolsa className="h-6 w-6 lg:h-5 lg:w-5" />
              <span className="hidden lg:inline">Carrito</span>
              {totalItems > 0 && (
                <span className="absolute right-0 top-0 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-white px-1 text-xs font-semibold tabular-nums text-neutral-950 lg:static">
                  {totalItems}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>
      {!enCompra && (
        <BarraMovil
          rutaActual={rutaActual}
          perfil={perfil}
          onNavigate={onNavigate}
          onInicio={irAlInicio}
          onMenu={() => setMenuAbierto(true)}
        />
      )}
      {menuAbierto && <MenuMovil perfil={perfil} onClose={() => setMenuAbierto(false)} onLogout={onLogout} />}
    </>
  );
}
