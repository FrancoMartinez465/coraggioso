import { useState, type FormEvent } from 'react';
import type { Producto, Variante } from '../lib/supabase';
import { formatPrice } from '../lib/formatPrice';
import { describirVariante } from '../lib/pedidos';

interface AdminProductoProps {
  producto: Producto;
  onEditar: () => void;
  onCambiarPublicacion: () => Promise<void>;
  onActualizarStock: (variante: Variante, stock: number) => Promise<void>;
  onAgregarVariante: (nueva: { talle: string; color: string; stock: number }) => Promise<boolean>;
}

export function AdminProducto({
  producto,
  onEditar,
  onCambiarPublicacion,
  onActualizarStock,
  onAgregarVariante,
}: AdminProductoProps) {
  const [agregando, setAgregando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [talle, setTalle] = useState('');
  const [color, setColor] = useState('');
  const [stock, setStock] = useState('');
  const [aviso, setAviso] = useState<string | null>(null);

  const ejecutar = async (accion: () => Promise<unknown>) => {
    if (guardando) return;
    setGuardando(true);
    try {
      await accion();
    } finally {
      setGuardando(false);
    }
  };

  const guardarVariante = (event: FormEvent) => {
    event.preventDefault();
    const nueva = { talle: talle.trim().toUpperCase() || 'ÚNICO', color: color.trim(), stock: Number(stock) };
    if (!nueva.color || !Number.isInteger(nueva.stock) || nueva.stock < 0) {
      setAviso('Completá el color y un stock válido.');
      return;
    }
    const repetida = producto.variantes?.some(
      (v) => v.talle.toUpperCase() === nueva.talle && v.color.toLowerCase() === nueva.color.toLowerCase()
    );
    if (repetida) {
      setAviso('Esa variante ya existe. Podés ajustar su stock en la lista.');
      return;
    }
    setAviso(null);
    void ejecutar(async () => {
      if (await onAgregarVariante(nueva)) {
        setTalle('');
        setColor('');
        setStock('');
        setAgregando(false);
      }
    });
  };

  return (
    <article className="panel p-4 sm:p-6">
      <div className="flex gap-4">
        <img
          src={producto.imagen_url}
          alt=""
          className={`aspect-[4/5] w-18 shrink-0 self-start bg-neutral-100 object-cover ${producto.activo ? '' : 'opacity-50'}`}
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <h3 className="font-semibold leading-snug">{producto.nombre}</h3>
            <span className="shrink-0 font-semibold tabular-nums">{formatPrice(Number(producto.precio))}</span>
          </div>
          <p className="mt-0.5 text-sm text-neutral-600">
            {producto.categoria ?? 'Sin categoría'}
          </p>
          {!producto.activo && <p className="insignia mt-2">Oculto en la tienda</p>}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2 sm:gap-3">
        <button type="button" onClick={onEditar} className="btn btn-secundario px-1 text-sm">Editar</button>
        <button type="button" disabled={guardando} onClick={() => void ejecutar(onCambiarPublicacion)} className="btn btn-secundario px-1 text-sm">
          {producto.activo ? 'Ocultar' : 'Publicar'}
        </button>
        <button type="button" aria-expanded={agregando} onClick={() => setAgregando((valor) => !valor)} className="btn btn-secundario px-1 text-sm">
          Agregar variante
        </button>
      </div>

      <ul className="mt-4 divide-y divide-neutral-200 border-t border-neutral-200">
        {(producto.variantes ?? []).map((variante) => (
          <li key={variante.id} className="flex items-center justify-between gap-3 py-2 text-sm">
            <span>
              {describirVariante(variante)}
              {variante.stock === 0 && <span className="ml-2 font-medium text-red-700">Agotado</span>}
            </span>
            {/* La key incluye el stock: si cambia por una venta, el campo toma el valor nuevo. */}
            <StockVariante
              key={`${variante.id}-${variante.stock}`}
              variante={variante}
              guardando={guardando}
              onGuardar={(valor) => void ejecutar(() => onActualizarStock(variante, valor))}
            />
          </li>
        ))}
      </ul>

      {agregando && (
        <form onSubmit={guardarVariante} className="mt-4 grid grid-cols-2 items-end gap-3 bg-neutral-100 p-4 sm:grid-cols-4">
          <label>
            <span className="etiqueta">Color</span>
            <input type="text" required value={color} onChange={(e) => setColor(e.target.value)} className="campo" />
          </label>
          <label>
            <span className="etiqueta">Variante</span>
            <input type="text" value={talle} onChange={(e) => setTalle(e.target.value)} placeholder="Única" className="campo" />
          </label>
          <label>
            <span className="etiqueta">Stock</span>
            <input type="number" required min={0} step={1} value={stock} onChange={(e) => setStock(e.target.value)} className="campo" />
          </label>
          <button type="submit" disabled={guardando} className="btn btn-primario px-2">Agregar</button>
          {aviso && <p role="alert" className="col-span-full text-sm text-red-700">{aviso}</p>}
        </form>
      )}
    </article>
  );
}

interface StockVarianteProps {
  variante: Variante;
  guardando: boolean;
  onGuardar: (stock: number) => void;
}

function StockVariante({ variante, guardando, onGuardar }: StockVarianteProps) {
  const [valor, setValor] = useState(String(variante.stock));
  const numero = Number(valor);
  const valido = valor.trim() !== '' && Number.isInteger(numero) && numero >= 0;

  return (
    <form
      className="flex items-center gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        if (valido) onGuardar(numero);
      }}
    >
      {numero !== variante.stock && (
        <button type="submit" disabled={!valido || guardando} className="btn btn-primario px-4 text-sm">Guardar</button>
      )}
      <input
        type="number"
        min={0}
        step={1}
        inputMode="numeric"
        value={valor}
        onChange={(event) => setValor(event.target.value)}
        aria-label={`Stock de ${describirVariante(variante)}`}
        className="campo w-20 text-center tabular-nums"
      />
    </form>
  );
}
