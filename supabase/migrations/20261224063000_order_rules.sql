-- Reglas de pedidos: vencimiento a las 48 horas, máximo de 10 unidades y aviso si cambió el precio.
-- Se puede ejecutar más de una vez. No modifica pedidos con más de 48 horas.
begin;

alter table public.pedidos
  add column if not exists vence_at timestamptz;

update public.pedidos
set vence_at = created_at + interval '48 hours'
where vence_at is null
  and estado::text = 'pendiente'
  and metodo_pago::text = 'transferencia'
  and transferencia_informada_at is null
  and stock_controlado
  and created_at > now() - interval '48 hours';

create or replace function public.crear_pedido_con_stock(
  p_cliente_nombre text,
  p_cliente_telefono text,
  p_cliente_email text,
  p_metodo_pago text,
  p_tipo_entrega text,
  p_direccion_envio text,
  p_notas text,
  p_items jsonb
)
returns table (pedido_id uuid, total numeric)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pedido public.pedidos;
  v_pedido_id uuid;
  v_total numeric := 0;
  v_item record;
  v_producto_id uuid;
  v_producto_nombre text;
  v_talle text;
  v_color text;
  v_precio numeric;
  v_unidades integer := 0;
begin
  if nullif(trim(p_cliente_nombre), '') is null
    or nullif(trim(p_cliente_telefono), '') is null
    or p_metodo_pago is null
    or p_metodo_pago not in ('transferencia', 'efectivo')
    or p_tipo_entrega is null
    or p_tipo_entrega not in ('envio', 'retiro')
    or (p_tipo_entrega = 'envio' and nullif(trim(p_direccion_envio), '') is null)
  then
    raise exception using
      errcode = '22023',
      message = 'DATOS_PEDIDO_INVALIDOS';
  end if;

  if jsonb_typeof(p_items) is distinct from 'array' then
    raise exception using
      errcode = '22023',
      message = 'ARTICULOS_PEDIDO_INVALIDOS';
  end if;

  if jsonb_array_length(p_items) = 0 then
    raise exception using
      errcode = '22023',
      message = 'ARTICULOS_PEDIDO_INVALIDOS';
  end if;

  v_pedido := jsonb_populate_record(
    null::public.pedidos,
    jsonb_build_object(
      'cliente_nombre', trim(p_cliente_nombre),
      'cliente_telefono', trim(p_cliente_telefono),
      'cliente_email', nullif(trim(p_cliente_email), ''),
      'metodo_pago', p_metodo_pago,
      'tipo_entrega', p_tipo_entrega,
      'direccion_envio', case
        when p_tipo_entrega = 'envio' then trim(p_direccion_envio)
        else null
      end,
      'notas', nullif(trim(p_notas), ''),
      'estado', 'pendiente'
    )
  );

  insert into public.pedidos (
    user_id,
    cliente_nombre,
    cliente_telefono,
    cliente_email,
    metodo_pago,
    tipo_entrega,
    direccion_envio,
    notas,
    total,
    estado,
    stock_controlado,
    stock_descontado,
    vence_at
  )
  values (
    auth.uid(),
    v_pedido.cliente_nombre,
    v_pedido.cliente_telefono,
    v_pedido.cliente_email,
    v_pedido.metodo_pago,
    v_pedido.tipo_entrega,
    v_pedido.direccion_envio,
    v_pedido.notas,
    0,
    v_pedido.estado,
    true,
    true,
    case when p_metodo_pago = 'transferencia' then now() + interval '48 hours' end
  )
  returning id into v_pedido_id;

  for v_item in
    select articulos.variante_id, sum(articulos.cantidad)::integer as cantidad, max(articulos.precio) as precio
    from jsonb_to_recordset(p_items) as articulos(variante_id uuid, cantidad integer, precio numeric)
    group by articulos.variante_id
    order by articulos.variante_id
  loop
    if v_item.variante_id is null or v_item.cantidad is null or v_item.cantidad <= 0 then
      raise exception using
        errcode = '22023',
        message = 'ARTICULOS_PEDIDO_INVALIDOS';
    end if;

    v_unidades := v_unidades + v_item.cantidad;
    if v_unidades > 10 then
      raise exception using
        errcode = 'P0001',
        message = 'LIMITE_UNIDADES';
    end if;

    update public.variantes as variante
    set stock = variante.stock - v_item.cantidad
    from public.productos as producto
    where variante.id = v_item.variante_id
      and producto.id = variante.producto_id
      and producto.activo is true
      and variante.stock >= v_item.cantidad
    returning variante.producto_id, variante.talle, variante.color, producto.nombre, producto.precio
      into v_producto_id, v_talle, v_color, v_producto_nombre, v_precio;

    if not found then
      raise exception using
        errcode = 'P0001',
        message = 'STOCK_INSUFICIENTE';
    end if;

    -- El precio que vio quien compra es opcional: solo sirve para avisarle si cambió.
    if v_item.precio is not null and v_item.precio <> v_precio then
      raise exception using
        errcode = 'P0001',
        message = 'PRECIO_CAMBIADO';
    end if;

    insert into public.pedido_items (
      pedido_id,
      producto_id,
      variante_id,
      nombre_producto,
      talle,
      color,
      cantidad,
      precio_unitario
    )
    values (
      v_pedido_id,
      v_producto_id,
      v_item.variante_id,
      v_producto_nombre,
      v_talle,
      v_color,
      v_item.cantidad,
      v_precio
    );

    v_total := v_total + (v_precio * v_item.cantidad);
  end loop;

  update public.pedidos
  set total = v_total
  where id = v_pedido_id;

  return query select v_pedido_id, v_total;
