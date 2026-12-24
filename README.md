# Coraggioso

Tienda en línea de marroquinería para descubrir productos, gestionar un carrito y realizar pedidos. Incluye un panel privado para administrar el catálogo, el inventario y los pedidos.

## Funcionalidades

- Catálogo de marroquinería con búsqueda, orden por precio, filtro por categoría y ficha de cada producto con link para compartir (`#/producto/<id>`).
- Carrito y flujo de compra con transferencia directa a Bancor o pago en efectivo.
- Registro con confirmación por código de correo e inicio de sesión con email y contraseña.
- Historial de pedidos con los datos para transferir mientras el pago está pendiente.
- Panel de administración para publicar u ocultar productos, sumar variantes, actualizar stock y gestionar pedidos.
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
   VITE_TRANSFER_ALIAS=
   VITE_TRANSFER_CBU=
   VITE_TRANSFER_TITULAR=
   VITE_TRANSFER_CUENTA=
   VITE_STORE_WHATSAPP=
   ```

   Completá los valores de Supabase y los datos de transferencia que querés mostrar públicamente. No agregues claves privadas ni la clave `service_role` a variables `VITE_`.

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
- Para agregar categorías de productos, aplicá la migración `20261215151500_add_product_categories.sql`. Los productos existentes quedan inicialmente sin categoría; asignales una desde Administración. Las categorías disponibles son Carteras, Midoris y Accesorios (llaveros, portaencendedores y similares).
- Para usar Supabase CLI sin instalarlo globalmente, iniciá sesión con `npx supabase@latest login` y aplicá las migraciones con `npx supabase@latest db push --project-ref gpyasbsfsflpqjfxbvhm`.
- La migración `20261224063000_order_rules.sql` cancela a las 48 horas los pedidos por transferencia sin aviso de pago (usa la extensión `pg_cron`), limita cada pedido a 10 unidades y rechaza la compra si cambió el precio. Si cambiás el plazo o el límite, actualizá también `src/lib/reglasPedido.ts`.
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

## Transferencias a Bancor

Configurá `VITE_TRANSFER_TITULAR`, `VITE_TRANSFER_ALIAS` y `VITE_TRANSFER_CBU` con los datos de la cuenta Bancor de la vendedora. `VITE_TRANSFER_CUENTA` es opcional y puede indicar el tipo/número de cuenta. Configuralos en el `.env` local y también como variables de entorno del proveedor que publica el frontend; después de cambiarlos, volvé a compilar y desplegar.

`VITE_STORE_WHATSAPP` es el número de la tienda en formato internacional, solo dígitos y con código de país (sin `+`, espacios ni guiones). WhatsApp se abre al confirmar un pedido en efectivo y al informar una transferencia. En transferencias, el cliente debe adjuntar el comprobante después de pagar y enviar el mensaje manualmente. El número también queda visible en el sitio.

Estos datos se muestran a los compradores, así que publicalos solo con autorización de la titular. No son secretos de servidor y nunca deben contener claves, contraseñas ni tokens.

Al completar los datos obligatorios y tocar **Crear pedido y ver datos para transferir**, se registra el pedido como pendiente y se muestran el monto exacto y la referencia. El cliente transfiere desde su banco o billetera y comparte el comprobante por el canal habitual. La vendedora debe verificar el ingreso en Bancor y actualizar manualmente el estado desde Administración; la aplicación no puede confirmar una transferencia bancaria automáticamente. No se genera un QR de Mercado Pago en este flujo.

En esta versión, los envíos a domicilio se limitan a Córdoba Capital. El checkout consulta la calle y altura con la API GeoRef de Argentina, filtrando la localidad y provincia a Córdoba. El comprador debe elegir una coincidencia para continuar; si la dirección no aparece o el servicio no está disponible, no se puede registrar el envío hasta verificarla. La consulta se realiza al tocar **Verificar** y envía la calle y altura a GeoRef. El piso, departamento o referencia adicional se guarda junto a la dirección verificada.

Al tocar **Ya transferí** (al terminar la compra o desde **Mis pedidos**), el sitio guarda la fecha del aviso en el pedido y Administración lo muestra como **Transferencia informada · pendiente de verificación**. Esto no confirma el pago: la vendedora debe comprobar la acreditación en Bancor y marcar el pedido como pagado.

El stock se reserva de forma atómica al crear el pedido, no al agregar la prenda al carrito. Si se cancela el pedido, las unidades se liberan; si se reactiva, se vuelven a reservar solo si hay stock disponible. El catálogo y el carrito reciben los cambios de stock en tiempo real, aunque la reserva en la base de datos es la validación definitiva al confirmar la compra.

Aplicá la migración y desplegá la función que registra el aviso:

```bash
npx supabase@latest db push --project-ref gpyasbsfsflpqjfxbvhm
npx supabase@latest functions deploy report-bank-transfer --project-ref gpyasbsfsflpqjfxbvhm
```

Las funciones de Mercado Pago que pudieran seguir desplegadas en Supabase quedan fuera del checkout: la aplicación ya no las invoca.
