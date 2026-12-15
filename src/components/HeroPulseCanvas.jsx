import gsap from "gsap";
import { useEffect, useRef } from "react";

const WAVE_LAYERS = [
  {
    fill: "rgba(20, 184, 166, 0.14)",
    stroke: "rgba(15, 118, 110, 0.24)",
    lineWidth: 1.4,
    amplitude: 16,
    frequency: 0.014,
    speed: 0.85,
    phase: 0,
    yRatio: 0.54,
  },
  {
    fill: "rgba(15, 118, 110, 0.12)",
    stroke: "rgba(15, 118, 110, 0.28)",
    lineWidth: 1.6,
    amplitude: 12,
    frequency: 0.018,
    speed: 1.18,
    phase: 1.6,
    yRatio: 0.5,
  },
  {
    fill: "rgba(20, 184, 166, 0.16)",
    stroke: "rgba(20, 184, 166, 0.28)",
    lineWidth: 1.3,
    amplitude: 19,
    frequency: 0.011,
    speed: 0.65,
    phase: 3.1,
    yRatio: 0.58,
  },
  {
    fill: "rgba(15, 118, 110, 0.14)",
    stroke: "rgba(15, 118, 110, 0.22)",
    lineWidth: 1.2,
    amplitude: 9,
    frequency: 0.024,
    speed: 1.45,
    phase: 4.5,
    yRatio: 0.47,
  },
];

function drawClinicalFrame(ctx, width, height, elapsedSeconds, pointer) {
  ctx.clearRect(0, 0, width, height);

  // Subtle light-mode backdrop fill
  const bgGradient = ctx.createLinearGradient(0, 0, width, height);
  bgGradient.addColorStop(0, "#ffffff");
  bgGradient.addColorStop(1, "#f8fafc");
  ctx.fillStyle = bgGradient;
  ctx.fillRect(0, 0, width, height);

  // Crisp subtle #e2e8f0 clinical grid
  const gridGap = 24;
  ctx.strokeStyle = "#e2e8f0";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0.5; x < width; x += gridGap) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
  }
  for (let y = 0.5; y < height; y += gridGap) {
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
  }
  ctx.stroke();

  const pointerAmpBoost = 1 + Math.abs(pointer.x) * 0.35 + (pointer.active ? 0.15 : 0);
  const pointerVerticalShift = pointer.y * 10;
  const step = Math.max(4, Math.round(width / 80));

  for (const wave of WAVE_LAYERS) {
    const baseY = height * wave.yRatio + pointerVerticalShift;
    const amp = wave.amplitude * pointerAmpBoost;
    const phaseShift = elapsedSeconds * wave.speed + wave.phase + pointer.x * 1.1;

    // Upper organic pulse curve
    ctx.beginPath();
    for (let x = 0; x <= width; x += step) {
      const envelope = 0.72 + 0.28 * Math.sin((x / Math.max(width, 1)) * Math.PI);
      const y =
        baseY +
        Math.sin(x * wave.frequency + phaseShift) * amp * envelope +
        Math.cos(x * wave.frequency * 0.55 - phaseShift * 0.7) * (amp * 0.35);
      if (x === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    }

    // Stroke clean crest line
    ctx.strokeStyle = wave.stroke;
    ctx.lineWidth = wave.lineWidth;
    ctx.stroke();

    // Soft wave ribbon down to card base
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fillStyle = wave.fill;
    ctx.fill();
  }
}