end;
$$;

create or replace function public.ajustar_stock_al_cambiar_estado_pedido()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item record;
begin
  if new.estado::text = old.estado::text then
    return new;
  end if;

  -- Si la tienda cambia el estado, el pedido queda en sus manos y ya no vence solo.
  new.vence_at := null;

  if not old.stock_controlado then
    return new;
  end if;

  if old.stock_descontado and new.estado::text = 'cancelado' then
    for v_item in
      select pedido_item.variante_id, sum(pedido_item.cantidad)::integer as cantidad
      from public.pedido_items as pedido_item
      where pedido_item.pedido_id = old.id
      group by pedido_item.variante_id
      order by pedido_item.variante_id
    loop
      update public.variantes
      set stock = stock + v_item.cantidad
      where id = v_item.variante_id;

      if not found then
        raise exception using
          errcode = 'P0001',
          message = 'NO_SE_PUDO_LIBERAR_STOCK';
      end if;
    end loop;

    new.stock_descontado := false;
  elsif not old.stock_descontado
    and old.estado::text = 'cancelado'
    and new.estado::text <> 'cancelado'
  then
    for v_item in
      select pedido_item.variante_id, sum(pedido_item.cantidad)::integer as cantidad
      from public.pedido_items as pedido_item
      where pedido_item.pedido_id = old.id
      group by pedido_item.variante_id
      order by pedido_item.variante_id
    loop
      update public.variantes
      set stock = stock - v_item.cantidad
      where id = v_item.variante_id
        and stock >= v_item.cantidad;

      if not found then
        raise exception using
          errcode = 'P0001',
          message = 'STOCK_INSUFICIENTE';
      end if;
    end loop;

    new.stock_descontado := true;
  end if;

  return new;
end;
$$;

create or replace function public.cancelar_pedidos_vencidos()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_cancelados integer := 0;
begin
  for v_id in
    select id
    from public.pedidos
    where vence_at <= now()
      and estado::text = 'pendiente'
      and metodo_pago::text = 'transferencia'
      and transferencia_informada_at is null
    order by vence_at
    for update skip locked
  loop
    -- Un pedido con problemas no frena a los demás.
    begin
      update public.pedidos set estado = 'cancelado' where id = v_id;
      v_cancelados := v_cancelados + 1;
    exception when others then
      raise warning 'No se pudo cancelar el pedido vencido %: %', v_id, sqlerrm;
    end;
  end loop;

  return v_cancelados;
end;
$$;

revoke all on function public.cancelar_pedidos_vencidos() from public, anon, authenticated;

-- Los pedidos solo se crean con crear_pedido_con_stock, nunca directo en las tablas.
drop policy if exists "Crear pedidos publico" on public.pedidos;
drop policy if exists "Crear items de pedido publico" on public.pedido_items;
revoke insert on table public.pedidos, public.pedido_items from anon, authenticated;

-- Storage necesita permiso de lectura para poder borrar la foto anterior de un producto.
drop policy if exists "Solo admin ve fotos" on storage.objects;
create policy "Solo admin ve fotos" on storage.objects
  for select to authenticated
  using (bucket_id = 'prendas' and public.es_admin());

create extension if not exists pg_cron with schema pg_catalog;

select cron.schedule(
  'cancelar-pedidos-vencidos',
  '*/15 * * * *',
  'select public.cancelar_pedidos_vencidos()'
);

commit;
