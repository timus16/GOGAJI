import { useEffect, useState, type ReactNode } from "react";
import { ShieldAlert } from "lucide-react";
import { PreviewWatermark } from "./PreviewWatermark";
import { getActiveUserScopeId } from "~/lib/user-storage";

interface PreviewShieldProps {
  /** When true, enforces watermark, copy/save blocking, print blanking, and screenshot/recording curtain. */
  protected?: boolean;
  /** Watermark ink contrast. */
  tone?: "light" | "dark";
  /** Optional watermark opacity (0..1). */
  opacity?: number;
  /** Set false if the child SVG already embeds its own watermark pattern. */
  showWatermark?: boolean;
  /** Allow subtle drifting watermark against screen recording / cropping. */
  antiRecordDrift?: boolean;
  className?: string;
  children: ReactNode;
}

/**
 * Multi-layer browser-level protection for unpaid previews against saving,
 * printing, screenshots, and screen recording.
 * Automatically lifts once `protected={false}` (after server-verified payment).
 */
export function PreviewShield({
  protected: isProtected = true,
  tone = "light",
  opacity = 0.24,
  showWatermark = true,
  antiRecordDrift = true,
  className = "",
  children,
}: PreviewShieldProps) {
  const [obscured, setObscured] = useState(false);
  const [reason, setReason] = useState<"focus" | "capture" | "recording">("focus");
  const [stampLabel, setStampLabel] = useState("NAKSHATRA CANVAS");

  useEffect(() => {
    if (!isProtected) return;
    const scope = getActiveUserScopeId();
    if (scope) {
      setStampLabel(`NC · ${scope.slice(0, 6).toUpperCase()}`);
    } else {
      setStampLabel("NAKSHATRA CANVAS");
    }
  }, [isProtected]);

  useEffect(() => {
    if (!isProtected) {
      setObscured(false);
      return;
    }

    let timer: ReturnType<typeof setTimeout> | null = null;
    const flashBlank = (kind: "focus" | "capture" | "recording", ms = 3500) => {
      setReason(kind);
      setObscured(true);
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        if (document.hasFocus() && document.visibilityState === "visible") {
          setObscured(false);
        }
      }, ms);
    };

    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        setReason("focus");
        setObscured(true);
      } else if (document.hasFocus()) {
        setObscured(false);
      }
    };

    const onBlur = () => {
      const active = document.activeElement;
      if (active && (active.tagName === "INPUT" || active.tagName === "TEXTAREA" || active.tagName === "SELECT")) {
        return;
      }
      setReason("focus");
      setObscured(true);
    };

    const onFocus = () => {
      if (document.visibilityState === "visible") {
        setObscured(false);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      const isPrintScreen = e.key === "PrintScreen";
      const isMacShot = e.metaKey && e.shiftKey && (key === "3" || key === "4" || key === "5");
      const isWinSnipOrRecord = (e.metaKey || e.ctrlKey) && e.shiftKey && (key === "s" || key === "r");
      const isWinGameBar = e.metaKey && e.altKey && key === "r";
      const isPrintOrSave = (e.ctrlKey || e.metaKey) && (key === "p" || key === "s");
      if (isPrintScreen || isMacShot || isWinSnipOrRecord || isWinGameBar || isPrintOrSave) {
        if (isPrintOrSave) e.preventDefault();
        flashBlank(isWinGameBar || (e.shiftKey && key === "r") ? "recording" : "capture", 4000);
        try {
          if (isPrintScreen && navigator.clipboard?.writeText) {
            navigator.clipboard.writeText("").catch(() => {
              /* ignore clipboard permission denial */
            });
          }
        } catch {
          /* ignore clipboard restrictions */
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === "PrintScreen") {
        flashBlank("capture", 4000);
      }
    };

    const onExternalRecordStart = () => {
      setReason("recording");
      setObscured(true);
    };
    const onExternalRecordStop = () => {
      if (document.hasFocus() && document.visibilityState === "visible") {
        setObscured(false);
      }
    };

    // Guard in-browser screen recording APIs (`getDisplayMedia`) while unpaid preview is mounted.
    const mediaDevices = typeof navigator !== "undefined" ? navigator.mediaDevices : undefined;
    const origGetDisplayMedia = mediaDevices?.getDisplayMedia?.bind(mediaDevices);
    let patched = false;
    if (mediaDevices && typeof origGetDisplayMedia === "function") {
      try {
        mediaDevices.getDisplayMedia = async (...args: Parameters<MediaDevices["getDisplayMedia"]>) => {
          window.dispatchEvent(new CustomEvent("nc:recording-start"));
          setReason("recording");
          setObscured(true);
          const stream = await origGetDisplayMedia(...args);
          const tracks = stream.getTracks();
          const checkEnded = () => {
            if (tracks.every((t) => t.readyState === "ended")) {
              window.dispatchEvent(new CustomEvent("nc:recording-stop"));
            }
          };
          for (const track of tracks) {
            track.addEventListener("ended", checkEnded);
          }
          return stream;
        };
        patched = true;
      } catch {
        /* read-only in some browsers */
      }
    }

    const onPageHide = () => {
      setReason("focus");
      setObscured(true);
    };

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("blur", onBlur);
    window.addEventListener("focus", onFocus);
    window.addEventListener("pagehide", onPageHide);
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("keyup", onKeyUp, true);
    window.addEventListener("nc:recording-start", onExternalRecordStart);
    window.addEventListener("nc:recording-stop", onExternalRecordStop);

    return () => {
      if (timer) clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("keyup", onKeyUp, true);
      window.removeEventListener("nc:recording-start", onExternalRecordStart);
      window.removeEventListener("nc:recording-stop", onExternalRecordStop);
      if (patched && mediaDevices && origGetDisplayMedia) {
        try {
          mediaDevices.getDisplayMedia = origGetDisplayMedia;
        } catch {
          /* ignore */
        }
      }
    };
  }, [isProtected]);

  if (!isProtected) {
    return <div className={`relative ${className}`}>{children}</div>;
  }

  return (
    <div
      className={`nc-protected-preview relative select-none overflow-hidden ${className}`}
      style={{ WebkitTouchCallout: "none", WebkitUserSelect: "none" }}
      onContextMenu={(e) => e.preventDefault()}
      onDragStart={(e) => e.preventDefault()}
      onCopy={(e) => e.preventDefault()}
      data-shield-state={obscured ? "blanked" : "active"}
    >
      <div className={obscured ? "invisible opacity-0" : "visible opacity-100 transition-opacity duration-150"}>
        {children}
      </div>

      {showWatermark && !obscured ? (
        <PreviewWatermark
          tone={tone}
          label={stampLabel}
          opacity={opacity}
          className={antiRecordDrift ? "nc-wm-drift" : ""}
        />
      ) : null}

      {/* Invisible drag/save-image shield */}
      <div aria-hidden="true" className="pointer-events-auto absolute inset-0 z-10 select-none bg-transparent" />

      {obscured ? (
        <div
          role="status"
          aria-live="polite"
          data-testid="screenshot-shield-curtain"
          className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-2 bg-[#04060b] p-6 text-center"
        >
          <ShieldAlert className="h-6 w-6 text-gold/80" aria-hidden="true" />
          <p className="font-serif text-base text-bone">Protected preview</p>
          <p className="max-w-[240px] text-xs leading-relaxed text-mute">
            {reason === "recording"
              ? "Screen recording is restricted on unpaid previews. Unlock Ultra-HD to save cleanly."
              : reason === "capture"
                ? "Screen capture blocked on unpaid previews. Unlock Ultra-HD to save cleanly."
                : "Preview hidden while window is inactive. Return to this tab to continue."}
          </p>
        </div>
      ) : null}
    </div>
  );
}
