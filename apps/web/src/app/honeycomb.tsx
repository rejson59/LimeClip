/** Decorative honeycomb backdrop: green hologram mesh fading into the page. */
export function Honeycomb({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      aria-hidden="true"
      focusable="false"
      width="100%"
      height="100%"
      viewBox="0 0 1200 800"
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <pattern id="honey" width="96" height="166" patternUnits="userSpaceOnUse">
          <g fill="none" stroke="#8ff02e" strokeOpacity="0.22" strokeWidth="1.4">
            <polygon points="48,4 88,27 88,73 48,96 8,73 8,27" />
            <polygon points="0,88 40,111 40,157 0,180 -40,157 -40,111" />
            <polygon points="96,88 136,111 136,157 96,180 56,157 56,111" />
          </g>
        </pattern>
        <radialGradient id="honeyFade" cx="50%" cy="42%" r="62%">
          <stop offset="0%" stopColor="#8ff02e" stopOpacity="0.35" />
          <stop offset="55%" stopColor="#8ff02e" stopOpacity="0.08" />
          <stop offset="100%" stopColor="#8ff02e" stopOpacity="0" />
        </radialGradient>
        <mask id="honeyMask">
          <rect width="1200" height="800" fill="url(#honeyFade)" />
        </mask>
      </defs>
      <rect width="1200" height="800" fill="url(#honey)" mask="url(#honeyMask)" />
    </svg>
  );
}
