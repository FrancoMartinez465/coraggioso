import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { supabase, type Producto, type Variante } from '../lib/supabase';
import { MAX_UNIDADES_PEDIDO } from '../lib/reglasPedido';
import { subscribeToVariantStockChanges } from '../lib/stockRealtime';

export interface CartItem {
  key: string;
  producto: Producto;
  variante: Variante;
  cantidad: number;
}

interface CartContextType {
  items: CartItem[];
  totalItems: number;
  subtotal: number;
  hayStockInsuficiente: boolean;
  superaLimite: boolean;
  /** Unidades que todavía se pueden sumar sin pasar el máximo por pedido. */
  unidadesRestantes: number;
  isOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  refreshCart: () => Promise<void>;
  addItem: (producto: Producto, variante: Variante, cantidad?: number) => void;
  updateQty: (key: string, cantidad: number) => void;
  removeItem: (key: string) => void;
  clearCart: () => void;
}

const STORAGE_KEY = 'coraggioso_cart_v1';
const CartContext = createContext<CartContextType | undefined>(undefined);

function esItemValido(valor: unknown): valor is CartItem {
  const item = valor as Partial<CartItem> | null;
  return typeof item === 'object'
    && item !== null
    && typeof item.key === 'string'
    && typeof item.producto?.id === 'string'
    && Number.isFinite(item.producto.precio)
    && typeof item.variante?.id === 'string'
    && Number.isFinite(item.variante.stock)
    && Number.isInteger(item.cantidad)
    && Number(item.cantidad) > 0;
}

function leerCarrito(): CartItem[] {
  try {
    const guardado: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
    return Array.isArray(guardado) ? guardado.filter(esItemValido) : [];
  } catch {
    return [];
  }
}

const contarUnidades = (items: CartItem[]) => items.reduce((total, item) => total + item.cantidad, 0);

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(leerCarrito);
  const [isOpen, setIsOpen] = useState(false);
  const itemsRef = useRef(items);

  useEffect(() => {
    itemsRef.current = items;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignorar errores de almacenamiento privado
    }
  }, [items]);

  useEffect(() => {
    return subscribeToVariantStockChanges('carrito-stock', (varianteId, stock) => {
      setItems((actuales) =>
        actuales.map((item) =>
          item.variante.id === varianteId
            ? { ...item, variante: { ...item.variante, stock } }
            : item
        )
      );
    });
  }, []);

  // El carrito queda guardado entre visitas: antes de comprar hay que traer precio y stock actuales.
  const refreshCart = useCallback(async () => {
    const ids = [...new Set(itemsRef.current.map((item) => item.producto.id))];
    if (ids.length === 0) return;

    const { data, error } = await supabase
      .from('productos')
      .select('id, nombre, categoria, descripcion, precio, imagen_url, activo, variantes(id, producto_id, talle, color, stock)')
      .in('id', ids);
    if (error || !data) return;

    const actuales = new Map((data as Producto[]).map((producto) => [producto.id, producto]));
    setItems((prev) =>
      prev.map((item) => {
        if (!ids.includes(item.producto.id)) return item;
        const producto = actuales.get(item.producto.id);
        const variante = producto?.variantes?.find((v) => v.id === item.variante.id);
        // Un producto despublicado o borrado se trata como agotado.
        if (!producto?.activo || !variante) {
          return { ...item, variante: { ...item.variante, stock: 0 } };
        }
        return { ...item, producto, variante };
      })
    );
  }, []);

  useEffect(() => {
    const inicio = window.setTimeout(() => void refreshCart(), 0);
    return () => window.clearTimeout(inicio);
  }, [refreshCart]);

  const addItem = (producto: Producto, variante: Variante, cantidad = 1) => {
    if (variante.stock <= 0) return;
    const key = `${producto.id}:${variante.id}`;

    setItems((prev) => {
      const permitidas = Math.min(cantidad, MAX_UNIDADES_PEDIDO - contarUnidades(prev));
      if (permitidas <= 0) return prev;
      const existing = prev.find((i) => i.key === key);
      if (existing) {
        const nextQty = Math.min(existing.cantidad + permitidas, variante.stock);
        return prev.map((i) =>
          i.key === key ? { ...i, cantidad: nextQty, producto, variante } : i
        );
      }
      return [...prev, { key, producto, variante, cantidad: Math.min(permitidas, variante.stock) }];
    });
  };

  const removeItem = (key: string) => {
    setItems((prev) => prev.filter((i) => i.key !== key));
  };

  const updateQty = (key: string, cantidad: number) => {
    if (cantidad <= 0) {
      removeItem(key);
      return;
    }
    setItems((prev) =>
      prev.map((i) => {
        if (i.key !== key) return i;
        const restantes = Math.max(0, MAX_UNIDADES_PEDIDO - contarUnidades(prev));
        return { ...i, cantidad: Math.min(cantidad, Math.max(1, i.variante.stock), i.cantidad + restantes) };
      })
    );
  };

  const clearCart = useCallback(() => setItems([]), []);

  const openCart = () => {
    setIsOpen(true);
    void refreshCart();
  };
  const closeCart = useCallback(() => setIsOpen(false), []);

  const totalItems = contarUnidades(items);
  const superaLimite = totalItems > MAX_UNIDADES_PEDIDO;
  const unidadesRestantes = Math.max(0, MAX_UNIDADES_PEDIDO - totalItems);
  const subtotal = items.reduce((acc, item) => acc + item.producto.precio * item.cantidad, 0);
  const hayStockInsuficiente = items.some((item) => item.cantidad > item.variante.stock);

  return (
    <CartContext.Provider
      value={{
        items,
        totalItems,
        subtotal,
        hayStockInsuficiente,
        superaLimite,
        unidadesRestantes,
        isOpen,
        openCart,
        closeCart,
        refreshCart,
        addItem,
        updateQty,
        removeItem,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

// Keep the cart hook beside its provider; both share the same context.
// eslint-disable-next-line react-refresh/only-export-components
export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart debe usarse dentro de CartProvider');
  return ctx;
}
