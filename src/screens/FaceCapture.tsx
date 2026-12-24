import { useEffect, useRef, useState } from "react";
import * as api from "../lib/api";
import { demoEmbedding, hashEmbedding, type FaceCaptureResult, type ReviewStills } from "../lib/face";
import { embedFace } from "../lib/faceEmbed";
import {
  bothEyesBlinking,
  detectFaces,
  faceBox,
  faceCount,
  faceInsideGuide,
  flashShiftedToward,
  loadFaceLandmarker,
  meanRgb,
  videoHasFrame,
  shuffledRgb,
  yawDegrees,
} from "../lib/faceLiveness";
import { CheckIcon, FaceScanIcon, UserIcon } from "../ui/chrome";

type Step = "look" | "blink" | "turn" | "return" | "flash" | "done";

const FLASH_MS = 420;

export function FaceCapture({
  userId,
  subjectId,
  isDemo = false,
  purpose = "check",
  ticketId,
  eventId,
  kioskToken,
  consent,
  onConsent,
  onCaptured,
  heading = "Live face check",
}: {
  userId: string;
  subjectId: string;
  isDemo?: boolean;
  purpose?: string;
  ticketId?: string;
  eventId?: string;
  kioskToken?: string;
  consent: boolean;
  onConsent: (value: boolean) => void;
  onCaptured: (result: FaceCaptureResult) => void;
  heading?: string;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [streamOn, setStreamOn] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraBlocked, setCameraBlocked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");
  const [reviewNotice, setReviewNotice] = useState("");
  const [step, setStep] = useState<Step>("look");
  const [flashColor, setFlashColor] = useState<"r" | "g" | "b" | null>(null);
  const [prompt, setPrompt] = useState("Look at the phone.");
  const uploadGen = useRef(0);

  useEffect(() => {
    if (!consent) return;
    let cancelled = false;
    setCameraBlocked(false);
    setCameraReady(false);
    setStreamOn(false);
    navigator.mediaDevices
      ?.getUserMedia({ video: { facingMode: "user", width: 640, height: 480 }, audio: false })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        setStreamOn(true);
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

  useEffect(() => {
    const video = videoRef.current;
    const stream = streamRef.current;
    if (!consent || !video || !stream) return;
    video.srcObject = stream;
    const markReady = () => setCameraReady(true);
    video.addEventListener("loadeddata", markReady);
    video.addEventListener("playing", markReady);
    void video.play().then(markReady).catch(() => undefined);
    const fallback = window.setTimeout(markReady, 600);
    return () => {
      video.removeEventListener("loadeddata", markReady);
      video.removeEventListener("playing", markReady);
      window.clearTimeout(fallback);
    };
  }, [consent, streamOn]);

  function snapJpeg(overlay?: string) {
    const video = videoRef.current;
    if (!video) return null;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth || 320;
    canvas.height = video.videoHeight || 240;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    if (overlay) {
      ctx.fillStyle = overlay;
      ctx.globalAlpha = 0.35;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.globalAlpha = 1;
    }
    return new Promise<Blob | null>((resolve) => {
      canvas.toBlob((blob) => resolve(blob), "image/jpeg", 0.62);
    });
  }

  async function uploadFailStills(kind: FaceCaptureResult["kind"], stills: ReviewStills) {
    const gen = ++uploadGen.current;
    try {
      await api.saveReviewStills({
        ticketId,
        eventId,
        captureKind: kind,
        outcome: "fail",
        purpose,
        kioskToken,
        stills,
      });
    } catch (caught) {
      if (gen !== uploadGen.current) return;
      setReviewNotice(api.reviewSaveError(caught));
    }
  }

  async function finishFail(message: string, stills: ReviewStills) {
    setError(message);
    setRunning(false);
    setBusy(false);
    setFlashColor(null);
    const resultBlob = stills.result ?? (await snapJpeg());
    void uploadFailStills("camera", { ...stills, result: resultBlob });
  }

  async function runCheck() {
    if (!videoRef.current) return;
    setBusy(true);
    setRunning(true);
    setError("");
    setReviewNotice("");
    uploadGen.current += 1;
    setStep("look");
    setPrompt("Look at the phone.");
    try {
      await loadFaceLandmarker();
      const frameWait = Date.now();
      while (!videoHasFrame(videoRef.current) && Date.now() - frameWait < 2500) {
        await wait(80);
      }
      if (!videoHasFrame(videoRef.current)) {
        throw new Error("The camera is on, but no frame was ready. Try Start face check again.");
      }
      const startStill = await snapJpeg();
      let blinked = false;
      let turned = false;
      let returned = false;
      const turnStarted = Date.now();
      while (Date.now() - turnStarted < 12000) {
        if (!videoHasFrame(videoRef.current)) {
          await wait(80);
          continue;
        }
        const result = detectFaces(videoRef.current);
        const count = faceCount(result);
        if (count !== 1 || !faceInsideGuide(result)) {
          setPrompt("Keep one face inside the oval.");
          await wait(80);
          continue;
        }
        if (!blinked) {
          setStep("blink");
          setPrompt("Look at the phone.");
          if (bothEyesBlinking(result)) blinked = true;
        } else if (!turned) {
          setStep("turn");
          setPrompt("Look at the phone.");
          if (Math.abs(yawDegrees(result)) > 12) turned = true;
        } else if (!returned) {
          setStep("return");
          setPrompt("Look at the phone.");
          if (Math.abs(yawDegrees(result)) < 8) returned = true;
        } else {
          break;
        }
        await wait(80);
      }
      if (!blinked || !turned || !returned) {
        await finishFail("Live check did not finish. Try again looking at the phone.", {
          start: startStill,
          flash: null,
          result: await snapJpeg(),
        });
        return;
      }

      const sequence = shuffledRgb();
      let flashStill: Blob | null = null;
      setStep("flash");
      for (const color of sequence) {
        setFlashColor(null);
        await wait(80);
        const before = detectFaces(videoRef.current!);
        const baselineBox = faceBox(
          before,
          videoRef.current!.videoWidth || 320,
          videoRef.current!.videoHeight || 240,
        );
        if (!baselineBox) {
          await finishFail("Keep your face in the oval during the colour flash.", {
            start: startStill,
            flash: flashStill,
            result: await snapJpeg(),
          });
          return;
        }
        const baseline = meanRgb(sampleBox(videoRef.current!, baselineBox));
        setFlashColor(color);
        await wait(FLASH_MS);
        const during = detectFaces(videoRef.current!);
        const flashedBox = faceBox(
          during,
          videoRef.current!.videoWidth || 320,
          videoRef.current!.videoHeight || 240,
        );
        if (!flashedBox) {
          await finishFail("Keep your face in the oval during the colour flash.", {
            start: startStill,
            flash: flashStill,
            result: await snapJpeg(cssFlash(color)),
          });
          return;
        }
        const flashed = meanRgb(sampleBox(videoRef.current!, flashedBox));
        if (!flashShiftedToward(baseline, flashed, color)) {
          await finishFail("The colour flash did not match. A held-up photo usually fails this step.", {
            start: startStill,
            flash: flashStill,
            result: await snapJpeg(cssFlash(color)),
          });
          return;
        }
        if (color === sequence[1]) flashStill = await snapJpeg(cssFlash(color));
      }
      setFlashColor(null);

      const detected = detectFaces(videoRef.current);
      if (faceCount(detected) !== 1) {
        await finishFail("Exactly one face is required.", {
          start: startStill,
          flash: flashStill,
          result: await snapJpeg(),
        });
        return;
      }
      const box = faceBox(detected, videoRef.current.videoWidth || 320, videoRef.current.videoHeight || 240);
      if (!box) throw new Error("Could not crop the face");
      const embedding = await embedFace(videoRef.current, box, detected.faceLandmarks?.[0]);
      const derivedReference = await hashEmbedding(embedding);
      const resultStill = await snapJpeg();
      setStep("done");
      setPrompt("Pass");
      onCaptured({
        kind: "camera",
        derivedReference,
        embedding,
        outcome: "pass",
        stills: { start: startStill, flash: flashStill, result: resultStill },
      });
    } catch (caught) {
      const raw = caught instanceof Error ? caught.message : "Face check failed";
      setError(
        /ROI|CalculatorGraph|RET_CHECK|ImageToTensor/i.test(raw)
          ? "The camera frame was empty. Keep the camera on and tap Start face check again."
          : raw,
      );
    } finally {
      setRunning(false);
      setBusy(false);
      setFlashColor(null);
    }
  }

  async function captureDemo() {
    setBusy(true);
    setError("");
    try {
      const embedding = await demoEmbedding(userId, subjectId);
      const derivedReference = await hashEmbedding(embedding);
      onCaptured({ kind: "demo", derivedReference, embedding, outcome: "pass" });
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
        Prototype only — not payment-grade face verification. A few review images may be kept for
        admin review. No HKID. Landmarks are a guide; the signature is an SFace embedding.
      </p>

      <label className="register-consent register-consent--on-navy mt-3">
        <input type="checkbox" checked={consent} onChange={(event) => onConsent(event.target.checked)} />
        <span className="register-consent-box">{consent && <CheckIcon />}</span>
        <span>
          I consent to a venue-side face check for this ticket. Camera starts only after this box is
          checked. A few review images may be kept for admin review.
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
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className={`absolute inset-0 h-full w-full object-cover ${cameraReady ? "" : "opacity-0"}`}
              />
              {!cameraReady && <UserIcon />}
              {flashColor && (
                <span
                  className="face-flash"
                  style={{
                    background:
                      flashColor === "r" ? "#ff2d2d" : flashColor === "g" ? "#22c55e" : "#2563eb",
                  }}
                />
              )}
              <span className="face-guide" />
            </div>
          </div>

          {running && <p className="face-step">{prompt}</p>}

          {cameraBlocked && isDemo && (
            <p className="mt-2 text-[7.5px] leading-[1.4] text-[#ffd36b]">
              Camera is blocked. Shared demo may use labelled Demo capture. It is not a real face
              check.
            </p>
          )}
          {cameraBlocked && !isDemo && (
            <p className="mt-2 text-[7.5px] leading-[1.4] text-[#ffd36b]">
              A camera is required for the face check.
            </p>
          )}

          {error && <p className="mt-2 text-[7.5px] text-[#ffb3c7]">{error}</p>}
          {reviewNotice && <p className="mt-2 text-[7.5px] text-[#ffd36b]">{reviewNotice}</p>}

          <div className={`mt-3 grid gap-1.5 ${isDemo ? "grid-cols-2" : "grid-cols-1"}`}>
            <button
              type="button"
              disabled={(!streamOn && !cameraReady) || busy || cameraBlocked}
              onClick={() => void runCheck()}
              className="rounded-[3px] bg-[#4df5bf] py-2 text-[8px] font-bold text-[#07182e] disabled:bg-[#173552] disabled:text-[#a9bcc0]"
            >
              <FaceScanIcon className="mr-1 inline h-3.5 w-3.5 align-[-3px]" />
              {busy ? "Checking…" : "Start face check"}
            </button>
            {isDemo && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void captureDemo()}
                className="rounded-[3px] border border-[#4df5bf]/40 py-2 text-[8px] font-bold text-[#4df5bf]"
              >
                Demo capture
              </button>
            )}
          </div>
          {isDemo && (
            <p className="mt-1.5 text-center text-[7px] text-[#7f93a0]">
              Demo capture is labelled and is not a real face check. It is only for the shared demo.
            </p>
          )}
        </>
      )}
    </section>
  );
}

function wait(ms: number) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function cssFlash(color: "r" | "g" | "b") {
  return color === "r" ? "rgba(255,45,45,0.45)" : color === "g" ? "rgba(34,197,94,0.45)" : "rgba(37,99,235,0.45)";
}

function sampleBox(video: HTMLVideoElement, box: { x: number; y: number; w: number; h: number }) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(16, Math.floor(box.w));
  canvas.height = Math.max(16, Math.floor(box.h));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not sample the face");
  ctx.drawImage(video, box.x, box.y, box.w, box.h, 0, 0, canvas.width, canvas.height);
  return ctx.getImageData(0, 0, canvas.width, canvas.height);
}
