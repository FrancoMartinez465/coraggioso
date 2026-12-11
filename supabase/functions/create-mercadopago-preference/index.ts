const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

interface Pedido {
  id: string;
  metodo_pago: string;
  estado: string;
}

interface PedidoItem {
  id: string;
  producto_id: string;
  variante_id: string;
  cantidad: number;
  talle: string;
  color: string;
}

interface Producto {
  id: string;
  nombre: string;
  precio: number;
  activo: boolean;
}

interface Variante {
  id: string;
  producto_id: string;
  stock: number;
}

interface PreferenceItem {
  id: string;
  title: string;
  quantity: number;
  unit_price: number;
  currency_id: 'ARS';
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function isUuid(value: unknown): value is string {
  return typeof value === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function serviceHeaders(serviceKey: string) {
  return {
    apikey: serviceKey,
    Authorization: `Bearer ${serviceKey}`,
    'Content-Type': 'application/json',
  };
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (request.method !== 'POST') return jsonResponse({ error: 'Método no permitido.' }, 405);

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const accessToken = Deno.env.get('MERCADOPAGO_ACCESS_TOKEN');
  const siteUrl = Deno.env.get('SITE_URL');
  if (!supabaseUrl || !serviceKey || !accessToken || !siteUrl) {
    console.error('Faltan secretos requeridos para crear el checkout.');
    return jsonResponse({ error: 'El servicio de pago no está configurado.' }, 500);
  }

  let body: { orderId?: unknown };
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Solicitud inválida.' }, 400);
  }
  if (!body || typeof body !== 'object' || Array.isArray(body) || !isUuid(body.orderId)) {
    return jsonResponse({ error: 'El pedido indicado no es válido.' }, 400);
  }

  const apiUrl = `${supabaseUrl.replace(/\/$/, '')}/rest/v1`;
  const headers = serviceHeaders(serviceKey);
  const orderResponse = await fetch(
    `${apiUrl}/pedidos?id=eq.${body.orderId}&select=id,metodo_pago,estado`,
    { headers },
  );
  if (!orderResponse.ok) {
    console.error('No se pudo consultar el pedido.', await orderResponse.text());
    return jsonResponse({ error: 'No pudimos validar el pedido.' }, 500);
  }

  const orders = await orderResponse.json() as Pedido[];
  const order = orders[0];
  if (!order) return jsonResponse({ error: 'No encontramos el pedido.' }, 404);
  if (order.metodo_pago !== 'transferencia' || order.estado !== 'pendiente') {
    return jsonResponse({ error: 'El pedido no está disponible para pagar.' }, 409);
  }

  const itemsResponse = await fetch(
    `${apiUrl}/pedido_items?pedido_id=eq.${body.orderId}&select=id,producto_id,variante_id,cantidad,talle,color`,
    { headers },
  );
  if (!itemsResponse.ok) {
    console.error('No se pudieron consultar los artículos del pedido.', await itemsResponse.text());
    return jsonResponse({ error: 'No pudimos validar los artículos del pedido.' }, 500);
  }

  const orderItems = await itemsResponse.json() as PedidoItem[];
  if (orderItems.length === 0 || orderItems.length > 30) {
    return jsonResponse({ error: 'El pedido no tiene artículos válidos.' }, 400);
  }

  const preferenceItems: PreferenceItem[] = [];
  let total = 0;

  for (const item of orderItems) {
    if (!Number.isInteger(item.cantidad) || item.cantidad < 1) {
      return jsonResponse({ error: 'La cantidad de un artículo no es válida.' }, 400);
    }

    const [productResponse, variantResponse] = await Promise.all([
      fetch(
        `${apiUrl}/productos?id=eq.${item.producto_id}&select=id,nombre,precio,activo`,
        { headers },
      ),
      fetch(
        `${apiUrl}/variantes?id=eq.${item.variante_id}&select=id,producto_id,stock`,
        { headers },
      ),
    ]);

    if (!productResponse.ok || !variantResponse.ok) {
      console.error('No se pudo validar el producto o su variante.');
      return jsonResponse({ error: 'No pudimos validar el inventario.' }, 500);
    }

    const products = await productResponse.json() as Producto[];
    const variants = await variantResponse.json() as Variante[];
    const product = products[0];
    const variant = variants[0];
    const unitPrice = Number(product?.precio);
    if (
      !product ||
      !variant ||
      !product.activo ||
      variant.producto_id !== product.id ||
      !Number.isInteger(variant.stock) ||
      variant.stock < item.cantidad ||
      !Number.isFinite(unitPrice) ||
      unitPrice <= 0
    ) {
      return jsonResponse({ error: 'Una prenda ya no está disponible en esa cantidad.' }, 409);
    }

    total += unitPrice * item.cantidad;
    preferenceItems.push({
      id: item.producto_id,
      title: `${product.nombre} · ${item.talle} · ${item.color}`,
      quantity: item.cantidad,
      unit_price: unitPrice,
      currency_id: 'ARS',
    });

    const snapshotResponse = await fetch(`${apiUrl}/pedido_items?id=eq.${item.id}`, {
      method: 'PATCH',
      headers: { ...headers, Prefer: 'return=minimal' },
      body: JSON.stringify({ precio_unitario: unitPrice }),
    });
    if (!snapshotResponse.ok) {
      console.error('No se pudo actualizar el precio del artículo.', await snapshotResponse.text());
      return jsonResponse({ error: 'No pudimos actualizar el importe del pedido.' }, 500);
    }
  }

  total = Math.round(total * 100) / 100;
  if (!Number.isFinite(total) || total <= 0) {
    return jsonResponse({ error: 'El total del pedido no es válido.' }, 400);
  }

  const totalResponse = await fetch(`${apiUrl}/pedidos?id=eq.${body.orderId}`, {
    method: 'PATCH',
    headers: { ...headers, Prefer: 'return=minimal' },
    body: JSON.stringify({ total }),
  });
  if (!totalResponse.ok) {
    console.error('No se pudo guardar el total validado.', await totalResponse.text());
    return jsonResponse({ error: 'No pudimos guardar el importe del pedido.' }, 500);
  }

  const preferenceBody: Record<string, unknown> = {
    items: preferenceItems,
    external_reference: body.orderId,
    notification_url: `${supabaseUrl.replace(/\/$/, '')}/functions/v1/mercadopago-webhook`,
    metadata: { order_id: body.orderId },
    payment_methods: {
      excluded_payment_types: [
        { id: 'credit_card' },
        { id: 'debit_card' },
        { id: 'prepaid_card' },
      ],
    },
  };

  let parsedSiteUrl: URL;
  try {
    parsedSiteUrl = new URL(siteUrl);
  } catch {
    return jsonResponse({ error: 'La URL del sitio configurada no es válida.' }, 500);
  }
  if (parsedSiteUrl.protocol !== 'https:') {
    return jsonResponse({ error: 'La URL del sitio debe usar HTTPS.' }, 500);
  }
  const returnUrl = `${parsedSiteUrl.toString().replace(/\/$/, '')}/?pago=retorno&pedido=${encodeURIComponent(body.orderId)}`;
  preferenceBody.back_urls = {
    success: returnUrl,
    pending: returnUrl,
    failure: returnUrl,
  };
  preferenceBody.auto_return = 'approved';

  const preferenceResponse = await fetch('https://api.mercadopago.com/checkout/preferences', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      'X-Idempotency-Key': crypto.randomUUID(),
    },
    body: JSON.stringify(preferenceBody),
  });
  const preference = await preferenceResponse.json();
  if (!preferenceResponse.ok || typeof preference.init_point !== 'string') {
    console.error('Mercado Pago no pudo crear la preferencia.', preference);
    return jsonResponse({ error: 'Mercado Pago no pudo preparar el pago.' }, 502);
  }

  return jsonResponse({ initPoint: preference.init_point, total });
});
