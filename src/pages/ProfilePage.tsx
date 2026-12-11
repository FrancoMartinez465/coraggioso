import { useEffect, useState, type FormEvent } from 'react';
import { supabase, type Perfil } from '../lib/supabase';
import { mensajeDeErrorAuth } from '../lib/authError';

interface ProfilePageProps {
  perfil: Perfil;
  onProfileUpdated: (perfil: Perfil) => void;
  onPasswordReset: () => void;
}

const MAX_AVATAR_SIZE = 2 * 1024 * 1024;
const codigoValido = (codigo: string) => codigo.length === 6 || codigo.length === 8;

export function ProfilePage({ perfil, onProfileUpdated, onPasswordReset }: ProfilePageProps) {
  const [nombre, setNombre] = useState(perfil.nombre ?? '');
  const [archivo, setArchivo] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [guardandoPerfil, setGuardandoPerfil] = useState(false);
  const [perfilError, setPerfilError] = useState<string | null>(null);
  const [perfilMensaje, setPerfilMensaje] = useState<string | null>(null);

  const [passwordActual, setPasswordActual] = useState('');
  const [passwordNueva, setPasswordNueva] = useState('');
  const [confirmarPassword, setConfirmarPassword] = useState('');
  const [guardandoPassword, setGuardandoPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordMensaje, setPasswordMensaje] = useState<string | null>(null);

  const [modoRecuperacion, setModoRecuperacion] = useState(false);
  const [codigoEnviado, setCodigoEnviado] = useState(false);
  const [codigoValidado, setCodigoValidado] = useState(false);
  const [emailRecuperacion, setEmailRecuperacion] = useState(perfil.email);
  const [codigoRecuperacion, setCodigoRecuperacion] = useState('');
  const [passwordRecuperacion, setPasswordRecuperacion] = useState('');
  const [confirmarRecuperacion, setConfirmarRecuperacion] = useState('');
  const [procesandoRecuperacion, setProcesandoRecuperacion] = useState(false);
  const [recuperacionError, setRecuperacionError] = useState<string | null>(null);
  const [recuperacionMensaje, setRecuperacionMensaje] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const seleccionarFoto = (file: File | null) => {
    setPerfilError(null);
    setPerfilMensaje(null);
    if (!file) {
      setArchivo(null);
      setPreviewUrl(null);
      return;
    }
    if (file.type !== 'image/jpeg' || !/\.(jpe?g)$/i.test(file.name)) {
      setArchivo(null);
      setPreviewUrl(null);
      setPerfilError('La foto debe estar en formato JPG o JPEG.');
      return;
    }
    if (file.size > MAX_AVATAR_SIZE) {
      setArchivo(null);
      setPreviewUrl(null);
      setPerfilError('La foto no puede pesar más de 2 MB.');
      return;
    }
    setArchivo(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const guardarPerfil = async (event: FormEvent) => {
    event.preventDefault();
    const nombreLimpio = nombre.trim();
    if (!nombreLimpio) {
      setPerfilMensaje(null);
      setPerfilError('Ingresá tu nombre para guardar el perfil.');
      return;
    }

    setGuardandoPerfil(true);
    setPerfilError(null);
    setPerfilMensaje(null);

    try {
      let avatarUrl: string | undefined;
      let nuevoPath: string | undefined;

      if (archivo) {
        nuevoPath = `${perfil.id}/${crypto.randomUUID()}.jpg`;
        const { error: uploadError } = await supabase.storage
          .from('avatars')
          .upload(nuevoPath, archivo, { contentType: 'image/jpeg', upsert: false });
        if (uploadError) {
          setPerfilError(`No se pudo subir la foto: ${uploadError.message}`);
          return;
        }
        const { data } = supabase.storage.from('avatars').getPublicUrl(nuevoPath);
        avatarUrl = `${data.publicUrl}?t=${Date.now()}`;
      }

      const { data: perfilActualizado, error: updateError } = await supabase
        .from('perfiles')
        .update({
          nombre: nombreLimpio,
          ...(avatarUrl ? { avatar_url: avatarUrl } : {}),
        })
        .eq('id', perfil.id)
        .select('id, email, nombre, telefono, direccion, rol, avatar_url')
        .maybeSingle();

      if (updateError || !perfilActualizado) {
        let detalle = updateError?.message
          ?? 'No se confirmó la actualización. Verificá que la política RLS permita actualizar tu perfil.';
        if (nuevoPath) {
          const { error: cleanupError } = await supabase.storage.from('avatars').remove([nuevoPath]);
          if (cleanupError) detalle += ` Tampoco se pudo limpiar la foto subida: ${cleanupError.message}`;
        }
        setPerfilError(`No se pudo guardar el perfil: ${detalle}`);
        return;
      }

      let avisoLimpieza = '';
      if (archivo && perfil.avatar_url) {
        const marker = '/storage/v1/object/public/avatars/';
        try {
          const oldUrl = new URL(perfil.avatar_url);
          const markerIndex = oldUrl.pathname.indexOf(marker);
          if (markerIndex >= 0) {
            const oldPath = decodeURIComponent(oldUrl.pathname.slice(markerIndex + marker.length));
            const { error: cleanupError } = await supabase.storage.from('avatars').remove([oldPath]);
            if (cleanupError) avisoLimpieza = ` El perfil se guardó, pero no se pudo borrar la foto anterior: ${cleanupError.message}`;
          }
        } catch {
          avisoLimpieza = ' El perfil se guardó, pero no se pudo interpretar la URL de la foto anterior para eliminarla.';
        }
      }

      onProfileUpdated(perfilActualizado as Perfil);
      setArchivo(null);
      setPreviewUrl(null);
      setPerfilMensaje(`Perfil actualizado correctamente.${avisoLimpieza}`);
    } catch {
      setPerfilError('Ocurrió un error al guardar el perfil. Revisá la conexión e intentá nuevamente.');
    } finally {
      setGuardandoPerfil(false);
    }
  };

  const cambiarPassword = async (event: FormEvent) => {
    event.preventDefault();
    if (passwordNueva !== confirmarPassword) {
      setPasswordError('Las contraseñas nuevas no coinciden.');
      return;
    }
    if (passwordNueva.length < 6) {
      setPasswordError('La contraseña nueva debe tener al menos 6 caracteres.');
      return;
    }

    setGuardandoPassword(true);
    setPasswordError(null);
    setPasswordMensaje(null);
    try {
      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email: perfil.email,
        password: passwordActual,
      });
      if (signInError || data.user?.id !== perfil.id) {
        setPasswordError('La contraseña actual no es correcta.');
        return;
      }

      const { error: updateError } = await supabase.auth.updateUser({ password: passwordNueva });
      if (updateError) {
        setPasswordError(`No se pudo cambiar la contraseña: ${updateError.message}`);
        return;
      }

      setPasswordActual('');
      setPasswordNueva('');
      setConfirmarPassword('');
      setPasswordMensaje('Tu contraseña se actualizó correctamente.');
    } catch {
      setPasswordError('Ocurrió un error al cambiar la contraseña. Intentá nuevamente.');
    } finally {
      setGuardandoPassword(false);
    }
  };

  const solicitarCodigoRecuperacion = async (event: FormEvent) => {
    event.preventDefault();
    setProcesandoRecuperacion(true);
    setRecuperacionError(null);
    setRecuperacionMensaje(null);
    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(emailRecuperacion.trim());
      if (resetError) {
        setRecuperacionError(`No se pudo enviar el código: ${mensajeDeErrorAuth(resetError.message)}`);
        return;
      }
      setCodigoEnviado(true);
      setCodigoValidado(false);
      setCodigoRecuperacion('');
      setRecuperacionMensaje(`Si existe una cuenta con ese correo, recibirás un código en ${emailRecuperacion.trim()}.`);
    } catch {
      setRecuperacionError('No pudimos solicitar el código. Revisá tu conexión e intentá nuevamente.');
    } finally {
      setProcesandoRecuperacion(false);
    }
  };

  const handleValidarCodigoRecuperacion = async (event: FormEvent) => {
    event.preventDefault();
    if (!codigoValido(codigoRecuperacion)) {
      setRecuperacionError('Ingresá el código que recibiste por correo.');
      return;
    }

    setProcesandoRecuperacion(true);
    setRecuperacionError(null);
    setRecuperacionMensaje(null);
    try {
      const { data, error: verifyError } = await supabase.auth.verifyOtp({
        email: emailRecuperacion.trim(),
        token: codigoRecuperacion,
        type: 'recovery',
      });
      if (verifyError || !data.session) {
        setRecuperacionError('El código no es válido o venció. Revisalo e intentá nuevamente.');
        return;
      }

      setCodigoValidado(true);
      setPasswordRecuperacion('');
      setConfirmarRecuperacion('');
      setRecuperacionMensaje('Código confirmado. Ahora elegí una contraseña nueva.');
    } catch {
      setRecuperacionError('No pudimos verificar el código. Revisá tu conexión e intentá nuevamente.');
    } finally {
      setProcesandoRecuperacion(false);
    }
  };

  const handleGuardarPasswordRecuperacion = async (event: FormEvent) => {
    event.preventDefault();
    if (passwordRecuperacion.length < 6) {
      setRecuperacionError('La contraseña nueva debe tener al menos 6 caracteres.');
      return;
    }
    if (passwordRecuperacion !== confirmarRecuperacion) {
      setRecuperacionError('Las contraseñas nuevas no coinciden.');
      return;
    }

    setProcesandoRecuperacion(true);
    setRecuperacionError(null);
    setRecuperacionMensaje(null);
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password: passwordRecuperacion });
      if (updateError) {
        setRecuperacionError(`No se pudo cambiar la contraseña: ${updateError.message}`);
        return;
      }

      setModoRecuperacion(false);
      setCodigoEnviado(false);
      setCodigoRecuperacion('');
      setPasswordRecuperacion('');
      setConfirmarRecuperacion('');
      setPasswordActual('');
      setPasswordNueva('');
      setConfirmarPassword('');
      onPasswordReset();
    } catch {
      setRecuperacionError('Ocurrió un error al restablecer la contraseña. Intentá nuevamente.');
    } finally {
      setProcesandoRecuperacion(false);
    }
  };

  const abrirRecuperacion = () => {
    setModoRecuperacion(true);
    setCodigoEnviado(false);
    setCodigoValidado(false);
    setRecuperacionError(null);
    setRecuperacionMensaje(null);
    setEmailRecuperacion(perfil.email);
  };

  const cerrarRecuperacion = () => {
    setModoRecuperacion(false);
    setCodigoEnviado(false);
    setCodigoValidado(false);
    setCodigoRecuperacion('');
    setPasswordRecuperacion('');
    setConfirmarRecuperacion('');
    setRecuperacionError(null);
    setRecuperacionMensaje(null);
  };

  const avatarVisible = previewUrl ?? perfil.avatar_url;
  const inicial = (perfil.nombre?.trim().charAt(0) || perfil.email.charAt(0) || 'P').toUpperCase();

  return (
    <section className="mx-auto grid max-w-6xl grid-cols-1 items-start gap-5 px-4 py-7 sm:px-6 sm:py-10 lg:grid-cols-2 lg:gap-6">
      <header className="lg:col-span-2">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-neutral-500">Tu cuenta</p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-neutral-950 sm:text-3xl">Perfil y seguridad</h1>
        <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-neutral-600">
          Mantené tus datos al día y cuidá el acceso a tu cuenta.
        </p>
      </header>

      <section className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-[0_8px_30px_rgba(0,0,0,0.035)] sm:rounded-3xl sm:p-7">
        <div className="flex items-start gap-3">
          <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-neutral-100 text-neutral-700">
            <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5">
              <circle cx="12" cy="8" r="3.25" stroke="currentColor" strokeWidth="1.5" />
              <path d="M5 20a7 7 0 0 1 14 0" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </span>
          <div>
            <h2 className="text-lg font-semibold text-neutral-950">Datos personales</h2>
            <p className="mt-1 text-sm leading-relaxed text-neutral-500">Tu nombre y la imagen que aparece en tu cuenta.</p>
          </div>
        </div>
        <form onSubmit={guardarPerfil} className="mt-6 space-y-5">
          <div className="flex flex-col gap-4 rounded-2xl bg-neutral-50 p-4 sm:flex-row sm:items-center">
            {avatarVisible ? (
              <img src={avatarVisible} alt="" className="h-20 w-20 shrink-0 rounded-full border border-white object-cover shadow-sm ring-1 ring-neutral-200" />
            ) : (
              <span aria-hidden="true" className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-neutral-950 text-2xl font-semibold text-white shadow-sm">
                {inicial}
              </span>
            )}
            <div className="min-w-0 flex-1">
              <label htmlFor="foto-perfil" className="mb-1.5 block text-sm font-medium text-neutral-800">
                Foto de perfil
              </label>
              <input
                id="foto-perfil"
                type="file"
                accept=".jpg,.jpeg,image/jpeg"
                onChange={(event) => seleccionarFoto(event.target.files?.[0] ?? null)}
                className="w-full min-w-0 rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-700 file:mr-3 file:rounded-lg file:border-0 file:bg-neutral-100 file:px-3 file:py-1.5 file:text-sm file:font-medium"
              />
              <p className="mt-1.5 text-xs text-neutral-500">Formato JPG/JPEG · máximo 2 MB.</p>
            </div>
          </div>
          <div>
            <label htmlFor="perfil-nombre" className="mb-1.5 block text-sm font-medium text-neutral-800">Nombre y apellido</label>
            <input
              id="perfil-nombre"
              type="text"
              autoComplete="name"
              required
              maxLength={100}
              value={nombre}
              onChange={(event) => setNombre(event.target.value)}
              className="h-12 w-full rounded-xl border border-neutral-300 px-4 text-base text-neutral-950 focus:border-neutral-950 focus:outline-none focus:ring-1 focus:ring-neutral-950"
            />
          </div>
          <div>
            <label htmlFor="perfil-email" className="mb-1.5 block text-sm font-medium text-neutral-800">Correo electrónico</label>
            <input id="perfil-email" type="email" value={perfil.email} readOnly className="h-12 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-4 text-base text-neutral-500" />
            <p className="mt-1.5 text-xs text-neutral-500">El correo se usa para iniciar sesión y recuperar la contraseña.</p>
          </div>
          {perfilError && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-800">{perfilError}</p>}
          {perfilMensaje && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-sm text-emerald-800">{perfilMensaje}</p>}
          <button type="submit" disabled={guardandoPerfil} className="h-11 w-full rounded-xl bg-neutral-950 px-5 text-sm font-semibold text-white transition hover:bg-neutral-800 disabled:cursor-wait disabled:opacity-50">
            {guardandoPerfil ? 'Guardando...' : 'Guardar perfil'}
          </button>
        </form>
      </section>

      <section className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-[0_8px_30px_rgba(0,0,0,0.035)] sm:rounded-3xl sm:p-7">
        <div className="flex items-start gap-3">
          <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-neutral-100 text-neutral-700">
            <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5">
              <rect x="4.75" y="10" width="14.5" height="10" rx="2" stroke="currentColor" strokeWidth="1.5" />
              <path d="M8 10V7.25a4 4 0 0 1 8 0V10m-4 4v2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </span>
          <div>
            <h2 className="text-lg font-semibold text-neutral-950">Contraseña</h2>
            <p className="mt-1 text-sm leading-relaxed text-neutral-500">Actualizá tu clave o recuperá el acceso por correo.</p>
          </div>
        </div>
        {modoRecuperacion ? (
          <form
            onSubmit={
              !codigoEnviado
                ? solicitarCodigoRecuperacion
                : codigoValidado
                  ? handleGuardarPasswordRecuperacion
                  : handleValidarCodigoRecuperacion
            }
            className="mt-6 space-y-4"
          >
            <p className="text-sm leading-relaxed text-neutral-600">
              {codigoValidado
                ? 'Tu correo está confirmado. Creá una contraseña nueva.'
                : codigoEnviado
                  ? 'Ingresá el código del correo para continuar.'
                  : 'Te enviaremos un código al correo vinculado con la cuenta.'}
            </p>
            {codigoEnviado && (
              <ol aria-label="Pasos para recuperar la contraseña" className="grid grid-cols-2 gap-2">
                {[{ label: 'Confirmar código', activo: !codigoValidado }, { label: 'Nueva contraseña', activo: codigoValidado }].map((paso, index) => (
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
              <label htmlFor="recuperacion-email" className="mb-1.5 block text-sm font-medium text-neutral-800">Correo electrónico</label>
              <input
                id="recuperacion-email"
                type="email"
                autoComplete="email"
                required
                value={emailRecuperacion}
                onChange={(event) => setEmailRecuperacion(event.target.value)}
                readOnly={codigoEnviado}
                className="h-12 w-full rounded-xl border border-neutral-300 px-4 text-base read-only:bg-neutral-50 read-only:text-neutral-500 focus:border-neutral-950 focus:outline-none focus:ring-1 focus:ring-neutral-950"
              />
            </div>
            {codigoEnviado && !codigoValidado && (
              <div>
                <label htmlFor="codigo-recuperacion" className="mb-1.5 block text-sm font-medium text-neutral-800">Código de recuperación</label>
                <input
                  id="codigo-recuperacion"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="([0-9]{6}|[0-9]{8})"
                  required
                  value={codigoRecuperacion}
                  onChange={(event) => setCodigoRecuperacion(event.target.value.replace(/\D/g, '').slice(0, 8))}
                  placeholder="Código del correo"
                  className="h-14 w-full rounded-xl border border-neutral-300 bg-neutral-50 px-4 text-center font-mono text-xl tracking-[0.3em] focus:border-neutral-950 focus:bg-white focus:outline-none focus:ring-1 focus:ring-neutral-950"
                />
              </div>
            )}
            {codigoValidado && (
              <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="nueva-password-recuperacion" className="mb-1.5 block text-sm font-medium text-neutral-800">Nueva contraseña</label>
                    <input id="nueva-password-recuperacion" type="password" autoComplete="new-password" minLength={6} required value={passwordRecuperacion} onChange={(event) => setPasswordRecuperacion(event.target.value)} placeholder="Mínimo 6 caracteres" className="h-12 w-full rounded-xl border border-neutral-300 px-4 text-base focus:border-neutral-950 focus:outline-none focus:ring-1 focus:ring-neutral-950" />
                  </div>
                  <div>
                    <label htmlFor="confirmar-password-recuperacion" className="mb-1.5 block text-sm font-medium text-neutral-800">Confirmar nueva contraseña</label>
                    <input id="confirmar-password-recuperacion" type="password" autoComplete="new-password" minLength={6} required value={confirmarRecuperacion} onChange={(event) => setConfirmarRecuperacion(event.target.value)} placeholder="Repetí la contraseña" className="h-12 w-full rounded-xl border border-neutral-300 px-4 text-base focus:border-neutral-950 focus:outline-none focus:ring-1 focus:ring-neutral-950" />
                  </div>
              </div>
            )}
            {recuperacionError && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-800">{recuperacionError}</p>}
            {recuperacionMensaje && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-sm text-emerald-800">{recuperacionMensaje}</p>}
            <div className="flex flex-col gap-2 sm:flex-row">
              <button type="submit" disabled={procesandoRecuperacion || (codigoEnviado && !codigoValidado && !codigoValido(codigoRecuperacion))} className="h-11 rounded-xl bg-neutral-950 px-5 text-sm font-semibold text-white hover:bg-neutral-800 disabled:cursor-wait disabled:opacity-50">
                {procesandoRecuperacion
                  ? 'Procesando...'
                  : !codigoEnviado
                    ? 'Enviar código'
                    : codigoValidado
                      ? 'Guardar nueva contraseña'
                      : 'Confirmar código'}
              </button>
              {codigoEnviado && !codigoValidado && (
                <button type="button" disabled={procesandoRecuperacion} onClick={solicitarCodigoRecuperacion} className="h-11 rounded-xl border border-neutral-300 px-5 text-sm font-semibold text-neutral-700 hover:bg-neutral-50 disabled:opacity-50">
                  Reenviar código
                </button>
              )}
              <button type="button" disabled={procesandoRecuperacion} onClick={cerrarRecuperacion} className="h-11 rounded-xl px-4 text-sm font-semibold text-neutral-600 hover:bg-neutral-100 disabled:opacity-50">
                Cancelar
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={cambiarPassword} className="mt-6 space-y-4">
            <div>
              <label htmlFor="password-actual" className="mb-1.5 block text-sm font-medium text-neutral-800">Contraseña actual</label>
              <input id="password-actual" type="password" autoComplete="current-password" required value={passwordActual} onChange={(event) => setPasswordActual(event.target.value)} className="h-12 w-full rounded-xl border border-neutral-300 px-4 text-base focus:border-neutral-950 focus:outline-none focus:ring-1 focus:ring-neutral-950" />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="password-nueva" className="mb-1.5 block text-sm font-medium text-neutral-800">Nueva contraseña</label>
                <input id="password-nueva" type="password" autoComplete="new-password" minLength={6} required value={passwordNueva} onChange={(event) => setPasswordNueva(event.target.value)} placeholder="Mínimo 6 caracteres" className="h-12 w-full rounded-xl border border-neutral-300 px-4 text-base focus:border-neutral-950 focus:outline-none focus:ring-1 focus:ring-neutral-950" />
              </div>
              <div>
                <label htmlFor="confirmar-password-nueva" className="mb-1.5 block text-sm font-medium text-neutral-800">Confirmar nueva contraseña</label>
                <input id="confirmar-password-nueva" type="password" autoComplete="new-password" minLength={6} required value={confirmarPassword} onChange={(event) => setConfirmarPassword(event.target.value)} placeholder="Repetí la contraseña" className="h-12 w-full rounded-xl border border-neutral-300 px-4 text-base focus:border-neutral-950 focus:outline-none focus:ring-1 focus:ring-neutral-950" />
              </div>
            </div>
            {passwordError && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-800">{passwordError}</p>}
            {passwordMensaje && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-sm text-emerald-800">{passwordMensaje}</p>}
            <div className="flex flex-col gap-2 pt-1">
              <button type="submit" disabled={guardandoPassword} className="h-11 w-full rounded-xl bg-neutral-950 px-5 text-sm font-semibold text-white hover:bg-neutral-800 disabled:cursor-wait disabled:opacity-50">
                {guardandoPassword ? 'Guardando...' : 'Cambiar contraseña'}
              </button>
              <button type="button" onClick={abrirRecuperacion} className="min-h-10 rounded-xl px-4 text-sm font-semibold text-neutral-600 transition hover:bg-neutral-100">
                Olvidé mi contraseña
              </button>
            </div>
          </form>
        )}
      </section>
    </section>
  );
}
