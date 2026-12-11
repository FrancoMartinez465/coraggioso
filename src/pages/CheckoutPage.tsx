import { useCallback, useRef, useState, type FormEvent } from 'react';
import { supabase, type MetodoPago, type Perfil, type TipoEntrega } from '../lib/supabase';
import { useCart } from '../context/CartContext';
import { BankTransferDetails } from '../components/BankTransferDetails';
import { transferenciaConfigurada } from '../lib/transferDetails';
import { formatPrice } from '../lib/formatPrice';

interface CheckoutPageProps {
  perfil: Perfil | null;
  onSuccess: () => void;
  onBack: () => void;
}

const mensajeErrorAvisoTransferencia =
  'El pedido ya está creado, pero no pudimos guardar el aviso. No vuelvas a transferir. Compartí el comprobante por el canal habitual para que la vendedora verifique el ingreso en Bancor.';
const numeroTiendaWhatsapp =
  ((import.meta.env.VITE_STORE_WHATSAPP as string | undefined) ?? '').replace(/\D/g, '');
const whatsappConfigurado = /^\d{10,15}$/.test(numeroTiendaWhatsapp);

interface DireccionGeoref {
  nomenclatura: string;
}

const provinciasArgentina = [
  'Buenos Aires',
  'Catamarca',
  'Chaco',
  'Chubut',
  'Ciudad Autónoma de Buenos Aires',
  'Córdoba',
  'Corrientes',
  'Entre Ríos',
  'Formosa',
  'Jujuy',
  'La Pampa',
  'La Rioja',
  'Mendoza',
  'Misiones',
  'Neuquén',
  'Río Negro',
  'Salta',
  'San Juan',
  'San Luis',
  'Santa Cruz',
  'Santa Fe',
  'Santiago del Estero',
  'Tierra del Fuego',
  'Tucumán',
];

function esDireccionGeoref(valor: unknown): valor is DireccionGeoref {
  return typeof valor === 'object'
    && valor !== null
    && 'nomenclatura' in valor
    && typeof valor.nomenclatura === 'string';
}

