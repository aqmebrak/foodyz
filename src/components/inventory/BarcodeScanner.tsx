"use client";

import { Camera, Loader2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { decodeBarcode } from "@/lib/scan-barcode";

const SCAN_EVERY_MS = 150;
const MAX_WIDTH = 1280;

interface BarcodeScannerProps {
  onDetected: (barcode: string) => void;
}

type CameraState = "starting" | "on" | "blocked" | "failed";

/** Live camera scanning, with a "take a photo" fallback when the camera can't be opened. */
export function BarcodeScanner({ onDetected }: BarcodeScannerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const onDetectedRef = useRef(onDetected);
  const [camera, setCamera] = useState<CameraState>("starting");
  const [photo, setPhoto] = useState<"idle" | "reading" | "none" | "error">("idle");

  useEffect(() => {
    onDetectedRef.current = onDetected;
  }, [onDetected]);

  useEffect(() => {
    let stopped = false;
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    let previous: string | null = null;

    async function tick() {
      const video = videoRef.current;
      if (stopped) return;
      if (video && ctx && video.readyState >= video.HAVE_CURRENT_DATA && video.videoWidth) {
        const scale = Math.min(1, MAX_WIDTH / video.videoWidth);
        canvas.width = Math.round(video.videoWidth * scale);
        canvas.height = Math.round(video.videoHeight * scale);
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        try {
          const code = await decodeBarcode(ctx.getImageData(0, 0, canvas.width, canvas.height));
          if (stopped) return;
          // Two identical reads in a row: a blurry frame can pass the check digit by luck.
          if (code && code === previous) {
            navigator.vibrate?.(60);
            onDetectedRef.current(code);
            return;
          }
          previous = code;
        } catch {
          if (!stopped) setCamera("failed");
          return;
        }
      }
      timer = setTimeout(() => void tick(), SCAN_EVERY_MS);
    }

    async function start() {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error("no camera API");
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } },
        });
        const video = videoRef.current;
        if (stopped || !video) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        video.srcObject = stream;
        await video.play();
        if (stopped) return;
        setCamera("on");
        void tick();
      } catch (e) {
        if (stopped) return;
        setCamera(e instanceof DOMException && e.name === "NotAllowedError" ? "blocked" : "failed");
      }
    }
    void start();

    return () => {
      stopped = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  async function readPhoto(file: File) {
    setPhoto("reading");
    try {
      const code = await decodeBarcode(file);
      if (code) onDetected(code);
      else setPhoto("none");
    } catch {
      setPhoto("error");
    }
  }

  const cameraUsable = camera === "starting" || camera === "on";

  return (
    <div>
      {cameraUsable ? (
        <div className="relative aspect-[4/3] max-h-[45dvh] w-full overflow-hidden rounded-2xl bg-ink">
          <video ref={videoRef} muted playsInline aria-label="Camera view" className="size-full object-cover" />
          <div aria-hidden="true" className="absolute inset-x-8 top-1/2 h-24 -translate-y-1/2 rounded-xl border-2 border-on-basil/80" />
          <p role="status" className="absolute inset-x-0 bottom-3 text-center text-sm font-medium text-on-basil">
            {camera === "starting" ? "Starting camera…" : "Point at the barcode"}
          </p>
        </div>
      ) : (
        <p role="status" className="rounded-2xl border border-steam bg-card p-4 text-base text-ink/80">
          {camera === "blocked"
            ? "Camera access is blocked. Allow it in your browser settings, take a photo, or type the digits."
            : "The camera isn't available here. Take a photo of the barcode or type the digits."}
        </p>
      )}

      <label className="mt-3 flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-control bg-card text-base font-medium text-ink focus-within:ring-2 focus-within:ring-basil">
        {photo === "reading" ? <Loader2 className="size-5 animate-spin" /> : <Camera className="size-5" />}
        {photo === "reading" ? "Reading photo…" : "Use a photo of the barcode"}
        <input
          type="file"
          accept="image/*"
          className="sr-only"
          disabled={photo === "reading"}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void readPhoto(file);
          }}
        />
      </label>
      {photo === "none" && (
        <p role="alert" className="mt-2 text-sm text-paprika">
          No barcode found in this photo. Get closer, or type the digits.
        </p>
      )}
      {photo === "error" && (
        <p role="alert" className="mt-2 text-sm text-paprika">
          The scanner could not load. Check your connection, or type the digits.
        </p>
      )}
    </div>
  );
}
