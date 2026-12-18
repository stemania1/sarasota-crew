const themes: Record<string, [string, string, string, string]> = {
  harbor: ["#9fd0f2", "#1d4f8f", "#0c2344", "#f6d48a"],
  regional: ["#8ed8d0", "#0f6f78", "#08343c", "#d8fff6"],
  nationals: ["#3c2d72", "#16182e", "#070910", "#d7c4ff"],
  bronze: ["#efc093", "#8d4e32", "#2c1812", "#ffe1a8"],
};

export function WaterScene({ theme = "harbor" }: { theme: string }) {
  const [sky, mid, deep, sun] = themes[theme] ?? themes.harbor;
  return (
    <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true" style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}>
      <defs>
        <linearGradient id={`${theme}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={sky} />
          <stop offset="55%" stopColor={mid} />
          <stop offset="100%" stopColor={deep} />
        </linearGradient>
        <linearGradient id={`${theme}-water`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={mid} stopOpacity="0.2" />
          <stop offset="100%" stopColor={deep} />
        </linearGradient>
      </defs>
      <rect width="1600" height="900" fill={`url(#${theme}-sky)`} />
      <circle cx="1240" cy="180" r="68" fill={sun} opacity="0.9" />
      <path d="M0 470 C 220 430, 380 500, 620 460 C 860 420, 1040 510, 1280 450 C 1420 420, 1500 460, 1600 440 L 1600 900 L 0 900 Z" fill={deep} opacity="0.55" />
      <path d="M0 560 C 260 520, 480 610, 760 560 C 1040 510, 1260 600, 1600 540 L 1600 900 L 0 900 Z" fill={`url(#${theme}-water)`} />
      <path d="M180 610 C 260 560, 340 560, 430 600 C 520 640, 600 640, 690 590 C 760 550, 820 560, 900 610 L 860 640 C 780 600, 720 600, 650 640 C 560 690, 470 690, 380 650 C 300 620, 240 640, 160 680 Z" fill="#f4f7fb" opacity="0.92" />
      {Array.from({ length: 8 }).map((_, index) => (
        <g key={index} transform={`translate(${230 + index * 70} ${575 - index * 4})`}>
          <circle cx="0" cy="0" r="11" fill="#f2d3b1" />
          <path d="M-16 16 Q 0 4 16 16 L 10 36 L -10 36 Z" fill={index % 2 ? "#f7f7f7" : "#17315f"} />
          <path d={`M0 18 L ${index % 2 ? 78 : -78} ${index % 2 ? 46 : 50}`} stroke="#1b1b1b" strokeWidth="4" />
          <path d={`M${index % 2 ? 78 : -78} ${index % 2 ? 46 : 50} l ${index % 2 ? 18 : -18} -8`} stroke="#c7a15a" strokeWidth="6" />
        </g>
      ))}
      <path d="M150 690 C 420 650, 760 760, 1120 690" fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth="8" />
    </svg>
  );
}
