import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export type RolUsuario = 'cliente' | 'admin';
export type MetodoPago = 'efectivo' | 'transferencia' | 'tarjeta';
export type TipoEntrega = 'envio' | 'retiro';
export type EstadoPedido = 'pendiente' | 'pagado' | 'preparando' | 'entregado' | 'cancelado';

export interface Perfil {
  id: string;
  email: string;
  nombre: string | null;
  telefono: string | null;
  direccion: string | null;
  avatar_url: string | null;
  rol: RolUsuario;
}

export interface Variante {
  id: string;
  producto_id: string;
  talle: string;
  color: string;
  stock: number;
}

export interface Producto {
  id: string;
  nombre: string;
  descripcion: string | null;
  precio: number;
  imagen_url: string;
  activo: boolean;
  variantes?: Variante[];
}