import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { formatPrice } from '../lib/formatPrice';

interface TransferQRBoxProps {
  monto: number;
}

export function TransferQRBox({ monto }: TransferQRBoxProps) {
  const [copiado, setCopiado] = useState<'alias' | 'cbu' | 'monto' | null>(null);

  const alias = (import.meta.env.VITE_TRANSFER_ALIAS as string) || 'ALIAS.NO.CONFIGURADO';
  const cbu = (import.meta.env.VITE_TRANSFER_CBU as string) || '';
  const titular = (import.meta.env.VITE_TRANSFER_TITULAR as string) || 'Titular Coraggiosso';

  const qrPayload = `ALIAS:${alias}|CBU:${cbu}|MONTO:${monto.toFixed(2)}`;

  const copiarTexto = async (texto: string, campo: 'alias' | 'cbu' | 'monto') => {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(campo);
      setTimeout(() => setCopiado(null), 2000);
    } catch {
      // Ignorar si el navegador bloquea el acceso al portapapeles
    }
  };

  return (
    <div className="rounded-2xl border border-neutral-300 bg-neutral-50 p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row items-center gap-4">
        <div className="p-3 bg-white rounded-xl border border-neutral-200 shrink-0">
          <QRCodeSVG value={qrPayload} size={148} />
        </div>

        <div className="flex-1 w-full space-y-2.5 text-center sm:text-left">
          <div>
            <span className="text-xs font-medium uppercase tracking-wide text-neutral-500">
              Monto exacto a transferir
            </span>
            <div className="flex items-center justify-center sm:justify-start gap-2 mt-0.5">
              <p className="text-2xl font-bold text-neutral-900">
                {formatPrice(monto)}
              </p>
              <button
                type="button"
                onClick={() => copiarTexto(monto.toString(), 'monto')}
                className="px-2.5 py-1 rounded-lg bg-neutral-200 hover:bg-neutral-300 text-xs font-semibold text-neutral-800 cursor-pointer"
              >
                {copiado === 'monto' ? '¡Copiado!' : 'Copiar monto'}
              </button>
            </div>
          </div>

          <div className="text-xs text-neutral-600">
            <span className="font-medium text-neutral-800">Titular:</span> {titular}
          </div>

          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
            <div className="px-3 py-1.5 rounded-lg bg-white border border-neutral-200 text-xs font-mono text-neutral-900">
              {alias}
            </div>
            <button
              type="button"
              onClick={() => copiarTexto(alias, 'alias')}
              className="px-3 py-1.5 rounded-lg bg-neutral-900 text-white text-xs font-semibold hover:bg-neutral-800 cursor-pointer"
            >
              {copiado === 'alias' ? '¡Alias copiado!' : 'Copiar alias'}
            </button>
          </div>

          {cbu && (
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <span className="text-xs font-mono text-neutral-600 break-all">{cbu}</span>
              <button
                type="button"
                onClick={() => copiarTexto(cbu, 'cbu')}
                className="px-2.5 py-1 rounded-lg border border-neutral-300 bg-white text-xs font-medium text-neutral-700 hover:bg-neutral-100 cursor-pointer"
              >
                {copiado === 'cbu' ? '¡CBU copiado!' : 'Copiar CBU'}
              </button>
            </div>
          )}
        </div>
      </div>

      <p className="text-xs text-neutral-500">
        Confirmá el pedido abajo para reservar tus prendas. Tu orden quedará pendiente hasta que verifiquemos la acreditación.
      </p>
    </div>
  );
}