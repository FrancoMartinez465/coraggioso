import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { supabase, type MetodoPago, type Perfil, type TipoEntrega } from '../lib/supabase';
import { navegar } from '../hooks/useRuta';
import { useCart } from '../context/CartContext';
import { PagoTransferencia } from '../components/PagoTransferencia';
import { IconoFlecha, IconoTilde } from '../components/Iconos';
import { transferenciaConfigurada } from '../lib/transferDetails';
import { formatPrice } from '../lib/formatPrice';
import { describirVariante, formatFecha, referenciaPedido } from '../lib/pedidos';
import { guardarPedidoReciente, leerPedidoReciente, type PedidoReciente } from '../lib/pedidoReciente';
import { MAX_UNIDADES_PEDIDO, vencimientoTransferencia } from '../lib/reglasPedido';
import { useAlVolver } from '../hooks/useAlVolver';
import { crearLinkWhatsapp, whatsappConfigurado } from '../lib/whatsapp';

interface CheckoutPageProps {
  perfil: Perfil | null;
  onBack: () => void;
}

const localidadEnvioTienda = 'Córdoba';
const provinciaEnvioTienda = 'Córdoba';
// Sin respuesta del servidor no se sabe si el pedido entró: reintentar a ciegas podría duplicarlo.
const mensajeSinConexion =
  'Se cortó la conexión y no sabemos si el pedido llegó a registrarse. Antes de reintentar, revisá "Mis pedidos" o consultá a la tienda.';

interface DireccionGeoref {
  nomenclatura: string;
}

function esDireccionGeoref(valor: unknown): valor is DireccionGeoref {
  return typeof valor === 'object'
    && valor !== null
    && 'nomenclatura' in valor
    && typeof valor.nomenclatura === 'string';
}

function esResultadoPedido(
  valor: unknown
): valor is { pedido_id: string; total: number | string } {
  return typeof valor === 'object'
    && valor !== null
    && 'pedido_id' in valor
    && typeof valor.pedido_id === 'string'
    && 'total' in valor
    && (typeof valor.total === 'number' || typeof valor.total === 'string')
    && Number.isFinite(Number(valor.total));
}

