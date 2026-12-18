import React, { useEffect, useRef, useState } from 'react';
import * as T from 'three';
import { Rotate3D } from 'lucide-react';
import { buildTravelerRig, disposeTravelerRig } from '../engine/AvatarBuilder';
import { hasPortrait } from '../engine/Portrait';
import type { AvatarConfig } from '../types';

function createStudio(host: HTMLDivElement, status: (message: string) => void) {
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  host.appendChild(renderer.domElement);
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(27, 1, 0.04, 10);
  const key = new T.DirectionalLight('#fff2e3', 2.48);
  key.position.set(4, 3.7, 4.6);
  const rim = new T.DirectionalLight('#c6e1ff', 3.35);
  rim.position.set(-3, 2.4, -2.7);
  scene.add(key, rim, new T.HemisphereLight('#fff8f2', '#d7e4ff', 1.29));
  let current: ReturnType<typeof buildTravelerRig> | undefined;
  let pending: typeof current;
  let frame = 0;
  let yaw = -0.06;
  let close = true;
  // No second continuous game loop. Draw on a change to the outfit, view or size.
  function draw() {
    if (!current || !host.clientHeight || !host.clientWidth) return;
    const female = current.bodyModel === 'female';
    const y = close ? (female ? 1.69 : 1.63) : 0.94;
    const distance = close ? 1.14 : 4.57;
    camera.aspect = host.clientWidth / host.clientHeight;
    camera.position.set(0, y, Math.max(distance, (close ? 0.74 : 1.74) / camera.aspect));
    camera.updateProjectionMatrix();
    current.root.rotation.y = yaw;
    renderer.render(scene, camera);
  }
  const observer = new ResizeObserver(() => {
    renderer.setSize(host.clientWidth, host.clientHeight);
    draw();
  });
  observer.observe(host);
  function discardPending() {
    cancelAnimationFrame(frame);
    if (pending) disposeTravelerRig(pending);
    pending = undefined;
  }
  return {
    show(config: AvatarConfig, onReady: (avatar: AvatarConfig) => void) {
      if (current?.bodyModel !== config.bodyModel || !hasPortrait(config)) status('正在加载模型…');
      discardPending();
      const next = (pending = buildTravelerRig(config));
      const renderReady = () => {
        if (next.failed) {
          status('模型加载失败，请重新选择体型');
          return;
        }
        if (!next.ready) {
          frame = requestAnimationFrame(renderReady);
          return;
        }
        if (!hasPortrait(config)) {
          status('面孔加载失败，请重新选择面孔');
          return;
        }
        next.mixer?.setTime(next.bodyModel === 'female' ? 0.63 : 1.55);
        scene.add(next.root);
        const old = current;
        old?.root.removeFromParent();
        current = next;
        pending = undefined;
        status('');
        draw();
        if (old) disposeTravelerRig(old);
        onReady(config);
      };
      frame = requestAnimationFrame(renderReady);
    },
    setClose(value: boolean) {
      close = value;
      draw();
    },
    rotate(delta: number) {
      yaw += delta;
      draw();
    },
    dispose() {
      observer.disconnect();
      discardPending();
      if (current) disposeTravelerRig(current);
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
  };
}

export default function TravelerPreview({
  avatar,
  close,
  onZoom,
  onReady,
}: {
  avatar: AvatarConfig;
  close: boolean;
  onZoom: (value: boolean) => void;
  onReady: (avatar: AvatarConfig) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const studio = useRef<ReturnType<typeof createStudio>>();
  const drag = useRef<number>();
  const [message, status] = useState('');
  useEffect(() => {
    try {
      studio.current = createStudio(host.current!, status);
    } catch {
      status('当前设备无法打开 3D 预览');
    }
    return () => {
      studio.current?.dispose();
      studio.current = undefined;
    };
  }, []);
  useEffect(() => {
    studio.current?.show(avatar, onReady);
  }, [avatar, onReady]);
  useEffect(() => {
    studio.current?.setClose(close);
  }, [close]);
  return (
    <section className="fitting">
      <div
        ref={host}
        className="fitting-canvas"
        role="img"
        aria-label="旅人三维试衣预览"
        onPointerDown={(e) => {
          drag.current = e.clientX;
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onLostPointerCapture={() => {
          drag.current = undefined;
        }}
        onPointerMove={(e) => {
          if (drag.current !== undefined) {
            studio.current?.rotate((e.clientX - drag.current) * 0.016);
            drag.current = e.clientX;
          }
        }}
      />
      {message && <span role="status">{message}</span>}
      <div className="fitting-view">
        <button aria-pressed={close} onClick={() => onZoom(true)}>
          近景
        </button>
        <button aria-pressed={!close} onClick={() => onZoom(false)}>
          全身
        </button>
      </div>
      <button className="fitting-turn" onClick={() => studio.current?.rotate(Math.PI / 2)}>
        <Rotate3D size={16} /> 拖动旋转
      </button>
    </section>
  );
}
