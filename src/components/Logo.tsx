const FACE = 'M91 71H894.5V874H91Z';
const TOP = 'M894.5 71L1161 338V1140.5L894.5 874ZM931 159.5V859L1124.5 1052.5V353Z';
const SIDE = 'M91 874H894.5L1161 1140.5H359ZM179.5 910.5L373 1104H1072.5L879 910.5Z';
const RADIUS = 46;
const POSITIONS = [0, 1, 2, 3, 4, 5].map((index) => 180 + index * 125);

const HOLES = POSITIONS.flatMap((y) =>
  POSITIONS.map(
    (x) =>
      `M${x - RADIUS} ${y - 20}a${RADIUS} ${RADIUS} 0 1 0 ${RADIUS * 2} 0a${RADIUS} ${RADIUS} 0 1 0 ${-RADIUS * 2} 0Z`,
  ),
).join('');

function Logo({ className }: { className: string }) {
  return (
    <svg
      viewBox="60 40 1132 1132"
      fill="currentColor"
      fillRule="evenodd"
      className={className}
      aria-hidden="true"
    >
      <path d={FACE + HOLES} />
      <path d={TOP} />
      <path d={SIDE} />
    </svg>
  );
}

export default Logo;
