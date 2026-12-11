import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Producto, Variante } from '../lib/supabase';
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
  isOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  addItem: (producto: Producto, variante: Variante, cantidad?: number) => void;
  updateQty: (key: string, cantidad: number) => void;
  removeItem: (key: string) => void;
  clearCart: () => void;
}

const STORAGE_KEY = 'coraggioso_cart_v1';
const CartContext = createContext<CartContextType | undefined>(undefined);

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as CartItem[]) : [];
    } catch {
      return [];
    }
  });
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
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

  const addItem = (producto: Producto, variante: Variante, cantidad = 1) => {
    if (variante.stock <= 0) return;
    const key = `${producto.id}:${variante.id}`;

    setItems((prev) => {
      const existing = prev.find((i) => i.key === key);
      if (existing) {
        const nextQty = Math.min(existing.cantidad + cantidad, variante.stock);
        return prev.map((i) => (i.key === key ? { ...i, cantidad: nextQty, variante } : i));
      }
      return [
        ...prev,
        {
          key,
          producto,
          variante,
          cantidad: Math.min(cantidad, variante.stock),
        },
      ];
    });
    setIsOpen(true);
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

  const removeItem = (key: string) => {
    setItems((prev) => prev.filter((i) => i.key !== key));
  };

  const clearCart = () => setItems([]);

  const totalItems = items.reduce((acc, item) => acc + item.cantidad, 0);
  const subtotal = items.reduce((acc, item) => acc + item.producto.precio * item.cantidad, 0);

  return (
    <CartContext.Provider
      value={{
        items,
        totalItems,
        subtotal,
        isOpen,
        openCart: () => setIsOpen(true),
        closeCart: () => setIsOpen(false),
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