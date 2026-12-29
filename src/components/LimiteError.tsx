import { Component, type ReactNode } from 'react';

/** Evita la pantalla en blanco si algo falla, por ejemplo una pestaña abierta desde antes de publicar una versión nueva. */
export class LimiteError extends Component<{ children: ReactNode }, { fallo: boolean }> {
  state = { fallo: false };

  static getDerivedStateFromError() {
    return { fallo: true };
  }

  render() {
    if (!this.state.fallo) return this.props.children;
    return (
      <section role="alert" className="mx-auto max-w-md space-y-4 px-5 py-24 text-center sm:py-32">
        <h1 className="titulo text-2xl">No pudimos mostrar la página</h1>
        <p className="text-neutral-600">Recargala para volver a intentar. Tu carrito queda guardado.</p>
        <button type="button" onClick={() => window.location.reload()} className="btn btn-primario w-full max-w-72">
          Recargar
        </button>
      </section>
    );
  }
}
