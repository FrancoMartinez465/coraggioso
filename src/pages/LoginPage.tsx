import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { supabase } from '../lib/supabase';
import { mensajeDeErrorAuth } from '../lib/authError';

interface LoginPageProps {
  onAuthSuccess: () => void;
}

const opcionesGenero = [
  { value: 'Mujer', label: 'Mujer' },
  { value: 'Hombre', label: 'Hombre' },
  { value: 'No binario', label: 'No binario' },
  { value: 'Otro', label: 'Otro' },
  { value: 'Prefiero no decirlo', label: 'Prefiero no decirlo' },
] as const;

export function LoginPage({ onAuthSuccess }: LoginPageProps) {
  const [modoRegistro, setModoRegistro] = useState(false);
  const [esperandoCodigo, setEsperandoCodigo] = useState(false);
  const [modoRecuperacion, setModoRecuperacion] = useState(false);
  const [codigoRecuperacionEnviado, setCodigoRecuperacionEnviado] = useState(false);
  const [codigoRecuperacionValidado, setCodigoRecuperacionValidado] = useState(false);
  const [nombre, setNombre] = useState('');
  const [apellido, setApellido] = useState('');
  const [genero, setGenero] = useState('');
  const [generoAbierto, setGeneroAbierto] = useState(false);
  const [opcionGeneroActiva, setOpcionGeneroActiva] = useState(0);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmarPassword, setConfirmarPassword] = useState('');
  const [mostrarPassword, setMostrarPassword] = useState(false);
  const [mostrarConfirmarPassword, setMostrarConfirmarPassword] = useState(false);
  const [codigoOtp, setCodigoOtp] = useState('');
  const [codigoRecuperacion, setCodigoRecuperacion] = useState('');
  const [passwordRecuperacion, setPasswordRecuperacion] = useState('');
  const [confirmarRecuperacion, setConfirmarRecuperacion] = useState('');
  const [cargando, setCargando] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const codigoValido = codigoOtp.length === 6 || codigoOtp.length === 8;
  const botonGeneroRef = useRef<HTMLButtonElement>(null);
  const opcionesGeneroRef = useRef<Array<HTMLButtonElement | null>>([]);
  const indiceGeneroSeleccionado = opcionesGenero.findIndex((opcion) => opcion.value === genero);

  useEffect(() => {
    if (generoAbierto) opcionesGeneroRef.current[opcionGeneroActiva]?.focus();
  }, [generoAbierto, opcionGeneroActiva]);

  const abrirSelectorGenero = () => {
    setOpcionGeneroActiva(indiceGeneroSeleccionado >= 0 ? indiceGeneroSeleccionado : 0);
    setGeneroAbierto(true);
  };

  const elegirGenero = (valor: string) => {
    setGenero(valor);
    setGeneroAbierto(false);
    setError((actual) => actual === 'Seleccioná una opción para continuar.' ? null : actual);
    botonGeneroRef.current?.focus();
  };

  const manejarTeclaOpcionGenero = (event: KeyboardEvent<HTMLButtonElement>, indice: number) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      setGeneroAbierto(false);
      botonGeneroRef.current?.focus();
      return;
    }

    let siguienteIndice: number | null = null;
    if (event.key === 'ArrowDown') siguienteIndice = (indice + 1) % opcionesGenero.length;
    if (event.key === 'ArrowUp') siguienteIndice = (indice - 1 + opcionesGenero.length) % opcionesGenero.length;
    if (event.key === 'Home') siguienteIndice = 0;
    if (event.key === 'End') siguienteIndice = opcionesGenero.length - 1;

    if (siguienteIndice !== null) {
      event.preventDefault();
      setOpcionGeneroActiva(siguienteIndice);
      opcionesGeneroRef.current[siguienteIndice]?.focus();
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (modoRegistro && !genero) {
      setError('Seleccioná una opción para continuar.');
      abrirSelectorGenero();
      return;
    }
    if (modoRegistro && password !== confirmarPassword) {
      setError('Las contraseñas no coinciden. Revisá que hayas escrito lo mismo en ambos campos.');
      return;
    }

    setCargando(true);
    setError(null);
    setMensaje(null);

    try {
      if (modoRegistro) {
        const nombreCompleto = `${nombre.trim()} ${apellido.trim()}`.trim();
        const { data, error: err } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              nombre: nombreCompleto,
              apellido: apellido.trim(),
              genero,
              nombre_usuario: nombreCompleto,
            },
          },
        });

        if (err) {
          setError(mensajeDeErrorAuth(err.message));
        } else if (data.session) {
          setPassword('');
          setConfirmarPassword('');
          onAuthSuccess();
        } else if (data.user) {
          setPassword('');
          setConfirmarPassword('');
          setCodigoOtp('');
          setEsperandoCodigo(true);
          setMensaje(`Te enviamos un código de confirmación a ${email.trim()}.`);
        } else {
          setError('No pudimos crear la cuenta. Revisá los datos e intentá nuevamente.');
        }
      } else {
        const { error: err } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (err) {
          setError('Email o contraseña incorrectos. Si tu cuenta aún no está confirmada, ingresá el código que te enviamos.');
        } else {
          onAuthSuccess();
        }
      }
    } catch {
      setError('No pudimos conectar con el servicio de acceso. Intentá nuevamente.');
    } finally {
      setCargando(false);
    }
  };

  const handleVerificarCodigo = async (e: FormEvent) => {
    e.preventDefault();
    setCargando(true);
    setError(null);
    setMensaje(null);

    try {
      const { data, error: err } = await supabase.auth.verifyOtp({
        email: email.trim(),
        token: codigoOtp,
        type: 'signup',
      });

      if (err) {
        setError('El código no es válido o venció. Revisalo e intentá nuevamente.');
      } else if (!data.session) {
        setError('El correo se confirmó, pero no pudimos iniciar tu sesión. Ingresá con tu email y contraseña.');
      } else {
        setEsperandoCodigo(false);
        setCodigoOtp('');
        onAuthSuccess();
      }
    } catch {
      setError('No pudimos verificar el código. Revisá tu conexión e intentá nuevamente.');
    } finally {
      setCargando(false);
    }
  };

  const handleReenviarCodigo = async () => {
    setCargando(true);
    setError(null);
    setMensaje(null);

    try {
      const { error: err } = await supabase.auth.resend({
        type: 'signup',
        email: email.trim(),
      });

      if (err) {
        setError(mensajeDeErrorAuth(err.message));
      } else {
        setMensaje(`Te enviamos otro código a ${email.trim()}.`);
      }
    } catch {
      setError('No pudimos reenviar el código. Revisá tu conexión e intentá nuevamente.');
    } finally {
      setCargando(false);
    }
  };

  const solicitarCodigoRecuperacion = async (event: FormEvent) => {
    event.preventDefault();
    setCargando(true);
    setError(null);
    setMensaje(null);
    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim());
      if (resetError) {
        setError(mensajeDeErrorAuth(resetError.message));
      } else {
        setCodigoRecuperacionEnviado(true);
        setCodigoRecuperacionValidado(false);
        setCodigoRecuperacion('');
        setMensaje(`Si existe una cuenta con ese correo, recibirás un código en ${email.trim()}.`);
      }
    } catch {
      setError('No pudimos solicitar el código. Revisá tu conexión e intentá nuevamente.');
    } finally {
      setCargando(false);
    }
  };

  const handleValidarCodigoRecuperacion = async (event: FormEvent) => {
    event.preventDefault();
    if (codigoRecuperacion.length !== 6 && codigoRecuperacion.length !== 8) {
      setError('Ingresá el código que recibiste por correo.');
      return;
    }

    setCargando(true);
    setError(null);
    setMensaje(null);
    try {
      const { data, error: verifyError } = await supabase.auth.verifyOtp({
        email: email.trim(),
        token: codigoRecuperacion,
        type: 'recovery',
      });
      if (verifyError || !data.session) {
        setError('El código no es válido o venció. Revisalo e intentá nuevamente.');
        return;
      }

      setCodigoRecuperacionValidado(true);
      setPasswordRecuperacion('');
      setConfirmarRecuperacion('');
      setMensaje('Código confirmado. Ahora elegí una contraseña nueva.');
    } catch {
      setError('No pudimos verificar el código. Revisá tu conexión e intentá nuevamente.');
    } finally {
      setCargando(false);
    }
  };

  const handleGuardarPasswordRecuperacion = async (event: FormEvent) => {
    event.preventDefault();
    if (passwordRecuperacion.length < 6) {
      setError('La contraseña nueva debe tener al menos 6 caracteres.');
      return;
    }
    if (passwordRecuperacion !== confirmarRecuperacion) {
      setError('Las contraseñas nuevas no coinciden.');
      return;
    }

    setCargando(true);
    setError(null);
    setMensaje(null);
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password: passwordRecuperacion });
      if (updateError) {
        setError(`No se pudo cambiar la contraseña: ${updateError.message}`);
        return;
      }
      onAuthSuccess();
    } catch {
      setError('Ocurrió un error al restablecer la contraseña. Intentá nuevamente.');
    } finally {
      setCargando(false);
    }
  };

  const abrirRecuperacion = () => {
    setModoRecuperacion(true);
    setCodigoRecuperacionEnviado(false);
    setCodigoRecuperacionValidado(false);
    setCodigoRecuperacion('');
    setPasswordRecuperacion('');
    setConfirmarRecuperacion('');
    setError(null);
    setMensaje(null);
  };

  const volverAInicioSesion = () => {
    setModoRecuperacion(false);
    setCodigoRecuperacionEnviado(false);
    setCodigoRecuperacionValidado(false);
    setCodigoRecuperacion('');
    setPasswordRecuperacion('');
    setConfirmarRecuperacion('');
    setError(null);
    setMensaje(null);
  };

  return (
    <section className="min-h-[calc(100svh-104px)] bg-neutral-50 sm:min-h-[calc(100svh-72px)]">
      <div className={`mx-auto grid min-h-[inherit] max-w-6xl items-center gap-10 px-5 py-10 sm:px-8 sm:py-14 lg:gap-20 ${
        modoRegistro || esperandoCodigo ? 'lg:grid-cols-[1fr_520px]' : 'lg:grid-cols-[1fr_440px]'
      }`}>
        <div className="max-w-lg">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-neutral-500">
            Coraggioso · Tu cuenta
          </p>
          <h1 className="mt-5 text-4xl font-semibold leading-[1.05] tracking-[-0.05em] text-neutral-950 sm:text-5xl">
            Tu espacio,
            <br />
            a tu manera.
          </h1>
          <p className="mt-5 max-w-md text-sm leading-relaxed text-neutral-600 sm:text-base">
            Ingresá para consultar tus pedidos o crear una cuenta y tener todo a mano.
          </p>
          <div className="mt-8 h-px w-16 bg-neutral-900" />
          <p className="mt-4 text-xs font-medium uppercase tracking-[0.16em] text-neutral-500">
            Marroquinería Coraggioso
          </p>
        </div>

        <div className="w-full rounded-2xl border border-neutral-200 bg-white p-6 shadow-[0_12px_40px_rgba(0,0,0,0.04)] sm:p-8">
          <div className={`mb-7 ${esperandoCodigo || modoRecuperacion ? 'text-center' : ''}`}>
            {(esperandoCodigo || modoRecuperacion) && (
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-neutral-100 text-neutral-700">
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-6 w-6">
                  <path d="M3.75 6.75 12 13l8.25-6.25M5.25 5.25h13.5A1.5 1.5 0 0 1 20.25 6.75v10.5a1.5 1.5 0 0 1-1.5 1.5H5.25a1.5 1.5 0 0 1-1.5-1.5V6.75a1.5 1.5 0 0 1 1.5-1.5Z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
            )}
            <h2 className="text-2xl font-semibold tracking-tight text-neutral-950">
              {esperandoCodigo
                ? 'Revisá tu correo'
                : modoRecuperacion
                  ? codigoRecuperacionValidado
                    ? 'Elegí una contraseña nueva'
                    : codigoRecuperacionEnviado ? 'Confirmá el código' : 'Recuperar contraseña'
                  : modoRegistro ? 'Crear cuenta' : 'Iniciar sesión'}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-neutral-500">
              {esperandoCodigo
                ? 'Te enviamos un código para confirmar tu cuenta.'
                : modoRecuperacion
                  ? codigoRecuperacionValidado
                    ? 'Tu correo está confirmado. Creá una contraseña nueva para volver a entrar.'
                    : codigoRecuperacionEnviado
                      ? 'Ingresá el código del correo para continuar.'
                      : 'Ingresá el correo asociado a tu cuenta y te enviaremos un código.'
                  : modoRegistro
                    ? 'Registrate para guardar el historial de tus pedidos.'
                    : 'Ingresá para ver tus pedidos o administrar la tienda.'}
            </p>
          </div>

          {esperandoCodigo ? (
            <form onSubmit={handleVerificarCodigo} className="space-y-6">
              {mensaje && (
                <div role="status" className="flex items-start gap-3 rounded-xl border border-neutral-200 bg-neutral-50 p-4 text-sm leading-relaxed text-neutral-700">
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="mt-0.5 h-5 w-5 shrink-0 text-neutral-500">
                    <path d="m4.5 7.5 7.5 5.25 7.5-5.25M6 5.25h12A1.5 1.5 0 0 1 19.5 6.75v10.5a1.5 1.5 0 0 1-1.5 1.5H6a1.5 1.5 0 0 1-1.5-1.5V6.75A1.5 1.5 0 0 1 6 5.25Z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  <p>{mensaje}</p>
                </div>
              )}
              <div className="rounded-2xl border border-neutral-200 bg-white p-4 sm:p-5">
                <label htmlFor="codigo-otp" className="mb-3 block text-center text-sm font-semibold text-neutral-800">
                  Código del correo
                </label>
                <input
                  id="codigo-otp"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{6}|[0-9]{8}"
                  required
                  value={codigoOtp}
                  onChange={(e) => setCodigoOtp(e.target.value.replace(/\D/g, '').slice(0, 8))}
                  placeholder="••••••••"
                  className="h-14 w-full rounded-xl border border-neutral-300 bg-neutral-50 px-3 text-center font-mono text-2xl tracking-[0.35em] text-neutral-950 placeholder:text-neutral-300 transition focus:border-neutral-950 focus:bg-white focus:outline-none focus:ring-4 focus:ring-neutral-100"
                />
                <p className="mt-2 text-center text-xs text-neutral-500">Copialo tal como aparece en el correo, sin espacios.</p>
              </div>
              {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
              <button
                type="submit"
                disabled={cargando || !codigoValido}
                className="h-12 w-full rounded-xl bg-neutral-950 text-sm font-semibold text-white transition hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {cargando ? 'Verificando...' : 'Verificar y entrar'}
              </button>
              <div className="border-t border-neutral-200 pt-4 text-center">
                <p className="text-sm text-neutral-600">¿No encontrás el correo?</p>
                <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    disabled={cargando}
                    onClick={handleReenviarCodigo}
                    className="min-h-10 rounded-lg px-3 text-sm font-semibold text-neutral-900 transition hover:bg-neutral-100 disabled:opacity-50"
                  >
                    {cargando ? 'Enviando...' : 'Reenviar código'}
                  </button>
                  <span aria-hidden="true" className="text-neutral-300">·</span>
                  <button
                    type="button"
                    onClick={() => {
                      setEsperandoCodigo(false);
                      setModoRegistro(true);
                      setCodigoOtp('');
                      setError(null);
                      setMensaje(null);
                    }}
                    className="min-h-10 rounded-lg px-3 text-sm text-neutral-500 transition hover:bg-neutral-100 hover:text-neutral-900"
                  >
                    Volver al registro
                  </button>
                </div>
              </div>
            </form>
          ) : modoRecuperacion ? (
            <form
              onSubmit={
                !codigoRecuperacionEnviado
                  ? solicitarCodigoRecuperacion
                  : codigoRecuperacionValidado
                    ? handleGuardarPasswordRecuperacion
                    : handleValidarCodigoRecuperacion
              }
              className="space-y-5"
            >
              {mensaje && <p role="status" className="rounded-xl border border-neutral-200 bg-neutral-50 p-4 text-sm leading-relaxed text-neutral-700">{mensaje}</p>}
              {codigoRecuperacionEnviado && (
                <ol aria-label="Pasos para recuperar la contraseña" className="grid grid-cols-2 gap-2">
                  {[{ label: 'Confirmar código', activo: !codigoRecuperacionValidado }, { label: 'Nueva contraseña', activo: codigoRecuperacionValidado }].map((paso, index) => (
                    <li key={paso.label} className={`flex min-h-11 items-center justify-center gap-2 rounded-xl border px-2 text-center text-xs font-medium sm:text-sm ${
                      paso.activo ? 'border-neutral-950 bg-neutral-950 text-white' : 'border-neutral-200 bg-neutral-50 text-neutral-500'
                    }`}>
                      <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] ${
                        paso.activo ? 'bg-white/15' : 'bg-neutral-200 text-neutral-600'
                      }`}>{index + 1}</span>
                      {paso.label}
                    </li>
                  ))}
                </ol>
              )}
              <div>
                <label htmlFor="email-recuperacion" className="mb-2 block text-sm font-medium text-neutral-800">Correo electrónico</label>
                <input
                  id="email-recuperacion"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  readOnly={codigoRecuperacionEnviado}
                  placeholder="nombre@ejemplo.com"
                  className="h-12 w-full rounded-xl border border-neutral-300 bg-white px-4 text-base text-neutral-950 read-only:bg-neutral-50 read-only:text-neutral-500 focus:border-neutral-950 focus:outline-none focus:ring-1 focus:ring-neutral-950"
                />
              </div>
              {codigoRecuperacionEnviado && !codigoRecuperacionValidado && (
                <div>
                  <label htmlFor="codigo-recuperacion-login" className="mb-2 block text-sm font-medium text-neutral-800">Código del correo</label>
                  <input
                    id="codigo-recuperacion-login"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    pattern="[0-9]{6}|[0-9]{8}"
                    required
                    value={codigoRecuperacion}
                    onChange={(event) => setCodigoRecuperacion(event.target.value.replace(/\D/g, '').slice(0, 8))}
                    placeholder="Copiá el código del correo"
                    className="h-14 w-full rounded-xl border border-neutral-300 bg-neutral-50 px-4 text-center font-mono text-xl tracking-[0.3em] focus:border-neutral-950 focus:bg-white focus:outline-none focus:ring-1 focus:ring-neutral-950"
                  />
                </div>
              )}
              {codigoRecuperacionValidado && (
                <>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="password-recuperacion-login" className="mb-2 block text-sm font-medium text-neutral-800">Nueva contraseña</label>
                      <input id="password-recuperacion-login" type="password" autoComplete="new-password" minLength={6} required value={passwordRecuperacion} onChange={(event) => setPasswordRecuperacion(event.target.value)} placeholder="Mínimo 6 caracteres" className="h-12 w-full rounded-xl border border-neutral-300 px-4 text-base focus:border-neutral-950 focus:outline-none focus:ring-1 focus:ring-neutral-950" />
                    </div>
                    <div>
                      <label htmlFor="confirmar-recuperacion-login" className="mb-2 block text-sm font-medium text-neutral-800">Confirmar nueva contraseña</label>
                      <input id="confirmar-recuperacion-login" type="password" autoComplete="new-password" minLength={6} required value={confirmarRecuperacion} onChange={(event) => setConfirmarRecuperacion(event.target.value)} placeholder="Repetí la contraseña" className="h-12 w-full rounded-xl border border-neutral-300 px-4 text-base focus:border-neutral-950 focus:outline-none focus:ring-1 focus:ring-neutral-950" />
                    </div>
                  </div>
                </>
              )}
              {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
              <button
                type="submit"
                disabled={cargando || (codigoRecuperacionEnviado && !codigoRecuperacionValidado && (codigoRecuperacion.length !== 6 && codigoRecuperacion.length !== 8))}
                className="h-12 w-full rounded-xl bg-neutral-950 text-sm font-semibold text-white transition hover:bg-neutral-800 disabled:cursor-wait disabled:opacity-50"
              >
                {cargando
                  ? 'Procesando...'
                  : !codigoRecuperacionEnviado
                    ? 'Enviar código'
                    : codigoRecuperacionValidado
                      ? 'Guardar nueva contraseña'
                      : 'Confirmar código'}
              </button>
              <div className="border-t border-neutral-200 pt-4 text-center">
                {codigoRecuperacionEnviado && !codigoRecuperacionValidado && (
                  <button type="button" disabled={cargando} onClick={solicitarCodigoRecuperacion} className="min-h-10 rounded-lg px-3 text-sm font-semibold text-neutral-900 hover:bg-neutral-100 disabled:opacity-50">
                    Reenviar código
                  </button>
                )}
                <button type="button" disabled={cargando} onClick={volverAInicioSesion} className="min-h-10 rounded-lg px-3 text-sm text-neutral-600 hover:bg-neutral-100 disabled:opacity-50">
                  Volver a iniciar sesión
                </button>
              </div>
            </form>
          ) : (
            <>
              <form onSubmit={handleSubmit} className="space-y-4 sm:space-y-5">
                {modoRegistro && (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="nombre" className="mb-2 block text-sm font-medium text-neutral-800">
                        Nombre
                      </label>
                      <input
                        id="nombre"
                        type="text"
                        autoComplete="given-name"
                        required
                        value={nombre}
                        onChange={(e) => setNombre(e.target.value)}
                        placeholder="Tu nombre"
                        className="h-12 w-full rounded-xl border border-neutral-300 bg-white px-4 text-base text-neutral-950 placeholder:text-neutral-400 transition focus:border-neutral-950 focus:outline-none focus:ring-1 focus:ring-neutral-950"
                      />
                    </div>
                    <div>
                      <label htmlFor="apellido" className="mb-2 block text-sm font-medium text-neutral-800">
                        Apellido
                      </label>
                      <input
                        id="apellido"
                        type="text"
                        autoComplete="family-name"
                        required
                        value={apellido}
                        onChange={(e) => setApellido(e.target.value)}
                        placeholder="Tu apellido"
                        className="h-12 w-full rounded-xl border border-neutral-300 bg-white px-4 text-base text-neutral-950 placeholder:text-neutral-400 transition focus:border-neutral-950 focus:outline-none focus:ring-1 focus:ring-neutral-950"
                      />
                    </div>
                  </div>
                )}
                {modoRegistro && (
                  <div>
                    <label id="genero-label" className="mb-2 block text-sm font-medium text-neutral-800">
                      Género <span className="text-red-700">*</span>
                    </label>
                    <div
                      className="relative"
                      onBlur={(event) => {
                        const siguienteElemento = event.relatedTarget;
                        if (!(siguienteElemento instanceof Node) || !event.currentTarget.contains(siguienteElemento)) {
                          setGeneroAbierto(false);
                        }
                      }}
                    >
                      <button
                        ref={botonGeneroRef}
                        id="genero"
                        type="button"
                        aria-labelledby="genero-label"
                        aria-haspopup="listbox"
                        aria-expanded={generoAbierto}
                        aria-controls={generoAbierto ? 'genero-opciones' : undefined}
                        aria-required="true"
                        onClick={() => (generoAbierto ? setGeneroAbierto(false) : abrirSelectorGenero())}
                        onKeyDown={(event) => {
                          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                            event.preventDefault();
                            abrirSelectorGenero();
                          }
                        }}
                        className={`relative flex h-12 w-full items-center justify-center rounded-xl border bg-white px-10 text-center text-base transition focus:outline-none focus:ring-4 ${
                          generoAbierto
                            ? 'border-neutral-950 ring-neutral-100'
                            : 'border-neutral-300 hover:border-neutral-500 focus:border-neutral-950 focus:ring-neutral-100'
                        }`}
                      >
                        <span className={genero ? 'text-neutral-950' : 'text-neutral-400'}>
                          {opcionesGenero.find((opcion) => opcion.value === genero)?.label ?? 'Elegí una opción'}
                        </span>
                        <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className={`absolute right-4 h-4 w-4 text-neutral-500 transition-transform ${generoAbierto ? 'rotate-180' : ''}`}>
                          <path d="m5 7.5 5 5 5-5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </button>
                      {generoAbierto && (
                        <ul
                          id="genero-opciones"
                          role="listbox"
                          aria-labelledby="genero-label"
                          className="absolute left-0 right-0 top-[calc(100%+0.5rem)] z-20 space-y-1 rounded-xl border border-neutral-200 bg-white p-1.5 shadow-xl shadow-neutral-900/10"
                        >
                          {opcionesGenero.map((opcion, indice) => (
                            <li key={opcion.value} role="presentation">
                              <button
                                ref={(elemento) => {
                                  opcionesGeneroRef.current[indice] = elemento;
                                }}
                                type="button"
                                role="option"
                                aria-selected={genero === opcion.value}
                                tabIndex={opcionGeneroActiva === indice ? 0 : -1}
                                onFocus={() => setOpcionGeneroActiva(indice)}
                                onKeyDown={(event) => manejarTeclaOpcionGenero(event, indice)}
                                onClick={() => elegirGenero(opcion.value)}
                                className={`relative flex min-h-11 w-full items-center justify-center rounded-lg px-10 text-center text-sm transition ${
                                  genero === opcion.value
                                    ? 'bg-neutral-100 font-semibold text-neutral-950'
                                    : 'text-neutral-700 hover:bg-neutral-50 focus:bg-neutral-50'
                                }`}
                              >
                                {opcion.label}
                                {genero === opcion.value && (
                                  <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="absolute right-3 h-4 w-4 text-neutral-900">
                                    <path d="m4.5 10 3.5 3.5 7.5-7.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
                                  </svg>
                                )}
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                )}
                <div>
                  <label htmlFor="email" className="mb-2 block text-sm font-medium text-neutral-800">
                    Correo electrónico
                  </label>
                  <input
                    id="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nombre@ejemplo.com"
                    className="h-12 w-full rounded-xl border border-neutral-300 bg-white px-4 text-base text-neutral-950 placeholder:text-neutral-400 transition focus:border-neutral-950 focus:outline-none focus:ring-1 focus:ring-neutral-950"
                  />
                </div>
                <div className={modoRegistro ? 'grid gap-4 sm:grid-cols-2' : ''}>
                  <div>
                    <label htmlFor="password" className="mb-2 block text-sm font-medium text-neutral-800">
                      Contraseña
                    </label>
                    <div className="relative">
                      <input
                        id="password"
                        type={mostrarPassword ? 'text' : 'password'}
                        autoComplete={modoRegistro ? 'new-password' : 'current-password'}
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Mínimo 6 caracteres"
                        className="h-12 w-full rounded-xl border border-neutral-300 bg-white px-4 pr-20 text-base text-neutral-950 placeholder:text-neutral-400 transition focus:border-neutral-950 focus:outline-none focus:ring-1 focus:ring-neutral-950"
                      />
                      <button
                        type="button"
                        aria-label={mostrarPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                        aria-controls="password"
                        onClick={() => setMostrarPassword((actual) => !actual)}
                        className="absolute inset-y-0 right-2 my-auto min-h-10 rounded-lg px-2.5 text-sm font-medium text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950"
                      >
                        {mostrarPassword ? 'Ocultar' : 'Ver'}
                      </button>
                    </div>
                  </div>
                  {modoRegistro && (
                    <div>
                      <label htmlFor="confirmar-password" className="mb-2 block text-sm font-medium text-neutral-800">
                        Confirmar contraseña
                      </label>
                      <div className="relative">
                        <input
                          id="confirmar-password"
                          type={mostrarConfirmarPassword ? 'text' : 'password'}
                          autoComplete="new-password"
                          required
                          minLength={6}
                          value={confirmarPassword}
                          onChange={(e) => setConfirmarPassword(e.target.value)}
                          placeholder="Repetí tu contraseña"
                          className="h-12 w-full rounded-xl border border-neutral-300 bg-white px-4 pr-20 text-base text-neutral-950 placeholder:text-neutral-400 transition focus:border-neutral-950 focus:outline-none focus:ring-1 focus:ring-neutral-950"
                        />
                        <button
                          type="button"
                          aria-label={mostrarConfirmarPassword ? 'Ocultar confirmación de contraseña' : 'Mostrar confirmación de contraseña'}
                          aria-controls="confirmar-password"
                          onClick={() => setMostrarConfirmarPassword((actual) => !actual)}
                          className="absolute inset-y-0 right-2 my-auto min-h-10 rounded-lg px-2.5 text-sm font-medium text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950"
                        >
                          {mostrarConfirmarPassword ? 'Ocultar' : 'Ver'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {error && <p role="alert" className="text-sm text-red-700">{error}</p>}

                <button
                  type="submit"
                  disabled={cargando}
                  className="h-12 w-full rounded-xl bg-neutral-950 text-sm font-semibold text-white transition hover:bg-neutral-800 disabled:cursor-wait disabled:opacity-50"
                >
                  {cargando ? 'Procesando...' : modoRegistro ? 'Crear cuenta' : 'Ingresar'}
                </button>
              </form>

              <div className="mt-6 border-t border-neutral-200 pt-5 text-center">
                {!modoRegistro && (
                  <button
                    type="button"
                    onClick={abrirRecuperacion}
                    className="mb-3 min-h-10 px-3 text-sm font-semibold text-neutral-700 underline underline-offset-4 hover:text-neutral-950"
                  >
                    Olvidé mi contraseña
                  </button>
                )}
                <p className="text-sm text-neutral-600">
                  {modoRegistro ? '¿Ya tenés cuenta?' : '¿Todavía no tenés cuenta?'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setModoRegistro((prev) => !prev);
                    setPassword('');
                    setConfirmarPassword('');
                    setError(null);
                    setMensaje(null);
                  }}
                  className="mt-1 min-h-11 px-3 text-sm font-semibold text-neutral-950 underline underline-offset-4 hover:text-neutral-600"
                >
                  {modoRegistro ? 'Iniciá sesión' : 'Crear una cuenta'}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}