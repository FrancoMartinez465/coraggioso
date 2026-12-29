import { useState, type FormEvent } from 'react';
import { supabase } from '../lib/supabase';
import { mensajeDeErrorAuth } from '../lib/authError';
import { CueroConLogo } from '../components/Logo';
import { PasosClave } from '../components/PasosClave';

interface LoginPageProps {
  onAuthSuccess: () => void;
}

const opcionesGenero = ['Mujer', 'Hombre', 'No binario', 'Otro', 'Prefiero no decirlo'];

export function LoginPage({ onAuthSuccess }: LoginPageProps) {
  const [modoRegistro, setModoRegistro] = useState(false);
  const [esperandoCodigo, setEsperandoCodigo] = useState(false);
  const [modoRecuperacion, setModoRecuperacion] = useState(false);
  const [codigoRecuperacionEnviado, setCodigoRecuperacionEnviado] = useState(false);
  const [codigoRecuperacionValidado, setCodigoRecuperacionValidado] = useState(false);
  const [nombre, setNombre] = useState('');
  const [apellido, setApellido] = useState('');
  const [genero, setGenero] = useState('');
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

  const cambiarModo = (registro: boolean) => {
    setModoRegistro(registro);
    setPassword('');
    setConfirmarPassword('');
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
    <section className="grid lg:min-h-[calc(100dvh-4.5rem)] lg:grid-cols-2">
      <div className="relative flex items-center overflow-hidden bg-neutral-950">
        <CueroConLogo encuadre="12 170 1146 470" className="block aspect-[1146/470] w-full lg:hidden" />
        <div className="relative hidden w-full lg:block">
          <CueroConLogo encuadre="12 0 1146 825" className="block aspect-[1146/825] w-full" />
          <div className="absolute inset-x-0 top-0 h-1/4 bg-linear-to-b from-neutral-950 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 h-1/4 bg-linear-to-t from-neutral-950 to-transparent" />
        </div>
      </div>

      {/* En el celular el formulario sube como una hoja sobre el cuero. */}
      <div className="relative flex justify-center px-5 pb-12 pt-6 max-lg:-mt-6 max-lg:rounded-t-3xl max-lg:bg-white sm:px-8 sm:py-14 lg:items-center">
        <div className="w-full max-w-md">
          {!esperandoCodigo && !modoRecuperacion && (
            <div role="group" aria-label="Acceso" className="solapas mb-7 sm:mb-10">
              <button type="button" aria-pressed={!modoRegistro} onClick={() => cambiarModo(false)} className="opcion">
                Ingresar
              </button>
              <button type="button" aria-pressed={modoRegistro} onClick={() => cambiarModo(true)} className="opcion">
                Crear cuenta
              </button>
            </div>
          )}
          <div className="mb-6 sm:mb-8">
            <h1 className="titulo text-2xl sm:text-3xl">
              {esperandoCodigo
                ? 'Revisá tu correo'
                : modoRecuperacion
                  ? codigoRecuperacionValidado
                    ? 'Elegí una contraseña nueva'
                    : codigoRecuperacionEnviado ? 'Confirmá el código' : 'Recuperar contraseña'
                  : modoRegistro ? 'Sumate a Coraggioso' : 'Hola de nuevo'}
            </h1>
            <p className="mt-2 leading-relaxed text-neutral-600">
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
                    : 'Ingresá para comprar más rápido y seguir tus pedidos.'}
            </p>
          </div>

          {esperandoCodigo ? (
            <form onSubmit={handleVerificarCodigo} className="space-y-6">
              {mensaje && <p role="status" className="aviso">{mensaje}</p>}
              <div>
                <label htmlFor="codigo-otp" className="etiqueta">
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
                  className="campo text-center font-mono text-xl tracking-[0.3em]"
                />
                <p className="mt-2 text-xs text-neutral-600">Copialo tal como aparece en el correo, sin espacios.</p>
              </div>
              {error && <p role="alert" className="aviso aviso-error">{error}</p>}
              <button
                type="submit"
                disabled={cargando || !codigoValido}
                className="btn btn-primario w-full"
              >
                {cargando ? 'Verificando...' : 'Verificar y entrar'}
              </button>
              <div>
                <p className="mb-3 text-sm text-neutral-600">¿No encontrás el correo?</p>
                <div className="grid grid-cols-2 gap-3">
                  <button type="button" disabled={cargando} onClick={handleReenviarCodigo} className="btn btn-secundario px-2">
                    {cargando ? 'Enviando...' : 'Reenviar código'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEsperandoCodigo(false);
                      setCodigoOtp('');
                      cambiarModo(true);
                    }}
                    className="btn btn-secundario px-2"
                  >
                    Volver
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
              {mensaje && <p role="status" className="aviso">{mensaje}</p>}
              {codigoRecuperacionEnviado && <PasosClave paso={codigoRecuperacionValidado ? 2 : 1} />}
              <div>
                <label htmlFor="email-recuperacion" className="etiqueta">Correo electrónico</label>
                <input
                  id="email-recuperacion"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  readOnly={codigoRecuperacionEnviado}
                  placeholder="nombre@ejemplo.com"
                  className="campo"
                />
              </div>
              {codigoRecuperacionEnviado && !codigoRecuperacionValidado && (
                <div>
                  <label htmlFor="codigo-recuperacion-login" className="etiqueta">Código del correo</label>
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
                    className="campo text-center font-mono text-xl tracking-[0.3em]"
                  />
                </div>
              )}
              {codigoRecuperacionValidado && (
                <>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="password-recuperacion-login" className="etiqueta">Nueva contraseña</label>
                      <input id="password-recuperacion-login" type="password" autoComplete="new-password" minLength={6} required value={passwordRecuperacion} onChange={(event) => setPasswordRecuperacion(event.target.value)} placeholder="Mínimo 6 caracteres" className="campo" />
                    </div>
                    <div>
                      <label htmlFor="confirmar-recuperacion-login" className="etiqueta">Confirmar nueva contraseña</label>
                      <input id="confirmar-recuperacion-login" type="password" autoComplete="new-password" minLength={6} required value={confirmarRecuperacion} onChange={(event) => setConfirmarRecuperacion(event.target.value)} placeholder="Repetí la contraseña" className="campo" />
                    </div>
                  </div>
                </>
              )}
              {error && <p role="alert" className="aviso aviso-error">{error}</p>}
              <button
                type="submit"
                disabled={cargando || (codigoRecuperacionEnviado && !codigoRecuperacionValidado && (codigoRecuperacion.length !== 6 && codigoRecuperacion.length !== 8))}
                className="btn btn-primario w-full"
              >
                {cargando
                  ? 'Procesando...'
                  : !codigoRecuperacionEnviado
                    ? 'Enviar código'
                    : codigoRecuperacionValidado
                      ? 'Guardar nueva contraseña'
                      : 'Confirmar código'}
              </button>
              <div className="grid auto-cols-fr grid-flow-col gap-3">
                {codigoRecuperacionEnviado && !codigoRecuperacionValidado && (
                  <button type="button" disabled={cargando} onClick={solicitarCodigoRecuperacion} className="btn btn-secundario px-2">
                    Reenviar código
                  </button>
                )}
                <button type="button" disabled={cargando} onClick={volverAInicioSesion} className="btn btn-secundario px-2">
                  Volver
                </button>
              </div>
            </form>
          ) : (
            <>
              <form onSubmit={handleSubmit} className="space-y-4 sm:space-y-5">
                {modoRegistro && (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="nombre" className="etiqueta">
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
                        className="campo"
                      />
                    </div>
                    <div>
                      <label htmlFor="apellido" className="etiqueta">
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
                        className="campo"
                      />
                    </div>
                  </div>
                )}
                {modoRegistro && (
                  <div>
                    <label htmlFor="genero" className="etiqueta">Género</label>
                    <select id="genero" required value={genero} onChange={(e) => setGenero(e.target.value)} className="campo">
                      <option value="" disabled>Elegí una opción</option>
                      {opcionesGenero.map((opcion) => (
                        <option key={opcion}>{opcion}</option>
                      ))}
                    </select>
                  </div>
                )}
                <div>
                  <label htmlFor="email" className="etiqueta">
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
                    className="campo"
                  />
                </div>
                <div className="grid gap-4 sm:gap-5">
                  <div>
                    <label htmlFor="password" className="etiqueta">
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
                        placeholder={modoRegistro ? 'Mínimo 6 caracteres' : undefined}
                        className="campo pr-20"
                      />
                      <button
                        type="button"
                        aria-label={mostrarPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                        aria-controls="password"
                        onClick={() => setMostrarPassword((actual) => !actual)}
                        className="absolute inset-y-0 right-0 w-20 text-sm underline underline-offset-4 hover:decoration-2"
                      >
                        {mostrarPassword ? 'Ocultar' : 'Ver'}
                      </button>
                    </div>
                  </div>
                  {modoRegistro && (
                    <div>
                      <label htmlFor="confirmar-password" className="etiqueta">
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
                          className="campo pr-20"
                        />
                        <button
                          type="button"
                          aria-label={mostrarConfirmarPassword ? 'Ocultar confirmación de contraseña' : 'Mostrar confirmación de contraseña'}
                          aria-controls="confirmar-password"
                          onClick={() => setMostrarConfirmarPassword((actual) => !actual)}
                          className="absolute inset-y-0 right-0 w-20 text-sm underline underline-offset-4 hover:decoration-2"
                        >
                          {mostrarConfirmarPassword ? 'Ocultar' : 'Ver'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {error && <p role="alert" className="aviso aviso-error">{error}</p>}

                <button
                  type="submit"
                  disabled={cargando}
                  className="btn btn-primario w-full"
                >
                  {cargando ? 'Procesando...' : modoRegistro ? 'Crear cuenta' : 'Ingresar'}
                </button>
              </form>

              {!modoRegistro && (
                <button type="button" onClick={abrirRecuperacion} className="enlace mt-4 w-full">
                  Olvidé mi contraseña
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
}