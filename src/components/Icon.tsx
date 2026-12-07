// Small line icons (24×24, stroke = currentColor).
const PATHS: Record<string, string> = {
  photo: "M4 7h3l2-2.5h6L17 7h3v12H4z M12 10.5a3.5 3.5 0 1 0 0 7a3.5 3.5 0 1 0 0-7",
  plan: "M6 4h12v16H6z M9 8h6 M9 12h6 M9 16h3",
  guide: "M4 5h7a2 2 0 0 1 2 2v12a2 2 0 0 0-2-2H4z M20 5h-7a2 2 0 0 0-2 2v12a2 2 0 0 1 2-2h7z",
  lens: "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18 M12 7.5a4.5 4.5 0 1 0 0 9a4.5 4.5 0 1 0 0-9 M12 3v4.5 M20.2 8.2l-4.1 1.6 M3.8 8.2l4.1 1.6",
  render: "M3 12s3.5-6 9-6s9 6 9 6s-3.5 6-9 6s-9-6-9-6z M12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6",
  cube: "M12 3l8 4.5v9L12 21l-8-4.5v-9z M12 12l8-4.5 M12 12v9 M12 12L4 7.5",
  camera: "M3 8h4l1.5-2h7L17 8h4v11H3z M12 10a3.5 3.5 0 1 0 0 7a3.5 3.5 0 1 0 0-7 M18 10.5h.01",
  compare: "M4 5h7v14H4z M13 5h7v14h-7z M7.5 9v6 M16.5 9v6",
  levels: "M4 20V14 M10 20V9 M16 20V5 M20 20H2",
  target: "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18 M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8 M12 11.5a.5.5 0 1 0 0 1",
  spark: "M12 3l1.8 5.4L19 10l-5.2 1.6L12 17l-1.8-5.4L5 10l5.2-1.6z M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z",
  arrow: "M5 12h14 M13 6l6 6l-6 6",
  mail: "M3 6h18v12H3z M3 7l9 6l9-6",
  linkedin: "M4 4h16v16H4z M8 10v6 M8 7.5v.01 M12 16v-6 M12 12.5c0-1.5 1-2.5 2.3-2.5S16 11 16 12.5V16",
  chat: "M4 5h16v11H9l-5 4z M8 9h8 M8 12h5",
};

export default function Icon({ name, size = 22 }: { name: keyof typeof PATHS | string; size?: number }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.7"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name] ?? PATHS.spark} />
    </svg>
  );
}
