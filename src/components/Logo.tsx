const OUTLINE = 'M0 0H504L671 167V671H168L0 503Z';
const RIGHT_PANEL = 'M504 23V493L657 646V176Z';
const BOTTOM_PANEL = 'M23 504L176 657H646L493 504Z';
const RADIUS = 28;
const POSITIONS = [62, 138, 214, 290, 366, 442];

const HOLES = POSITIONS.flatMap((y) =>
  POSITIONS.map(
    (x) =>
      `M${x - RADIUS} ${y}a${RADIUS} ${RADIUS} 0 1 0 ${RADIUS * 2} 0a${RADIUS} ${RADIUS} 0 1 0 ${-RADIUS * 2} 0Z`,
  ),
).join('');

function Logo({ className }: { className: string }) {
  return (
    <svg
      viewBox="0 0 671 671"
      fill="currentColor"
      fillRule="evenodd"
      className={className}
      aria-hidden="true"
    >
      <path d={OUTLINE + RIGHT_PANEL + BOTTOM_PANEL + HOLES} />
    </svg>
  );
}

export default Logo;
