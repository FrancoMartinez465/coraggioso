import { supabase } from './supabase';

type StockChangeCallback = (varianteId: string, stock: number) => void;

function isVariantStockUpdate(value: unknown): value is { id: string; stock: number } {
  return typeof value === 'object'
    && value !== null
    && 'id' in value
    && typeof value.id === 'string'
    && 'stock' in value
    && typeof value.stock === 'number';
}

export function subscribeToVariantStockChanges(
  channelName: string,
  onStockChange: StockChangeCallback
): () => void {
  const channel = supabase
    .channel(channelName)
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'variantes' }, (payload) => {
      if (!isVariantStockUpdate(payload.new)) return;
      onStockChange(payload.new.id, payload.new.stock);
    })
    .subscribe((status, errorRealtime) => {
      if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        console.error('No se pudieron recibir actualizaciones de stock en tiempo real.', errorRealtime);
      }
    });

  return () => {
    void supabase.removeChannel(channel);
  };
}
