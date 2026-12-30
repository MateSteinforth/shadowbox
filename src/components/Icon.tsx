const PATHS = {
  home: 'M4 11l8-7 8 7M6 9.5V20h12V9.5M10 20v-6h4v6',
  arrange: 'M4 5h6v6H4zM14 5h6v6h-6zM4 15h6v4H4zM14 15h6v4h-6z',
  patterns: 'M4 6h7M13 6h4M7 12h9M4 18h4M11 18h9',
  pads: 'M5 5h4v4H5zM10.5 5h4v4h-4zM16 5h4v4h-4zM5 10.5h4v4H5zM10.5 10.5h4v4h-4zM16 10.5h4v4h-4zM5 16h4v4H5zM10.5 16h4v4h-4zM16 16h4v4h-4z',
  kits: 'M4 8l8-4 8 4-8 4zM4 12l8 4 8-4M4 16l8 4 8-4',
  mixer: 'M6 4v16M12 4v16M18 4v16M4 9h4M10 15h4M16 7h4',
  live: 'M4 6h16v12H4zM9 6v7M15 6v7M8 13h2M14 13h2',
  guide: 'M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM9 9h6M9 13h6',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  backups: 'M12 8v5l3 2M4.5 9A8 8 0 1 1 4 13M4 4v5h5',
  about: 'M12 11v6M12 7.5v.5M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z',
  undo: 'M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3',
  redo: 'M15 14l5-5-5-5M20 9H10a6 6 0 0 0 0 12h3',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  save: 'M12 4v11M7 10l5 5 5-5M5 20h14',
  export: 'M12 15V4M7 9l5-5 5 5M5 14v6h14v-6',
  reload: 'M20 11a8 8 0 1 0-2 6M20 5v6h-6',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  close: 'M6 6l12 12M18 6L6 18',
  trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13',
  copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
  left: 'M15 5l-7 7 7 7',
  right: 'M9 5l7 7-7 7',
  edit: 'M4 20h4L19 9l-4-4L4 16z',
  play: 'M7 5l12 7-12 7z',
  stop: 'M7 7h10v10H7z',
  record: 'M12 18a6 6 0 1 0 0-12 6 6 0 0 0 0 12z',
  file: 'M6 3h8l4 4v14H6zM14 3v5h5',
} as const;

export type IconName = keyof typeof PATHS;

function Icon({ name, className = 'size-5' }: { name: IconName; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}

export default Icon;
