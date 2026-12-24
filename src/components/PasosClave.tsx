/** Avance al recuperar la contraseña: dos pasos de igual ancho. */
export function PasosClave({ paso }: { paso: 1 | 2 }) {
  return (
    <ol aria-label="Pasos para recuperar la contraseña" className="solapas">
      {['Confirmar código', 'Nueva contraseña'].map((etiqueta, indice) => (
        <li key={etiqueta} aria-current={paso === indice + 1 ? 'step' : undefined} className="opcion text-sm">
          {indice + 1}. {etiqueta}
        </li>
      ))}
    </ol>
  );
}
