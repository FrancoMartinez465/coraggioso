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
  <Icono {...p}><path d="M4 7h16M4 12h16M4 17h10" /></Icono>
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
export const IconoInicio = (p: Props) => (
  <Icono {...p}><path d="M4 11 12 4l8 7v8.5H4zM9.5 19.5V14h5v5.5" /></Icono>
);
export const IconoVolver = (p: Props) => (
  <Icono {...p}><path d="M19 12H5M11 6l-6 6 6 6" /></Icono>
);
export const IconoCompartir = (p: Props) => (
  <Icono {...p}><path d="M12 15V4M8 7.5 12 4l4 3.5M6 11.5v8h12v-8" /></Icono>
);
export const IconoMensaje = (p: Props) => (
  <Icono {...p}><path d="M4.5 19.5 6 15.6A7.8 7.8 0 1 1 9 18.4z" /></Icono>
);
export const IconoEnvio = (p: Props) => (
  <Icono {...p}><path d="M3 6.5h11v10H3zM14 10h4l3 3.2v3.3h-7" /><circle cx="7.5" cy="17.5" r="1.8" /><circle cx="17" cy="17.5" r="1.8" /></Icono>
);
export const IconoLocal = (p: Props) => (
  <Icono {...p}><path d="M5 11v8.5h14V11M4 9l1.5-4.5h13L20 9a2.7 2.7 0 0 1-5.3 0 2.7 2.7 0 0 1-5.4 0A2.7 2.7 0 0 1 4 9zM10 19.5V15h4v4.5" /></Icono>
);
export const IconoBanco = (p: Props) => (
  <Icono {...p}><path d="M4 9.5 12 5l8 4.5zM6.5 12.5v4M12 12.5v4M17.5 12.5v4M4 19.5h16" /></Icono>
);
export const IconoEfectivo = (p: Props) => (
  <Icono {...p}><path d="M3 7h18v10.5H3z" /><circle cx="12" cy="12.2" r="2.4" /><path d="M6 12.2h.01M18 12.2h.01" /></Icono>
);
export const IconoQuitar = (p: Props) => (
  <Icono {...p}><path d="M5 7h14M9.5 7V4.5h5V7M7 7l.8 12.5h8.4L17 7M10.5 10.5v5.5M13.5 10.5v5.5" /></Icono>
);
export const IconoActualizar = (p: Props) => (
  <Icono {...p}><path d="M19 12a7 7 0 1 1-2-4.9L19.5 9.5M19.5 5v4.5H15" /></Icono>
);
export const IconoTelefono = (p: Props) => (
  <Icono {...p}><path d="M6 4h3.5l1.5 4.5-2 1.5a11 11 0 0 0 5 5l1.5-2 4.5 1.5V18a2 2 0 0 1-2 2A14 14 0 0 1 4 6a2 2 0 0 1 2-2z" /></Icono>
);
export const IconoSalir = (p: Props) => (
  <Icono {...p}><path d="M10 4.5H5v15h5M9.5 12H20M16 8l4 4-4 4" /></Icono>
);
export const IconoAjustes = (p: Props) => (
  <Icono {...p}><path d="M4 7.5h9M17 7.5h3M4 16.5h3M11 16.5h9" /><circle cx="15" cy="7.5" r="2" /><circle cx="9" cy="16.5" r="2" /></Icono>
);
