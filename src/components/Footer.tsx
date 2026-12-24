import type { ReactNode } from 'react';
import { CATEGORIAS_PRODUCTO, type Perfil } from '../lib/supabase';
import { crearLinkWhatsapp } from '../lib/whatsapp';
import { navegar, verCategoria } from '../hooks/useRuta';
import { Isotipo, Logotipo } from './Logo';

const linkConsulta = crearLinkWhatsapp('Hola, quiero hacer una consulta.');

interface FooterProps {
  perfil: Perfil | null;
  /** En la compra y en administración queda solo la línea final, para no distraer. */
  compacto: boolean;
}

export function Footer({ perfil, compacto }: FooterProps) {
  const cierre = (
    <p className="text-center text-sm text-neutral-400">
      © {new Date().getFullYear()} Coraggioso · Córdoba, Argentina
    </p>
  );

  if (compacto) {
    return (
      <footer className="bg-neutral-950 px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-6">{cierre}</footer>
    );
  }

  return (
    <footer className="bg-neutral-950 text-center text-white">
      <div className="mx-auto max-w-[90rem] px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-16 sm:px-8 sm:pt-24">
        <Isotipo className="mx-auto h-12 sm:h-14" />
        <h2 className="titulo mt-8 text-3xl sm:text-4xl">¿Buscás algo en particular?</h2>
        <p className="mx-auto mt-4 max-w-md leading-relaxed text-neutral-300">
          {linkConsulta
            ? 'Escribinos y te ayudamos a elegir o a coordinar tu entrega.'
            : 'Mirá la colección completa y encontrá tu próxima favorita.'}
        </p>
        {linkConsulta ? (
          <a href={linkConsulta} target="_blank" rel="noopener noreferrer" className="btn btn-claro mt-8 w-full max-w-72">
            Escribir por WhatsApp
          </a>
        ) : (
          <button type="button" onClick={() => verCategoria(null)} className="btn btn-claro mt-8 w-full max-w-72">
            Ver la colección
          </button>
        )}

        <div className="mt-16 grid gap-y-12 border-t border-white/20 pt-12 sm:mt-24 sm:grid-cols-3">
          <Columna titulo="Tienda">
            <Enlace onClick={() => verCategoria(null)}>Toda la colección</Enlace>
            {CATEGORIAS_PRODUCTO.map((categoria) => (
              <Enlace key={categoria} onClick={() => verCategoria(categoria)}>{categoria}</Enlace>
            ))}
          </Columna>
          <Columna titulo="Entregas y pagos">
            {['Envíos en Córdoba Capital', 'Retiro en punto', 'Transferencia bancaria', 'Efectivo'].map((dato) => (
              <li key={dato} className="flex min-h-10 items-center justify-center text-[15px] text-neutral-300">{dato}</li>
            ))}
          </Columna>
          <Columna titulo="Tu cuenta">
            {perfil ? (
              <>
                <Enlace onClick={() => navegar('pedidos')}>Mis pedidos</Enlace>
                <Enlace onClick={() => navegar('perfil')}>Mi perfil</Enlace>
              </>
            ) : (
              <Enlace onClick={() => navegar('login')}>Ingresar o crear cuenta</Enlace>
            )}
          </Columna>
        </div>

        <Logotipo className="mt-16 w-full sm:mt-24" />
        <div className="mt-10 border-t border-white/20 pt-6 sm:mt-14">{cierre}</div>
      </div>
    </footer>
  );
}

function Columna({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <div>
      <h3 className="font-semibold">{titulo}</h3>
      <ul className="mt-3">{children}</ul>
    </div>
  );
}

function Enlace({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        className="min-h-10 px-2 text-[15px] text-neutral-300 underline-offset-4 hover:text-white hover:underline focus-visible:outline-white"
      >
        {children}
      </button>
    </li>
  );
}
