interface CantidadProps {
  valor: number;
  max: number;
  nombre: string;
  onChange: (valor: number) => void;
}

export function Cantidad({ valor, max, nombre, onChange }: CantidadProps) {
  const boton = 'flex h-full w-11 items-center justify-center rounded-full text-lg hover:bg-neutral-100 disabled:opacity-30';
  return (
    <div className="inline-flex h-12 shrink-0 items-center rounded-full border border-neutral-300 bg-white">
      <button type="button" aria-label={`Restar una unidad de ${nombre}`} onClick={() => onChange(valor - 1)} className={boton}>
        −
      </button>
      <span aria-live="polite" className="min-w-6 text-center text-sm font-semibold tabular-nums">{valor}</span>
      <button type="button" aria-label={`Sumar una unidad de ${nombre}`} disabled={valor >= max} onClick={() => onChange(valor + 1)} className={boton}>
        +
      </button>
    </div>
  );
}
