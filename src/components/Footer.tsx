import { crearLinkWhatsapp } from '../lib/whatsapp';
import { Logotipo } from './Logo';

const linkConsulta = crearLinkWhatsapp('Hola, quiero hacer una consulta sobre un producto.');

export function Footer() {
  return (
    <footer className="bg-neutral-950 text-neutral-300">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-12 sm:grid-cols-2 sm:px-8 sm:py-16 lg:grid-cols-[1.6fr_1fr_1fr]">
        <div>
          <Logotipo className="h-7 text-white" />
          <p className="mt-5 max-w-xs text-sm leading-relaxed">
            Marroquinería de diseño independiente, desde Córdoba Capital.
          </p>
        </div>
        <div className="text-sm leading-relaxed">
          <h2 className="font-semibold text-white">Entregas y pagos</h2>
          <p className="mt-3">Envíos en Córdoba Capital o retiro en punto.</p>
          <p className="mt-1">Transferencia bancaria o efectivo.</p>
        </div>
        {linkConsulta && (
          <div className="text-sm leading-relaxed">
            <h2 className="font-semibold text-white">¿Tenés una consulta?</h2>
            <a
              href={linkConsulta}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-1 inline-flex min-h-11 items-center underline underline-offset-4 hover:text-white focus-visible:outline-white"
            >
              Escribinos por WhatsApp
            </a>
          </div>
        )}
      </div>
    </footer>
  );
}
