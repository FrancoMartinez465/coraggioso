export const datosTransferencia = {
  titular: (import.meta.env.VITE_TRANSFER_TITULAR as string | undefined)?.trim() ?? '',
  alias: (import.meta.env.VITE_TRANSFER_ALIAS as string | undefined)?.trim() ?? '',
  cbu: (import.meta.env.VITE_TRANSFER_CBU as string | undefined)?.trim() ?? '',
  cuenta: (import.meta.env.VITE_TRANSFER_CUENTA as string | undefined)?.trim() ?? '',
};

export const transferenciaConfigurada = Boolean(
  datosTransferencia.titular && datosTransferencia.alias && datosTransferencia.cbu
);
