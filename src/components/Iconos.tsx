import type { ReactNode } from 'react';

function Icono({ className = 'h-5 w-5', children }: { className?: string; children: ReactNode }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {children}
    </svg>
  );
}

type Props = { className?: string };

export const IconoBolsa = (p: Props) => (
  <Icono {...p}><path d="M5 8.5h14l1 11.5H4zM8.5 11V7a3.5 3.5 0 0 1 7 0v4" /></Icono>
);
export const IconoCuenta = (p: Props) => (
  <Icono {...p}><circle cx="12" cy="8" r="3.5" /><path d="M5 20a7 7 0 0 1 14 0" /></Icono>
);
export const IconoMenu = (p: Props) => (
  <Icono {...p}><path d="M4 8h16M4 16h16" /></Icono>
);
export const IconoCerrar = (p: Props) => (
  <Icono {...p}><path d="m6 6 12 12M18 6 6 18" /></Icono>
);
export const IconoBuscar = (p: Props) => (
  <Icono {...p}><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4 4" /></Icono>
);
export const IconoFlecha = (p: Props) => (
  <Icono {...p}><path d="m6 9 6 6 6-6" /></Icono>
);
export const IconoTilde = (p: Props) => (
  <Icono {...p}><path d="m5 12.5 4.5 4.5L19 7.5" /></Icono>
);
