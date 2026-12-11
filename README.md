# Coraggioso

Tienda en línea para descubrir prendas, gestionar un carrito y realizar pedidos. Incluye un panel privado para administrar el catálogo, el inventario y los pedidos.

## Funcionalidades

- Catálogo con búsqueda, fotos, precios y variantes por talle y color.
- Carrito y flujo de compra.
- Registro con confirmación por código de correo e inicio de sesión con email y contraseña o Google.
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
- Habilitá la confirmación de correo para el proveedor Email. En la plantilla **Confirm signup**, incluí `{{ .Token }}` para enviar el código; la pantalla acepta códigos de 6 u 8 dígitos.
- Para habilitar Google, configurá el proveedor en **Authentication → Sign In / Providers → Google** con las credenciales OAuth de Google. En Google Cloud, agregá como URI de redirección `https://<project-ref>.supabase.co/auth/v1/callback`; en **Authentication → URL Configuration**, permití las URLs local y de producción de la tienda.
- El acceso con email se realiza con correo y contraseña. El nombre de usuario se completa automáticamente con el nombre y apellido, y no se utiliza como credencial.
- El rol se administra en el perfil de Supabase; no se solicita ni se asigna desde el formulario público de registro.

El archivo `.env` está excluido de Git mediante `.gitignore`. No se publica credenciales privadas ni datos reales de usuarios en el repositorio.
