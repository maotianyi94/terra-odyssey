import React, { useEffect, useRef, useState } from 'react';
import * as T from 'three';
import { Rotate3D } from 'lucide-react';
import { buildTravelerRig, disposeTravelerRig, updateRigFaceSculpt } from '../engine/AvatarBuilder';
import type { AvatarConfig } from '../types';

export type PreviewZoomMode = 'face' | 'close' | 'full';

function nonSculptSignature(c: AvatarConfig): string {
  return JSON.stringify([
    c.bodyModel ?? 'female',
    c.skinColor,
    c.hairCut ?? 'original',
    c.hairColor,
    c.hairStyle,
    c.hatColor,
    c.eyewear ?? 'none',
    c.topStyle ?? 'plain',
    c.bottomStyle ?? '',
    c.shoeStyle ?? 'classic',
    c.trouserFit ?? 'straight',
    c.primaryColor,
    c.accentColor,
    c.trouserColor ?? '',
    c.shoeColor ?? '',
    c.outfitStyle,
    c.accessory,
  ]);
}

function createStudio(host: HTMLDivElement, status: (message: string) => void) {
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  host.appendChild(renderer.domElement);
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(27, 1, 0.04, 10);
  const key = new T.DirectionalLight('#fff4e8', 1.68);
  key.position.set(4, 3.7, 4.6);
  const rim = new T.DirectionalLight('#c6e1ff', 1.95);
  rim.position.set(-3, 2.4, -2.7);
  scene.add(key, rim, new T.HemisphereLight('#fff8f2', '#d7e4ff', 1.08));
  let current: ReturnType<typeof buildTravelerRig> | undefined;
  let currentSig = '';
  let pending: typeof current;
  let frame = 0;
  let yaw = -0.04;
  let zoomMode: PreviewZoomMode = 'face';

  function draw() {
    if (!current || !host.clientHeight || !host.clientWidth) return;
    const female = current.bodyModel === 'female';
    const isFace = zoomMode === 'face';
    const isClose = zoomMode === 'close';
    const y = isFace
      ? female
        ? 1.56
        : 1.715
      : isClose
        ? female
          ? 1.49
          : 1.685
        : 0.90;
    const distance = isFace
      ? female
        ? 0.96
        : 0.88
      : isClose
        ? female
          ? 1.36
          : 1.36
        : 4.15;
    const minAspectDist = isFace ? 0.46 : isClose ? 0.74 : 1.72;
    camera.aspect = host.clientWidth / host.clientHeight;
    camera.position.set(0, y, Math.max(distance, minAspectDist / camera.aspect));
    camera.lookAt(0, isFace ? y - 0.015 : isClose ? y - 0.025 : 0.92, 0);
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
      const nextSig = nonSculptSignature(config);
      // Fast 120 FPS in-place facial sculpting update when only face sliders / faceShape / expression changed!
      if (current && current.ready && !pending && nextSig === currentSig) {
        updateRigFaceSculpt(current, config);
        draw();
        onReady(config);
        return;
      }

      if (current?.bodyModel !== (config.bodyModel === 'male' ? 'male' : 'female')) {
        status('正在加载模型…');
      }
      discardPending();
      const next = (pending = buildTravelerRig(config));
      const renderReady = () => {
        if (next.failed) {
          status('模型加载失败，请重试');
          return;
        }
        if (!next.ready) {
          frame = requestAnimationFrame(renderReady);
          return;
        }
        next.mixer?.setTime(next.bodyModel === 'female' ? 0.63 : 1.55);
        scene.add(next.root);
        const old = current;
        old?.root.removeFromParent();
        current = next;
        currentSig = nextSig;
        pending = undefined;
        status('');
        draw();
        if (old) disposeTravelerRig(old);
        onReady(config);
      };
      frame = requestAnimationFrame(renderReady);
    },
    setZoomMode(value: PreviewZoomMode) {
      zoomMode = value;
      draw();
    },
    rotate(delta: number) {
      yaw += delta;
      draw();
    },
    resetYaw() {
      yaw = -0.04;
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
  zoomMode,
  onZoomMode,
  onReady,
}: {
  avatar: AvatarConfig;
  zoomMode: PreviewZoomMode;
  onZoomMode: (value: PreviewZoomMode) => void;
  onReady: (avatar: AvatarConfig) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const studio = useRef<ReturnType<typeof createStudio>>();
  const drag = useRef<number>();
  const [message, status] = useState('');
  useEffect(() => {
    try {
      studio.current = createStudio(host.current!, status);
      if (host.current) {
        (host.current as HTMLDivElement & { __studio?: ReturnType<typeof createStudio> }).__studio = studio.current;
      }
    } catch {
      status('当前设备无法打开 3D 预览');
    }
    return () => {
      if (host.current) {
        delete (host.current as HTMLDivElement & { __studio?: ReturnType<typeof createStudio> }).__studio;
      }
      studio.current?.dispose();
      studio.current = undefined;
    };
  }, []);
  useEffect(() => {
    studio.current?.show(avatar, onReady);
  }, [avatar, onReady]);
  useEffect(() => {
    studio.current?.setZoomMode(zoomMode);
  }, [zoomMode]);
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
        <button aria-pressed={zoomMode === 'face'} onClick={() => onZoomMode('face')}>
          特写
        </button>
        <button aria-pressed={zoomMode === 'close'} onClick={() => onZoomMode('close')}>
          近景
        </button>
        <button aria-pressed={zoomMode === 'full'} onClick={() => onZoomMode('full')}>
          全身
        </button>
      </div>
      <button className="fitting-turn" onClick={() => studio.current?.rotate(Math.PI / 2)}>
        <Rotate3D size={16} /> 拖动旋转 / 90°
      </button>
    </section>
  );
}
