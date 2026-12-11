import { useState, type FormEvent } from 'react';
import { supabase } from '../lib/supabase';

interface LoginPageProps {
  onAuthSuccess: () => void;
}

function mensajeDeErrorAuth(mensaje: string) {
  const normalizado = mensaje.toLowerCase();
  if (
    normalizado.includes('email rate limit exceeded') ||
    normalizado.includes('over_email_send_rate_limit')
  ) {
    return 'Supabase limitó temporalmente el envío de códigos. Esperá antes de volver a intentarlo o configurá un SMTP propio.';
  }
  return mensaje;
}

export function LoginPage({ onAuthSuccess }: LoginPageProps) {
  const [modoRegistro, setModoRegistro] = useState(false);
  const [esperandoCodigo, setEsperandoCodigo] = useState(false);
  const [nombre, setNombre] = useState('');
  const [apellido, setApellido] = useState('');
  const [genero, setGenero] = useState('');
  const [nombreUsuario, setNombreUsuario] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmarPassword, setConfirmarPassword] = useState('');
  const [mostrarPassword, setMostrarPassword] = useState(false);
  const [mostrarConfirmarPassword, setMostrarConfirmarPassword] = useState(false);
  const [codigoOtp, setCodigoOtp] = useState('');
  const [cargando, setCargando] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const codigoValido = codigoOtp.length === 6 || codigoOtp.length === 8;

  const iniciarConGoogle = async () => {
    setCargando(true);
    setError(null);
    setMensaje(null);

    try {
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: window.location.origin,
        },
      });

      if (oauthError) {
        setError(`No pudimos iniciar con Google: ${oauthError.message}`);
      }
    } catch {
      setError('No pudimos conectar con Google. Intentá nuevamente.');
    } finally {
      setCargando(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (modoRegistro && password !== confirmarPassword) {
      setError('Las contraseñas no coinciden. Revisá que hayas escrito lo mismo en ambos campos.');
      return;
    }

    setCargando(true);
    setError(null);
    setMensaje(null);

    try {
      if (modoRegistro) {
        const { data, error: err } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              nombre: `${nombre.trim()} ${apellido.trim()}`,
              apellido: apellido.trim(),
              genero,
              nombre_usuario: nombreUsuario.trim(),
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

  return (
    <section className="min-h-[calc(100svh-104px)] bg-neutral-50 sm:min-h-[calc(100svh-72px)]">
      <div className="mx-auto grid min-h-[inherit] max-w-6xl items-center gap-10 px-5 py-10 sm:px-8 sm:py-14 lg:grid-cols-[1fr_440px] lg:gap-20">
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
            Indumentaria Coraggioso
          </p>
        </div>

        <div className="w-full rounded-2xl border border-neutral-200 bg-white p-6 shadow-[0_12px_40px_rgba(0,0,0,0.04)] sm:p-8">
          <div className="mb-7">
            <h2 className="text-2xl font-semibold tracking-tight text-neutral-950">
              {esperandoCodigo ? 'Confirmá tu correo' : modoRegistro ? 'Crear cuenta' : 'Iniciar sesión'}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-neutral-500">
              {esperandoCodigo
                ? 'Ingresá el código que te enviamos para activar tu cuenta.'
                : modoRegistro
                ? 'Registrate para guardar el historial de tus pedidos.'
                : 'Ingresá para ver tus pedidos o administrar la tienda.'}
            </p>
          </div>

          {esperandoCodigo ? (
            <form onSubmit={handleVerificarCodigo} className="space-y-5">
              {mensaje && (
                <p role="status" className="rounded-xl bg-neutral-50 p-3 text-sm text-neutral-700">
                  {mensaje}
                </p>
              )}
              <div>
                <label htmlFor="codigo-otp" className="mb-2 block text-sm font-medium text-neutral-800">
                  Código de confirmación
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
                  className="h-12 w-full rounded-xl border border-neutral-300 bg-white px-4 text-center font-mono text-lg tracking-[0.4em] text-neutral-950 placeholder:text-neutral-300 transition focus:border-neutral-950 focus:outline-none focus:ring-1 focus:ring-neutral-950"
                />
                <p className="mt-1.5 text-xs text-neutral-500">Aceptamos códigos de 6 u 8 dígitos.</p>
              </div>
              {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
              <button
                type="submit"
                disabled={cargando || !codigoValido}
                className="h-12 w-full rounded-xl bg-neutral-950 text-sm font-semibold text-white transition hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {cargando ? 'Verificando...' : 'Confirmar y entrar'}
              </button>
              <div className="flex flex-col items-center gap-1 border-t border-neutral-200 pt-4 text-center">
                <p className="text-sm text-neutral-600">¿No te llegó el código?</p>
                <button
                  type="button"
                  disabled={cargando}
                  onClick={handleReenviarCodigo}
                  className="min-h-11 px-3 text-sm font-semibold text-neutral-950 underline underline-offset-4 hover:text-neutral-600 disabled:opacity-50"
                >
                  {cargando ? 'Enviando...' : 'Reenviar código'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEsperandoCodigo(false);
                    setModoRegistro(true);
                    setCodigoOtp('');
                    setError(null);
                    setMensaje(null);
                  }}
                  className="min-h-11 px-3 text-sm text-neutral-500 hover:text-neutral-900"
                >
                  Volver al registro
                </button>
              </div>
            </form>
          ) : (
            <>
              <form onSubmit={handleSubmit} className="space-y-5">
                {modoRegistro && (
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
                )}
                {modoRegistro && (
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
                )}
                {modoRegistro && (
                  <div>
                    <label htmlFor="genero" className="mb-2 block text-sm font-medium text-neutral-800">
                      Género
                    </label>
                    <select
                      id="genero"
                      required
                      value={genero}
                      onChange={(e) => setGenero(e.target.value)}
                      className="h-12 w-full rounded-xl border border-neutral-300 bg-white px-4 text-base text-neutral-950 transition focus:border-neutral-950 focus:outline-none focus:ring-1 focus:ring-neutral-950"
                    >
                      <option value="" disabled>Seleccioná una opción</option>
                      <option value="Mujer">Mujer</option>
                      <option value="Hombre">Hombre</option>
                      <option value="No binario">No binario</option>
                      <option value="Otro">Otro</option>
                      <option value="Prefiero no decirlo">Prefiero no decirlo</option>
                    </select>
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
                {modoRegistro && (
                  <div>
                    <label htmlFor="nombre-usuario" className="mb-2 block text-sm font-medium text-neutral-800">
                      Nombre de usuario
                    </label>
                    <input
                      id="nombre-usuario"
                      type="text"
                      autoComplete="nickname"
                      required
                      value={nombreUsuario}
                      onChange={(e) => setNombreUsuario(e.target.value)}
                      placeholder="Elegí un nombre de usuario"
                      className="h-12 w-full rounded-xl border border-neutral-300 bg-white px-4 text-base text-neutral-950 placeholder:text-neutral-400 transition focus:border-neutral-950 focus:outline-none focus:ring-1 focus:ring-neutral-950"
                    />
                    <p className="mt-1.5 text-xs text-neutral-500">
                      Por ahora vas a ingresar con tu correo electrónico.
                    </p>
                  </div>
                )}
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

                {error && <p role="alert" className="text-sm text-red-700">{error}</p>}

                <button
                  type="submit"
                  disabled={cargando}
                  className="h-12 w-full rounded-xl bg-neutral-950 text-sm font-semibold text-white transition hover:bg-neutral-800 disabled:cursor-wait disabled:opacity-50"
                >
                  {cargando ? 'Procesando...' : modoRegistro ? 'Crear cuenta' : 'Ingresar'}
                </button>
              </form>

              <div className="mt-5">
                <div className="relative flex items-center">
                  <div className="flex-1 border-t border-neutral-200" />
                  <span className="px-3 text-xs text-neutral-500">o continuar con</span>
                  <div className="flex-1 border-t border-neutral-200" />
                </div>
                <button
                  type="button"
                  disabled={cargando}
                  onClick={iniciarConGoogle}
                  className="mt-4 flex h-12 w-full items-center justify-center gap-3 rounded-xl border border-neutral-300 bg-white text-sm font-semibold text-neutral-800 transition hover:bg-neutral-50 disabled:cursor-wait disabled:opacity-50"
                >
                  <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5">
                    <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.85Z" />
                    <path fill="#34A853" d="M12 24c3.24 0 5.96-1.08 7.95-2.92l-3.87-3c-1.08.72-2.46 1.15-4.08 1.15-3.14 0-5.8-2.12-6.75-4.97H1.25v3.09A12 12 0 0 0 12 24Z" />
                    <path fill="#FBBC05" d="M5.25 14.26a7.2 7.2 0 0 1 0-4.52V6.65h-4A12 12 0 0 0 0 12c0 1.94.46 3.77 1.25 5.35l4-3.09Z" />
                    <path fill="#EA4335" d="M12 4.77c1.77 0 3.35.61 4.6 1.81l3.45-3.45C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.25 6.65l4 3.09C6.2 6.89 8.86 4.77 12 4.77Z" />
                  </svg>
                  Continuar con Google
                </button>
              </div>

              <div className="mt-6 border-t border-neutral-200 pt-5 text-center">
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