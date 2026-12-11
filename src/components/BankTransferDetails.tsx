import { useState } from 'react';
import { formatPrice } from '../lib/formatPrice';
import { datosTransferencia, transferenciaConfigurada } from '../lib/transferDetails';

interface BankTransferDetailsProps {
  monto: number;
  orderReference?: string;
}

export function BankTransferDetails({ monto, orderReference }: BankTransferDetailsProps) {
  const [copiado, setCopiado] = useState<'alias' | 'cbu' | 'monto' | 'referencia' | null>(null);
  const [errorCopiado, setErrorCopiado] = useState<string | null>(null);

  const copiarTexto = async (texto: string, campo: NonNullable<typeof copiado>) => {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(campo);
      setErrorCopiado(null);
      window.setTimeout(() => setCopiado(null), 2000);
    } catch (error) {
      console.error('No se pudo copiar el dato de transferencia.', error);
      setErrorCopiado('No se pudo copiar. Podés seleccionar y copiar el dato manualmente.');
    }
  };

  return (
    <div className="rounded-2xl border border-neutral-300 bg-neutral-50 p-4 sm:p-5 space-y-4">
      <div>
        <h2 className="text-base font-bold text-neutral-900">Transferencia a Bancor</h2>
        <p className="mt-1 text-sm text-neutral-600">
          {orderReference
            ? 'Transferí desde tu banco o billetera. Después se abrirá WhatsApp para adjuntar el comprobante; el pedido queda pendiente hasta que la vendedora verifique la acreditación.'
            : 'Completá tus datos para registrar el pedido y obtener la referencia. Hacé la transferencia después, usando esa referencia.'}
        </p>
      </div>

      <div className="rounded-xl border border-neutral-200 bg-white p-3">
        <span className="text-xs font-medium uppercase tracking-wide text-neutral-500">
          Monto exacto
        </span>
        <div className="mt-0.5 flex flex-wrap items-center gap-2">
          <p className="text-xl font-bold text-neutral-900">{formatPrice(monto)}</p>
          <button
            type="button"
            onClick={() => void copiarTexto(String(monto), 'monto')}
            className="min-h-9 rounded-lg bg-neutral-200 px-2.5 text-xs font-semibold text-neutral-800 hover:bg-neutral-300 cursor-pointer"
          >
            {copiado === 'monto' ? '¡Copiado!' : 'Copiar monto'}
          </button>
        </div>
      </div>

      <div className="space-y-3 text-sm text-neutral-700">
        <p>
          <span className="font-semibold text-neutral-900">Banco:</span>{' '}
          Bancor (Banco de la Provincia de Córdoba)
        </p>
        <p>
          <span className="font-semibold text-neutral-900">Titular:</span>{' '}
          {datosTransferencia.titular || 'No configurado'}
        </p>
        {datosTransferencia.cuenta && (
          <p>
            <span className="font-semibold text-neutral-900">Tipo / número de cuenta:</span>{' '}
            {datosTransferencia.cuenta}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-neutral-900">Alias:</span>
          <span className="break-all rounded-lg border border-neutral-200 bg-white px-3 py-1.5 font-mono text-xs">
            {datosTransferencia.alias || 'No configurado'}
          </span>
          {datosTransferencia.alias && (
            <button
              type="button"
              onClick={() => void copiarTexto(datosTransferencia.alias, 'alias')}
              className="min-h-9 rounded-lg bg-neutral-900 px-3 text-xs font-semibold text-white hover:bg-neutral-800 cursor-pointer"
            >
              {copiado === 'alias' ? '¡Copiado!' : 'Copiar alias'}
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-neutral-900">CBU:</span>
          <span className="break-all font-mono text-xs">
            {datosTransferencia.cbu || 'No configurado'}
          </span>
          {datosTransferencia.cbu && (
            <button
              type="button"
              onClick={() => void copiarTexto(datosTransferencia.cbu, 'cbu')}
              className="min-h-9 rounded-lg border border-neutral-300 bg-white px-2.5 text-xs font-medium text-neutral-700 hover:bg-neutral-100 cursor-pointer"
            >
              {copiado === 'cbu' ? '¡Copiado!' : 'Copiar CBU'}
            </button>
          )}
        </div>
      </div>

      {orderReference && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-neutral-200 bg-white p-3">
          <span className="text-sm font-semibold text-neutral-900">Referencia / motivo:</span>
          <span className="font-mono text-sm text-neutral-700">{orderReference}</span>
          <button
            type="button"
            onClick={() => void copiarTexto(orderReference, 'referencia')}
            className="min-h-9 rounded-lg border border-neutral-300 px-2.5 text-xs font-medium text-neutral-700 hover:bg-neutral-100 cursor-pointer"
          >
            {copiado === 'referencia' ? '¡Copiada!' : 'Copiar referencia'}
          </button>
        </div>
      )}

      {!transferenciaConfigurada && (
        <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
          La cuenta Bancor todavía no está configurada. No se podrá preparar un pedido por transferencia hasta completar titular, alias y CBU.
        </p>
      )}

      {errorCopiado && (
        <p role="status" className="text-xs text-red-700">{errorCopiado}</p>
      )}
    </div>
  );
}
