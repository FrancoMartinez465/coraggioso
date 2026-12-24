import { useEffect, useEffectEvent } from 'react';

/** Ejecuta la acción cuando se vuelve a la pestaña y, si se indica, cada cierto tiempo mientras está a la vista. */
export function useAlVolver(accion: () => void, cadaMs?: number) {
  const ejecutar = useEffectEvent(() => {
    if (document.visibilityState === 'visible') accion();
  });

  useEffect(() => {
    const alCambiar = () => ejecutar();
    document.addEventListener('visibilitychange', alCambiar);
    const intervalo = cadaMs ? window.setInterval(alCambiar, cadaMs) : undefined;
    return () => {
      document.removeEventListener('visibilitychange', alCambiar);
      window.clearInterval(intervalo);
    };
  }, [cadaMs]);
}
