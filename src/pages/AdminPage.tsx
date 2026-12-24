import { useEffect, useRef, useState, type FormEvent } from 'react';
import { CATEGORIAS_PRODUCTO, supabase, type CategoriaProducto, type EstadoPedido, type Producto, type Variante } from '../lib/supabase';
import { formatPrice } from '../lib/formatPrice';
import {
  describirVariante,
  estadoPedidoVisual,
  etiquetaPedido,
  formatFecha,
  referenciaPedido,
} from '../lib/pedidos';
import { subscribeToVariantStockChanges } from '../lib/stockRealtime';
import { AdminProducto } from '../components/AdminProducto';

interface PedidoAdmin {
  id: string;
  cliente_nombre: string;
  cliente_telefono: string;
  metodo_pago: string;
  tipo_entrega: string;
  direccion_envio: string | null;
  notas: string | null;
  total: number;
  estado: EstadoPedido;
  created_at: string;
  transferencia_informada_at: string | null;
  pedido_items: {
    id: string;
    nombre_producto: string;
    talle: string;
    color: string;
    cantidad: number;
  }[];
}

export function AdminPage() {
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
  const filtrosPedido: { id: 'todos' | EstadoPedido; etiqueta: string }[] = [
    { id: 'todos', etiqueta: 'Todos' },
    { id: 'pendiente', etiqueta: 'Pendientes' },
    { id: 'pagado', etiqueta: 'Pagados' },
    { id: 'preparando', etiqueta: 'Preparando' },
    { id: 'entregado', etiqueta: 'Entregados' },
    { id: 'cancelado', etiqueta: 'Cancelados' },
  ];
  const pedidosFiltrados = filtroEstado === 'todos'
    ? pedidos
    : pedidos.filter((pedido) => pedido.estado === filtroEstado);

  const limpiarFormulario = () => {
    setEditingProductId(null);
    setNombre('');
    setCategoria('');
    setDescripcion('');
    setPrecio('');
    setTalle('');
    setColor('');
    setStock('');
    setArchivo(null);
    if (archivoRef.current) archivoRef.current.value = '';
  };

  const prepararEdicion = (producto: Producto) => {
    setEditingProductId(producto.id);
    setNombre(producto.nombre);
    setCategoria(producto.categoria ?? '');
    setDescripcion(producto.descripcion ?? '');
    setPrecio(String(producto.precio));
    setArchivo(null);
    if (archivoRef.current) archivoRef.current.value = '';
    setError(null);
    setMsg(null);
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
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
    setCargando(false);
  };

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
      const ext = archivo.name.split('.').pop() || 'jpg';
      const filePath = `${crypto.randomUUID()}.${ext}`;

      const { error: upErr } = await supabase.storage.from('prendas').upload(filePath, archivo);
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
      setMsg('Producto publicado correctamente.');
      void cargarTodo();
    } catch {
      setError('Ocurrió un error al publicar el producto. Revisá la conexión e intentá nuevamente.');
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
        const ext = archivo.name.split('.').pop() || 'jpg';
        nuevoArchivoPath = `${crypto.randomUUID()}.${ext}`;
        const { error: upErr } = await supabase.storage
          .from('prendas')
          .upload(nuevoArchivoPath, archivo);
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
      setMsg(`Producto actualizado correctamente.${avisoLimpieza ?? ''}`);
      void cargarTodo();
    } catch {
      setError('Ocurrió un error al actualizar el producto. Revisá la conexión e intentá nuevamente.');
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
    const { error: errorActualizacion } = await supabase.from('pedidos').update({ estado }).eq('id', id);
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
    <section className="mx-auto max-w-6xl space-y-5 px-4 pb-16 pt-8 sm:px-8 sm:pt-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="titulo text-3xl sm:text-4xl">Administración</h1>
        <button
          type="button"
          onClick={() => {
            setError(null);
            void cargarTodo();
          }}
          className="btn btn-secundario btn-chico"
        >
          Actualizar
        </button>
      </div>

      <div role="group" aria-label="Secciones" className="flex gap-6 border-b border-neutral-300">
        {([['pedidos', 'Pedidos', pedidos.length], ['productos', 'Productos', productos.length]] as const).map(
          ([id, etiqueta, cantidad]) => (
            <button
              key={id}
              type="button"
              aria-pressed={tab === id}
              onClick={() => setTab(id)}
              className="-mb-px min-h-12 border-b-2 border-transparent text-neutral-600 hover:text-neutral-950 aria-pressed:border-neutral-950 aria-pressed:font-semibold aria-pressed:text-neutral-950"
            >
              {etiqueta} <span className="text-sm font-normal tabular-nums">({cantidad})</span>
            </button>
          )
        )}
      </div>

      {error && <p role="alert" className="aviso aviso-error">{error}</p>}

      {cargando ? (
        <p role="status" className="py-16 text-center text-neutral-600">Cargando...</p>
      ) : tab === 'pedidos' ? (
        <div className="space-y-4">
          <div role="group" aria-label="Filtrar pedidos por estado" className="sin-barra -mx-4 flex gap-2 overflow-x-auto px-4 py-1 sm:mx-0 sm:px-0">
            {filtrosPedido.map((filtro) => (
              <button
                key={filtro.id}
                type="button"
                aria-pressed={filtroEstado === filtro.id}
                onClick={() => setFiltroEstado(filtro.id)}
                className="chip"
              >
                {filtro.etiqueta}
                <span className="text-xs tabular-nums opacity-65">
                  {filtro.id === 'todos'
                    ? pedidos.length
                    : pedidos.filter((pedido) => pedido.estado === filtro.id).length}
                </span>
              </button>
            ))}
          </div>

          {pedidos.length === 0 ? (
            <div className="panel px-6 py-12 text-center">
              <p className="font-semibold text-neutral-900">No hay pedidos todavía</p>
              <p className="mt-1 text-sm text-neutral-600">Los pedidos nuevos van a aparecer acá.</p>
            </div>
          ) : pedidosFiltrados.length === 0 ? (
            <div className="panel px-6 py-12 text-center text-sm text-neutral-600">
              No hay pedidos con estado “{filtrosPedido.find((filtro) => filtro.id === filtroEstado)?.etiqueta}”.
            </div>
          ) : (
            pedidosFiltrados.map((p) => {
              const estado = estadoPedidoVisual[p.estado];
              return (
                <article key={p.id} className="panel p-4 sm:p-6">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="font-semibold">{p.cliente_nombre}</h2>
                      <a href={`tel:${p.cliente_telefono.replace(/[^\d+]/g, '')}`} className="inline-flex min-h-8 items-center text-sm underline underline-offset-4">
                        {p.cliente_telefono}
                      </a>
                      <p className="text-sm text-neutral-600">
                        {referenciaPedido(p.id)} · {formatFecha(p.created_at)}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <span className={`inline-block rounded-full px-3 py-1.5 text-xs font-semibold ${estado.estilo}`}>
                        {estado.etiqueta}
                      </span>
                      <p className="mt-2 text-lg font-semibold tabular-nums">{formatPrice(Number(p.total))}</p>
                    </div>
                  </div>

                  {p.metodo_pago === 'transferencia' && p.estado === 'pendiente' && (
                    <p className="aviso aviso-atencion mt-4">
                      {p.transferencia_informada_at
                        ? `Transferencia informada el ${formatFecha(p.transferencia_informada_at)}. Verificá el monto, la fecha y la referencia en Bancor antes de marcar como pagado.`
                        : 'El cliente todavía no avisó que transfirió. Verificá en Bancor que el dinero esté acreditado antes de marcar como pagado.'}
                    </p>
                  )}

                  <ul className="mt-4 divide-y divide-neutral-200 border-y border-neutral-200">
                    {p.pedido_items.map((it) => (
                      <li key={it.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                        <p>
                          <span className="font-medium">{it.nombre_producto}</span>{' '}
                          <span className="text-neutral-600">{describirVariante(it)}</span>
                        </p>
                        <span className="shrink-0 font-semibold tabular-nums">×{it.cantidad}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                    <div className="text-sm leading-relaxed text-neutral-700">
                      <p>{etiquetaPedido(p.metodo_pago)}</p>
                      <p>{etiquetaPedido(p.tipo_entrega)}{p.direccion_envio ? `: ${p.direccion_envio}` : ''}</p>
                      {p.notas && <p>Nota: {p.notas}</p>}
                    </div>
                    <label className="shrink-0">
                      <span className="etiqueta">Cambiar estado</span>
                      <select
                        value={p.estado}
                        onChange={(e) => void cambiarEstadoPedido(p.id, e.target.value as EstadoPedido)}
                        className="campo sm:w-48"
                      >
                        {(Object.keys(estadoPedidoVisual) as EstadoPedido[]).map((id) => (
                          <option key={id} value={id}>{estadoPedidoVisual[id].etiqueta}</option>
                        ))}
                      </select>
                    </label>
                  </div>
                </article>
              );
            })
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[22rem_1fr]">
          <form
            ref={formRef}
            onSubmit={(e) => (editingProductId ? editarProducto(e) : crearProducto(e))}
            className="panel scroll-mt-24 space-y-4 p-4 sm:p-6"
          >
            <h2 className="text-lg font-semibold">{editingProductId ? 'Editar producto' : 'Nuevo producto'}</h2>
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
              <input
                ref={archivoRef}
                id="producto-foto"
                type="file"
                accept="image/*"
                required={!editingProductId}
                onChange={(e) => setArchivo(e.target.files?.[0] ?? null)}
                className="campo text-sm file:mr-3 file:rounded-full file:border-0 file:bg-neutral-200 file:px-3 file:py-1.5 file:font-medium"
              />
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
            {msg && <p role="status" className="aviso aviso-exito">{msg}</p>}
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={guardando}
                className="btn btn-primario flex-1"
              >
                {guardando ? 'Guardando...' : editingProductId ? 'Guardar cambios' : 'Publicar producto'}
              </button>
              {editingProductId && (
                <button
                  type="button"
                  disabled={guardando}
                  onClick={() => {
                    limpiarFormulario();
                    setError(null);
                    setMsg(null);
                  }}
                  className="btn btn-secundario"
                >
                  Cancelar
                </button>
              )}
            </div>
          </form>

          <div className="space-y-3">
            {productos.length === 0 && (
              <p className="panel px-6 py-12 text-center text-neutral-600">
                Todavía no hay productos. Publicá el primero desde el formulario.
              </p>
            )}
            {productos.map((producto) => (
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
