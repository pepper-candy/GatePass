import { useEffect, useRef, useState } from "react";
import { deriveDemoReference, deriveFromFrame, type FaceCaptureResult } from "../lib/face";
import { CheckIcon, FaceScanIcon, UserIcon } from "../ui/chrome";

export function FaceCapture({
  userId,
  subjectId,
  consent,
  onConsent,
  onCaptured,
  heading = "Live face check",
}: {
  userId: string;
  subjectId: string;
  consent: boolean;
  onConsent: (value: boolean) => void;
  onCaptured: (result: FaceCaptureResult) => void;
  heading?: string;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraBlocked, setCameraBlocked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!consent) return;
    let cancelled = false;
    setCameraBlocked(false);
    setCameraReady(false);
    navigator.mediaDevices
      ?.getUserMedia({ video: { facingMode: "user" }, audio: false })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
        setCameraReady(true);
      })
      .catch(() => {
        if (!cancelled) setCameraBlocked(true);
      });
    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    };
  }, [consent]);

  async function captureCamera() {
    if (!videoRef.current) return;
    setBusy(true);
    setError("");
    try {
      const derivedReference = await deriveFromFrame(videoRef.current);
      onCaptured({ kind: "camera", derivedReference });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not capture a frame");
    } finally {
      setBusy(false);
    }
  }

  async function captureDemo() {
    setBusy(true);
    setError("");
    try {
      const derivedReference = await deriveDemoReference(userId, subjectId);
      onCaptured({ kind: "demo", derivedReference });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Demo capture failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mt-2.5 rounded-[3px_3px_16px_3px] bg-[#07182e] p-3.5 text-white">
      <strong className="block font-['Space_Grotesk'] text-[13px] leading-tight">{heading}</strong>
      <p className="mt-1 text-[7.5px] leading-[1.4] text-[#a9bcc0]">
        Prototype only: a derived reference is stored, not production biometrics. No HKID.
      </p>

      <label className="register-consent register-consent--on-navy mt-3">
        <input type="checkbox" checked={consent} onChange={(event) => onConsent(event.target.checked)} />
        <span className="register-consent-box">{consent && <CheckIcon />}</span>
        <span>
          I consent to a venue-side face check for this ticket. Camera starts only after this box is
          checked.
        </span>
      </label>

      {!consent && (
        <p className="mt-2 text-[7.5px] text-[#9eb0bd]">Tick consent before the camera starts.</p>
      )}

      {consent && (
        <>
          <div className="camera-ring mt-3" aria-label="Live front camera viewfinder">
            <div className="camera-view">
              <span className="camera-live">
                <i /> {cameraReady ? "LIVE" : cameraBlocked ? "BLOCKED" : "WAIT"}
              </span>
              {cameraReady ? (
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="absolute inset-0 h-full w-full object-cover"
                />
              ) : (
                <UserIcon />
              )}
              <span className="face-guide" />
            </div>
          </div>

          {cameraBlocked && (
            <p className="mt-2 text-[7.5px] leading-[1.4] text-[#ffd36b]">
              Camera is blocked in this browser. Use the labelled demo capture to finish the flow.
            </p>
          )}

          {error && <p className="mt-2 text-[7.5px] text-[#ffb3c7]">{error}</p>}

          <div className="mt-3 grid grid-cols-2 gap-1.5">
            <button
              type="button"
              disabled={!cameraReady || busy}
              onClick={captureCamera}
              className="rounded-[3px] bg-[#4df5bf] py-2 text-[8px] font-bold text-[#07182e] disabled:bg-[#173552] disabled:text-[#a9bcc0]"
            >
              <FaceScanIcon className="mr-1 inline h-3.5 w-3.5 align-[-3px]" />
              {busy ? "Capturing…" : "Capture frame"}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={captureDemo}
              className="rounded-[3px] border border-[#4df5bf]/40 py-2 text-[8px] font-bold text-[#4df5bf]"
            >
              Demo capture
            </button>
          </div>
          <p className="mt-1.5 text-center text-[7px] text-[#7f93a0]">
            Demo capture is for testers when the camera is unavailable. It is clearly labelled and is
            not a real biometric.
          </p>
        </>
      )}
    </section>
  );
}
