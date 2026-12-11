import { lazy, Suspense, useEffect, useState } from 'react';
import { supabase, type Perfil } from './lib/supabase';
import { CartProvider } from './context/CartContext';
import { Navbar, type RutaApp } from './components/Navbar';
import { CartDrawer } from './components/CartDrawer';
import { CatalogPage } from './pages/CatalogPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { OrdersHistoryPage } from './pages/OrdersHistoryPage';

const LoginPage = lazy(() =>
  import('./pages/LoginPage').then(({ LoginPage: page }) => ({ default: page }))
);
const AdminPage = lazy(() =>
  import('./pages/AdminPage').then(({ AdminPage: page }) => ({ default: page }))
);
const ProfilePage = lazy(() =>
  import('./pages/ProfilePage').then(({ ProfilePage: page }) => ({ default: page }))
);

export default function App() {
  const [ruta, setRuta] = useState<RutaApp>('catalogo');
  const [perfil, setPerfil] = useState<Perfil | null>(null);

  useEffect(() => {
    let activo = true;

    const cargarPerfil = async (usuarioId: string | null) => {
      if (!usuarioId) {
        if (activo) setPerfil(null);
        return;
      }

      const { data } = await supabase
        .from('perfiles')
        .select('id, email, nombre, telefono, direccion, avatar_url, rol')
        .eq('id', usuarioId)
        .single();

      if (activo) setPerfil((data as Perfil) ?? null);
    };

    const cargarPerfilActual = async () => {
      const { data: auth } = await supabase.auth.getUser();
      if (activo) await cargarPerfil(auth.user?.id ?? null);
    };

    const inicializacion = window.setTimeout(() => {
      void cargarPerfilActual();
    }, 0);

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      window.setTimeout(() => {
        void cargarPerfil(session?.user.id ?? null);
      }, 0);
    });

    return () => {
      activo = false;
      window.clearTimeout(inicializacion);
      sub.subscription.unsubscribe();
    };
  }, []);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setPerfil(null);
    setRuta('catalogo');
  };

  return (
    <CartProvider>
      <div className="min-h-screen bg-neutral-50 text-neutral-900 overflow-x-hidden">
        <>
          <Navbar rutaActual={ruta} onNavigate={setRuta} perfil={perfil} onLogout={handleLogout} />
          <CartDrawer onCheckout={() => setRuta('checkout')} />

          <main>
            {ruta === 'catalogo' && <CatalogPage />}
            {ruta === 'checkout' && (
              <CheckoutPage
                perfil={perfil}
                onSuccess={() => setRuta('catalogo')}
                onBack={() => setRuta('catalogo')}
              />
            )}
            {ruta === 'login' && (
              <Suspense
                fallback={
                  <div role="status" className="px-5 py-12 text-center text-sm text-neutral-500">
                    Cargando acceso...
                  </div>
                }
              >
                <LoginPage onAuthSuccess={() => setRuta('catalogo')} />
              </Suspense>
            )}
            {ruta === 'pedidos' && perfil && <OrdersHistoryPage perfil={perfil} />}
            {ruta === 'perfil' && perfil && (
              <Suspense
                fallback={
                  <div role="status" className="px-5 py-12 text-center text-sm text-neutral-500">
                    Cargando perfil...
                  </div>
                }
              >
                <ProfilePage
                  perfil={perfil}
                  onProfileUpdated={setPerfil}
                  onPasswordReset={() => setRuta('catalogo')}
                />
              </Suspense>
            )}
            {ruta === 'admin' && perfil?.rol === 'admin' && (
              <Suspense
                fallback={
                  <div role="status" className="px-5 py-12 text-center text-sm text-neutral-500">
                    Cargando administración...
                  </div>
                }
              >
                <AdminPage />
              </Suspense>
            )}
          </main>
        </>
      </div>
    </CartProvider>
  );
}