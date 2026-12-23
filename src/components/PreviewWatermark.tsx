import { useId } from "react";

interface PreviewWatermarkProps {
  /** Use "light" on dark backgrounds (white/gold ink) or "dark" on parchment/light backgrounds. */
  tone?: "light" | "dark";
  /** Text repeated across the diagonal watermark grid. */
  label?: string;
  /** Overall opacity of the watermark layer (0..1). Defaults to 0.24 for crisp coverage. */
  opacity?: number;
  className?: string;
}

/**
 * Dense, transparent diagonal SVG watermark overlay for unpaid preview surfaces.
 * Uses explicit inline height/width + `nc-wm-svg` class so parent `[&_svg]:h-auto`
 * rules never collapse the watermark layer.
 */
export function PreviewWatermark({
  tone = "light",
  label = "NAKSHATRA CANVAS",
  opacity = 0.24,
  className = "",
}: PreviewWatermarkProps) {
  const rawId = useId();
  const patternId = `nc-wm-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const primaryColor = tone === "dark" ? "#2a1d0d" : "#f6e6c8";
  const accentColor = tone === "dark" ? "#7a5318" : "#e8c06a";

  return (
    <div
      aria-hidden="true"
      data-testid="preview-watermark"
      className={`nc-watermark-layer pointer-events-none absolute inset-0 z-20 select-none overflow-hidden ${className}`}
      style={{ opacity }}
    >
      <svg
        className="nc-wm-svg"
        width="100%"
        height="100%"
        preserveAspectRatio="none"
        style={{ display: "block", width: "100%", height: "100%" }}
      >
        <defs>
          <pattern
            id={patternId}
            width="176"
            height="104"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(-28)"
          >
            <text
              x="88"
              y="32"
              textAnchor="middle"
              fontFamily="Georgia, 'Times New Roman', serif"
              fontSize="11.5"
              fontWeight="700"
              letterSpacing="2.4"
              fill={primaryColor}
            >
              {label}
            </text>
            <text
              x="88"
              y="50"
              textAnchor="middle"
              fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
              fontSize="8.5"
              fontWeight="600"
              letterSpacing="3.2"
              fill={accentColor}
            >
              PREVIEW · UNLOCK HD
            </text>
            <text
              x="0"
              y="84"
              textAnchor="middle"
              fontFamily="Georgia, 'Times New Roman', serif"
              fontSize="11"
              fontWeight="700"
              letterSpacing="2.4"
              fill={primaryColor}
            >
              {label}
            </text>
            <text
              x="176"
              y="84"
              textAnchor="middle"
              fontFamily="Georgia, 'Times New Roman', serif"
              fontSize="11"
              fontWeight="700"
              letterSpacing="2.4"
              fill={primaryColor}
            >
              {label}
            </text>
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#${patternId})`} />
      </svg>
    </div>
  );
}
