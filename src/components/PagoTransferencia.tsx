import { useState } from 'react';
import { referenciaPedido, registrarAvisoTransferencia } from '../lib/pedidos';
import { BankTransferDetails } from './BankTransferDetails';

interface PagoTransferenciaProps {
  pedidoId: string;
  monto: number;
  whatsappUrl: string | null;
  onInformada: () => void;
}

/** Datos para transferir y aviso de pago. Lo usan el final de la compra y "Mis pedidos". */
export function PagoTransferencia({ pedidoId, monto, whatsappUrl, onInformada }: PagoTransferenciaProps) {
  const [avisando, setAvisando] = useState(false);
  const [error, setError] = useState(false);

  const informar = async () => {
    if (avisando) return;
    if (whatsappUrl) window.open(whatsappUrl, '_blank', 'noopener,noreferrer');
    setAvisando(true);
    setError(false);
    const registrada = await registrarAvisoTransferencia(pedidoId);
    setAvisando(false);
    if (registrada) onInformada();
    else setError(true);
  };

  return (
    <div className="space-y-4">
      <BankTransferDetails monto={monto} orderReference={referenciaPedido(pedidoId)} />
      {error && (
        <div role="alert" className="aviso aviso-error">
          El pedido ya está creado, pero no pudimos guardar el aviso. No vuelvas a transferir: reintentá
          el aviso o compartí el comprobante con la tienda.
          {whatsappUrl && (
            <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="mt-1 block font-semibold underline underline-offset-4">
              Enviar comprobante por WhatsApp
            </a>
          )}
        </div>
      )}
      <button type="button" onClick={() => void informar()} disabled={avisando} className="btn btn-primario w-full">
        {avisando ? 'Registrando aviso...' : error ? 'Reintentar aviso' : 'Ya transferí'}
      </button>
      <p className="text-sm leading-relaxed text-neutral-600">
        {whatsappUrl
          ? 'Se abrirá WhatsApp para que adjuntes el comprobante. '
          : 'Guardá la referencia y el comprobante. '}
        La tienda confirma el pedido cuando ve el dinero acreditado.
      </p>
    </div>
  );
}
