/** Stessa griglia pixel delle icone (scripts/make-icons.py). */
const M0 = 'M3 4h1v1h1v1h1V5h1V4h1v7H7V7H6v1H5V7H4v4H3zM9 5h1V4h2v1h1v5h-1v1h-2v-1H9zM10 5v5h2V5z';

export function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden="true">
      <path fill="#372f81" d="M1 1h14v1h1v12h-1v1H1v-1H0V2h1z" />
      <path fill="#ffdc76" fillRule="evenodd" d={M0} />
      <path fill="#92ecc4" d="M3 12h9v1H3z" />
    </svg>
  );
}
