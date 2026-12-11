const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

interface Pedido {
  id: string;
  metodo_pago: string;
  estado: string;
  transferencia_informada_at: string | null;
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
  if (!supabaseUrl || !serviceKey) {
    console.error('Faltan secretos de Supabase para registrar el aviso de transferencia.');
    return jsonResponse({ error: 'No pudimos registrar el aviso.' }, 500);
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
    `${apiUrl}/pedidos?id=eq.${encodeURIComponent(body.orderId)}&select=id,metodo_pago,estado,transferencia_informada_at`,
    { headers },
  );
  if (!orderResponse.ok) {
    console.error('No se pudo consultar el pedido.', await orderResponse.text());
    return jsonResponse({ error: 'No pudimos validar el pedido.' }, 500);
  }

  const orders = await orderResponse.json() as Pedido[];
  const order = orders[0];
  if (!order) return jsonResponse({ error: 'No encontramos el pedido.' }, 404);
  if (order.metodo_pago !== 'transferencia') {
    return jsonResponse({ error: 'El pedido no corresponde a una transferencia.' }, 409);
  }
  if (order.estado !== 'pendiente') {
    return jsonResponse({ error: 'El pedido ya no está pendiente de verificación.' }, 409);
  }
  if (order.transferencia_informada_at) {
    return jsonResponse({ reportado: true, reportadoAt: order.transferencia_informada_at });
  }

  const updateResponse = await fetch(
    `${apiUrl}/pedidos?id=eq.${encodeURIComponent(body.orderId)}&metodo_pago=eq.transferencia&estado=eq.pendiente&transferencia_informada_at=is.null`,
    {
      method: 'PATCH',
      headers: { ...headers, Prefer: 'return=representation' },
      body: JSON.stringify({ transferencia_informada_at: new Date().toISOString() }),
    },
  );
  if (!updateResponse.ok) {
    console.error('No se pudo guardar el aviso de transferencia.', await updateResponse.text());
    return jsonResponse({ error: 'No pudimos guardar el aviso de transferencia.' }, 500);
  }

  const updatedOrders = await updateResponse.json() as Pedido[];
  const updatedOrder = updatedOrders[0];
  if (!updatedOrder) {
    return jsonResponse({ error: 'El pedido cambió de estado. Actualizá la página y verificá su estado.' }, 409);
  }

  return jsonResponse({ reportado: true, reportadoAt: updatedOrder.transferencia_informada_at });
});
