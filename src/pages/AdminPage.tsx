import { useEffect, useState, type FormEvent } from 'react';
import { supabase, type EstadoPedido, type Producto } from '../lib/supabase';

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

  const [nombre, setNombre] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [precio, setPrecio] = useState('');
  const [talle, setTalle] = useState('M');
  const [color, setColor] = useState('Negro');
  const [stock, setStock] = useState('5');
  const [archivo, setArchivo] = useState<File | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const cargarTodo = async () => {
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
    setPedidos((peds as PedidoAdmin[]) ?? []);
    setProductos((prods as Producto[]) ?? []);
  };

  useEffect(() => {
    cargarTodo();
  }, []);

  const crearProducto = async (e: FormEvent) => {
    e.preventDefault();
    if (!archivo) {
      setMsg('Seleccioná una foto de la prenda.');
      return;
    }
    setGuardando(true);
    setMsg(null);

    const ext = archivo.name.split('.').pop() || 'jpg';
    const filePath = `${crypto.randomUUID()}.${ext}`;

    const { error: upErr } = await supabase.storage.from('prendas').upload(filePath, archivo);
    if (upErr) {
      setMsg('Error al subir imagen: ' + upErr.message);
      setGuardando(false);
      return;
    }

    const { data: pubUrl } = supabase.storage.from('prendas').getPublicUrl(filePath);

    const { data: prod, error: prodErr } = await supabase
      .from('productos')
      .insert({
        nombre: nombre.trim(),
        descripcion: descripcion.trim() || null,
        precio: Number(precio),
        imagen_url: pubUrl.publicUrl,
        activo: true,
      })
      .select('id')
      .single();

    if (prodErr || !prod) {
      setMsg('Error al guardar producto.');
      setGuardando(false);
      return;
    }

    await supabase.from('variantes').insert({
      producto_id: prod.id,
      talle: talle.trim().toUpperCase(),
      color: color.trim() || 'Único',
      stock: Number(stock),
    });

    setNombre('');
    setDescripcion('');
    setPrecio('');
    setArchivo(null);
    setGuardando(false);
    setMsg('Prenda publicada correctamente.');
    cargarTodo();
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
                    <span className="font-bold text-neutral-900">${Number(p.total).toLocaleString('es-AR')}</span>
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
          <form onSubmit={crearProducto} className="lg:col-span-5 bg-white p-5 rounded-2xl border border-neutral-200 space-y-3 h-fit">
            <h2 className="font-bold text-neutral-900">Nueva prenda</h2>
            <input
              type="text"
              required
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="Nombre de la prenda"
              className="w-full h-10 px-3 rounded-xl border border-neutral-300 text-sm"
            />
            <textarea
              rows={2}
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              placeholder="Descripción corta (opcional)"
              className="w-full p-3 rounded-xl border border-neutral-300 text-sm"
            />
            <input
              type="number"
              required
              min={0}
              step="0.01"
              value={precio}
              onChange={(e) => setPrecio(e.target.value)}
              placeholder="Precio ($)"
              className="w-full h-10 px-3 rounded-xl border border-neutral-300 text-sm"
            />
            <div className="grid grid-cols-3 gap-2">
              <input
                type="text"
                required
                value={talle}
                onChange={(e) => setTalle(e.target.value)}
                placeholder="Talle"
                className="h-10 px-3 rounded-xl border border-neutral-300 text-sm"
              />
              <input
                type="text"
                required
                value={color}
                onChange={(e) => setColor(e.target.value)}
                placeholder="Color"
                className="h-10 px-3 rounded-xl border border-neutral-300 text-sm"
              />
              <input
                type="number"
                required
                min={0}
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                placeholder="Stock"
                className="h-10 px-3 rounded-xl border border-neutral-300 text-sm"
              />
            </div>
            <input
              type="file"
              accept="image/*"
              required
              onChange={(e) => setArchivo(e.target.files?.[0] ?? null)}
              className="w-full text-xs text-neutral-600"
            />
            {msg && <p className="text-xs text-emerald-700">{msg}</p>}
            <button
              type="submit"
              disabled={guardando}
              className="w-full h-11 rounded-xl bg-neutral-900 text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
            >
              {guardando ? 'Subiendo...' : 'Publicar prenda'}
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {productos.map((prod) => (
              <div key={prod.id} className="bg-white p-4 rounded-2xl border border-neutral-200 flex gap-4">
                <img src={prod.imagen_url} alt={prod.nombre} className="w-16 h-20 rounded-xl object-cover shrink-0" />
                <div className="flex-1 min-w-0 space-y-2">
                  <div className="flex justify-between gap-2">
                    <h3 className="font-bold text-sm text-neutral-900 truncate">{prod.nombre}</h3>
                    <span className="font-semibold text-sm">${Number(prod.precio).toLocaleString('es-AR')}</span>
                  </div>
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