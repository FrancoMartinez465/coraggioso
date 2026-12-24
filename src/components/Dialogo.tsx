import { useEffect, useRef, type ReactNode } from 'react';

interface DialogoProps {
  tituloId: string;
  className: string;
  onClose: () => void;
  children: ReactNode;
}

/** <dialog> nativo: maneja el foco, la tecla Escape y el fondo sin código extra. Se abre al montarse. */
export function Dialogo({ tituloId, className, onClose, children }: DialogoProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialogo = ref.current;
    if (dialogo && !dialogo.open) dialogo.showModal();
    return () => dialogo?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={tituloId}
      className={className}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        // El contenido ocupa todo el diálogo: un clic directo sobre él es un clic en el fondo.
        if (event.target === event.currentTarget) onClose();
      }}
    >
      {children}
    </dialog>
  );
}
