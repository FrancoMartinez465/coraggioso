import type { ReactNode } from 'react';
import fotoCuero from '../../logo.jpeg';

// Redibujado a partir de logo.jpeg con trazos geométricos, para que se vea nítido en cualquier tamaño.
const trazosNombre = (
  <>
    <path d="M81 14.7A49.7 31 0 1 0 81 70.9" />
    <ellipse cx="146.5" cy="42.8" rx="43.2" ry="31" />
    <path d="M214.3 13V76.8M214.3 43A51.7 29 0 0 1 287 16.5" />
    <ellipse cx="345.4" cy="43.2" rx="43.1" ry="31" />
    <path d="M388.6 13.4V77.6" />
    <ellipse cx="457.4" cy="43.8" rx="43.6" ry="31" />
    <path d="M501 12.8V93A42.4 24 0 0 1 416.3 93" />
    <ellipse cx="569.3" cy="43.8" rx="43.6" ry="31" />
    <path d="M612.9 12.8V93A42.4 24 0 0 1 528.2 93" />
    <path d="M642 12.4V77.2" />
    <ellipse cx="714.3" cy="42.2" rx="43.6" ry="31" />
    <path d="M859.8 23.2A44 31 0 0 0 781.4 43.6H869.4A44 31 0 0 1 792.5 63.2" />
    <ellipse cx="936.8" cy="42.3" rx="43.4" ry="31" />
  </>
);

const trazosIsotipo = (
  <path d="M169.8 58A80 53.6 0 0 0 10.4 58.8H90M90 41V84.5M90 73.2H169.6A80 49.8 0 0 1 10.4 72.6" />
);

function Trazo({ viewBox, etiqueta, className, children }: {
  viewBox: string;
  etiqueta?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <svg
      {...(etiqueta ? { role: 'img', 'aria-label': etiqueta } : { 'aria-hidden': true })}
      viewBox={viewBox}
      fill="none"
      stroke="currentColor"
      strokeWidth="8.8"
      className={className}
    >
      {children}
    </svg>
  );
}

export const Logotipo = ({ className }: { className?: string }) => (
  <Trazo viewBox="0 0 990 126" etiqueta="Coraggioso" className={className}>{trazosNombre}</Trazo>
);

export const Isotipo = ({ className }: { className?: string }) => (
  <Trazo viewBox="0 0 180 128" className={className}>{trazosIsotipo}</Trazo>
);

interface CueroConLogoProps {
  /** Zona de la foto (1170 × 825) que debe verse siempre. El logo ocupa de y=258 a y=566. */
  encuadre: string;
  className?: string;
}

/** La foto de la marca con el logo redibujado justo encima del original: queda nítido en pantallas grandes. */
export function CueroConLogo({ encuadre, className }: CueroConLogoProps) {
  return (
    <svg role="img" aria-label="Coraggioso" viewBox={encuadre} preserveAspectRatio="xMidYMid slice" className={className}>
      <image href={fotoCuero} width="1170" height="825" />
      <g fill="none" stroke="#fff" strokeWidth="9.6">
        <g transform="translate(495 258)">{trazosIsotipo}</g>
        <g transform="translate(90 440)">{trazosNombre}</g>
      </g>
    </svg>
  );
}
