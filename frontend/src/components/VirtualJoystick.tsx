import React, { useEffect, useRef, useState } from 'react';

export interface JoystickVector {
  x: number; // -1 (left) .. +1 (right)
  y: number; // -1 (backward) .. +1 (forward / up)
  active: boolean;
}

interface VirtualJoystickProps {
  vectorRef: React.MutableRefObject<JoystickVector>;
  label?: string;
}

const MAX_RADIUS = 40;

export const VirtualJoystick: React.FC<VirtualJoystickProps> = ({ vectorRef, label }) => {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const activePointerId = useRef<number | null>(null);
  const [knob, setKnob] = useState<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });

  const updateFromClientPoint = (clientX: number, clientY: number) => {
    const el = baseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;

    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);

    if (dist > MAX_RADIUS) {
      const ratio = MAX_RADIUS / dist;
      dx *= ratio;
      dy *= ratio;
    }

    const normX = dx / MAX_RADIUS;
    const normY = -dy / MAX_RADIUS; // screen up (-dy) => forward (+1)

    vectorRef.current = { x: normX, y: normY, active: true };
    setKnob({ x: dx, y: dy, active: true });
  };

  const resetStick = () => {
    activePointerId.current = null;
    vectorRef.current = { x: 0, y: 0, active: false };
    setKnob({ x: 0, y: 0, active: false });
  };

  useEffect(() => {
    return () => {
      activePointerId.current = null;
      vectorRef.current = { x: 0, y: 0, active: false };
    };
  }, [vectorRef]);

  return (
    <div
      ref={baseRef}
      className={`virtual-joystick ${knob.active ? 'is-active' : ''}`}
      aria-label={label || '虚拟移动摇杆'}
      onPointerDown={(e) => {
        e.stopPropagation();
        activePointerId.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        updateFromClientPoint(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (activePointerId.current !== e.pointerId) return;
        e.stopPropagation();
        updateFromClientPoint(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        if (activePointerId.current !== e.pointerId) return;
        e.stopPropagation();
        resetStick();
      }}
      onPointerCancel={(e) => {
        if (activePointerId.current !== e.pointerId) return;
        resetStick();
      }}
    >
      <div className="joystick-ring">
        <span className="joy-tick up" />
        <span className="joy-tick down" />
        <span className="joy-tick left" />
        <span className="joy-tick right" />
      </div>
      <div
        className="joystick-puck"
        style={{
          transform: `translate3d(${knob.x}px, ${knob.y}px, 0)`,
        }}
      />
    </div>
  );
};
