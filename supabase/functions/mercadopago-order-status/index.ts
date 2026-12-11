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

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (request.method !== 'POST') return jsonResponse({ error: 'Método no permitido.' }, 405);

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !serviceKey) {
    console.error('Faltan secretos de Supabase para consultar el pedido.');
    return jsonResponse({ error: 'No pudimos consultar el estado del pedido.' }, 500);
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

  const response = await fetch(
    `${supabaseUrl.replace(/\/$/, '')}/rest/v1/pedidos?id=eq.${body.orderId}&select=id,metodo_pago,estado`,
    {
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
      },
    },
  );
  if (!response.ok) {
    console.error('No se pudo consultar el estado del pedido.', await response.text());
    return jsonResponse({ error: 'No pudimos consultar el estado del pedido.' }, 500);
  }

  const orders = await response.json() as Pedido[];
  const order = orders[0];
  if (!order) return jsonResponse({ error: 'No encontramos el pedido.' }, 404);
  if (order.metodo_pago !== 'transferencia') {
    return jsonResponse({ error: 'El pedido no corresponde a un pago por transferencia.' }, 409);
  }

  return jsonResponse({ estado: order.estado });
});
