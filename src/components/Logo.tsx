// Redibujado a partir de logo.jpeg con trazos geométricos, para que se vea nítido en cualquier tamaño.
export function Logotipo({ className }: { className?: string }) {
  return (
    <svg
      role="img"
      aria-label="Coraggioso"
      viewBox="0 0 990 126"
      fill="none"
      stroke="currentColor"
      strokeWidth="8.8"
      className={className}
    >
      <path d="M81 14.7A49.7 31 0 1 0 81 70.9" />
      <ellipse cx="146.5" cy="42.8" rx="43.2" ry="31" />
      <path d="M214.3 13V76.8M214.3 43A51.7 29 0 0 1 287 16.5" />
      <ellipse cx="345.4" cy="43.2" rx="43.1" ry="31" />
      <path d="M388.6 13.4V77.6" />
      <ellipse cx="457.4" cy="43.8" rx="43.6" ry="31" />
      <path d="M501 12.8V93A42.4 24 0 0 1 416.3 93" />
      <ellipse cx="569.3" cy="43.8" rx="43.6" ry="31" />
      <path d="M612.9 12.8V93A42.4 24 0 0 1 528.2 93" />
      <path d="M642 12.4V77.2" />
      <ellipse cx="714.3" cy="42.2" rx="43.6" ry="31" />
      <path d="M859.8 23.2A44 31 0 0 0 781.4 43.6H869.4A44 31 0 0 1 792.5 63.2" />
      <ellipse cx="936.8" cy="42.3" rx="43.4" ry="31" />
    </svg>
  );
}
