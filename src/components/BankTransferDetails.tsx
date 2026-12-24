import { useEffect, useRef, useState } from 'react';
import { formatPrice } from '../lib/formatPrice';
import { datosTransferencia, transferenciaConfigurada } from '../lib/transferDetails';

interface BankTransferDetailsProps {
  monto: number;
  orderReference: string;
}

export function BankTransferDetails({ monto, orderReference }: BankTransferDetailsProps) {
  const [copiado, setCopiado] = useState<string | null>(null);
  const [errorCopiado, setErrorCopiado] = useState(false);
  const timeoutRef = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timeoutRef.current), []);

  const copiarTexto = async (texto: string, campo: string) => {
    window.clearTimeout(timeoutRef.current);
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(campo);
      setErrorCopiado(false);
      timeoutRef.current = window.setTimeout(() => setCopiado(null), 2000);
    } catch (error) {
      console.error('No se pudo copiar el dato de transferencia.', error);
      setErrorCopiado(true);
    }
  };

  const filas: { campo: string; valor: string; copiar?: string }[] = [
    { campo: 'Monto exacto', valor: formatPrice(monto), copiar: String(monto) },
    { campo: 'Alias', valor: datosTransferencia.alias, copiar: datosTransferencia.alias },
    { campo: 'CBU', valor: datosTransferencia.cbu, copiar: datosTransferencia.cbu },
    { campo: 'Referencia', valor: orderReference, copiar: orderReference },
    { campo: 'Titular', valor: datosTransferencia.titular },
    { campo: 'Banco', valor: 'Bancor (Banco de la Provincia de Córdoba)' },
    ...(datosTransferencia.cuenta ? [{ campo: 'Cuenta', valor: datosTransferencia.cuenta }] : []),
  ];

  if (!transferenciaConfigurada) {
    return (
      <p role="alert" className="aviso aviso-atencion">
        Los datos de la cuenta no están disponibles. Contactá a la tienda antes de transferir.
      </p>
    );
  }

  return (
    <div>
      <dl className="divide-y divide-neutral-200 rounded-xl border border-neutral-200 bg-white px-4 text-left">
        {filas.map(({ campo, valor, copiar }) => (
          <div key={campo} className="flex min-h-14 items-center justify-between gap-3 py-2">
            <div className="min-w-0">
              <dt className="text-xs text-neutral-600">{campo}</dt>
              <dd className="break-all font-semibold tabular-nums">{valor}</dd>
            </div>
            {copiar && (
              <button
                type="button"
                onClick={() => void copiarTexto(copiar, campo)}
                aria-label={`Copiar ${campo.toLowerCase()}`}
                className="min-h-11 shrink-0 px-2 text-sm font-semibold underline underline-offset-4 hover:text-neutral-600"
              >
                {copiado === campo ? 'Copiado' : 'Copiar'}
              </button>
            )}
          </div>
        ))}
      </dl>
      <p role="status" className={errorCopiado ? 'mt-2 text-sm text-red-700' : 'sr-only'}>
        {errorCopiado
          ? 'No se pudo copiar. Podés seleccionar el dato y copiarlo manualmente.'
          : copiado ? `${copiado}: copiado` : ''}
      </p>
    </div>
  );
}
