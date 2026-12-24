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
      const existing = prev.find((i) => i.key === key);
      if (existing) {
        const nextQty = Math.min(existing.cantidad + cantidad, variante.stock);
        return prev.map((i) =>
          i.key === key ? { ...i, cantidad: nextQty, producto, variante } : i
        );
      }
      return [...prev, { key, producto, variante, cantidad: Math.min(cantidad, variante.stock) }];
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
      prev.map((i) =>
        i.key === key ? { ...i, cantidad: Math.min(cantidad, Math.max(1, i.variante.stock)) } : i
      )
    );
  };

  const clearCart = useCallback(() => setItems([]), []);

  const openCart = () => {
    setIsOpen(true);
    void refreshCart();
  };
  const closeCart = useCallback(() => setIsOpen(false), []);

  const totalItems = items.reduce((acc, item) => acc + item.cantidad, 0);
  const subtotal = items.reduce((acc, item) => acc + item.producto.precio * item.cantidad, 0);
  const hayStockInsuficiente = items.some((item) => item.cantidad > item.variante.stock);

  return (
    <CartContext.Provider
      value={{
        items,
        totalItems,
        subtotal,
        hayStockInsuficiente,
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