export function CheckoutPage({ perfil, onBack }: CheckoutPageProps) {
  const { items, subtotal, totalItems, hayStockInsuficiente, superaLimite, clearCart, refreshCart, openCart } = useCart();

  const [nombre, setNombre] = useState(perfil?.nombre ?? '');
  const [telefono, setTelefono] = useState(perfil?.telefono ?? '');
  const [email, setEmail] = useState(perfil?.email ?? '');
  const [tipoEntrega, setTipoEntrega] = useState<TipoEntrega>('retiro');
  const [direccion, setDireccion] = useState(perfil?.direccion ?? '');
  const [detalleDireccion, setDetalleDireccion] = useState('');
  const [direccionesSugeridas, setDireccionesSugeridas] = useState<DireccionGeoref[]>([]);
  const [direccionSeleccionada, setDireccionSeleccionada] = useState<DireccionGeoref | null>(null);
  const [buscandoDireccion, setBuscandoDireccion] = useState(false);
  const [errorDireccion, setErrorDireccion] = useState<string | null>(null);
  const [metodoPago, setMetodoPago] = useState<MetodoPago>('transferencia');
  const [notas, setNotas] = useState('');
  const pedidoEnProceso = useRef(false);
  const direccionRef = useRef<HTMLInputElement>(null);

  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pedido, setPedido] = useState<PedidoReciente | null>(leerPedidoReciente);
  // Total que vio quien compra, si el precio cambió justo antes de confirmar.
  const [totalAnterior, setTotalAnterior] = useState<number | null>(null);

  // Precio y stock pueden haber cambiado desde que se armó el carrito.
  useEffect(() => {
    void refreshCart();
  }, [refreshCart]);

  // El perfil no guarda teléfono: se propone el del último pedido, si todavía no escribió uno.
  useEffect(() => {
    if (!perfil || perfil.telefono) return;
    let activo = true;
    void supabase
      .from('pedidos')
      .select('cliente_telefono')
      .eq('user_id', perfil.id)
      .order('created_at', { ascending: false })
      .limit(1)
      .then(({ data }) => {
        const anterior: unknown = data?.[0]?.cliente_telefono;
        if (activo && typeof anterior === 'string') setTelefono((actual) => actual || anterior);
      });
    return () => {
      activo = false;
    };
  }, [perfil]);

  const registrarPedido = (nuevo: PedidoReciente | null) => {
    setPedido(nuevo);
    guardarPedidoReciente(nuevo);
  };

  // Al volver del banco, un pedido vencido deja de mostrar los datos para transferir.
  useAlVolver(() => {
    if (pedido?.metodoPago === 'transferencia' && !pedido.transferenciaInformada
      && vencimientoTransferencia(pedido.creado) <= Date.now()) {
      registrarPedido(null);
    }
  }, 60_000);

  const limpiarVerificacionDireccion = () => {
    setDireccionSeleccionada(null);
    setDireccionesSugeridas([]);
    setErrorDireccion(null);
  };

  const buscarDireccion = async () => {
    if (!direccion.trim()) {
      setErrorDireccion('Ingresá la calle y altura para verificar la dirección.');
      return;
    }

    setBuscandoDireccion(true);
    setErrorDireccion(null);
    setDireccionSeleccionada(null);
    setDireccionesSugeridas([]);

    try {
      const parametros = new URLSearchParams({
        direccion: direccion.trim(),
        localidad: localidadEnvioTienda,
        provincia: provinciaEnvioTienda,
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
      if (respuesta.direcciones.length === 1) {
        setDireccionSeleccionada(respuesta.direcciones[0]);
        setError(null);
      }
      if (respuesta.direcciones.length === 0) {
        setErrorDireccion('No encontramos esa dirección en Córdoba Capital. Revisá la calle y la altura.');
      }
    } catch (error) {
      console.error('No se pudo verificar la dirección con GeoRef.', error);
      setErrorDireccion('No pudimos verificar la dirección. Revisá tu conexión e intentá nuevamente.');
    } finally {
      setBuscandoDireccion(false);
    }
  };

  const crearPedido = useCallback(async (ventanaWhatsApp?: Window | null) => {
    if (pedidoEnProceso.current || items.length === 0) {
      ventanaWhatsApp?.close();
      return;
    }
    if (metodoPago === 'transferencia' && !transferenciaConfigurada) {
      setError('La cuenta Bancor todavía no está configurada. Contactá a la tienda antes de continuar.');
      ventanaWhatsApp?.close();
      return;
    }
    if (hayStockInsuficiente) {
      setError('Cambió el stock de algún producto. Revisá tu carrito para continuar.');
      ventanaWhatsApp?.close();
      return;
    }
    if (superaLimite) {
      setError(`El máximo es de ${MAX_UNIDADES_PEDIDO} unidades por pedido. Revisá tu carrito para continuar.`);
      ventanaWhatsApp?.close();
      return;
    }
    if (!nombre.trim() || !telefono.trim()) {
      setError('Completá tu nombre y teléfono de contacto.');
      ventanaWhatsApp?.close();
      return;
    }
    if (telefono.replace(/\D/g, '').length < 8) {
      setError('Revisá el teléfono: ingresalo completo, con código de área.');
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
    setTotalAnterior(null);

    try {
      const { data, error: errPedido } = await supabase.rpc('crear_pedido_con_stock', {
        p_cliente_nombre: nombre.trim(),
        p_cliente_telefono: telefono.trim(),
        p_cliente_email: email.trim() || null,
        p_metodo_pago: metodoPago,
        p_tipo_entrega: tipoEntrega,
        p_direccion_envio: tipoEntrega === 'envio' ? direccionCompleta : null,
        p_notas: notas.trim() || null,
        p_items: items.map((item) => ({
          variante_id: item.variante.id,
          cantidad: item.cantidad,
          precio: Number(item.producto.precio),
        })),
      });

      if (errPedido) {
        if (errPedido.message.includes('PRECIO_CAMBIADO')) {
          await refreshCart();
          setTotalAnterior(subtotal);
          pedidoEnProceso.current = false;
          setEnviando(false);
          ventanaWhatsApp?.close();
          return;
        }
        const stockAgotado = errPedido.message.includes('STOCK_INSUFICIENTE');
        if (stockAgotado) {
          setError('Se agotó el stock de uno de los productos. Revisá tu carrito para continuar.');
          void refreshCart();
        } else if (errPedido.message.includes('LIMITE_UNIDADES')) {
          setError(`El máximo es de ${MAX_UNIDADES_PEDIDO} unidades por pedido. Revisá tu carrito para continuar.`);
        } else {
          console.error('No se pudo crear el pedido con reserva de stock.', errPedido);
          setError(
            errPedido.code === 'PGRST202'
              ? 'La validación de stock todavía no está habilitada en el servidor. Contactá a la tienda antes de volver a intentar.'
              : errPedido.code
                ? 'No pudimos registrar el pedido. Revisá los datos e intentá nuevamente.'
                : mensajeSinConexion
          );
        }
        pedidoEnProceso.current = false;
        setEnviando(false);
        ventanaWhatsApp?.close();
        return;
      }

      const resultadoPedido = Array.isArray(data) ? data[0] : null;
      if (!esResultadoPedido(resultadoPedido)) {
        console.error('La función de pedidos devolvió una respuesta inválida.', data);
        setError('No pudimos confirmar el pedido. Contactá a la tienda antes de volver a intentarlo.');
        pedidoEnProceso.current = false;
        setEnviando(false);
        ventanaWhatsApp?.close();
        return;
      }

      const pedidoId = resultadoPedido.pedido_id;
      const totalPedido = Number(resultadoPedido.total);
      const cantidadProductos = items.reduce((total, item) => total + item.cantidad, 0);
      const mensajeWhatsapp = [
        `Hola, soy ${nombre.trim()}.`,
        cantidadProductos === 1
          ? 'Solicité el siguiente producto:'
          : 'Solicité estos productos:',
        `Pedido: ${referenciaPedido(pedidoId)}`,
        `Teléfono: ${telefono.trim()}`,
        ...items.map(
          (item) =>
            `- ${item.producto.nombre} (${describirVariante(item.variante)}) — ${formatPrice(item.producto.precio)} c/u ×${item.cantidad} = ${formatPrice(item.producto.precio * item.cantidad)}`
        ),
        `Monto total: ${formatPrice(totalPedido)}`,
        `Método de pago: ${metodoPago === 'transferencia' ? 'Transferencia bancaria a Bancor (pendiente de verificación)' : 'Efectivo'}`,
        ...(metodoPago === 'transferencia'
          ? ['Después de transferir, adjuntaré el comprobante en este chat para que verifiquen el ingreso.']
          : []),
        tipoEntrega === 'envio'
          ? `Entrega a domicilio\nCalle y ubicación: ${direccionCompleta}`
          : 'Entrega: retiro en punto',
        ...(notas.trim() ? [`Nota: ${notas.trim()}`] : []),
      ].join('\n');
      const linkWhatsapp = crearLinkWhatsapp(mensajeWhatsapp);
      if (ventanaWhatsApp) {
        if (linkWhatsapp && !ventanaWhatsApp.closed) {
          ventanaWhatsApp.location.replace(linkWhatsapp);
        } else {
          ventanaWhatsApp.close();
        }
      }
      registrarPedido({
        id: pedidoId,
        total: totalPedido,
        metodoPago,
        whatsappUrl: linkWhatsapp,
        transferenciaInformada: false,
        creado: Date.now(),
      });
      clearCart();
      setEnviando(false);
      window.scrollTo(0, 0);
    } catch (error) {
      console.error('No se pudo registrar el pedido.', error);
      setError(mensajeSinConexion);
      pedidoEnProceso.current = false;
      setEnviando(false);
      ventanaWhatsApp?.close();
    }
  }, [
    clearCart,
    detalleDireccion,
    direccionSeleccionada,
    email,
    hayStockInsuficiente,
    items,
    metodoPago,
    nombre,
    notas,
    refreshCart,
    subtotal,
    superaLimite,
    telefono,
    tipoEntrega,
  ]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (tipoEntrega === 'envio' && !direccionSeleccionada) {
      const mensaje = 'Buscá la dirección y elegí una coincidencia para continuar.';
      setErrorDireccion(mensaje);
      setError('Verificá y seleccioná una dirección válida para el envío.');
      direccionRef.current?.focus();
      return;
    }

    const ventanaWhatsApp = metodoPago === 'efectivo' && whatsappConfigurado
      ? window.open('about:blank', '_blank')
      : null;
    if (ventanaWhatsApp) ventanaWhatsApp.opener = null;
    void crearPedido(ventanaWhatsApp);
  };

  // Con productos nuevos en el carrito se arranca otra compra, aunque haya un pedido reciente.
  if (pedido && items.length === 0) {
    const faltaTransferir = pedido.metodoPago === 'transferencia' && !pedido.transferenciaInformada;
    return (
      <section className="mx-auto max-w-lg px-4 py-10 sm:px-6 sm:py-16">
        <div className="panel space-y-6 p-5 sm:p-8">
          <div className="text-center">
            {!faltaTransferir && (
              <span className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-neutral-950 text-white">
                <IconoTilde className="h-6 w-6" />
              </span>
            )}
            <h1 className="titulo text-2xl sm:text-3xl">
              {faltaTransferir
                ? 'Falta tu transferencia'
                : pedido.metodoPago === 'transferencia' ? 'Aviso recibido' : 'Pedido registrado'}
            </h1>
            <p className="mt-3 leading-relaxed text-neutral-700">
              {faltaTransferir
                ? 'Reservamos tus productos. Transferí el monto exacto e incluí la referencia.'
                : pedido.metodoPago === 'transferencia'
                  ? `La tienda va a verificar el pago del pedido ${referenciaPedido(pedido.id)} y lo confirma cuando vea el dinero acreditado.`
                  : `Tu número de pedido es ${referenciaPedido(pedido.id)}. Abonás en efectivo al retirar o recibir tu compra.`}
            </p>
          </div>

          {faltaTransferir && (
            <p className="aviso aviso-atencion text-center">
              Tenés hasta el <strong>{formatFecha(vencimientoTransferencia(pedido.creado))}</strong> para transferir y avisarnos.
              Después, el pedido se cancela solo.
            </p>
          )}
          {faltaTransferir ? (
            <PagoTransferencia
              pedidoId={pedido.id}
              monto={pedido.total}
              whatsappUrl={pedido.whatsappUrl}
              onInformada={() => registrarPedido({ ...pedido, transferenciaInformada: true })}
            />
          ) : pedido.whatsappUrl ? (
            <a href={pedido.whatsappUrl} target="_blank" rel="noopener noreferrer" className="btn btn-primario w-full">
              Abrir WhatsApp con el pedido
            </a>
          ) : (
            <p className="text-center text-sm text-neutral-600">
              Guardá el número de pedido para coordinar con la tienda.
            </p>
          )}

          <button
            type="button"
            onClick={() => {
              // Mientras falte transferir se conserva: son los datos para pagar.
              if (!faltaTransferir) guardarPedidoReciente(null);
              onBack();
            }}
            className="btn btn-secundario w-full"
          >
            Volver a la tienda
          </button>
        </div>
      </section>
    );
  }

  if (items.length === 0) {
    return (
      <section className="mx-auto max-w-md space-y-5 px-5 py-24 text-center">
        <h1 className="titulo text-2xl">Tu carrito está vacío</h1>
        <p className="text-neutral-600">Agregá productos para completar una compra.</p>
        <button type="button" onClick={onBack} className="btn btn-primario w-full max-w-72">Ver la colección</button>
      </section>
    );
  }

  const listaProductos = (
    <ul className="divide-y divide-neutral-200">
      {items.map((item) => (
        <li key={item.key} className="flex items-center gap-3.5 py-3 text-sm">
          <img src={item.producto.imagen_url} alt="" className="aspect-[4/5] w-13 shrink-0 bg-neutral-100 object-cover" />
          <div className="min-w-0 flex-1">
            <p className="font-medium">{item.producto.nombre}</p>
            <p className="text-neutral-600">{describirVariante(item.variante)} · ×{item.cantidad}</p>
            {item.cantidad > item.variante.stock && (
              <p className="font-medium text-red-700">
                {item.variante.stock <= 0 ? 'Agotado' : `Stock disponible: ${item.variante.stock}`}
              </p>
            )}
          </div>
          <span className="shrink-0 font-semibold tabular-nums">
            {formatPrice(item.producto.precio * item.cantidad)}
          </span>
        </li>
      ))}
    </ul>
  );

  return (
    <section className="mx-auto max-w-6xl px-4 pb-20 pt-10 sm:px-8 sm:pb-28 sm:pt-16">
      <h1 className="titulo text-center text-3xl sm:text-4xl">Completar compra</h1>
      {!perfil && (
        <p className="mx-auto mt-3 max-w-md text-center text-neutral-600">
          Podés comprar sin cuenta, o{' '}
          <button type="button" onClick={() => navegar('login')} className="-my-2 py-2 text-neutral-950 underline underline-offset-4">
            ingresar
          </button>{' '}
          para seguir tu pedido.
        </p>
      )}

      <details className="panel group mt-8 lg:hidden">
        <summary className="flex min-h-14 list-none items-center justify-between gap-3 px-4 [&::-webkit-details-marker]:hidden">
          <span className="flex items-center gap-1.5 text-sm">
            Ver resumen ({totalItems}) <IconoFlecha className="h-4 w-4 transition group-open:rotate-180" />
          </span>
          <span className="text-lg font-semibold tabular-nums">{formatPrice(subtotal)}</span>
        </summary>
        <div className="border-t border-neutral-200 px-4 pb-1">{listaProductos}</div>
      </details>

      <div className="mt-5 grid items-start gap-8 lg:mt-12 lg:grid-cols-[1fr_24rem]">
        <form onSubmit={handleSubmit} className="panel divide-y divide-neutral-200 px-4 sm:px-8">
          <fieldset disabled={enviando} className="space-y-4 py-6 sm:py-8">
            <legend className="titulo float-left mb-5 w-full text-center text-xl">Tus datos</legend>
            <label className="clear-both block">
              <span className="etiqueta">Nombre y apellido</span>
              <input type="text" required autoComplete="name" value={nombre} onChange={(e) => setNombre(e.target.value)} className="campo" />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label>
                <span className="etiqueta">Teléfono o WhatsApp</span>
                <input type="tel" required autoComplete="tel" value={telefono} onChange={(e) => setTelefono(e.target.value)} className="campo" />
              </label>
              <label>
                <span className="etiqueta">Email <span className="font-normal text-neutral-600">(opcional)</span></span>
                <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="campo" />
              </label>
            </div>
          </fieldset>

          <fieldset disabled={enviando} className="space-y-4 py-6 sm:py-8">
            <legend className="titulo float-left mb-5 w-full text-center text-xl">Entrega</legend>
            <div className="clear-both grid grid-cols-2 gap-3">
              <Opcion nombre="entrega" titulo="Retiro en punto" detalle="Coordinás el retiro con la tienda" elegida={tipoEntrega === 'retiro'} onElegir={() => setTipoEntrega('retiro')} />
              <Opcion nombre="entrega" titulo="Envío a domicilio" detalle="Solo en Córdoba Capital" elegida={tipoEntrega === 'envio'} onElegir={() => setTipoEntrega('envio')} />
            </div>

            {tipoEntrega === 'envio' && (
              <div className="space-y-4">
                <div>
                  <label htmlFor="direccion" className="etiqueta">Calle y altura</label>
                  <div className="grid gap-3 sm:grid-cols-[1fr_10rem]">
                    <input
                      ref={direccionRef}
                      id="direccion"
                      type="text"
                      required
                      autoComplete="street-address"
                      value={direccion}
                      disabled={buscandoDireccion}
                      onChange={(e) => {
                        setDireccion(e.target.value);
                        limpiarVerificacionDireccion();
                      }}
                      onKeyDown={(e) => {
                        // Enter en este campo busca la dirección en vez de enviar el pedido.
                        if (e.key === 'Enter' && !direccionSeleccionada) {
                          e.preventDefault();
                          void buscarDireccion();
                        }
                      }}
                      placeholder="Ej.: Av. Colón 1234"
                      className="campo"
                    />
                    <button type="button" onClick={() => void buscarDireccion()} disabled={buscandoDireccion} className="btn btn-secundario">
                      {buscandoDireccion ? 'Verificando...' : 'Verificar'}
                    </button>
                  </div>
                </div>
                {errorDireccion && <p role="alert" className="aviso aviso-atencion">{errorDireccion}</p>}
                {direccionesSugeridas.length > 0 && !direccionSeleccionada && (
                  <div role="group" aria-label="Elegí la dirección encontrada">
                    <p className="mb-2 text-sm">Elegí la coincidencia correcta:</p>
                    <div className="space-y-2">
                      {direccionesSugeridas.map((sugerencia, indice) => (
                        <button
                          key={`${sugerencia.nomenclatura}-${indice}`}
                          type="button"
                          onClick={() => {
                            setDireccionSeleccionada(sugerencia);
                            setErrorDireccion(null);
                            setError(null);
                          }}
                          className="w-full border border-neutral-400 px-3.5 py-3 text-left text-sm hover:border-neutral-900"
                        >
                          {sugerencia.nomenclatura}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {direccionSeleccionada && (
                  <p role="status" className="aviso aviso-exito flex items-start gap-2">
                    <IconoTilde className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>Dirección verificada: {direccionSeleccionada.nomenclatura}</span>
                  </p>
                )}
                <label className="block">
                  <span className="etiqueta">Piso, departamento o referencia <span className="font-normal text-neutral-600">(opcional)</span></span>
                  <input type="text" value={detalleDireccion} onChange={(e) => setDetalleDireccion(e.target.value)} placeholder="Ej.: Depto. 2, portón negro" className="campo" />
                </label>
              </div>
            )}
          </fieldset>

          <fieldset disabled={enviando} className="space-y-4 py-6 sm:py-8">
            <legend className="titulo float-left mb-5 w-full text-center text-xl">Pago</legend>
            <div className="clear-both grid grid-cols-2 gap-3">
              <Opcion nombre="pago" titulo="Transferencia" detalle="Te damos los datos al confirmar" elegida={metodoPago === 'transferencia'} onElegir={() => setMetodoPago('transferencia')} />
              <Opcion nombre="pago" titulo="Efectivo" detalle="Abonás al retirar o recibir" elegida={metodoPago === 'efectivo'} onElegir={() => setMetodoPago('efectivo')} />
            </div>
            {metodoPago === 'transferencia' && !transferenciaConfigurada && (
              <p role="alert" className="aviso aviso-atencion">
                La transferencia no está disponible por el momento. Elegí efectivo o contactá a la tienda.
              </p>
            )}
            <label className="block">
              <span className="etiqueta">Notas para la tienda <span className="font-normal text-neutral-600">(opcional)</span></span>
              <textarea rows={2} value={notas} onChange={(e) => setNotas(e.target.value)} className="campo" />
            </label>
          </fieldset>

          <div className="space-y-4 py-6 sm:py-8">
            {totalAnterior !== null && (
              <div role="alert" className="aviso aviso-atencion text-center">
                <p className="font-semibold">Cambió el precio mientras comprabas</p>
                <p>
                  {subtotal === totalAnterior
                    ? 'No pudimos traer el precio nuevo. Revisá tu conexión y recargá la página.'
                    : <>El total pasó de {formatPrice(totalAnterior)} a <strong>{formatPrice(subtotal)}</strong>. Si estás de acuerdo, confirmá de nuevo.</>}
                </p>
              </div>
            )}
            {(error || hayStockInsuficiente || superaLimite) && (
              <div role="alert" className="aviso aviso-error">
                {error ?? (hayStockInsuficiente
                  ? 'Cambió el stock de algún producto. Revisá tu carrito para continuar.'
                  : `El máximo es de ${MAX_UNIDADES_PEDIDO} unidades por pedido. Revisá tu carrito para continuar.`)}
                {(hayStockInsuficiente || superaLimite) && (
                  <button type="button" onClick={openCart} className="mt-1 block min-h-11 font-semibold underline underline-offset-4">
                    Revisar carrito
                  </button>
                )}
              </div>
            )}
            <button type="submit" disabled={enviando || hayStockInsuficiente || superaLimite} className="btn btn-primario w-full">
              {enviando
                ? 'Creando pedido...'
                : metodoPago === 'transferencia'
                  ? 'Crear pedido y ver datos para transferir'
                  : `Confirmar pedido · ${formatPrice(subtotal)}`}
            </button>
            <button type="button" onClick={onBack} className="btn btn-secundario w-full">Seguir comprando</button>
          </div>
        </form>

        <aside className="panel sticky top-24 hidden p-6 lg:block">
          <h2 className="titulo text-center text-xl">Resumen</h2>
          <div className="mt-2 max-h-[50dvh] overflow-y-auto">{listaProductos}</div>
          <div className="flex items-baseline justify-between border-t border-neutral-200 pt-4">
            <span>Total</span>
            <span className="text-2xl font-semibold tabular-nums">{formatPrice(subtotal)}</span>
          </div>
        </aside>
      </div>
    </section>
  );
}

interface OpcionProps {
  nombre: string;
  titulo: string;
  detalle: string;
  elegida: boolean;
  onElegir: () => void;
}

function Opcion({ nombre, titulo, detalle, elegida, onElegir }: OpcionProps) {
  return (
    <label className="flex min-h-24 cursor-pointer flex-col items-center justify-center border border-neutral-400 px-2 py-4 text-center transition-colors hover:border-neutral-950 has-checked:border-neutral-950 has-checked:bg-neutral-950 has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-3 has-focus-visible:outline-neutral-950">
      <input type="radio" name={nombre} checked={elegida} onChange={onElegir} className="sr-only" />
      <span>
        <span className="block font-semibold">{titulo}</span>
        <span className="mt-1 block text-sm opacity-75">{detalle}</span>
      </span>
    </label>
  );
}
