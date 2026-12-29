import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { supabase, type Perfil } from './lib/supabase';
import { guardarPedidoReciente } from './lib/pedidoReciente';
import { CartProvider } from './context/CartContext';
import { navegar, useRuta, type RutaApp } from './hooks/useRuta';
import { LimiteError } from './components/LimiteError';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { CartDrawer } from './components/CartDrawer';
import { CatalogPage } from './pages/CatalogPage';

const CheckoutPage = lazy(() =>
  import('./pages/CheckoutPage').then(({ CheckoutPage: page }) => ({ default: page }))
);
const OrdersHistoryPage = lazy(() =>
  import('./pages/OrdersHistoryPage').then(({ OrdersHistoryPage: page }) => ({ default: page }))
);
const LoginPage = lazy(() =>
  import('./pages/LoginPage').then(({ LoginPage: page }) => ({ default: page }))
);
const AdminPage = lazy(() =>
  import('./pages/AdminPage').then(({ AdminPage: page }) => ({ default: page }))
);
const ProfilePage = lazy(() =>
  import('./pages/ProfilePage').then(({ ProfilePage: page }) => ({ default: page }))
);

const titulos: Record<RutaApp, string> = {
  catalogo: 'Coraggioso — Marroquinería',
  checkout: 'Completar compra — Coraggioso',
  pedidos: 'Mis pedidos — Coraggioso',
  perfil: 'Mi perfil — Coraggioso',
  login: 'Ingresar — Coraggioso',
  admin: 'Administración — Coraggioso',
};

const irAlCatalogo = () => navegar('catalogo');

function Cargando() {
  return (
    <p role="status" className="px-5 py-24 text-center text-neutral-600">
      Cargando...
    </p>
  );
}

function Aviso({ titulo, texto, children }: { titulo: string; texto: string; children: ReactNode }) {
  return (
    <section className="mx-auto max-w-md space-y-4 px-5 py-24 text-center sm:py-32">
      <h1 className="titulo text-2xl">{titulo}</h1>
      <p className="text-neutral-600">{texto}</p>
      {children}
    </section>
  );
}

export default function App() {
  const { ruta, productoId, categoria } = useRuta();
  const [perfil, setPerfil] = useState<Perfil | null>(null);
  const [sesionLista, setSesionLista] = useState(false);
  const rutaAnterior = useRef(ruta);
  const volverTrasIngresar = useRef<RutaApp>('catalogo');

  useEffect(() => {
    document.title = titulos[ruta];
    if (rutaAnterior.current === ruta) return;
    if (ruta === 'login') volverTrasIngresar.current = rutaAnterior.current;
    rutaAnterior.current = ruta;
    window.scrollTo(0, 0);
  }, [ruta]);

  useEffect(() => {
    // Solo vale la última consulta: evita que una respuesta lenta pise a una más nueva.
    let consulta = 0;

    const cargarPerfil = async (usuarioId: string | null) => {
      const actual = ++consulta;
      if (!usuarioId) {
        setPerfil(null);
        setSesionLista(true);
        return;
      }

      const { data } = await supabase
        .from('perfiles')
        .select('id, email, nombre, telefono, direccion, avatar_url, rol')
        .eq('id', usuarioId)
        .single();

      if (actual !== consulta) return;
      // Si falla la conexión al renovar la sesión, se conserva el perfil que ya estaba cargado.
      setPerfil((previo) => (data as Perfil | null) ?? (previo?.id === usuarioId ? previo : null));
      setSesionLista(true);
    };

    // Al suscribirse, Supabase avisa enseguida cuál es la sesión inicial.
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      window.setTimeout(() => void cargarPerfil(session?.user.id ?? null), 0);
    });

    return () => {
      consulta = -1;
      sub.subscription.unsubscribe();
    };
  }, []);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    guardarPedidoReciente(null);
    setPerfil(null);
    irAlCatalogo();
  };

  const contenido = () => {
    if (ruta === 'catalogo') return <CatalogPage productoId={productoId} categoria={categoria} />;
    if (ruta === 'login') return <LoginPage onAuthSuccess={() => navegar(volverTrasIngresar.current)} />;
    if (!sesionLista) return <Cargando />;
    if (ruta === 'checkout') {
      // La key vuelve a completar los datos de contacto si la sesión se inicia durante la compra.
      return <CheckoutPage key={perfil?.id ?? 'invitado'} perfil={perfil} onBack={irAlCatalogo} />;
    }

    if (!perfil) {
      return (
        <Aviso titulo="Ingresá a tu cuenta" texto="Necesitás iniciar sesión para ver esta página.">
          <button type="button" onClick={() => navegar('login')} className="btn btn-primario w-full max-w-72">
            Ingresar
          </button>
        </Aviso>
      );
    }
    if (ruta === 'pedidos') return <OrdersHistoryPage perfil={perfil} />;
    if (ruta === 'perfil') {
      return (
        <ProfilePage perfil={perfil} onProfileUpdated={setPerfil} onPasswordReset={irAlCatalogo} />
      );
    }
    if (perfil.rol === 'admin') return <AdminPage perfil={perfil} />;
    return (
      <Aviso titulo="No tenés acceso" texto="Esta sección es solo para la administración de la tienda.">
        <button type="button" onClick={irAlCatalogo} className="btn btn-primario w-full max-w-72">
          Ir a la tienda
        </button>
      </Aviso>
    );
  };

  return (
    <CartProvider>
      <div className={`flex min-h-dvh flex-col ${ruta === 'checkout' ? '' : 'con-barra'}`}>
        <Navbar rutaActual={ruta} categoria={categoria} onNavigate={navegar} perfil={perfil} onLogout={handleLogout} />
        <CartDrawer onCheckout={() => navegar('checkout')} onVerCatalogo={irAlCatalogo} />
        {/* Compra, cuenta y administración van sobre gris, para que cada bloque blanco se lea por separado. */}
        <main className={`flex-1 ${ruta === 'catalogo' || ruta === 'login' ? '' : 'bg-neutral-100'}`}>
          <LimiteError key={ruta}>
            <Suspense fallback={<Cargando />}>{contenido()}</Suspense>
          </LimiteError>
        </main>
        <Footer perfil={perfil} compacto={['checkout', 'admin', 'login'].includes(ruta)} />
      </div>
    </CartProvider>
  );
}
