import { useEffect, useMemo, useRef, useState } from "react";
import { renderSVG } from "uqr";
import { encodeInvitePayload, parseInviteCode } from "@/domain/familyQr";
import type { Household } from "@/domain/models";
import { Icon } from "@/ui/components/Icon";

const inputClass =
  "w-full rounded-2xl border border-outline-variant/60 bg-surface-container px-4 py-2.5 text-sm text-on-surface placeholder:text-on-surface-variant/60 focus:border-primary focus:outline-none";

function ModalShell({
  labelledBy,
  children,
  onClose,
}: {
  labelledBy: string;
  children: React.ReactNode;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-sm sm:items-center sm:p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        className="w-full max-w-md rounded-t-3xl border border-outline-variant/40 bg-surface p-5 pb-safe shadow-2xl sm:rounded-3xl"
      >
        {children}
      </div>
    </div>
  );
}

/** Join-code QR with copy/share, mirroring Android's `FamilyInviteQrDialog`. */
export function FamilyInviteQrDialog({
  household,
  onClose,
}: {
  household: Household;
  onClose: () => void;
}) {
  const payload = useMemo(
    () => encodeInvitePayload(household.joinCode, household.name),
    [household.joinCode, household.name],
  );
  const qrSvg = useMemo(() => renderSVG(payload, { ecc: "M", border: 1 }), [payload]);
  const [copied, setCopied] = useState(false);
  const [canShare] = useState(() => typeof navigator !== "undefined" && "share" in navigator);

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(household.joinCode);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  async function shareInvite() {
    const text = `Join our family budget "${household.name}" on OneFamily! Sign in and use invite code ${household.joinCode} (or scan our family QR code).`;
    if (canShare) {
      try {
        await navigator.share({ title: `Join ${household.name} on OneFamily`, text });
        return;
      } catch {
        // User cancelled or share failed - fall back to copying.
      }
    }
    await navigator.clipboard.writeText(text).catch(() => undefined);
    setCopied(true);
  }

  return (
    <ModalShell labelledBy="family-qr-title" onClose={onClose}>
      <div className="flex flex-col items-center gap-4">
        <div className="flex w-full items-center gap-2.5">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-container text-on-primary-container">
            <Icon name="qr_code_2" size={22} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="family-qr-title" className="truncate font-display text-lg font-bold">
              {household.name || "Family Invite QR"}
            </h2>
            <p className="truncate text-xs text-on-surface-variant">
              Scan to join the family budget
            </p>
          </div>
          <button
            type="button"
            aria-label="Close QR dialog"
            onClick={onClose}
            className="flex size-9 shrink-0 items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-high"
          >
            <Icon name="close" size={20} />
          </button>
        </div>

        {/* White high-contrast QR container for reliable scanning in any theme. */}
        <div
          className="size-56 rounded-3xl border border-outline-variant bg-white p-3.5 [&_svg]:size-full"
          aria-label={`Family invite QR code for ${household.name}`}
          role="img"
          dangerouslySetInnerHTML={{ __html: qrSvg }}
        />

        <span className="rounded-full bg-primary-container px-4 py-2 font-mono text-base font-bold text-on-primary-container">
          Code: {household.joinCode}
        </span>

        {copied ? (
          <p className="text-xs font-semibold text-primary">Invite code copied to clipboard</p>
        ) : null}

        <div className="grid w-full grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => void copyCode()}
            className="flex items-center justify-center gap-1.5 rounded-full border border-outline-variant px-4 py-3 text-sm font-bold text-on-surface-variant hover:bg-surface-high"
          >
            <Icon name="content_copy" size={16} />
            Copy Code
          </button>
          <button
            type="button"
            onClick={() => void shareInvite()}
            className="flex items-center justify-center gap-1.5 rounded-full bg-primary px-4 py-3 text-sm font-bold text-on-primary"
          >
            <Icon name="share" size={16} />
            Share
          </button>
        </div>
      </div>
    </ModalShell>
  );
}

interface DetectedBarcode {
  rawValue: string;
}

interface BarcodeDetectorLike {
  detect(source: CanvasImageSource): Promise<DetectedBarcode[]>;
}

type BarcodeDetectorCtor = new (options?: { formats?: string[] }) => BarcodeDetectorLike;

function getBarcodeDetectorCtor(): BarcodeDetectorCtor | null {
  const ctor = (window as unknown as { BarcodeDetector?: BarcodeDetectorCtor }).BarcodeDetector;
  return typeof ctor === "function" ? ctor : null;
}

type CameraState = "starting" | "scanning" | "denied" | "unsupported";