export function CheckoutPage({ perfil, onSuccess, onBack }: CheckoutPageProps) {
  const { items, subtotal, totalItems, clearCart } = useCart();

  const [nombre, setNombre] = useState(perfil?.nombre ?? '');
  const [telefono, setTelefono] = useState(perfil?.telefono ?? '');
  const [email, setEmail] = useState(perfil?.email ?? '');
  const [tipoEntrega, setTipoEntrega] = useState<TipoEntrega>('retiro');
  const [direccion, setDireccion] = useState(perfil?.direccion ?? '');
  const [localidad, setLocalidad] = useState('');
  const [provincia, setProvincia] = useState('Córdoba');
  const [detalleDireccion, setDetalleDireccion] = useState('');
  const [direccionesSugeridas, setDireccionesSugeridas] = useState<DireccionGeoref[]>([]);
  const [direccionSeleccionada, setDireccionSeleccionada] = useState<DireccionGeoref | null>(null);
  const [buscandoDireccion, setBuscandoDireccion] = useState(false);
  const [errorDireccion, setErrorDireccion] = useState<string | null>(null);
  const [metodoPago, setMetodoPago] = useState<MetodoPago>('transferencia');
  const [notas, setNotas] = useState('');
  const pedidoEnProceso = useRef(false);

  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorReintentable, setErrorReintentable] = useState(false);
  const [pedidoCreadoId, setPedidoCreadoId] = useState<string | null>(null);
  const [montoPedido, setMontoPedido] = useState<number | null>(null);
  const [whatsappUrl, setWhatsappUrl] = useState<string | null>(null);
  const [transferenciaInformada, setTransferenciaInformada] = useState(false);
  const [avisandoTransferencia, setAvisandoTransferencia] = useState(false);
  const [errorAvisoTransferencia, setErrorAvisoTransferencia] = useState<string | null>(null);
  const userId = perfil?.id;

  const limpiarVerificacionDireccion = () => {
    setDireccionSeleccionada(null);
    setDireccionesSugeridas([]);
    setErrorDireccion(null);
  };

  const buscarDireccion = async () => {
    if (!direccion.trim() || !localidad.trim()) {
      setErrorDireccion('Ingresá la calle, altura y localidad para verificar la dirección.');
      return;
    }

    setBuscandoDireccion(true);
    setErrorDireccion(null);
    setDireccionSeleccionada(null);
    setDireccionesSugeridas([]);

    try {
      const parametros = new URLSearchParams({
        direccion: direccion.trim(),
        localidad: localidad.trim(),
        provincia,
        max: '5',
      });
      const response = await fetch(`https://apis.datos.gob.ar/georef/api/direcciones?${parametros}`);
      if (!response.ok) {
        throw new Error(`GeoRef respondió con estado ${response.status}.`);
      }

      const respuesta: unknown = await response.json();
      if (
        typeof respuesta !== 'object' ||
        respuesta === null ||
        !('direcciones' in respuesta) ||
        !Array.isArray(respuesta.direcciones) ||
        !respuesta.direcciones.every(esDireccionGeoref)
      ) {
        throw new Error('GeoRef devolvió una respuesta con formato inesperado.');
      }

      setDireccionesSugeridas(respuesta.direcciones);
      if (respuesta.direcciones.length === 0) {
        setErrorDireccion('No encontramos esa dirección. Revisá la calle, altura, localidad y provincia.');
      }
    } catch (error) {
      console.error('No se pudo verificar la dirección con GeoRef.', error);
      setErrorDireccion('No pudimos verificar la dirección. Revisá tu conexión e intentá nuevamente.');
    } finally {
      setBuscandoDireccion(false);
    }
  };

  const crearPedido = useCallback(async (ventanaWhatsApp?: Window | null) => {
    if (pedidoEnProceso.current || pedidoCreadoId) {
      ventanaWhatsApp?.close();
      return;
    }
    if (metodoPago === 'transferencia' && !transferenciaConfigurada) {
      setError('La cuenta Bancor todavía no está configurada. Contactá a la tienda antes de continuar.');
      ventanaWhatsApp?.close();
      return;
    }
    if (!nombre.trim() || !telefono.trim()) {
      setError('Completá tu nombre y teléfono de contacto.');
      ventanaWhatsApp?.close();
      return;
    }
    if (tipoEntrega === 'envio' && !direccionSeleccionada) {
      const mensaje = 'Buscá la dirección y elegí una coincidencia para continuar.';
      setErrorDireccion(mensaje);
      setError('Verificá y seleccioná una dirección válida para el envío.');
      ventanaWhatsApp?.close();
      return;
    }

    const direccionCompleta = direccionSeleccionada
      ? `${direccionSeleccionada.nomenclatura}${detalleDireccion.trim() ? ` · ${detalleDireccion.trim()}` : ''}`
      : null;

    pedidoEnProceso.current = true;
    setEnviando(true);
    setError(null);
    setErrorReintentable(false);

    try {
      const { data: pedido, error: errPedido } = await supabase
        .from('pedidos')
        .insert({
          user_id: userId ?? null,
          cliente_nombre: nombre.trim(),
          cliente_telefono: telefono.trim(),
          cliente_email: email.trim() || null,
          metodo_pago: metodoPago,
          tipo_entrega: tipoEntrega,
          direccion_envio: tipoEntrega === 'envio' ? direccionCompleta : null,
          notas: notas.trim() || null,
          total: subtotal,
        })
        .select('id')
        .single();

      if (errPedido || !pedido) {
        setError('No pudimos registrar el pedido. Revisá los datos e intentá nuevamente.');
        setErrorReintentable(Boolean(errPedido));
        pedidoEnProceso.current = false;
        setEnviando(false);
        ventanaWhatsApp?.close();
        return;
      }

      const itemsPayload = items.map((item) => ({
        pedido_id: pedido.id,
        producto_id: item.producto.id,
        variante_id: item.variante.id,
        nombre_producto: item.producto.nombre,
        talle: item.variante.talle,
        color: item.variante.color,
        cantidad: item.cantidad,
        precio_unitario: item.producto.precio,
      }));

      const { error: errItems } = await supabase.from('pedido_items').insert(itemsPayload);
      if (errItems) {
        console.error('No se pudo guardar el detalle del pedido.', errItems);
        setError('El pedido se creó, pero no pudimos guardar sus prendas. Contactanos antes de volver a intentarlo.');
        setErrorReintentable(false);
        pedidoEnProceso.current = false;
        setEnviando(false);
        ventanaWhatsApp?.close();
        return;
      }

      const cantidadProductos = items.reduce((total, item) => total + item.cantidad, 0);
      const mensajeWhatsapp = [
        `Hola, soy ${nombre.trim()}.`,
        cantidadProductos === 1
          ? 'Solicité el siguiente producto:'
          : 'Solicité estos productos:',
        `Pedido: #${pedido.id.slice(0, 8)}`,
        `Teléfono: ${telefono.trim()}`,
        ...items.map(
          (item) =>
            `- ${item.producto.nombre} (${item.variante.talle} · ${item.variante.color}) — ${formatPrice(item.producto.precio)} c/u ×${item.cantidad} = ${formatPrice(item.producto.precio * item.cantidad)}`
        ),
        `Monto total: ${formatPrice(subtotal)}`,
        `Método de pago: ${metodoPago === 'transferencia' ? 'Transferencia bancaria a Bancor (pendiente de verificación)' : 'Efectivo'}`,
        ...(metodoPago === 'transferencia'
          ? ['Después de transferir, adjuntaré el comprobante en este chat para que verifiquen el ingreso.']
          : []),
        tipoEntrega === 'envio'
          ? `Entrega a domicilio\nCalle y ubicación: ${direccionCompleta}`
          : 'Entrega: retiro en punto',
        ...(notas.trim() ? [`Nota: ${notas.trim()}`] : []),
      ].join('\n');
      const linkWhatsapp = whatsappConfigurado
        ? `https://wa.me/${numeroTiendaWhatsapp}?text=${encodeURIComponent(mensajeWhatsapp)}`
        : null;
      setWhatsappUrl(linkWhatsapp);
      if (ventanaWhatsApp) {
        if (linkWhatsapp && !ventanaWhatsApp.closed) {
          ventanaWhatsApp.location.replace(linkWhatsapp);
        } else {
          ventanaWhatsApp.close();
        }
      }
      setMontoPedido(subtotal);
      clearCart();
      setEnviando(false);
      setPedidoCreadoId(pedido.id);
    } catch (error) {
      console.error('No se pudo registrar el pedido.', error);
      setError('No pudimos registrar el pedido por un problema de conexión. Intentá nuevamente.');
      setErrorReintentable(false);
      pedidoEnProceso.current = false;
      setEnviando(false);
      ventanaWhatsApp?.close();
    }
  }, [
    clearCart,
    detalleDireccion,
    direccionSeleccionada,
    email,
    items,
    metodoPago,
    nombre,
    notas,
    pedidoCreadoId,
    subtotal,
    telefono,
    tipoEntrega,
    userId,
  ]);

  const informarTransferencia = useCallback(async () => {
    if (!pedidoCreadoId || avisandoTransferencia) return;

    if (whatsappUrl) {
      window.open(whatsappUrl, '_blank', 'noopener,noreferrer');
    }
    setAvisandoTransferencia(true);
    setErrorAvisoTransferencia(null);
    try {
      const { data, error: reportError } = await supabase.functions.invoke('report-bank-transfer', {
        body: { orderId: pedidoCreadoId },
      });
      if (reportError || data?.reportado !== true) {
        if (reportError) console.error('No se pudo registrar el aviso de transferencia.', reportError);
        setErrorAvisoTransferencia(mensajeErrorAvisoTransferencia);
        return;
      }

      setTransferenciaInformada(true);
    } catch (error) {
      console.error('Falló la solicitud para registrar el aviso de transferencia.', error);
      setErrorAvisoTransferencia(mensajeErrorAvisoTransferencia);
    } finally {
      setAvisandoTransferencia(false);
    }
  }, [avisandoTransferencia, pedidoCreadoId, whatsappUrl]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (tipoEntrega === 'envio' && !direccionSeleccionada) {
      const mensaje = 'Buscá la dirección y elegí una coincidencia para continuar.';
      setErrorDireccion(mensaje);
      setError('Verificá y seleccioná una dirección válida para el envío.');
      return;
    }

    const ventanaWhatsApp = metodoPago === 'efectivo' && whatsappConfigurado
      ? window.open('about:blank', '_blank')
      : null;
    if (ventanaWhatsApp) ventanaWhatsApp.opener = null;
    void crearPedido(ventanaWhatsApp);
  };

  if (pedidoCreadoId) {
    if (metodoPago === 'transferencia') {
      if (transferenciaInformada) {
        return (
          <section className="max-w-xl mx-auto px-3 sm:px-6 py-10">
            <div className="rounded-2xl border border-neutral-200 bg-white p-6 sm:p-8 text-center space-y-4">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-xl font-bold text-amber-800">
                !
              </div>
              <h1 className="text-2xl font-bold text-neutral-900">Aviso recibido</h1>
              <p className="text-sm text-neutral-600">
                Pedido <span className="font-mono font-semibold">#{pedidoCreadoId.slice(0, 8)}</span>:
                el pago sigue pendiente de verificación.
              </p>
              <p className="text-sm text-neutral-600">
                Este aviso no confirma que hayas pagado. La vendedora revisará Bancor y confirmará el pedido solo cuando vea el dinero acreditado.
              </p>
              {whatsappUrl ? (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-11 w-full items-center justify-center rounded-xl border border-neutral-300 bg-white text-sm font-semibold text-neutral-900 hover:bg-neutral-50"
                >
                  Abrir WhatsApp con el pedido
                </a>
              ) : (
                <p className="text-xs text-neutral-500">
                  El WhatsApp de la tienda todavía no está configurado. Guardá la referencia para avisar por otro canal.
                </p>
              )}
              <button
                type="button"
                onClick={onSuccess}
                className="w-full h-11 rounded-xl bg-neutral-900 text-sm font-semibold text-white cursor-pointer"
              >
                Volver a la tienda
              </button>
            </div>
          </section>
        );
      }

      return (
        <section className="max-w-xl mx-auto px-3 sm:px-6 py-10">
          <div className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-8 space-y-5">
            <div className="text-center space-y-2">
              <h1 className="text-2xl font-bold text-neutral-900">Pedido pendiente de pago</h1>
              <p className="text-sm text-neutral-600">
                Referencia del pedido:{' '}
                <span className="font-mono font-semibold">#{pedidoCreadoId.slice(0, 8)}</span>
              </p>
              <p className="text-sm text-neutral-600">
                Transferí a la cuenta Bancor indicada. El pedido se confirmará cuando la vendedora verifique que el dinero esté acreditado.
              </p>
            </div>

            <BankTransferDetails
              monto={montoPedido ?? subtotal}
              orderReference={`#${pedidoCreadoId.slice(0, 8)}`}
            />
            <p className="text-center text-sm text-neutral-600">
              Después de transferir, tocá el botón: se abrirá WhatsApp para adjuntar el comprobante antes de enviar el aviso. El botón no comprueba el pago.
            </p>
            {errorAvisoTransferencia && (
              <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {errorAvisoTransferencia}
              </p>
            )}
            {errorAvisoTransferencia && whatsappUrl && (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-11 w-full items-center justify-center rounded-xl border border-neutral-300 bg-white text-sm font-semibold text-neutral-900 hover:bg-neutral-50"
              >
                Enviar aviso por WhatsApp
              </a>
            )}
            <button
              type="button"
              onClick={() => void informarTransferencia()}
              disabled={avisandoTransferencia}
              className="w-full h-12 rounded-xl bg-neutral-900 text-sm font-semibold text-white hover:bg-neutral-800 disabled:opacity-50 cursor-pointer"
            >
              {avisandoTransferencia
                ? 'Registrando aviso...'
                : errorAvisoTransferencia
                  ? 'Reintentar aviso'
                  : 'Ya transferí · enviar comprobante por WhatsApp'}
            </button>
            <button
              type="button"
              onClick={onSuccess}
              className="w-full h-11 rounded-xl border border-neutral-300 bg-white text-sm font-semibold text-neutral-800 hover:bg-neutral-50 cursor-pointer"
            >
              Volver a la tienda
            </button>
          </div>
        </section>
      );
    }

    return (
      <section className="max-w-xl mx-auto px-3 sm:px-6 py-10">
        <div className="rounded-2xl border border-neutral-200 bg-white p-6 sm:p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto text-xl font-bold">
            ✓
          </div>
          <h1 className="text-2xl font-bold text-neutral-900">¡Pedido registrado!</h1>
          <p className="text-sm text-neutral-600">
            Código de orden: <span className="font-mono font-semibold">{pedidoCreadoId.slice(0, 8)}</span>
          </p>
          <p className="text-xs text-neutral-500">
            El pedido quedó registrado. El pago se coordinará según el método elegido.
          </p>
          {whatsappUrl ? (
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-11 w-full items-center justify-center rounded-xl border border-neutral-300 bg-white text-sm font-semibold text-neutral-900 hover:bg-neutral-50"
            >
              Abrir WhatsApp con el pedido
            </a>
          ) : (
            <p className="text-xs text-neutral-500">
              El WhatsApp de la tienda todavía no está configurado. Guardá la referencia para avisar por otro canal.
            </p>
          )}
          <button
            type="button"
            onClick={onSuccess}
            className="w-full h-11 rounded-xl bg-neutral-900 text-white text-sm font-semibold cursor-pointer"
          >
            Volver a la tienda
          </button>
        </div>
      </section>
    );
  }

  if (items.length === 0) {
    return (
      <section className="max-w-xl mx-auto px-3 sm:px-6 py-12 text-center space-y-4">
        <p className="text-neutral-600 text-sm">No tenés prendas en el carrito para finalizar la compra.</p>
        <button
          type="button"
          onClick={onBack}
          className="px-5 py-2.5 rounded-xl bg-neutral-900 text-white text-sm font-semibold cursor-pointer"
        >
          Ir al catálogo
        </button>
      </section>
    );
  }

  return (
    <section className="max-w-5xl mx-auto px-3 sm:px-6 py-6 sm:py-10">
      <button
        type="button"
        onClick={onBack}
        className="text-sm text-neutral-600 hover:text-neutral-900 mb-4 cursor-pointer"
      >
        ← Volver y agregar prendas
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8">
        <form onSubmit={handleSubmit} className="lg:col-span-7 space-y-6 bg-white p-4 sm:p-6 rounded-2xl border border-neutral-200">
          <h1 className="text-xl sm:text-2xl font-bold text-neutral-900">Completar compra</h1>

          <div className="space-y-3">
            <h2 className="text-sm font-semibold text-neutral-800">1. Datos de contacto</h2>
            <input
              type="text"
              required
              value={nombre}
              disabled={enviando}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="Nombre y apellido *"
              className="w-full h-11 px-3.5 rounded-xl border border-neutral-300 text-sm"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="tel"
                required
                value={telefono}
                disabled={enviando}
                onChange={(e) => setTelefono(e.target.value)}
                placeholder="Teléfono / WhatsApp *"
                className="w-full h-11 px-3.5 rounded-xl border border-neutral-300 text-sm"
              />
              <input
                type="email"
                value={email}
                disabled={enviando}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email (opcional)"
                className="w-full h-11 px-3.5 rounded-xl border border-neutral-300 text-sm"
              />
            </div>
          </div>

          <div className="space-y-3">
            <h2 className="text-sm font-semibold text-neutral-800">2. Entrega</h2>
            <div className="grid grid-cols-2 gap-2.5">
              {(['retiro', 'envio'] as TipoEntrega[]).map((tipo) => (
                <button
                  key={tipo}
                  type="button"
                  disabled={enviando || pedidoCreadoId !== null}
                  onClick={() => setTipoEntrega(tipo)}
                  className={`h-11 rounded-xl border text-sm font-semibold transition cursor-pointer disabled:opacity-50 ${
                    tipoEntrega === tipo
                      ? 'border-neutral-900 bg-neutral-900 text-white'
                      : 'border-neutral-300 text-neutral-700 hover:border-neutral-500'
                  }`}
                >
                  {tipo === 'retiro' ? 'Retiro en punto' : 'Envío a domicilio'}
                </button>
              ))}
            </div>

            {tipoEntrega === 'envio' && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="space-y-1.5 text-xs font-medium text-neutral-700">
                    Calle y altura *
                    <input
                      type="text"
                      required
                      value={direccion}
                      disabled={enviando || buscandoDireccion}
                      onChange={(e) => {
                        setDireccion(e.target.value);
                        limpiarVerificacionDireccion();
                      }}
                      placeholder="Ej.: Av. Colón 1234"
                      className="w-full h-11 px-3.5 rounded-xl border border-neutral-300 text-sm font-normal text-neutral-900"
                    />
                  </label>
                  <label className="space-y-1.5 text-xs font-medium text-neutral-700">
                    Localidad *
                    <input
                      type="text"
                      required
                      value={localidad}
                      disabled={enviando || buscandoDireccion}
                      onChange={(e) => {
                        setLocalidad(e.target.value);
                        limpiarVerificacionDireccion();
                      }}
                      placeholder="Ej.: Córdoba"
                      className="w-full h-11 px-3.5 rounded-xl border border-neutral-300 text-sm font-normal text-neutral-900"
                    />
                  </label>
                </div>
                <label className="block space-y-1.5 text-xs font-medium text-neutral-700">
                  Provincia *
                  <select
                    value={provincia}
                    disabled={enviando || buscandoDireccion}
                    onChange={(e) => {
                      setProvincia(e.target.value);
                      limpiarVerificacionDireccion();
                    }}
                    className="w-full h-11 px-3.5 rounded-xl border border-neutral-300 bg-white text-sm font-normal text-neutral-900"
                  >
                    {provinciasArgentina.map((nombreProvincia) => (
                      <option key={nombreProvincia} value={nombreProvincia}>{nombreProvincia}</option>
                    ))}
                  </select>
                </label>
                <label className="block space-y-1.5 text-xs font-medium text-neutral-700">
                  Piso, departamento o referencia <span className="font-normal text-neutral-500">(opcional)</span>
                  <input
                    type="text"
                    value={detalleDireccion}
                    disabled={enviando}
                    onChange={(e) => setDetalleDireccion(e.target.value)}
                    placeholder="Ej.: Depto. 2, portón negro"
                    className="w-full h-11 px-3.5 rounded-xl border border-neutral-300 text-sm font-normal text-neutral-900"
                  />
                </label>
                <p className="text-xs leading-relaxed text-neutral-500">
                  La dirección se consulta con GeoRef, el servicio de direcciones de Argentina, para comprobar que exista.
                </p>
                <button
                  type="button"
                  onClick={() => void buscarDireccion()}
                  disabled={enviando || buscandoDireccion}
                  className="min-h-11 w-full rounded-xl border border-neutral-300 bg-white px-4 text-sm font-semibold text-neutral-800 hover:border-neutral-500 hover:bg-neutral-50 disabled:opacity-50 cursor-pointer"
                >
                  {buscandoDireccion ? 'Verificando dirección...' : 'Buscar y verificar dirección'}
                </button>
                {errorDireccion && (
                  <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs leading-relaxed text-amber-900">
                    {errorDireccion}
                  </p>
                )}
                {direccionesSugeridas.length > 0 && (
                  <div role="group" aria-label="Elegí la dirección encontrada" className="space-y-2">
                    <p className="text-xs font-semibold text-neutral-800">Elegí la coincidencia correcta:</p>
                    {direccionesSugeridas.map((sugerencia, indice) => (
                      <button
                        key={`${sugerencia.nomenclatura}-${indice}`}
                        type="button"
                        aria-pressed={direccionSeleccionada?.nomenclatura === sugerencia.nomenclatura}
                        onClick={() => {
                          setDireccionSeleccionada(sugerencia);
                          setErrorDireccion(null);
                          setError(null);
                        }}
                        className={`w-full rounded-xl border px-3 py-3 text-left text-sm transition cursor-pointer ${
                          direccionSeleccionada?.nomenclatura === sugerencia.nomenclatura
                            ? 'border-neutral-900 bg-neutral-100 font-semibold text-neutral-950'
                            : 'border-neutral-200 bg-white text-neutral-800 hover:border-neutral-500'
                        }`}
                      >
                        {sugerencia.nomenclatura}
                      </button>
                    ))}
                  </div>
                )}
                {direccionSeleccionada && (
                  <p role="status" className="text-xs font-medium text-emerald-800">
                    Dirección verificada: {direccionSeleccionada.nomenclatura}
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="space-y-3">
            <h2 className="text-sm font-semibold text-neutral-800">3. Método de pago</h2>
            <div className="grid grid-cols-2 gap-2">
              {([
                { id: 'transferencia', label: 'Transferencia' },
                { id: 'efectivo', label: 'Efectivo' },
              ] as { id: MetodoPago; label: string }[]).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  disabled={enviando || pedidoCreadoId !== null}
                  onClick={() => setMetodoPago(m.id)}
                  className={`h-11 rounded-xl border text-xs sm:text-sm font-semibold transition cursor-pointer disabled:opacity-50 ${
                    metodoPago === m.id
                      ? 'border-neutral-900 bg-neutral-900 text-white'
                      : 'border-neutral-300 text-neutral-700 hover:border-neutral-500'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {metodoPago === 'transferencia' && (
              <BankTransferDetails monto={subtotal} />
            )}

            {metodoPago === 'efectivo' && (
              <p className="p-3.5 rounded-xl bg-neutral-50 border border-neutral-200 text-xs text-neutral-600">
                Abonás en efectivo al retirar o recibir tu pedido.
              </p>
            )}

          </div>

          <div>
            <textarea
              rows={2}
              value={notas}
              disabled={enviando}
              onChange={(e) => setNotas(e.target.value)}
              placeholder="Notas adicionales para el pedido (opcional)"
              className="w-full p-3.5 rounded-xl border border-neutral-300 text-sm"
            />
          </div>

          {error && (
            <div className="space-y-3">
              <p className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
                {error}
              </p>
              {metodoPago === 'transferencia' && !pedidoCreadoId && errorReintentable && (
                <button
                  type="button"
                  onClick={() => void crearPedido()}
                  disabled={enviando}
                  className="w-full h-10 rounded-xl border border-neutral-300 text-neutral-700 text-sm font-semibold disabled:opacity-50 cursor-pointer"
                >
                  Reintentar preparar el pago
                </button>
              )}
            </div>
          )}

          {metodoPago === 'transferencia' && enviando && (
            <p role="status" className="text-center text-sm text-neutral-600">
              Preparando el pedido...
            </p>
          )}

          {metodoPago === 'efectivo' && (
            <button
              type="submit"
              disabled={enviando}
              className="w-full h-12 rounded-xl bg-neutral-900 text-white text-sm font-semibold hover:bg-neutral-800 disabled:opacity-50 cursor-pointer"
            >
              {enviando ? 'Confirmando pedido...' : `Confirmar pedido (${formatPrice(subtotal)})`}
            </button>
          )}

          {metodoPago === 'transferencia' && (
            <div className="space-y-2">
              <button
                type="submit"
                disabled={enviando}
                className="w-full h-12 rounded-xl bg-neutral-900 text-white text-sm font-semibold hover:bg-neutral-800 disabled:opacity-50 cursor-pointer"
              >
                {enviando ? 'Creando pedido...' : 'Crear pedido y ver datos para transferir'}
              </button>
              <p className="text-center text-xs text-neutral-500">
                El pedido queda pendiente hasta que la tienda verifique la transferencia.
              </p>
            </div>
          )}
        </form>

        <aside className="lg:col-span-5">
          <div className="bg-white p-4 sm:p-6 rounded-2xl border border-neutral-200 space-y-4 sticky top-20">
            <h2 className="text-base font-bold text-neutral-900">
              Resumen del pedido <span className="text-sm font-medium text-neutral-500">({totalItems} {totalItems === 1 ? 'prenda' : 'prendas'})</span>
            </h2>
            <div className="divide-y divide-neutral-100">
              {items.map((item) => (
                <div key={item.key} className="py-3 flex justify-between gap-3 text-sm">
                  <div>
                    <p className="font-medium text-neutral-900">
                      {item.producto.nombre} <span className="text-neutral-500">×{item.cantidad}</span>
                    </p>
                    <p className="text-xs text-neutral-500">
                      Talle {item.variante.talle} · {item.variante.color}
                    </p>
                  </div>
                  <span className="font-semibold text-neutral-900 shrink-0">
                    {formatPrice(item.producto.precio * item.cantidad)}
                  </span>
                </div>
              ))}
            </div>
            <div className="pt-3 border-t border-neutral-200 flex items-center justify-between">
              <span className="font-medium text-neutral-700">Total a pagar</span>
              <span className="text-xl font-bold text-neutral-900">
                {formatPrice(subtotal)}
              </span>
            </div>
            <button
              type="button"
              onClick={onBack}
              className="w-full min-h-11 rounded-xl border border-neutral-300 bg-white px-4 text-sm font-semibold text-neutral-800 hover:border-neutral-500 hover:bg-neutral-50 cursor-pointer"
            >
              + Seguir agregando prendas
            </button>
            <p className="text-center text-xs text-neutral-500">
              El carrito se conserva al volver al catálogo.
            </p>
          </div>
        </aside>
      </div>
    </section>
  );
}