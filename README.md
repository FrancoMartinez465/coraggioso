# Coraggioso

Tienda en línea para descubrir prendas, gestionar un carrito y realizar pedidos. Incluye un panel privado para administrar el catálogo, el inventario y los pedidos.

## Funcionalidades

- Catálogo con búsqueda, fotos, precios y variantes por talle y color.
- Carrito y flujo de compra.
- Registro con confirmación por código de correo e inicio de sesión con email y contraseña.
- Panel de administración para publicar productos, actualizar stock y gestionar pedidos.
- Diseño adaptable a dispositivos móviles y de escritorio.

## Tecnologías

- React y TypeScript
- Vite
- Tailwind CSS
- Supabase para autenticación, base de datos y almacenamiento de imágenes

## Ejecución local

Requisitos: Node.js y npm.

1. Instalá las dependencias:

   ```bash
   npm install
   ```

2. Creá un archivo `.env` en la raíz del proyecto:

   ```env
   VITE_SUPABASE_URL=
   VITE_SUPABASE_ANON_KEY=
   ```

   Completá los valores desde la configuración del proyecto Supabase. No agregues claves privadas ni la clave `service_role` a variables `VITE_`.

3. Iniciá el servidor de desarrollo:

   ```bash
   npm run dev
   ```

Comandos adicionales:

```bash
npm run build
```

## Configuración de Supabase

- La base de datos debe contar con las tablas utilizadas por la aplicación: `perfiles`, `productos`, `variantes`, `pedidos` y `pedido_items`, junto con sus políticas de acceso.
- Creá el bucket de Storage `prendas` y configurá sus políticas para permitir la lectura de imágenes y restringir las cargas a administradores.
- El editor de perfil requiere la columna `avatar_url` en `public.perfiles` y un bucket público `avatars`. Para que las cuentas no puedan cambiar su propio rol, ejecutá este ajuste de permisos (la política RLS de actualización propia debe seguir activa):

  ```sql
  revoke update on table public.perfiles from authenticated;
  grant update (nombre, avatar_url) on table public.perfiles to authenticated;
  ```

  Las políticas del bucket deben permitir lectura pública y escrituras únicamente en la carpeta cuyo nombre coincide con `auth.uid()`.
- Usá el mismo formato visual en las plantillas **Confirm signup** y **Reset Password**. En **Reset Password**, adaptá el texto y conservá `{{ .Token }}` para que la recuperación permita ingresar el código:

  ```html
  <h2>Restablecé tu contraseña</h2>
  <p>Ingresá este código en Coraggioso para crear una contraseña nueva:</p>
  <p style="font-size: 24px; letter-spacing: 4px"><strong>{{ .Token }}</strong></p>
  <p>Si no solicitaste restablecer tu contraseña, ignorá este correo.</p>
  ```
- Habilitá la confirmación de correo para el proveedor Email. En la plantilla **Confirm signup**, incluí `{{ .Token }}` para enviar el código; la pantalla acepta códigos de 6 u 8 dígitos.
- El acceso con email se realiza con correo y contraseña. El nombre de usuario se completa automáticamente con el nombre y apellido, y no se utiliza como credencial.
- El rol se administra en el perfil de Supabase; no se solicita ni se asigna desde el formulario público de registro.

El archivo `.env` está excluido de Git mediante `.gitignore`. No se publica credenciales privadas ni datos reales de usuarios en el repositorio.
