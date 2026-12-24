import { useEffect, useRef, useState, type FormEvent } from 'react';
import { CATEGORIAS_PRODUCTO, supabase, type CategoriaProducto, type EstadoPedido, type Perfil, type Producto, type Variante } from '../lib/supabase';
import { prepararFoto } from '../lib/imagen';
import { referenciaPedido } from '../lib/pedidos';
import { normalizarTexto } from '../lib/texto';
import { useAlVolver } from '../hooks/useAlVolver';
import { CabeceraCuenta } from '../components/CabeceraCuenta';
import { CampoFoto } from '../components/CampoFoto';
import { AdminPedido, type PedidoAdmin } from '../components/AdminPedido';
import { IconoBuscar, IconoCerrar } from '../components/Iconos';
import { subscribeToVariantStockChanges } from '../lib/stockRealtime';
import { AdminProducto } from '../components/AdminProducto';

// Cada foto tiene un nombre único: el navegador puede guardarla un año sin volver a pedirla.
const opcionesFoto = { contentType: 'image/jpeg', cacheControl: '31536000' };

export function AdminPage({ perfil }: { perfil: Perfil }) {
  const [tab, setTab] = useState<'pedidos' | 'productos'>('pedidos');
  const [filtroEstado, setFiltroEstado] = useState<'todos' | EstadoPedido>('todos');
  const [pedidos, setPedidos] = useState<PedidoAdmin[]>([]);
  const [productos, setProductos] = useState<Producto[]>([]);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);

  const [nombre, setNombre] = useState('');
  const [categoria, setCategoria] = useState<CategoriaProducto | ''>('');
  const [descripcion, setDescripcion] = useState('');
  const [precio, setPrecio] = useState('');
  const [talle, setTalle] = useState('');
  const [color, setColor] = useState('');
  const [stock, setStock] = useState('');
  const [archivo, setArchivo] = useState<File | null>(null);
  const archivoRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const [guardando, setGuardando] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);
  const [ultimaCarga, setUltimaCarga] = useState(() => Date.now());
  const [busquedaPedido, setBusquedaPedido] = useState('');
  const [busquedaProducto, setBusquedaProducto] = useState('');
  const [pedidoGuardando, setPedidoGuardando] = useState<string | null>(null);
  // En celular el formulario arranca cerrado, para llegar directo a la lista.
  const [formAbierto, setFormAbierto] = useState(false);
  const [fotoPreview, setFotoPreview] = useState<string | null>(null);

  const elegirArchivo = (nuevo: File | null) => {
    if (fotoPreview) URL.revokeObjectURL(fotoPreview);
    setArchivo(nuevo);
    setFotoPreview(nuevo ? URL.createObjectURL(nuevo) : null);
  };
  const filtrosPedido: { id: 'todos' | EstadoPedido; etiqueta: string }[] = [
    { id: 'todos', etiqueta: 'Todos' },
    { id: 'pendiente', etiqueta: 'Pendientes' },
    { id: 'pagado', etiqueta: 'Pagados' },
    { id: 'preparando', etiqueta: 'Preparando' },
    { id: 'entregado', etiqueta: 'Entregados' },
    { id: 'cancelado', etiqueta: 'Cancelados' },
  ];
  const textoPedido = normalizarTexto(busquedaPedido);
  const pedidosFiltrados = pedidos.filter((pedido) =>
    (filtroEstado === 'todos' || pedido.estado === filtroEstado)
    && normalizarTexto(
      `${pedido.cliente_nombre} ${pedido.cliente_telefono} ${referenciaPedido(pedido.id)}`
    ).includes(textoPedido)
  );
  const textoProducto = normalizarTexto(busquedaProducto);
  const productosFiltrados = productos.filter((producto) =>
    normalizarTexto(`${producto.nombre} ${producto.categoria ?? ''}`).includes(textoProducto)
  );

  const limpiarFormulario = () => {
    setEditingProductId(null);
    setNombre('');
    setCategoria('');
    setDescripcion('');
    setPrecio('');
    setTalle('');
    setColor('');
    setStock('');
    elegirArchivo(null);
    if (archivoRef.current) archivoRef.current.value = '';
  };

  const prepararEdicion = (producto: Producto) => {
    setEditingProductId(producto.id);
    setNombre(producto.nombre);
    setCategoria(producto.categoria ?? '');
    setDescripcion(producto.descripcion ?? '');
    setPrecio(String(producto.precio));
    elegirArchivo(null);
    if (archivoRef.current) archivoRef.current.value = '';
    setError(null);
    setMsg(null);
    setFormAbierto(true);
    window.setTimeout(() => formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 0);
  };

  const cargarTodo = async (estaActivo: () => boolean = () => true) => {
    const [{ data: peds, error: errPedidos }, { data: prods, error: errProductos }] = await Promise.all([
      supabase
        .from('pedidos')
        .select('id, cliente_nombre, cliente_telefono, metodo_pago, tipo_entrega, direccion_envio, notas, total, estado, created_at, transferencia_informada_at, pedido_items(id, nombre_producto, talle, color, cantidad)')
        .order('created_at', { ascending: false }),
      supabase
        .from('productos')
        .select('id, nombre, categoria, descripcion, precio, imagen_url, activo, variantes(id, producto_id, talle, color, stock)')
        .order('created_at', { ascending: false }),
    ]);
    if (!estaActivo()) return;
    // Si una consulta falla se conserva lo que ya estaba en pantalla, en vez de mostrar listas vacías.
    if (!errPedidos) setPedidos((peds as PedidoAdmin[]) ?? []);
    if (!errProductos) setProductos((prods as Producto[]) ?? []);
    if (errPedidos || errProductos) {
      setError('No pudimos cargar toda la información. Revisá tu conexión y tocá Actualizar.');
    }
    setUltimaCarga(Date.now());
    setCargando(false);
  };

  // Los pedidos nuevos aparecen solos, sin tener que recargar.
  useAlVolver(() => void cargarTodo(), 60_000);

  useEffect(() => {
    let activo = true;
    const inicializacion = window.setTimeout(() => {
      void cargarTodo(() => activo);
    }, 0);

    return () => {
      activo = false;
      window.clearTimeout(inicializacion);
    };
  }, []);

  useEffect(() => {
    return subscribeToVariantStockChanges('admin-stock', (varianteId, stock) => {
      setProductos((actuales) =>
        actuales.map((producto) => ({
          ...producto,
          variantes: producto.variantes?.map((variante) =>
            variante.id === varianteId
              ? { ...variante, stock }
              : variante
          ),
        }))
      );
    });
  }, []);

  const crearProducto = async (e: FormEvent) => {
    e.preventDefault();
    if (!archivo) {
      setMsg(null);
      setError('Seleccioná una foto del producto.');
      return;
    }

    const precioNumerico = Number(precio);
    const stockNumerico = Number(stock);
    if (
      !nombre.trim() ||
      !categoria ||
      !color.trim() ||
      precio.trim() === '' ||
      !Number.isFinite(precioNumerico) ||
      precioNumerico < 0 ||
      stock.trim() === '' ||
      !Number.isInteger(stockNumerico) ||
      stockNumerico < 0
    ) {
      setMsg(null);
      setError('Completá categoría, nombre, precio, color y stock con valores válidos.');
      return;
    }

    setGuardando(true);
    setMsg(null);
    setError(null);

    try {
      const foto = await prepararFoto(archivo, 1600);
      const filePath = `${crypto.randomUUID()}.jpg`;

      const { error: upErr } = await supabase.storage.from('prendas').upload(filePath, foto, opcionesFoto);
      if (upErr) {
        setError(`No se pudo subir la foto: ${upErr.message}`);
        return;
      }

      const { data: pubUrl } = supabase.storage.from('prendas').getPublicUrl(filePath);

      const { data: prod, error: prodErr } = await supabase
        .from('productos')
        .insert({
          nombre: nombre.trim(),
          categoria,
          descripcion: descripcion.trim() || null,
          precio: precioNumerico,
          imagen_url: pubUrl.publicUrl,
          activo: true,
        })
        .select('id')
        .single();

      if (prodErr || !prod) {
        const { error: cleanupErr } = await supabase.storage.from('prendas').remove([filePath]);
        const detalle = prodErr?.message ?? 'No se recibió el producto creado.';
        setError(
          cleanupErr
            ? `No se pudo guardar el producto: ${detalle}. Tampoco se pudo limpiar la foto: ${cleanupErr.message}`
            : `No se pudo guardar el producto: ${detalle}`
        );
        return;
      }

      const { error: varianteErr } = await supabase.from('variantes').insert({
        producto_id: prod.id,
        talle: talle.trim().toUpperCase() || 'ÚNICO',
        color: color.trim(),
        stock: stockNumerico,
      });

      if (varianteErr) {
        const { error: rollbackErr } = await supabase
          .from('productos')
          .delete()
          .eq('id', prod.id);

        if (rollbackErr) {
          setError(
            `No se pudo guardar la variante, color y stock (${varianteErr.message}). El producto quedó creado porque no se pudo revertir: ${rollbackErr.message}`
          );
          return;
        }

        const { error: cleanupErr } = await supabase.storage.from('prendas').remove([filePath]);
        setError(
          cleanupErr
            ? `No se pudo guardar la variante: ${varianteErr.message}. La publicación se canceló, pero no se pudo limpiar la foto: ${cleanupErr.message}`
            : `No se pudo guardar la variante: ${varianteErr.message}. La publicación se canceló.`
        );
        return;
      }

      limpiarFormulario();
      setFormAbierto(false);
      setMsg('Producto publicado correctamente.');
      void cargarTodo();
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Ocurrió un error al publicar el producto. Revisá la conexión e intentá nuevamente.');
    } finally {
      setGuardando(false);
    }
  };

  const editarProducto = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingProductId) return;

    const precioNumerico = Number(precio);
    if (
      !nombre.trim() ||
      !categoria ||
      precio.trim() === '' ||
      !Number.isFinite(precioNumerico) ||
      precioNumerico < 0
    ) {
      setMsg(null);
      setError('Completá categoría, nombre y un precio válido.');
      return;
    }

    const productoActual = productos.find((producto) => producto.id === editingProductId);
    if (!productoActual) {
      setMsg(null);
      setError('No se encontró el producto que querés editar. Actualizá la lista e intentá nuevamente.');
      return;
    }

    setGuardando(true);
    setMsg(null);
    setError(null);

    try {
      let nuevaFotoUrl: string | undefined;
      let nuevoArchivoPath: string | undefined;

      if (archivo) {
        const foto = await prepararFoto(archivo, 1600);
        nuevoArchivoPath = `${crypto.randomUUID()}.jpg`;
        const { error: upErr } = await supabase.storage
          .from('prendas')
          .upload(nuevoArchivoPath, foto, opcionesFoto);
        if (upErr) {
          setError(`No se pudo subir la foto: ${upErr.message}`);
          return;
        }
        nuevaFotoUrl = supabase.storage.from('prendas').getPublicUrl(nuevoArchivoPath).data.publicUrl;
      }

      const { data: productoActualizado, error: updateErr } = await supabase
        .from('productos')
        .update({
          nombre: nombre.trim(),
          categoria,
          descripcion: descripcion.trim() || null,
          precio: precioNumerico,
          ...(nuevaFotoUrl ? { imagen_url: nuevaFotoUrl } : {}),
        })
        .eq('id', editingProductId)
        .select('id')
        .maybeSingle();

      if (updateErr || !productoActualizado) {
        const detalle = updateErr?.message
          ?? 'Supabase no confirmó cambios. Verificá que tu perfil tenga rol admin y que la política RLS permita actualizar productos.';
        if (nuevoArchivoPath) {
          const { error: cleanupErr } = await supabase.storage.from('prendas').remove([nuevoArchivoPath]);
          setError(
            cleanupErr
              ? `No se pudieron guardar los cambios: ${detalle}. Tampoco se pudo limpiar la foto nueva: ${cleanupErr.message}`
              : `No se pudieron guardar los cambios: ${detalle}`
          );
        } else {
          setError(`No se pudieron guardar los cambios: ${detalle}`);
        }
        return;
      }

      let avisoLimpieza: string | null = null;
      if (nuevoArchivoPath) {
        const prefix = '/storage/v1/object/public/prendas/';
        const oldPath = productoActual.imagen_url.includes(prefix)
          ? decodeURIComponent(productoActual.imagen_url.split(prefix)[1])
          : null;
        if (oldPath) {
          const { error: cleanupErr } = await supabase.storage.from('prendas').remove([oldPath]);
          if (cleanupErr) avisoLimpieza = ` Los cambios se guardaron, pero no se pudo borrar la foto anterior: ${cleanupErr.message}`;
        }
      }

      limpiarFormulario();
      setFormAbierto(false);
      setMsg(`Producto actualizado correctamente.${avisoLimpieza ?? ''}`);
      void cargarTodo();
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Ocurrió un error al actualizar el producto. Revisá la conexión e intentá nuevamente.');
    } finally {
      setGuardando(false);
    }
  };

  const cambiarEstadoPedido = async (id: string, estado: EstadoPedido) => {
    if (
      estado === 'cancelado' &&
      !window.confirm('¿Cancelar este pedido? Las unidades reservadas vuelven al stock.')
    ) return;
    setError(null);
    setPedidoGuardando(id);
    const { data, error: errorActualizacion } = await supabase
      .from('pedidos')
      .update({ estado })
      .eq('id', id)
      .select('id');
    setPedidoGuardando(null);
    if (!errorActualizacion && data.length === 0) {
      setError('No se pudo actualizar el pedido: Supabase no confirmó el cambio.');
      return;
    }
    if (errorActualizacion) {
      setError(
        errorActualizacion.message.includes('STOCK_INSUFICIENTE')
          ? 'No hay stock suficiente para reactivar este pedido.'
          : `No se pudo actualizar el pedido: ${errorActualizacion.message}`
      );
      return;
    }

    setPedidos((prev) => prev.map((p) => (p.id === id ? { ...p, estado } : p)));
    void cargarTodo();
  };

  const actualizarStock = async (variante: Variante, nuevoStock: number) => {
    if (nuevoStock < 0 || !Number.isInteger(nuevoStock) || nuevoStock === variante.stock) return;
    setError(null);
    // Solo se guarda si nadie compró mientras tanto: si no, se pisaría el stock ya descontado.
    const { data, error: errorActualizacion } = await supabase
      .from('variantes')
      .update({ stock: nuevoStock })
      .eq('id', variante.id)
      .eq('stock', variante.stock)
      .select('id');
    if (errorActualizacion) {
      setError(`No se pudo actualizar el stock: ${errorActualizacion.message}`);
      return;
    }
    if (data.length === 0) {
      setError('El stock cambió mientras lo editabas. Ya lo actualizamos: revisalo y volvé a intentar.');
    }
    void cargarTodo();
  };

  const cambiarPublicacion = async (producto: Producto) => {
    setError(null);
    const { data, error: errorActualizacion } = await supabase
      .from('productos')
      .update({ activo: !producto.activo })
      .eq('id', producto.id)
      .select('id');
    if (errorActualizacion || data.length === 0) {
      setError(`No se pudo cambiar la publicación: ${errorActualizacion?.message ?? 'Supabase no confirmó el cambio.'}`);
      return;
    }
    void cargarTodo();
  };

  const agregarVariante = async (
    productoId: string,
    nueva: { talle: string; color: string; stock: number }
  ): Promise<boolean> => {
    setError(null);
    const { error: errorVariante } = await supabase
      .from('variantes')
      .insert({ producto_id: productoId, ...nueva });
    if (errorVariante) {
      setError(`No se pudo agregar la variante: ${errorVariante.message}`);
      return false;
    }
    void cargarTodo();
    return true;
  };

  return (
    <section className="mx-auto max-w-6xl px-4 pb-20 pt-10 sm:px-8 sm:pb-28 sm:pt-16">
      <CabeceraCuenta titulo="Administración" actual="admin" perfil={perfil} />

      <div role="group" aria-label="Secciones" className="mb-6 grid grid-cols-2 border-b border-neutral-300 sm:mb-8">
        {([['pedidos', 'Pedidos', pedidos.length], ['productos', 'Productos', productos.length]] as const).map(
          ([id, etiqueta, cantidad]) => (
            <button
              key={id}
              type="button"
              aria-pressed={tab === id}
              onClick={() => setTab(id)}
              className="titulo -mb-px min-h-14 border-b-2 border-transparent text-lg text-neutral-500 hover:text-neutral-950 aria-pressed:border-neutral-950 aria-pressed:text-neutral-950 sm:text-xl"
            >
              {etiqueta} <span className="text-sm font-normal tabular-nums">({cantidad})</span>
            </button>
          )
        )}
      </div>

      {/* Fijo abajo: la acción puede estar lejos del principio de la página. */}
      {(error || msg) && (
        <div className="fixed inset-x-4 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-lg items-start gap-2 bg-neutral-950 py-1.5 pl-4 pr-1.5 text-sm leading-relaxed text-white shadow-xl">
          <p role={error ? 'alert' : 'status'} className="flex-1 py-2.5">{error ?? msg}</p>
          <button
            type="button"
            onClick={() => {
              setError(null);
              setMsg(null);
            }}
            aria-label="Cerrar aviso"
            className="flex h-11 w-11 shrink-0 items-center justify-center hover:bg-white/10 focus-visible:outline-white"
          >
            <IconoCerrar className="h-4 w-4" />
          </button>
        </div>
      )}

      {cargando ? (
        <p role="status" className="py-16 text-center text-neutral-600">Cargando...</p>
      ) : tab === 'pedidos' ? (
        <div className="space-y-4">
          <div role="group" aria-label="Filtrar pedidos por estado" className="grid grid-cols-3 border-l border-t border-neutral-300 sm:grid-cols-6">
            {filtrosPedido.map((filtro) => (
              <button
                key={filtro.id}
                type="button"
                aria-pressed={filtroEstado === filtro.id}
                onClick={() => setFiltroEstado(filtro.id)}
                className="flex min-h-20 flex-col-reverse items-center justify-center gap-0.5 border-b border-r border-neutral-300 text-[13px] hover:bg-neutral-100 aria-pressed:bg-neutral-950 aria-pressed:text-white sm:min-h-24 sm:text-sm"
              >
                {filtro.etiqueta}
                <span className="titulo text-2xl tabular-nums sm:text-3xl">
                  {filtro.id === 'todos'
                    ? pedidos.length
                    : pedidos.filter((pedido) => pedido.estado === filtro.id).length}
                </span>
              </button>
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-[1fr_12rem]">
            <Buscador etiqueta="Buscar pedidos por nombre, teléfono o número" valor={busquedaPedido} onChange={setBusquedaPedido} />
            <button
              type="button"
              onClick={() => {
                setError(null);
                void cargarTodo();
              }}
              className="btn btn-secundario"
            >
              Actualizar
            </button>
          </div>

          {pedidos.length === 0 ? (
            <div className="panel px-6 py-12 text-center">
              <p className="font-semibold text-neutral-900">No hay pedidos todavía</p>
              <p className="mt-1 text-sm text-neutral-600">Los pedidos nuevos van a aparecer acá.</p>
            </div>
          ) : pedidosFiltrados.length === 0 ? (
            <div className="panel px-6 py-12 text-center text-sm text-neutral-600">
              No hay pedidos que coincidan con el filtro o la búsqueda.
            </div>
          ) : (
            pedidosFiltrados.map((pedido) => (
              <AdminPedido
                key={pedido.id}
                pedido={pedido}
                ahora={ultimaCarga}
                guardando={pedidoGuardando === pedido.id}
                onCambiarEstado={(estado) => void cambiarEstadoPedido(pedido.id, estado)}
              />
            ))
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[22rem_1fr]">
          {!formAbierto && (
            <button type="button" onClick={() => setFormAbierto(true)} className="btn btn-primario w-full lg:hidden">
              Nuevo producto
            </button>
          )}
          <form
            ref={formRef}
            onSubmit={(e) => (editingProductId ? editarProducto(e) : crearProducto(e))}
            className={`panel scroll-mt-24 space-y-4 p-4 sm:p-6 lg:block ${formAbierto ? '' : 'hidden'}`}
          >
            <h2 className="titulo text-center text-xl">{editingProductId ? 'Editar producto' : 'Nuevo producto'}</h2>
            <div>
              <label htmlFor="producto-nombre" className="etiqueta">
                Nombre <span className="text-red-700">*</span>
              </label>
              <input
                id="producto-nombre"
                type="text"
                required
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Ej.: Cartera"
                className="campo"
              />
            </div>
            <div>
              <label htmlFor="producto-categoria" className="etiqueta">
                Categoría <span className="text-red-700">*</span>
              </label>
              <select
                id="producto-categoria"
                required
                value={categoria}
                onChange={(e) => setCategoria(e.target.value as CategoriaProducto | '')}
                className="campo"
              >
                <option value="" disabled>Elegí una categoría</option>
                {CATEGORIAS_PRODUCTO.map((opcion) => (
                  <option key={opcion} value={opcion}>{opcion}</option>
                ))}
              </select>
              {categoria === 'Accesorios' && (
                <p className="mt-1.5 text-xs text-neutral-600">
                  Para llaveros, portaencendedores y accesorios similares.
                </p>
              )}
            </div>
            <div>
              <label htmlFor="producto-foto" className="etiqueta">
                {editingProductId ? 'Foto nueva (opcional)' : <>Foto <span className="text-red-700">*</span></>}
              </label>
              <CampoFoto id="producto-foto" inputRef={archivoRef} archivo={archivo} obligatorio={!editingProductId} onElegir={elegirArchivo} />
              {fotoPreview && (
                <img src={fotoPreview} alt="Vista previa de la foto" className="mx-auto mt-3 aspect-[4/5] w-32 bg-neutral-100 object-cover" />
              )}
            </div>
            <div>
              <label htmlFor="producto-precio" className="etiqueta">
                Precio <span className="text-red-700">*</span> <span className="font-normal text-neutral-600">(pesos argentinos, ARS)</span>
              </label>
              <input
                id="producto-precio"
                type="number"
                required
                min={0}
                step="0.01"
                value={precio}
                onChange={(e) => setPrecio(e.target.value)}
                placeholder="0"
                className="campo"
              />
              <p className="mt-1.5 text-xs text-neutral-600">
                Ingresá el importe en pesos, sin separadores; por ejemplo, 45000 se mostrará como $ 45.000.
              </p>
            </div>
            <div>
              <label htmlFor="producto-descripcion" className="etiqueta">
                Descripción <span className="font-normal text-neutral-600">(opcional)</span>
              </label>
              <textarea
                id="producto-descripcion"
                rows={3}
                value={descripcion}
                onChange={(e) => setDescripcion(e.target.value)}
                placeholder="Detalles del producto"
                className="campo"
              />
            </div>
            {!editingProductId && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="producto-color" className="etiqueta">
                      Color <span className="text-red-700">*</span>
                    </label>
                    <input
                      id="producto-color"
                      type="text"
                      required
                      value={color}
                      onChange={(e) => setColor(e.target.value)}
                      placeholder="Ej.: Negro"
                      className="campo"
                    />
                  </div>
                  <div>
                    <label htmlFor="producto-stock" className="etiqueta">
                      Stock <span className="text-red-700">*</span>
                    </label>
                    <input
                      id="producto-stock"
                      type="number"
                      required
                      min={0}
                      step={1}
                      value={stock}
                      onChange={(e) => setStock(e.target.value)}
                      placeholder="0"
                      className="campo"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="producto-talle" className="etiqueta">
                    Variante <span className="font-normal text-neutral-600">(opcional)</span>
                  </label>
                  <input
                    id="producto-talle"
                    type="text"
                    value={talle}
                    onChange={(e) => setTalle(e.target.value)}
                    placeholder="Dejá vacío si es variante única"
                    className="campo"
                  />
                  <p className="mt-1.5 text-xs text-neutral-600">
                    Si lo dejás vacío, se mostrará como “Único”.
                  </p>
                </div>
              </>
            )}
            {editingProductId && (
              <p className="text-xs text-neutral-600">
                Las variantes y el stock se manejan desde la lista de productos.
              </p>
            )}
            <div className="grid auto-cols-fr grid-flow-col gap-3">
              <button
                type="submit"
                disabled={guardando}
                className="btn btn-primario px-2"
              >
                {guardando ? 'Guardando...' : editingProductId ? 'Guardar cambios' : 'Publicar producto'}
              </button>
              {(editingProductId || formAbierto) && (
                <button
                  type="button"
                  disabled={guardando}
                  onClick={() => {
                    limpiarFormulario();
                    setFormAbierto(false);
                    setError(null);
                    setMsg(null);
                  }}
                  className="btn btn-secundario px-2"
                >
                  Cancelar
                </button>
              )}
            </div>
          </form>

          <div className="space-y-3">
            <Buscador etiqueta="Buscar productos por nombre o categoría" valor={busquedaProducto} onChange={setBusquedaProducto} />
            {productos.length > 0 && productosFiltrados.length === 0 && (
              <p className="panel px-6 py-12 text-center text-neutral-600">No hay productos que coincidan con la búsqueda.</p>
            )}
            {productos.length === 0 && (
              <p className="panel px-6 py-12 text-center text-neutral-600">
                Todavía no hay productos. Publicá el primero desde el formulario.
              </p>
            )}
            {productosFiltrados.map((producto) => (
              <AdminProducto
                key={producto.id}
                producto={producto}
                onEditar={() => prepararEdicion(producto)}
                onCambiarPublicacion={() => cambiarPublicacion(producto)}
                onActualizarStock={actualizarStock}
                onAgregarVariante={(nueva) => agregarVariante(producto.id, nueva)}
              />
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

interface BuscadorProps {
  etiqueta: string;
  valor: string;
  onChange: (valor: string) => void;
}

function Buscador({ etiqueta, valor, onChange }: BuscadorProps) {
  return (
    <label className="relative block">
      <span className="sr-only">{etiqueta}</span>
      <IconoBuscar className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-neutral-500" />
      <input type="search" value={valor} onChange={(e) => onChange(e.target.value)} placeholder={etiqueta} className="campo truncate pl-11" />
    </label>
  );
}
