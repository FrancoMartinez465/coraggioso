alter table public.productos
  add column if not exists categoria text;

alter table public.productos
  add constraint productos_categoria_check
  check (categoria is null or categoria in ('Carteras', 'Midoris', 'Accesorios'));
