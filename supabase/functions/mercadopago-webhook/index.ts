interface MercadoPagoPayment {
  status: string;
  currency_id: string;
  transaction_amount: number;
  external_reference: string | null;
}

interface Pedido {
  id: string;
  metodo_pago: string;
  estado: string;
  total: number;
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function serviceHeaders(serviceKey: string) {
  return {
    apikey: serviceKey,
    Authorization: `Bearer ${serviceKey}`,
    'Content-Type': 'application/json',
  };
}

Deno.serve(async (request) => {
  if (request.method !== 'POST') return jsonResponse({ error: 'Método no permitido.' }, 405);

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const accessToken = Deno.env.get('MERCADOPAGO_ACCESS_TOKEN');
  if (!supabaseUrl || !serviceKey || !accessToken) {
    console.error('Faltan secretos requeridos para procesar la notificación.');
    return jsonResponse({ error: 'El servicio de pago no está configurado.' }, 500);
  }

  const url = new URL(request.url);
  let body: { type?: string; topic?: string; data?: { id?: string | number } } = {};
  try {
    const parsedBody: unknown = await request.json();
    if (
      parsedBody &&
      typeof parsedBody === 'object' &&
      !Array.isArray(parsedBody)
    ) {
      body = parsedBody as typeof body;
    }
  } catch {
    if (!url.searchParams.has('id') && !url.searchParams.has('data.id')) {
      return jsonResponse({ error: 'Notificación inválida.' }, 400);
    }
  }

  const type = url.searchParams.get('type') ?? body.type ?? body.topic ?? '';
  if (type && !type.includes('payment')) return jsonResponse({ received: true });

  const paymentId = url.searchParams.get('data.id') ??
    url.searchParams.get('id') ??
    (body.data?.id === undefined ? '' : String(body.data.id));
  if (!/^\d+$/.test(paymentId)) return jsonResponse({ error: 'Identificador de pago inválido.' }, 400);

  const paymentResponse = await fetch(
    `https://api.mercadopago.com/v1/payments/${encodeURIComponent(paymentId)}`,
    { headers: { Authorization: `Bearer ${accessToken}` } },
  );
  if (!paymentResponse.ok) {
    console.error('No se pudo consultar el estado del pago.', await paymentResponse.text());
    return jsonResponse({ error: 'No pudimos verificar el pago.' }, 502);
  }

  const payment = await paymentResponse.json() as MercadoPagoPayment;
  if (payment.status !== 'approved') return jsonResponse({ received: true });
  if (!payment.external_reference || payment.currency_id !== 'ARS') {
    console.error('El pago aprobado no contiene una referencia o moneda válida.');
    return jsonResponse({ received: true });
  }

  const apiUrl = `${supabaseUrl.replace(/\/$/, '')}/rest/v1`;
  const orderResponse = await fetch(
    `${apiUrl}/pedidos?id=eq.${encodeURIComponent(payment.external_reference)}&select=id,metodo_pago,estado,total`,
    { headers: serviceHeaders(serviceKey) },
  );
  if (!orderResponse.ok) {
    console.error('No se pudo consultar el pedido asociado al pago.', await orderResponse.text());
    return jsonResponse({ error: 'No pudimos verificar el pedido.' }, 500);
  }

  const orders = await orderResponse.json() as Pedido[];
  const order = orders[0];
  if (!order || order.metodo_pago !== 'transferencia' || order.estado === 'cancelado') {
    console.error('El pago aprobado no coincide con un pedido pendiente válido.');
    return jsonResponse({ received: true });
  }

  const paidCents = Math.round(Number(payment.transaction_amount) * 100);
  const orderCents = Math.round(Number(order.total) * 100);
  if (!Number.isFinite(paidCents) || paidCents !== orderCents) {
    console.error('El monto aprobado no coincide con el total del pedido.');
    return jsonResponse({ received: true });
  }
  if (order.estado === 'pagado' || order.estado === 'preparando' || order.estado === 'entregado') {
    return jsonResponse({ received: true });
  }

  const updateResponse = await fetch(
    `${apiUrl}/pedidos?id=eq.${encodeURIComponent(order.id)}&estado=eq.pendiente`,
    {
      method: 'PATCH',
      headers: { ...serviceHeaders(serviceKey), Prefer: 'return=minimal' },
      body: JSON.stringify({ estado: 'pagado' }),
    },
  );
  if (!updateResponse.ok) {
    console.error('No se pudo actualizar el estado del pedido.', await updateResponse.text());
    return jsonResponse({ error: 'No pudimos actualizar el pedido.' }, 500);
  }

  return jsonResponse({ received: true });
});
