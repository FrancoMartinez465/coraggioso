import { useEffect, useRef, useState, type FormEvent } from 'react';
import { supabase, type EstadoPedido, type Producto } from '../lib/supabase';
import { formatPrice } from '../lib/formatPrice';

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
  const [pedidos, setPedidos] = useState<PedidoAdmin[]>([]);
  const [productos, setProductos] = useState<Producto[]>([]);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);

  const [nombre, setNombre] = useState('');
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

  const limpiarFormulario = () => {
    setEditingProductId(null);
    setNombre('');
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
    setDescripcion(producto.descripcion ?? '');
    setPrecio(String(producto.precio));
    setArchivo(null);
    if (archivoRef.current) archivoRef.current.value = '';
    setError(null);
    setMsg(null);
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const cargarTodo = async (estaActivo: () => boolean = () => true) => {
    const [{ data: peds }, { data: prods }] = await Promise.all([
      supabase
        .from('pedidos')
        .select('id, cliente_nombre, cliente_telefono, metodo_pago, tipo_entrega, direccion_envio, notas, total, estado, created_at, pedido_items(id, nombre_producto, talle, color, cantidad)')
        .order('created_at', { ascending: false }),
      supabase
        .from('productos')
        .select('id, nombre, descripcion, precio, imagen_url, activo, variantes(id, producto_id, talle, color, stock)')
        .order('created_at', { ascending: false }),
    ]);
    if (!estaActivo()) return;
    setPedidos((peds as PedidoAdmin[]) ?? []);
    setProductos((prods as Producto[]) ?? []);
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

  const crearProducto = async (e: FormEvent) => {
    e.preventDefault();
    if (!archivo) {
      setMsg(null);
      setError('Seleccioná una foto de la prenda.');
      return;
    }

    const precioNumerico = Number(precio);
    const stockNumerico = Number(stock);
    if (
      !nombre.trim() ||
      !color.trim() ||
      precio.trim() === '' ||
      !Number.isFinite(precioNumerico) ||
      precioNumerico < 0 ||
      stock.trim() === '' ||
      !Number.isInteger(stockNumerico) ||
      stockNumerico < 0
    ) {
      setMsg(null);
      setError('Completá nombre, precio, color y stock con valores válidos.');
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
            ? `No se pudo guardar la prenda: ${detalle}. Tampoco se pudo limpiar la foto: ${cleanupErr.message}`
            : `No se pudo guardar la prenda: ${detalle}`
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
            `No se pudo guardar el talle, color y stock (${varianteErr.message}). El producto quedó creado porque no se pudo revertir: ${rollbackErr.message}`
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
      setMsg('Prenda publicada correctamente.');
      void cargarTodo();
    } catch {
      setError('Ocurrió un error al publicar la prenda. Revisá la conexión e intentá nuevamente.');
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
      precio.trim() === '' ||
      !Number.isFinite(precioNumerico) ||
      precioNumerico < 0
    ) {
      setMsg(null);
      setError('Completá el nombre y un precio válido.');
      return;
    }

    const productoActual = productos.find((producto) => producto.id === editingProductId);
    if (!productoActual) {
      setMsg(null);
      setError('No se encontró la prenda que querés editar. Actualizá la lista e intentá nuevamente.');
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
      setMsg(`Prenda actualizada correctamente.${avisoLimpieza ?? ''}`);
      void cargarTodo();
    } catch {
      setError('Ocurrió un error al actualizar la prenda. Revisá la conexión e intentá nuevamente.');
    } finally {
      setGuardando(false);
    }
  };

  const cambiarEstadoPedido = async (id: string, estado: EstadoPedido) => {
    await supabase.from('pedidos').update({ estado }).eq('id', id);
    setPedidos((prev) => prev.map((p) => (p.id === id ? { ...p, estado } : p)));
  };

  const actualizarStock = async (varianteId: string, nuevoStock: number) => {
    if (nuevoStock < 0) return;
    await supabase.from('variantes').update({ stock: nuevoStock }).eq('id', varianteId);
    cargarTodo();
  };

  return (
    <section className="max-w-6xl mx-auto px-3 sm:px-6 py-6 sm:py-10 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-neutral-900">Panel de administración</h1>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTab('pedidos')}
            className={`px-4 py-2 rounded-xl text-sm font-semibold cursor-pointer ${
              tab === 'pedidos' ? 'bg-neutral-900 text-white' : 'bg-white border border-neutral-300 text-neutral-700'
            }`}
          >
            Pedidos ({pedidos.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('productos')}
            className={`px-4 py-2 rounded-xl text-sm font-semibold cursor-pointer ${
              tab === 'productos' ? 'bg-neutral-900 text-white' : 'bg-white border border-neutral-300 text-neutral-700'
            }`}
          >
            Prendas y stock ({productos.length})
          </button>
        </div>
      </div>

      {tab === 'pedidos' ? (
        <div className="space-y-4">
          {pedidos.length === 0 ? (
            <p className="text-sm text-neutral-500">No hay pedidos todavía.</p>
          ) : (
            pedidos.map((p) => (
              <div key={p.id} className="bg-white p-4 sm:p-5 rounded-2xl border border-neutral-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-bold text-neutral-900">
                      {p.cliente_nombre} · <span className="font-normal text-neutral-600">{p.cliente_telefono}</span>
                    </p>
                    <p className="text-xs text-neutral-500">
                      {new Date(p.created_at).toLocaleString('es-AR')} · Pago: <strong className="capitalize">{p.metodo_pago}</strong> · Entrega: <strong className="capitalize">{p.tipo_entrega}</strong>
                      {p.direccion_envio ? ` (${p.direccion_envio})` : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="font-bold text-neutral-900">{formatPrice(Number(p.total))}</span>
                    <select
                      value={p.estado}
                      onChange={(e) => cambiarEstadoPedido(p.id, e.target.value as EstadoPedido)}
                      className="h-9 px-2.5 rounded-lg border border-neutral-300 text-xs font-semibold bg-white"
                    >
                      <option value="pendiente">Pendiente</option>
                      <option value="pagado">Pagado</option>
                      <option value="preparando">Preparando</option>
                      <option value="entregado">Entregado</option>
                      <option value="cancelado">Cancelado</option>
                    </select>
                  </div>
                </div>

                <ul className="text-xs sm:text-sm text-neutral-700 space-y-1 border-t border-neutral-100 pt-2">
                  {p.pedido_items.map((it) => (
                    <li key={it.id}>
                      • {it.nombre_producto} — Talle {it.talle} · {it.color} (×{it.cantidad})
                    </li>
                  ))}
                </ul>
                {p.notas && <p className="text-xs text-neutral-500 italic">Nota: {p.notas}</p>}
              </div>
            ))
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            ref={formRef}
            onSubmit={(e) => (editingProductId ? editarProducto(e) : crearProducto(e))}
            className="lg:col-span-5 h-fit space-y-4 rounded-2xl border border-neutral-200 bg-white p-5"
          >
            <h2 className="font-bold text-neutral-900">{editingProductId ? 'Editar prenda' : 'Nueva prenda'}</h2>
            <div>
              <label htmlFor="producto-nombre" className="mb-1.5 block text-sm font-medium text-neutral-800">
                Nombre <span className="text-red-700">*</span>
              </label>
              <input
                id="producto-nombre"
                type="text"
                required
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Ej.: Campera tejida"
                className="h-11 w-full rounded-xl border border-neutral-300 px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="producto-foto" className="mb-1.5 block text-sm font-medium text-neutral-800">
                {editingProductId ? 'Foto nueva (opcional)' : <>Foto <span className="text-red-700">*</span></>}
              </label>
              <input
                ref={archivoRef}
                id="producto-foto"
                type="file"
                accept="image/*"
                required={!editingProductId}
                onChange={(e) => setArchivo(e.target.files?.[0] ?? null)}
                className="w-full rounded-xl border border-neutral-300 px-3 py-2 text-sm text-neutral-600 file:mr-3 file:rounded-lg file:border-0 file:bg-neutral-100 file:px-3 file:py-1.5 file:text-sm file:font-medium"
              />
            </div>
            <div>
              <label htmlFor="producto-precio" className="mb-1.5 block text-sm font-medium text-neutral-800">
                Precio <span className="text-red-700">*</span> <span className="font-normal text-neutral-500">(pesos argentinos, ARS)</span>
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
                className="h-11 w-full rounded-xl border border-neutral-300 px-3 text-sm"
              />
              <p className="mt-1.5 text-xs text-neutral-500">
                Ingresá el importe en pesos, sin separadores; por ejemplo, 45000 se mostrará como ARS 45.000.
              </p>
            </div>
            <div>
              <label htmlFor="producto-descripcion" className="mb-1.5 block text-sm font-medium text-neutral-800">
                Descripción <span className="font-normal text-neutral-500">(opcional)</span>
              </label>
              <textarea
                id="producto-descripcion"
                rows={3}
                value={descripcion}
                onChange={(e) => setDescripcion(e.target.value)}
                placeholder="Detalles de la prenda"
                className="w-full rounded-xl border border-neutral-300 p-3 text-sm"
              />
            </div>
            {!editingProductId && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="producto-color" className="mb-1.5 block text-sm font-medium text-neutral-800">
                      Color <span className="text-red-700">*</span>
                    </label>
                    <input
                      id="producto-color"
                      type="text"
                      required
                      value={color}
                      onChange={(e) => setColor(e.target.value)}
                      placeholder="Ej.: Negro"
                      className="h-11 w-full rounded-xl border border-neutral-300 px-3 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="producto-stock" className="mb-1.5 block text-sm font-medium text-neutral-800">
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
                      className="h-11 w-full rounded-xl border border-neutral-300 px-3 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="producto-talle" className="mb-1.5 block text-sm font-medium text-neutral-800">
                    Talle <span className="font-normal text-neutral-500">(opcional)</span>
                  </label>
                  <input
                    id="producto-talle"
                    type="text"
                    value={talle}
                    onChange={(e) => setTalle(e.target.value)}
                    placeholder="Dejá vacío si es talle único"
                    className="h-11 w-full rounded-xl border border-neutral-300 px-3 text-sm"
                  />
                  <p className="mt-1.5 text-xs text-neutral-500">
                    Si lo dejás vacío, se mostrará como “Único”.
                  </p>
                </div>
              </>
            )}
            {editingProductId && (
              <p className="text-xs text-neutral-500">
                El talle, color y stock se mantienen; podés ajustar el stock desde la lista de prendas.
              </p>
            )}
            {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
            {msg && <p role="status" className="text-sm text-emerald-700">{msg}</p>}
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={guardando}
                className="flex-1 h-11 rounded-xl bg-neutral-900 text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
              >
                {guardando ? 'Guardando...' : editingProductId ? 'Guardar cambios' : 'Publicar prenda'}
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
                  className="h-11 rounded-xl border border-neutral-300 px-4 text-sm font-semibold text-neutral-700 cursor-pointer disabled:opacity-50"
                >
                  Cancelar
                </button>
              )}
            </div>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {productos.map((prod) => (
              <div key={prod.id} className="bg-white p-4 rounded-2xl border border-neutral-200 flex gap-4">
                <img src={prod.imagen_url} alt={prod.nombre} className="w-16 h-20 rounded-xl object-cover shrink-0" />
                <div className="flex-1 min-w-0 space-y-2">
                  <div className="flex justify-between gap-2">
                    <h3 className="font-bold text-sm text-neutral-900 truncate">{prod.nombre}</h3>
                    <span className="font-semibold text-sm">{formatPrice(Number(prod.precio))}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => prepararEdicion(prod)}
                    className="text-xs font-semibold text-neutral-700 underline underline-offset-2 cursor-pointer"
                  >
                    Editar prenda
                  </button>
                  <div className="flex flex-wrap gap-2">
                    {(prod.variantes ?? []).map((v) => (
                      <div key={v.id} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-neutral-100 text-xs">
                        <span>{v.talle} · {v.color}:</span>
                        <button
                          type="button"
                          onClick={() => actualizarStock(v.id, v.stock - 1)}
                          className="w-5 h-5 rounded bg-white border border-neutral-300 font-bold cursor-pointer"
                        >
                          −
                        </button>
                        <span className="font-semibold px-1">{v.stock}</span>
                        <button
                          type="button"
                          onClick={() => actualizarStock(v.id, v.stock + 1)}
                          className="w-5 h-5 rounded bg-white border border-neutral-300 font-bold cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}