alter table public.pedidos
  add column if not exists transferencia_informada_at timestamptz;
