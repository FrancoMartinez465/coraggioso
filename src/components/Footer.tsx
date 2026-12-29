import type { ReactNode } from 'react';
import { CATEGORIAS_PRODUCTO, type Perfil } from '../lib/supabase';
import { crearLinkWhatsapp } from '../lib/whatsapp';
import { navegar, verCategoria } from '../hooks/useRuta';
import { IconoWhatsapp } from './Iconos';
import { Logotipo } from './Logo';

const linkConsulta = crearLinkWhatsapp('Hola, quiero hacer una consulta.');
const margenInferior = 'pb-[calc(1.5rem+var(--barra,0px)+env(safe-area-inset-bottom))]';

interface FooterProps {
  perfil: Perfil | null;
  /** En la compra, el ingreso y la administración queda solo la línea final, para no distraer. */
  compacto: boolean;
}

export function Footer({ perfil, compacto }: FooterProps) {
  const cierre = (
    <p className="text-sm text-neutral-400">
      © {new Date().getFullYear()} Coraggioso · Córdoba, Argentina
    </p>
  );

  if (compacto) {
    return <footer className={`bg-neutral-950 px-5 pt-6 text-center ${margenInferior}`}>{cierre}</footer>;
  }

  return (
    <footer className="bg-neutral-950 text-white">
      <div className={`mx-auto max-w-[90rem] px-5 pt-12 sm:px-8 sm:pt-20 ${margenInferior}`}>
        <div className="grid gap-12 lg:grid-cols-[1fr_1.4fr] lg:gap-16">
          <div>
            <h2 className="titulo text-2xl sm:text-3xl">¿Buscás algo en particular?</h2>
            <p className="mt-3 max-w-sm leading-relaxed text-neutral-300">
              {linkConsulta
                ? 'Escribinos y te ayudamos a elegir o a coordinar tu entrega.'
                : 'Mirá la colección completa y encontrá tu próxima favorita.'}
            </p>
            {linkConsulta ? (
              <a href={linkConsulta} target="_blank" rel="noopener noreferrer" className="btn btn-claro mt-6 w-full sm:w-auto">
                <IconoWhatsapp /> Escribir por WhatsApp
              </a>
            ) : (
              <button type="button" onClick={() => verCategoria(null)} className="btn btn-claro mt-6 w-full sm:w-auto">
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
                  <Enlace onClick={() => navegar('perfil')}>Mi perfil</Enlace>
                </>
              ) : (
                <Enlace onClick={() => navegar('login')}>Ingresar o crear cuenta</Enlace>
              )}
            </Columna>
            <Columna titulo="Entregas y pagos" className="max-sm:col-span-2">
              {['Envíos en Córdoba Capital', 'Retiro en punto', 'Transferencia bancaria', 'Efectivo'].map((dato) => (
                <li key={dato} className="py-1.5 text-[15px] text-neutral-300">{dato}</li>
              ))}
            </Columna>
          </div>
        </div>

        <Logotipo className="mt-14 w-full sm:mt-20" />
        <div className="mt-8 border-t border-white/20 pt-6">{cierre}</div>
      </div>
    </footer>
  );
}

function Columna({ titulo, className = '', children }: { titulo: string; className?: string; children: ReactNode }) {
  return (
    <div className={className}>
      <h3 className="font-semibold">{titulo}</h3>
      <ul className="mt-2">{children}</ul>
    </div>
  );
}

function Enlace({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        className="min-h-10 text-left text-[15px] text-neutral-300 underline-offset-4 hover:text-white hover:underline focus-visible:outline-white"
      >
        {children}
      </button>
    </li>
  );
}
