import { Crosshair } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { getTranslations } from '../i18n';
import { GameSettings } from '../types/game';

interface MobileControlsProps {
  settings: GameSettings;
  onMoveVector: (vx: number, vy: number) => void;
  onFireHeld: (held: boolean) => void;
}

export function MobileControls({ settings, onMoveVector, onFireHeld }: MobileControlsProps) {
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const [joyKnob, setJoyKnob] = useState({ dx: 0, dy: 0 });
  const [touchMoveOrigin, setTouchMoveOrigin] = useState<{ x: number; y: number } | null>(null);
  const [touchMoveKnob, setTouchMoveKnob] = useState({ dx: 0, dy: 0 });

  const movePointerIdRef = useRef<number | null>(null);
  const joyOriginRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const firePointerIdRef = useRef<number | null>(null);

  const onMoveVectorRef = useRef(onMoveVector);
  onMoveVectorRef.current = onMoveVector;
  const onFireHeldRef = useRef(onFireHeld);
  onFireHeldRef.current = onFireHeld;

  const t = getTranslations(settings.language);
  const layout = settings.mobileLayout;
  const mode = settings.mobileMode;

  useEffect(() => {
    const hasTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    setIsTouchDevice(hasTouch);
  }, []);

  // Reset active pointers cleanly ONLY when mode changes, window blurs, tab hides, or component unmounts
  useEffect(() => {
    const clearInputs = () => {
      movePointerIdRef.current = null;
      firePointerIdRef.current = null;
      setJoyKnob({ dx: 0, dy: 0 });
      setTouchMoveOrigin(null);
      setTouchMoveKnob({ dx: 0, dy: 0 });
      onMoveVectorRef.current(0, 0);
      onFireHeldRef.current(false);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState !== 'visible') {
        clearInputs();
      }
    };

    window.addEventListener('blur', clearInputs);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.removeEventListener('blur', clearInputs);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      clearInputs();
    };
  }, [mode]);

  // Show controls on touch devices, or whenever Custom / Touch-to-Move mode is selected
  const showControls = isTouchDevice || mode === 'touch_to_move' || mode === 'custom';
  if (!showControls) return null;

  // Mode A uses standard fixed Left Joystick + Right Fire defaults; Mode B applies custom offsets/scale/opacity/swap
  const effScale = mode === 'custom' ? layout.scale : 1;
  const effOpacity = mode === 'custom' ? layout.opacity : 0.78;
  const effSwapped = mode === 'custom' ? layout.swapped : false;
  const baseJoyX = mode === 'custom' ? layout.joystickX : 16;
  const baseJoyY = mode === 'custom' ? layout.joystickY : 74;
  const baseFireX = mode === 'custom' ? layout.fireX : 84;
  const baseFireY = mode === 'custom' ? layout.fireY : 74;

  const rawJoyX = effSwapped ? baseFireX : baseJoyX;
  const rawJoyY = effSwapped ? baseFireY : baseJoyY;
  const rawFireX = effSwapped ? baseJoyX : baseFireX;
  const rawFireY = effSwapped ? baseJoyY : baseFireY;

  const joyHalfPad = Math.ceil(58 * effScale);
  const fireHalfPad = Math.ceil(44 * effScale);
  const joyPos = {
    left: `clamp(calc(var(--safe-left) + ${joyHalfPad}px), ${rawJoyX}%, calc(100% - var(--safe-right) - ${joyHalfPad}px))`,
    top: `clamp(calc(var(--safe-top) + ${joyHalfPad}px), ${rawJoyY}%, calc(100% - var(--safe-bottom) - ${joyHalfPad}px))`,
  };
  const firePos = {
    left: `clamp(calc(var(--safe-left) + ${fireHalfPad}px), ${rawFireX}%, calc(100% - var(--safe-right) - ${fireHalfPad}px))`,
    top: `clamp(calc(var(--safe-top) + ${fireHalfPad}px), ${rawFireY}%, calc(100% - var(--safe-bottom) - ${fireHalfPad}px))`,
  };

  const maxRadius = 46 * effScale;

  const handleTouchAreaDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (mode !== 'touch_to_move') return;
    if ((e.target as HTMLElement).closest('button')) return;
    if (movePointerIdRef.current !== null) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    movePointerIdRef.current = e.pointerId;
    joyOriginRef.current = { x: e.clientX, y: e.clientY };
    setTouchMoveOrigin({ x: e.clientX, y: e.clientY });
    setTouchMoveKnob({ dx: 0, dy: 0 });
    onMoveVectorRef.current(0, 0);
  };

  const handleTouchAreaMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (mode !== 'touch_to_move' || movePointerIdRef.current !== e.pointerId) return;
    const rawDx = e.clientX - joyOriginRef.current.x;
    const rawDy = e.clientY - joyOriginRef.current.y;
    const dist = Math.hypot(rawDx, rawDy);
    const maxDrag = 52 / Math.max(0.5, layout.sensitivity);
    const clampedDist = Math.min(dist, maxDrag);
    const angle = Math.atan2(rawDy, rawDx);
    const nx = dist > 4 ? (Math.cos(angle) * clampedDist) / maxDrag : 0;
    const ny = dist > 4 ? (Math.sin(angle) * clampedDist) / maxDrag : 0;
    setTouchMoveKnob({ dx: Math.cos(angle) * Math.min(dist, 36), dy: Math.sin(angle) * Math.min(dist, 36) });
    onMoveVectorRef.current(nx, ny);
  };

  const handleTouchAreaUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (movePointerIdRef.current === e.pointerId) {
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      movePointerIdRef.current = null;
      setTouchMoveOrigin(null);
      setTouchMoveKnob({ dx: 0, dy: 0 });
      onMoveVectorRef.current(0, 0);
    }
  };

  const handleJoystickDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    movePointerIdRef.current = e.pointerId;
    const rect = e.currentTarget.getBoundingClientRect();
    joyOriginRef.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  };

  const handleJoystickMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (movePointerIdRef.current !== e.pointerId) return;
    const dx = e.clientX - joyOriginRef.current.x;
    const dy = e.clientY - joyOriginRef.current.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxRadius);
    const ang = Math.atan2(dy, dx);
    const kx = Math.cos(ang) * clamped;
    const ky = Math.sin(ang) * clamped;
    setJoyKnob({ dx: kx, dy: ky });
    const sens = layout.sensitivity;
    const vx = dist > 4 ? Math.max(-1, Math.min(1, (kx / maxRadius) * sens)) : 0;
    const vy = dist > 4 ? Math.max(-1, Math.min(1, (ky / maxRadius) * sens)) : 0;
    onMoveVectorRef.current(vx, vy);
  };

  const handleJoystickUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (movePointerIdRef.current === e.pointerId) {
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      movePointerIdRef.current = null;
      setJoyKnob({ dx: 0, dy: 0 });
      onMoveVectorRef.current(0, 0);
    }
  };

  return (
    <div
      dir="ltr"
      className="fixed inset-0 z-15 pointer-events-auto"
      onPointerDown={handleTouchAreaDown}
      onPointerMove={handleTouchAreaMove}
      onPointerUp={handleTouchAreaUp}
      onPointerCancel={handleTouchAreaUp}
      style={{ pointerEvents: mode === 'touch_to_move' ? 'auto' : 'none' }}
    >
      {/* Mode C: Subtle transient origin feedback ONLY while dragging */}
      {mode === 'touch_to_move' && touchMoveOrigin && (
        <div
          className="pointer-events-none fixed w-20 h-20 -ml-10 -mt-10 rounded-full border-2 border-cyan-300/45 flex items-center justify-center"
          style={{ left: touchMoveOrigin.x, top: touchMoveOrigin.y }}
        >
          <div
            className="w-8 h-8 rounded-full bg-cyan-400/50 border-2 border-cyan-300/80"
            style={{ transform: `translate(${touchMoveKnob.dx}px, ${touchMoveKnob.dy}px)` }}
          />
        </div>
      )}

      {/* Mode A & B: Virtual Joystick */}
      {mode !== 'touch_to_move' && (
        <div
          onPointerDown={handleJoystickDown}
          onPointerMove={handleJoystickMove}
          onPointerUp={handleJoystickUp}
          onPointerCancel={handleJoystickUp}
          style={{
            left: joyPos.left,
            top: joyPos.top,
            opacity: effOpacity,
            transform: `translate(-50%, -50%) scale(${effScale})`,
          }}
          className="pointer-events-auto fixed w-28 h-28 rounded-full border-2 border-cyan-400/70 bg-[#091326]/65 flex items-center justify-center touch-none shadow-lg"
        >
          <div
            className="w-12 h-12 rounded-full bg-cyan-300/85 border-2 border-slate-950 shadow"
            style={{ transform: `translate(${joyKnob.dx}px, ${joyKnob.dy}px)` }}
          />
        </div>
      )}

      {/* Fire Button (Always present across all 3 mobile modes for simultaneous multi-touch) */}
      <button
        type="button"
        onPointerDown={(e) => {
          e.stopPropagation();
          e.currentTarget.setPointerCapture(e.pointerId);
          firePointerIdRef.current = e.pointerId;
          onFireHeldRef.current(true);
        }}
        onPointerUp={(e) => {
          if (firePointerIdRef.current === e.pointerId) {
            if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
              e.currentTarget.releasePointerCapture(e.pointerId);
            }
            firePointerIdRef.current = null;
            onFireHeldRef.current(false);
          }
        }}
        onPointerCancel={(e) => {
          if (firePointerIdRef.current === e.pointerId) {
            if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
              e.currentTarget.releasePointerCapture(e.pointerId);
            }
            firePointerIdRef.current = null;
            onFireHeldRef.current(false);
          }
        }}
        style={{
          left: firePos.left,
          top: firePos.top,
          opacity: effOpacity,
          transform: `translate(-50%, -50%) scale(${effScale})`,
        }}
        className="pointer-events-auto fixed w-20 h-20 rounded-full border-2 border-slate-950 bg-cyan-400/90 active:bg-emerald-400 text-slate-950 flex flex-col items-center justify-center shadow-[0_4px_0_#083344] touch-none cursor-pointer"
        aria-label={t.hud.fireLabel}
      >
        <Crosshair className="w-6 h-6" />
        <span className="text-[10px] font-bold tracking-wider">{t.hud.fireLabel}</span>
      </button>
    </div>
  );
}