/** Camera QR scanner with manual/image fallbacks, mirroring Android's scanner dialog. */
export function FamilyQrScannerDialog({
  onClose,
  onCode,
}: {
  onClose: () => void;
  onCode: (joinCode: string) => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const onCodeRef = useRef(onCode);
  const onCloseRef = useRef(onClose);
  const [cameraState, setCameraState] = useState<CameraState>("starting");
  const [message, setMessage] = useState<string | null>(null);
  const [manualText, setManualText] = useState("");
  const [imageResult, setImageResult] = useState<string | null>(null);

  useEffect(() => {
    onCodeRef.current = onCode;
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    let stream: MediaStream | null = null;
    let timer: number | null = null;
    let cancelled = false;

    const finish = (code: string) => {
      onCodeRef.current(code);
      onCloseRef.current();
    };

    async function start() {
      const detectorCtor = getBarcodeDetectorCtor();
      if (!navigator.mediaDevices?.getUserMedia) {
        if (!cancelled) setCameraState("unsupported");
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment" },
          audio: false,
        });
        if (cancelled) return;
        const video = videoRef.current;
        if (video) {
          video.srcObject = stream;
          await video.play().catch(() => undefined);
        }
        if (!detectorCtor) {
          setCameraState("scanning");
          return;
        }
        const detector = new detectorCtor({ formats: ["qr_code"] });
        setCameraState("scanning");
        timer = window.setInterval(() => {
          const target = videoRef.current;
          if (!target || target.readyState < 2) return;
          void detector
            .detect(target)
            .then((codes) => {
              const raw = codes[0]?.rawValue;
              const code = raw ? parseInviteCode(raw) : null;
              if (code) finish(code);
            })
            .catch(() => undefined);
        }, 400);
      } catch {
        if (!cancelled) setCameraState("denied");
      }
    }

    void start();

    return () => {
      cancelled = true;
      if (timer !== null) window.clearInterval(timer);
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  async function decodeImage(file: File) {
    setImageResult(null);
    setMessage(null);
    const detectorCtor = getBarcodeDetectorCtor();
    if (!detectorCtor) {
      setMessage("This browser cannot decode QR images. Enter the code manually below.");
      return;
    }
    const bitmap = await createImageBitmap(file).catch(() => null);
    if (!bitmap) {
      setMessage("Could not read that image.");
      return;
    }
    try {
      const detector = new detectorCtor({ formats: ["qr_code"] });
      const codes = await detector.detect(bitmap);
      const raw = codes[0]?.rawValue;
      const code = raw ? parseInviteCode(raw) : null;
      if (code) {
        onCode(code);
        onClose();
      } else {
        setImageResult(raw ? `Found QR text "${raw}" but no invite code.` : "No QR code found in that image.");
      }
    } catch {
      setMessage("Could not decode that image.");
    }
  }

  const manualCode = parseInviteCode(manualText);

  return (
    <ModalShell labelledBy="qr-scanner-title" onClose={onClose}>
      <div className="space-y-4">
        <div className="flex items-center gap-2.5">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-tertiary-container text-on-tertiary-container">
            <Icon name="qr_code_scanner" size={22} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="qr-scanner-title" className="truncate font-display text-lg font-bold">
              Scan Family QR
            </h2>
            <p className="truncate text-xs text-on-surface-variant">
              Point the camera at a OneFamily invite QR
            </p>
          </div>
          <button
            type="button"
            aria-label="Close QR scanner"
            onClick={onClose}
            className="flex size-9 shrink-0 items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-high"
          >
            <Icon name="close" size={20} />
          </button>
        </div>

        <div className="relative overflow-hidden rounded-2xl border border-outline-variant/50 bg-black">
          <video
            ref={videoRef}
            muted
            playsInline
            className="aspect-square w-full object-cover"
            aria-label="Camera preview"
          />
          {cameraState !== "scanning" ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-surface-lowest/90 p-6 text-center">
              <Icon name="photo_camera" size={28} className="text-on-surface-variant" />
              <p className="text-sm text-on-surface-variant">
                {cameraState === "starting"
                  ? "Starting camera…"
                  : cameraState === "denied"
                    ? "Camera access was denied. Allow it in your browser settings, or use the options below."
                    : "Camera scanning is not available in this browser. Use the options below."}
              </p>
            </div>
          ) : (
            <span
              aria-hidden
              className="pointer-events-none absolute inset-6 rounded-2xl border-2 border-primary/80"
            />
          )}
        </div>

        <label className="flex cursor-pointer items-center justify-center gap-2 rounded-full border border-outline-variant px-4 py-2.5 text-sm font-bold text-on-surface-variant hover:bg-surface-high">
          <Icon name="image" size={18} />
          Scan QR from Image / Screenshot
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void decodeImage(file);
              event.target.value = "";
            }}
          />
        </label>
        {imageResult ? (
          <p className="text-xs text-on-surface-variant">{imageResult}</p>
        ) : null}

        <div className="space-y-2 border-t border-outline-variant/30 pt-3">
          <p className="text-xs font-bold tracking-wide text-on-surface-variant uppercase">
            Or enter the invite code
          </p>
          <div className="flex gap-2">
            <input
              className={inputClass}
              value={manualText}
              onChange={(event) => setManualText(event.target.value)}
              placeholder="e.g. FAM1LY"
              aria-label="Invite code"
            />
            <button
              type="button"
              disabled={!manualCode}
              onClick={() => {
                if (!manualCode) return;
                onCode(manualCode);
                onClose();
              }}
              className="shrink-0 rounded-full bg-primary px-5 text-sm font-bold text-on-primary disabled:opacity-50"
            >
              Use
            </button>
          </div>
        </div>

        {message ? (
          <p role="alert" className="text-xs font-medium text-error">
            {message}
          </p>
        ) : null}
      </div>
    </ModalShell>
  );
}
