import React, { useEffect, useRef, useState } from 'react';
import * as T from 'three';
import type {ArtworkDetail} from '../types';
import { sculptures } from '../data/sculptures';
import { exhibitModel } from '../engine/LouvreMasterpieceCollection';

// The main world keeps running behind the dialog. This view renders only
// when the model arrives or the visitor changes the view.
export function SculptureViewer({ id, photo }: { id: NonNullable<ArtworkDetail['sculpture']>; photo?: string }) {
  const { asset, title } = typeof id === 'string' ? sculptures[id] : id;
  const initialYaw = typeof id === 'string' ? 0 : id.yaw;
  const canvas = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [showPhoto, setShowPhoto] = useState(false);
  const [attempt, retry] = useState(0);
  const change = useRef((dx: number, dy: number, scale: number) => {});
  useEffect(() => {
    const el = canvas.current!;
    let closed = false,
      renderer: T.WebGLRenderer | undefined,
      frame = 0;
    setStatus('loading');
    exhibitModel(asset)
      .then((model) => {
        if (closed) return;
        renderer = new T.WebGLRenderer({ canvas: el, alpha: true, antialias: true });
        const size = Math.min(720, Math.round((el.clientWidth || 300) * Math.min(devicePixelRatio, 2)));
        renderer.setSize(size, size, false);
        const scene = new T.Scene();
        const key = new T.DirectionalLight(0xffedd9, 2.35);
        key.position.set(-3, 4, 3);
        const rim = new T.DirectionalLight(0xd1e5ff, 1.65);
        rim.position.set(2, 2, -3);
        const pivot = new T.Group();
        scene.add(new T.HemisphereLight(0xfffaff, 0x887466, 1.45), key, rim, pivot);
        const box = new T.Box3().setFromObject(model);
        model.position.sub(box.getCenter(new T.Vector3()));
        pivot.add(model);
        const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 30);
        camera.position.z = 12;
        const yaw = asset === 'tanis' ? 0.92 : asset === 'samothrace' ? -0.68 : initialYaw + 0.22;
        pivot.rotation.set(0.16, yaw, 0);
        const span = box.getSize(new T.Vector3());
        // Fit the projected box on rotation so long objects stay in frame.
        let zoom = 1;
        function draw() {
          frame = 0;
          const b = new T.Box3().setFromObject(pivot).getSize(new T.Vector3());
          camera.zoom = (1.83 * zoom) / Math.max(b.x, b.y, span.y * 0.75);
          camera.updateProjectionMatrix();
          renderer?.render(scene, camera);
        }
        change.current = (dx, dy, scale) => {
          if (!scale) {
            pivot.rotation.set(0.16, yaw, 0);
            zoom = 1;
          } else {
            pivot.rotation.y += dx;
            pivot.rotation.x = T.MathUtils.clamp(pivot.rotation.x + dy, -1.25, 1.25);
            zoom = T.MathUtils.clamp(zoom * scale, 0.75, 3);
          }
          if (!frame) frame = requestAnimationFrame(draw);
        };
        draw();
        setStatus('ready');
      })
      .catch(() => {
        if (!closed) setStatus('failed');
      });
    return () => {
      closed = true;
      cancelAnimationFrame(frame);
      change.current = () => {};
      renderer?.dispose();
      renderer?.forceContextLoss();
    };
  }, [asset, attempt, initialYaw]);
  const drag = useRef([0, 0]);
  return (
    <div className="sculpture-view">
      <div className="sculpture-stage">
        <canvas
          key={attempt}
          ref={canvas}
          aria-label={title + '，拖动旋转'}
          hidden={showPhoto}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = [e.clientX, e.clientY];
          }}
          onPointerMove={(e) => {
            if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
            change.current((e.clientX - drag.current[0]) * 0.015, (e.clientY - drag.current[1]) * 0.012, 1);
            drag.current = [e.clientX, e.clientY];
          }}
        />
        {showPhoto ? (
          <img src={photo} alt={title + '原作'} />
        ) : status === 'loading' ? (
          <span>载入雕塑…</span>
        ) : status === 'failed' ? (
          <button type="button" onClick={() => retry((n) => n + 1)}>
            重新加载模型
          </button>
        ) : null}
      </div>
      <div className="sculpture-tools">
        {!showPhoto && status === 'ready' && (
          <>
            <button type="button" aria-label="缩小" onClick={() => change.current(0, 0, 0.8)}>
              −
            </button>
            <button type="button" aria-label="放大" onClick={() => change.current(0, 0, 1.25)}>
              ＋
            </button>
            <button type="button" onClick={() => change.current(0, 0, 0)}>
              复位
            </button>
          </>
        )}
        {photo && (
          <button type="button" onClick={() => setShowPhoto((v) => !v)}>
            {showPhoto ? '返回 3D' : '原作照片'}
          </button>
        )}
      </div>
      <div className="sculpture-credit">
        {!showPhoto && '拖动旋转 · '}
        <a href="./models/sculptures/louvre/credits.txt" target="_blank" rel="noreferrer">
          模型来源
        </a>
      </div>
    </div>
  );
}
