import { useEffect, useState, type FormEvent } from 'react';
import { supabase, type Perfil } from '../lib/supabase';
import { prepararFoto } from '../lib/imagen';
import { mensajeDeErrorAuth } from '../lib/authError';
import { CabeceraCuenta } from '../components/CabeceraCuenta';
import { CampoFoto } from '../components/CampoFoto';
import { PasosClave } from '../components/PasosClave';

interface ProfilePageProps {
  perfil: Perfil;
  onProfileUpdated: (perfil: Perfil) => void;
  onPasswordReset: () => void;
}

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
        let foto: Blob;
        try {
          foto = await prepararFoto(archivo, 512);
        } catch (error) {
          setPerfilError(error instanceof Error ? error.message : 'No pudimos preparar la foto.');
          return;
        }
        nuevoPath = `${perfil.id}/${crypto.randomUUID()}.jpg`;
        const { error: uploadError } = await supabase.storage
          .from('avatars')
          .upload(nuevoPath, foto, { contentType: 'image/jpeg', upsert: false });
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
    <section className="mx-auto max-w-6xl px-4 pb-20 pt-10 sm:px-8 sm:pb-28 sm:pt-16">
      <CabeceraCuenta titulo="Mi perfil" actual="perfil" perfil={perfil} />

      {/* Los dos paneles miden lo mismo y sus botones quedan a la misma altura. */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:gap-8">
        <section className="panel flex flex-col p-5 sm:p-10">
          <h2 className="titulo text-center text-xl">Datos personales</h2>
          <form onSubmit={guardarPerfil} className="mt-8 flex flex-1 flex-col gap-5">
            <div className="grid justify-items-center gap-5">
              {avatarVisible ? (
                <img src={avatarVisible} alt="" className="h-24 w-24 rounded-full object-cover" />
              ) : (
                <span aria-hidden="true" className="titulo flex h-24 w-24 items-center justify-center rounded-full bg-neutral-950 text-3xl text-white">
                  {inicial}
                </span>
              )}
              <div className="w-full">
                <label htmlFor="foto-perfil" className="etiqueta">Foto de perfil</label>
                <CampoFoto id="foto-perfil" archivo={archivo} onElegir={seleccionarFoto} />
              </div>
            </div>
            <div>
              <label htmlFor="perfil-nombre" className="etiqueta">Nombre y apellido</label>
              <input
                id="perfil-nombre"
                type="text"
                autoComplete="name"
                required
                maxLength={100}
                value={nombre}
                onChange={(event) => setNombre(event.target.value)}
                className="campo"
              />
            </div>
            <div>
              <label htmlFor="perfil-email" className="etiqueta">Correo electrónico</label>
              <input id="perfil-email" type="email" value={perfil.email} readOnly className="campo" />
              <p className="mt-1.5 text-xs text-neutral-600">El correo se usa para iniciar sesión y recuperar la contraseña.</p>
            </div>
            {perfilError && <p role="alert" className="aviso aviso-error">{perfilError}</p>}
            {perfilMensaje && <p role="status" className="aviso aviso-exito">{perfilMensaje}</p>}
            <button type="submit" disabled={guardandoPerfil} className="btn btn-primario mt-auto w-full">
              {guardandoPerfil ? 'Guardando...' : 'Guardar perfil'}
            </button>
          </form>
        </section>

        <section className="panel flex flex-col p-5 sm:p-10">
          <h2 className="titulo text-center text-xl">Contraseña</h2>
          {modoRecuperacion ? (
            <form
              onSubmit={
                !codigoEnviado
                  ? solicitarCodigoRecuperacion
                  : codigoValidado
                    ? handleGuardarPasswordRecuperacion
                    : handleValidarCodigoRecuperacion
              }
              className="mt-8 flex flex-1 flex-col gap-5"
            >
              <p className="text-center leading-relaxed text-neutral-600">
                {codigoValidado
                  ? 'Tu correo está confirmado. Creá una contraseña nueva.'
                  : codigoEnviado
                    ? 'Ingresá el código del correo para continuar.'
                    : 'Te enviaremos un código al correo vinculado con la cuenta.'}
              </p>
              {codigoEnviado && <PasosClave paso={codigoValidado ? 2 : 1} />}
              <div>
                <label htmlFor="recuperacion-email" className="etiqueta">Correo electrónico</label>
                <input
                  id="recuperacion-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={emailRecuperacion}
                  onChange={(event) => setEmailRecuperacion(event.target.value)}
                  readOnly={codigoEnviado}
                  className="campo"
                />
              </div>
              {codigoEnviado && !codigoValidado && (
                <div>
                  <label htmlFor="codigo-recuperacion" className="etiqueta">Código de recuperación</label>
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
                    className="campo text-center font-mono text-xl tracking-[0.3em]"
                  />
                </div>
              )}
              {codigoValidado && (
                <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="nueva-password-recuperacion" className="etiqueta">Nueva contraseña</label>
                      <input id="nueva-password-recuperacion" type="password" autoComplete="new-password" minLength={6} required value={passwordRecuperacion} onChange={(event) => setPasswordRecuperacion(event.target.value)} placeholder="Mínimo 6 caracteres" className="campo" />
                    </div>
                    <div>
                      <label htmlFor="confirmar-password-recuperacion" className="etiqueta">Confirmar nueva contraseña</label>
                      <input id="confirmar-password-recuperacion" type="password" autoComplete="new-password" minLength={6} required value={confirmarRecuperacion} onChange={(event) => setConfirmarRecuperacion(event.target.value)} placeholder="Repetí la contraseña" className="campo" />
                    </div>
                </div>
              )}
              {recuperacionError && <p role="alert" className="aviso aviso-error">{recuperacionError}</p>}
              {recuperacionMensaje && <p role="status" className="aviso aviso-exito">{recuperacionMensaje}</p>}
              <div className={`mt-auto grid gap-3 ${codigoEnviado && !codigoValidado ? 'grid-cols-2' : ''}`}>
                <button type="submit" disabled={procesandoRecuperacion || (codigoEnviado && !codigoValidado && !codigoValido(codigoRecuperacion))} className="btn btn-primario col-span-full">
                  {procesandoRecuperacion
                    ? 'Procesando...'
                    : !codigoEnviado
                      ? 'Enviar código'
                      : codigoValidado
                        ? 'Guardar nueva contraseña'
                        : 'Confirmar código'}
                </button>
                {codigoEnviado && !codigoValidado && (
                  <button type="button" disabled={procesandoRecuperacion} onClick={solicitarCodigoRecuperacion} className="btn btn-secundario px-2">
                    Reenviar código
                  </button>
                )}
                <button type="button" disabled={procesandoRecuperacion} onClick={cerrarRecuperacion} className="btn btn-secundario px-2">
                  Cancelar
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={cambiarPassword} className="mt-8 flex flex-1 flex-col gap-5">
              <div>
                <label htmlFor="password-actual" className="etiqueta">Contraseña actual</label>
                <input id="password-actual" type="password" autoComplete="current-password" required value={passwordActual} onChange={(event) => setPasswordActual(event.target.value)} className="campo" />
              </div>
              <div className="grid gap-5">
                <div>
                  <label htmlFor="password-nueva" className="etiqueta">Nueva contraseña</label>
                  <input id="password-nueva" type="password" autoComplete="new-password" minLength={6} required value={passwordNueva} onChange={(event) => setPasswordNueva(event.target.value)} placeholder="Mínimo 6 caracteres" className="campo" />
                </div>
                <div>
                  <label htmlFor="confirmar-password-nueva" className="etiqueta">Confirmar nueva contraseña</label>
                  <input id="confirmar-password-nueva" type="password" autoComplete="new-password" minLength={6} required value={confirmarPassword} onChange={(event) => setConfirmarPassword(event.target.value)} placeholder="Repetí la contraseña" className="campo" />
                </div>
              </div>
              {passwordError && <p role="alert" className="aviso aviso-error">{passwordError}</p>}
              {passwordMensaje && <p role="status" className="aviso aviso-exito">{passwordMensaje}</p>}
              <div className="mt-auto grid gap-3">
                <button type="button" onClick={abrirRecuperacion} className="enlace">
                  Olvidé mi contraseña
                </button>
                <button type="submit" disabled={guardandoPassword} className="btn btn-primario w-full">
                  {guardandoPassword ? 'Guardando...' : 'Cambiar contraseña'}
                </button>
              </div>
            </form>
          )}
        </section>
      </div>
    </section>
  );
}