export default function HeroPulseCanvas() {
  const stageRef = useRef(null);
  const canvasRef = useRef(null);

  useEffect(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!stage || !canvas) return undefined;

    const ctx2d = canvas.getContext("2d");
    if (!ctx2d) return undefined;

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let width = 0;
    let height = 0;
    let rafId = 0;
    const pointer = { x: 0, y: 0, targetX: 0, targetY: 0, active: false };

    function resizeCanvas() {
      const rect = stage.getBoundingClientRect();
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);

      if (reducedMotion) {
        drawClinicalFrame(ctx2d, width, height, 0, pointer);
      }
    }

    resizeCanvas();

    let resizeObserver = null;
    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(resizeCanvas);
      resizeObserver.observe(stage);
    } else {
      window.addEventListener("resize", resizeCanvas);
    }

    if (reducedMotion) {
      drawClinicalFrame(ctx2d, width, height, 0, pointer);
      return () => {
        if (resizeObserver) {
          resizeObserver.disconnect();
        } else {
          window.removeEventListener("resize", resizeCanvas);
        }
      };
    }

    function handlePointerMove(e) {
      const rect = stage.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      pointer.targetX = Math.max(-1, Math.min(1, nx));
      pointer.targetY = Math.max(-1, Math.min(1, ny));
      pointer.active = true;
    }

    function handlePointerLeave() {
      pointer.targetX = 0;
      pointer.targetY = 0;
      pointer.active = false;
    }

    stage.addEventListener("pointermove", handlePointerMove);
    stage.addEventListener("pointerleave", handlePointerLeave);

    let emblemTween = null;
    let auraTween = null;
    const gsapCtx = gsap.context(() => {
      emblemTween = gsap.to(".js-emblem-core", {
        scale: 1.04,
        duration: 2.2,
        repeat: -1,
        yoyo: true,
        ease: "sine.inOut",
        transformOrigin: "center center",
      });
      auraTween = gsap.to(".js-emblem-aura", {
        scale: 1.12,
        opacity: 0.48,
        duration: 2.2,
        repeat: -1,
        yoyo: true,
        ease: "sine.inOut",
        transformOrigin: "center center",
      });
    }, stageRef);

    const startTime = performance.now();

    function renderLoop(now) {
      if (document.hidden) {
        rafId = 0;
        return;
      }
      pointer.x += (pointer.targetX - pointer.x) * 0.08;
      pointer.y += (pointer.targetY - pointer.y) * 0.08;
      const elapsedSeconds = (now - startTime) * 0.001;
      drawClinicalFrame(ctx2d, width, height, elapsedSeconds, pointer);
      rafId = window.requestAnimationFrame(renderLoop);
    }

    function handleVisibilityChange() {
      if (document.hidden) {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
        emblemTween?.pause();
        auraTween?.pause();
      } else {
        emblemTween?.resume();
        auraTween?.resume();
        if (!rafId) {
          rafId = window.requestAnimationFrame(renderLoop);
        }
      }
    }

    document.addEventListener("visibilitychange", handleVisibilityChange);
    if (!document.hidden) {
      rafId = window.requestAnimationFrame(renderLoop);
    }

    return () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
      }
      if (resizeObserver) {
        resizeObserver.disconnect();
      } else {
        window.removeEventListener("resize", resizeCanvas);
      }
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      stage.removeEventListener("pointermove", handlePointerMove);
      stage.removeEventListener("pointerleave", handlePointerLeave);
      gsapCtx.revert();
    };
  }, []);

  return (
    <div ref={stageRef} className="hero-pulse-stage" aria-hidden="true">
      <canvas ref={canvasRef} className="hero-pulse-canvas" />

      <div className="hero-pulse-emblem-wrap">
        <div className="hero-pulse-aura js-emblem-aura" />
        <div className="hero-pulse-emblem js-emblem-core">
          <svg viewBox="0 0 64 64" width="52" height="52" fill="none">
            <rect
              x="12"
              y="12"
              width="40"
              height="40"
              rx="12"
              transform="rotate(45 32 32)"
              fill="#ffffff"
              stroke="#0f766e"
              strokeWidth="2.2"
            />
            <rect
              x="17"
              y="17"
              width="30"
              height="30"
              rx="9"
              transform="rotate(45 32 32)"
              fill="#f0fdfa"
              stroke="#14b8a6"
              strokeWidth="1.4"
            />
            <path
              d="M32 22v20M22 32h20"
              stroke="#0f766e"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
          </svg>
        </div>
      </div>

      <span className="hero-pulse-caption">Clinical Pulse Telemetry</span>
    </div>
  );
}
