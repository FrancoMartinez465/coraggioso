import type { Perfil } from '../lib/supabase';
import { navegar, type RutaApp } from '../hooks/useRuta';

/** Título centrado y solapas de igual ancho, comunes a perfil, pedidos y administración. */
export function CabeceraCuenta({ titulo, actual, perfil }: { titulo: string; actual: RutaApp; perfil: Perfil }) {
  const secciones: { ruta: RutaApp; etiqueta: string }[] = [
    { ruta: 'pedidos', etiqueta: 'Mis pedidos' },
    { ruta: 'perfil', etiqueta: 'Mi perfil' },
    ...(perfil.rol === 'admin' ? [{ ruta: 'admin' as const, etiqueta: 'Administrar' }] : []),
  ];

  return (
    <header className="mb-8 text-center sm:mb-12">
      <h1 className="titulo text-3xl sm:text-4xl">{titulo}</h1>
      <nav aria-label="Tu cuenta" className="solapas mx-auto mt-6 max-w-xl sm:mt-8">
        {secciones.map(({ ruta, etiqueta }) => (
          <button
            key={ruta}
            type="button"
            aria-current={actual === ruta ? 'page' : undefined}
            onClick={() => navegar(ruta)}
            className="opcion text-sm sm:text-[15px]"
          >
            {etiqueta}
          </button>
        ))}
      </nav>
    </header>
  );
}
