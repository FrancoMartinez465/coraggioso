import type { ReactNode } from 'react';
import { CATEGORIAS_PRODUCTO, type Perfil } from '../lib/supabase';
import { crearLinkWhatsapp } from '../lib/whatsapp';
import { navegar, verCategoria } from '../hooks/useRuta';
import { Logotipo } from './Logo';

const linkConsulta = crearLinkWhatsapp('Hola, quiero hacer una consulta.');

interface FooterProps {
  perfil: Perfil | null;
  /** En la compra y en administración queda solo la línea final, para no distraer. */
  compacto: boolean;
}

export function Footer({ perfil, compacto }: FooterProps) {
  const cierre = (
    <div className="flex flex-col gap-1 text-sm text-neutral-400 sm:flex-row sm:justify-between">
      <p>© {new Date().getFullYear()} Coraggioso</p>
      <p>Córdoba, Argentina</p>
    </div>
  );

  if (compacto) {
    return (
      <footer className="bg-neutral-950">
        <div className="mx-auto max-w-7xl px-5 py-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:px-8">{cierre}</div>
      </footer>
    );
  }

  return (
    <footer className="overflow-hidden bg-neutral-950 text-white">
      <div className="mx-auto max-w-7xl px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-12 sm:px-8 sm:pt-20">
        <div className="grid gap-12 lg:grid-cols-[1.1fr_1.4fr] lg:gap-20">
          <div>
            <h2 className="titulo max-w-sm text-3xl sm:text-4xl">¿Buscás algo en particular?</h2>
            <p className="mt-4 max-w-sm leading-relaxed text-neutral-300">
              {linkConsulta
                ? 'Escribinos y te ayudamos a elegir, o te contamos cómo coordinar tu entrega.'
                : 'Mirá la colección completa y encontrá tu próxima favorita.'}
            </p>
            {linkConsulta ? (
              <a
                href={linkConsulta}
                target="_blank"
                rel="noopener noreferrer"
                className="btn mt-6 bg-white text-neutral-950 hover:bg-neutral-200 focus-visible:outline-white"
              >
                Escribir por WhatsApp
              </a>
            ) : (
              <button
                type="button"
                onClick={() => verCategoria(null)}
                className="btn mt-6 bg-white text-neutral-950 hover:bg-neutral-200 focus-visible:outline-white"
              >
                Ver la colección
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3">
            <Columna titulo="Tienda">
              <Enlace onClick={() => verCategoria(null)}>Toda la colección</Enlace>
              {CATEGORIAS_PRODUCTO.map((categoria) => (
                <Enlace key={categoria} onClick={() => verCategoria(categoria)}>{categoria}</Enlace>
              ))}
            </Columna>
            <Columna titulo="Tu cuenta">
              {perfil ? (
                <>
                  <Enlace onClick={() => navegar('pedidos')}>Mis pedidos</Enlace>
                  <Enlace onClick={() => navegar('perfil')}>Editar perfil</Enlace>
                </>
              ) : (
                <Enlace onClick={() => navegar('login')}>Ingresar o registrarte</Enlace>
              )}
            </Columna>
            <div className="col-span-2 sm:col-span-1">
              <h3 className="font-semibold">Entregas y pagos</h3>
              <ul className="mt-3 space-y-2 text-[15px] leading-relaxed text-neutral-300">
                <li>Envíos en Córdoba Capital</li>
                <li>Retiro en punto</li>
                <li>Transferencia o efectivo</li>
              </ul>
            </div>
          </div>
        </div>

        <Logotipo className="mt-14 w-full text-white sm:mt-24" />
        <div className="mt-8 border-t border-white/15 pt-6 sm:mt-12">{cierre}</div>
      </div>
    </footer>
  );
}

function Columna({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <div>
      <h3 className="font-semibold">{titulo}</h3>
      <ul className="mt-1">{children}</ul>
    </div>
  );
}

function Enlace({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        className="min-h-11 text-left text-[15px] text-neutral-300 underline-offset-4 hover:text-white hover:underline focus-visible:outline-white"
      >
        {children}
      </button>
    </li>
  );
}
