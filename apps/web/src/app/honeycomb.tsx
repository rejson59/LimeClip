/**
 * Honeycomb backdrop: a visible lime hologram mesh fading into the page.
 * Used in ONE place (the hero) so it stays a signature, not a pattern.
 */
export function Honeycomb({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      aria-hidden="true"
      focusable="false"
      width="100%"
      height="100%"
      viewBox="0 0 1440 760"
      preserveAspectRatio="xMidYMin slice"
    >
      <defs>
        <pattern id="honey" width="112" height="194" patternUnits="userSpaceOnUse">
          <g fill="none" stroke="#9bff3d" strokeOpacity="0.5" strokeWidth="1.6">
            <polygon points="56,3 104,30 104,85 56,112 8,85 8,30" />
            <polygon points="0,100 48,127 48,182 0,209 -48,182 -48,127" />
            <polygon points="112,100 160,127 160,182 112,209 64,182 64,127" />
          </g>
          <g fill="#9bff3d" fillOpacity="0.045">
            <polygon points="56,14 95,36 95,80 56,102 17,80 17,36" />
            <polygon points="0,111 39,133 39,177 0,199 -39,177 -39,133" />
            <polygon points="112,111 151,133 151,177 112,199 73,177 73,133" />
          </g>
        </pattern>
        <radialGradient id="honeyFade" cx="50%" cy="34%" r="68%">
          <stop offset="0%" stopColor="#9bff3d" stopOpacity="1" />
          <stop offset="58%" stopColor="#9bff3d" stopOpacity="0.55" />
          <stop offset="88%" stopColor="#9bff3d" stopOpacity="0.1" />
          <stop offset="100%" stopColor="#9bff3d" stopOpacity="0" />
        </radialGradient>
        <mask id="honeyMask">
          <rect width="1440" height="760" fill="url(#honeyFade)" />
        </mask>
      </defs>
      <rect width="1440" height="760" fill="url(#honey)" mask="url(#honeyMask)" />
    </svg>
  );
}
