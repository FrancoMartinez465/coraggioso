import type { Ref } from 'react';

interface CampoFotoProps {
  id: string;
  archivo: File | null;
  obligatorio?: boolean;
  inputRef?: Ref<HTMLInputElement>;
  onElegir: (archivo: File | null) => void;
}

/** Reemplaza el botón de archivo del navegador, que se ve distinto en cada equipo. */
export function CampoFoto({ id, archivo, obligatorio, inputRef, onElegir }: CampoFotoProps) {
  return (
    <div className="relative">
      <input
        ref={inputRef}
        id={id}
        type="file"
        accept="image/*"
        required={obligatorio}
        onChange={(event) => onElegir(event.target.files?.[0] ?? null)}
        className="peer absolute inset-0 h-full w-full cursor-pointer opacity-0"
      />
      <div aria-hidden="true" className="btn btn-secundario pointer-events-none w-full peer-hover:bg-neutral-950 peer-hover:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-neutral-950">
        <span className="truncate">{archivo ? archivo.name : 'Elegir foto'}</span>
      </div>
    </div>
  );
}
