import type { ReactNode } from "react";

/**
 * Hologram button: a cut crystal (45 deg chamfered corners) with a flat
 * lime rim, dark glass with the honeycomb tile and a blurred halo.
 * Structure lives in CSS (.btn-rim / .btn-face / .btn-glow / .btn-text).
 */
export function HoloButton({
  href,
  primary = false,
  small = false,
  children,
}: {
  href: string;
  primary?: boolean;
  small?: boolean;
  children: ReactNode;
}) {
  const cls = ["btn", primary ? "btn-primary" : "", small ? "btn-sm" : ""]
    .filter(Boolean)
    .join(" ");
  return (
    <a className={cls} href={href}>
      <span className="btn-glow" aria-hidden="true">
        <i />
      </span>
      <span className="btn-rim" aria-hidden="true" />
      <span className="btn-face" aria-hidden="true" />
      <span className="btn-text">{children}</span>
    </a>
  );
}
