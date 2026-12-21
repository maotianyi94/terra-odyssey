import React, { useState } from 'react';
import { Camera, Download, Eye, EyeOff, Lock, RotateCcw, Send, Sparkles, X } from 'lucide-react';
import { AvatarConfig, DestinationConfig, SeasonId } from '../types';
import { PARIS_STAMPS } from '../data/parisStamps';
import type { PhotoChallenge } from '../data/photoChallenges';

export type FilterPreset =
  | 'natural'
  | 'golden_dawn'
  | 'vintage_film'
  | 'polar_night'
  | 'lumiere_gold'
  | 'cinema_paris';

interface PostcardCameraModalProps {
  open: boolean;
  destination: DestinationConfig;
  liveCoords?: { lat: number; lng: number };
  parisStampCount?: number;
  completedChallenges?: string[];
  matchingChallenges?: PhotoChallenge[];
  onPhotoCaptured?: () => void;
  onShareToPostcardWall?: (thumbDataUrl: string, caption: string) => Promise<boolean>;
  timeOfDay: number;
  season: SeasonId;
  avatar: AvatarConfig;
  hidePlayer: boolean;
  tripod:number;
  onHeight:(height:number)=>void;
  fov: number;
  onToggleHidePlayer: (hide: boolean) => void;
  onChangeFov: (fov: number) => void;
  onCaptureCanvasDataUrl: () => string | null;
  onClose: () => void;
}

const SEASON_LABEL: Record<SeasonId, string> = {
  spring: '春 · 樱风',
  summer: '夏 · 碧海',
  autumn: '秋 · 流金',
  winter: '冬 · 极雪',
};

const FOCAL_OPTIONS = [
  { label: '24mm 广角', fov: 68 },
  { label: '35mm 人文', fov: 55 },
  { label: '50mm 标准', fov: 44 },
  { label: '85mm 特写', fov: 32 },
  { label: '135mm 细节', fov: 20 },
];

const FILTER_OPTIONS: Array<{
  id: FilterPreset;
  label: string;
  cssFilter: string;
  unlockNeed?: number;
}> = [
  { id: 'natural', label: '原片直出', cssFilter: 'none' },
  { id: 'golden_dawn', label: '晨曦暖金', cssFilter: 'saturate(1.22) sepia(0.18) contrast(1.06)' },
  { id: 'vintage_film', label: '柯达胶片', cssFilter: 'contrast(1.1) saturate(0.92) sepia(0.26)' },
  { id: 'polar_night', label: '极夜幽蓝', cssFilter: 'saturate(1.25) hue-rotate(-8deg) contrast(1.12)' },
  {
    id: 'lumiere_gold',
    label: '卢米埃尔暖金',
    cssFilter: 'contrast(1.12) saturate(1.28) sepia(0.24) brightness(1.04)',
    unlockNeed: 2,
  },
  {
    id: 'cinema_paris',
    label: '午夜巴黎胶片',
    cssFilter: 'contrast(1.18) saturate(1.14) hue-rotate(-10deg) sepia(0.12)',
    unlockNeed: 4,
  },
];

function formatClock(t: number): string {
  const norm = ((t % 24) + 24) % 24;
  const h = Math.floor(norm);
  const m = Math.floor((norm - h) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export const PostcardCameraModal: React.FC<PostcardCameraModalProps> = ({
  open,
  destination,
  liveCoords,
  parisStampCount,
  completedChallenges = [],
  matchingChallenges = [],
  onPhotoCaptured,
  onShareToPostcardWall,
  timeOfDay,
  season,
  avatar,
  hidePlayer, tripod, onHeight,
  fov,
  onToggleHidePlayer,
  onChangeFov,
  onCaptureCanvasDataUrl,
  onClose,
}) => {
  const [filter, setFilter] = useState<FilterPreset>('natural');
  const [caption, setCaption] = useState('在世界的另一端，看一场永不落幕的日出与星河。');
  const [postcardUrl, setPostcardUrl] = useState<string | null>(null);
  const [shareThumbUrl, setShareThumbUrl] = useState<string | null>(null);
  const [sharingWall, setSharingWall] = useState(false);
  const [sharedWallDone, setSharedWallDone] = useState(false);

  if (!open) return null;

  const doneSet = new Set(completedChallenges);
  const readyNewChallenge = matchingChallenges.find((c) => !doneSet.has(c.id)) ?? matchingChallenges[0];

  const takeSnapshot = () => {
    const rawUrl = onCaptureCanvasDataUrl();
    if (!rawUrl) return;

    const img = new Image();
    img.onload = () => {
      const W = 1280;
      const H = 840;
      const c = document.createElement('canvas');
      c.width = W;
      c.height = H;
      const ctx = c.getContext('2d')!;

      // Fine cream museum postcard paper border
      ctx.fillStyle = '#faf7f0';
      ctx.fillRect(0, 0, W, H);

      // Photo frame area
      const pad = 36;
      const photoW = W - pad * 2;
      const photoH = H - 178;

      ctx.save();
      const preset = FILTER_OPTIONS.find((f) => f.id === filter);
      if (preset && preset.cssFilter !== 'none') {
        ctx.filter = preset.cssFilter;
      }
      // Center-crop source WebGL frame into postcard aspect
      const srcRatio = img.width / img.height;
      const dstRatio = photoW / photoH;
      let sx = 0, sy = 0, sw = img.width, sh = img.height;
      if (srcRatio > dstRatio) {
        sw = img.height * dstRatio;
        sx = (img.width - sw) / 2;
      } else {
        sh = img.width / dstRatio;
        sy = (img.height - sh) / 2;
      }
      ctx.drawImage(img, sx, sy, sw, sh, pad, pad, photoW, photoH);
      ctx.restore();

      // Footer typography & coordinate stamp
      ctx.fillStyle = '#0f172a';
      ctx.font = '700 30px "Cormorant Garamond", "Noto Serif SC", "PingFang SC", serif';
      ctx.fillText(destination.name, pad, photoH + 82);

      ctx.fillStyle = '#475569';
      ctx.font = '500 18px "PingFang SC", "Montserrat", sans-serif';
      ctx.fillText(caption || destination.tagline, pad, photoH + 116, photoW - 430);

      const latVal = liveCoords?.lat ?? destination.lat;
      const lngVal = liveCoords?.lng ?? destination.lng;
      const latStr = `${Math.abs(latVal).toFixed(4)}°${latVal >= 0 ? 'N' : 'S'}`;
      const lngStr = `${Math.abs(lngVal).toFixed(4)}°${lngVal >= 0 ? 'E' : 'W'}`;
      const metaRight = `${latStr}  ${lngStr}  ·  ${formatClock(timeOfDay)}  ·  ${SEASON_LABEL[season]}`;
      ctx.textAlign = 'right';
      ctx.fillStyle = '#0284c7';
      ctx.font = '600 17px "Montserrat", "PingFang SC", sans-serif';
      ctx.fillText(metaRight, W - pad, photoH + 82);

      ctx.fillStyle = '#64748b';
      ctx.font = '500 16px "PingFang SC", sans-serif';
      ctx.fillText(`摄影：${avatar.nickname}（${avatar.title}） · TERRA ODYSSEY`, W - pad, photoH + 114);

      // Paris golden postal cancellation wax-seal stamp when shooting in Paris!
      if (destination.id === 'louvre') {
        ctx.save();
        ctx.translate(W - pad - 68, pad + 68);
        ctx.rotate(-0.18);
        ctx.strokeStyle = 'rgba(217, 119, 6, 0.85)';
        ctx.fillStyle = 'rgba(255, 251, 235, 0.86)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 52, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(0, 0, 44, 0, Math.PI * 2);
        ctx.stroke();
        ctx.textAlign = 'center';
        ctx.fillStyle = '#b45309';
        ctx.font = '700 13px "Montserrat", sans-serif';
        ctx.fillText('PARIS · FRANCE', 0, -14);
        ctx.font = '700 16px "PingFang SC", serif';
        ctx.fillText('光之城印记', 0, 6);
        ctx.font = '600 12px "Montserrat", sans-serif';
        ctx.fillText(`STAMP ${parisStampCount ?? 1}/${PARIS_STAMPS.length}`, 0, 24);
        ctx.restore();
      }

      setPostcardUrl(c.toDataURL('image/png'));
      // Generate compact JPEG thumbnail (< 75 KB) for optional sharing to the multiplayer Postcard Wall
      const thumb = document.createElement('canvas');
      thumb.width = 560;
      thumb.height = 368;
      thumb.getContext('2d')!.drawImage(c, 0, 0, thumb.width, thumb.height);
      setShareThumbUrl(thumb.toDataURL('image/jpeg', 0.78));
      setSharedWallDone(false);
      onPhotoCaptured?.();
    };
    img.src = rawUrl;
  };

  return (
    <>
      {!postcardUrl ? (
        <div className="camera-viewfinder-overlay">
          {/* Live Photo Challenge Hit Banner */}
          {readyNewChallenge && (
            <div
              className="hud-glass"
              style={{
                position: 'fixed',
                top: 'calc(18px + var(--safe-top))',
                left: '50%',
                transform: 'translateX(-50%)',
                zIndex: 42,
                padding: '6px 14px',
                borderRadius: 999,
                fontSize: 12.5,
                fontWeight: 600,
                color: '#fef3c7',
                borderColor: 'rgba(251, 191, 36, 0.55)',
                pointerEvents: 'none',
                whiteSpace: 'nowrap',
              }}
            >
              {doneSet.has(readyNewChallenge.id)
                ? `📸 经典机位：${readyNewChallenge.title}（已达成）`
                : `🎯 摄影挑战命中：${readyNewChallenge.title} · 按下快门即解锁！`}
            </div>
          )}
          {/* Rule-of-thirds viewfinder lines */}
          <div className="viewfinder-grid">
            <div className="vf-line v1" />
            <div className="vf-line v2" />
            <div className="vf-line h1" />
            <div className="vf-line h2" />
          </div>

          <div className="hud-glass camera-controls-bar">
            <div className="camera-bar-row">
              <div className="chip-grid">
                {FOCAL_OPTIONS.map((f) => (
                  <button
                    key={f.fov}
                    type="button"
                    className={`choice-chip ${fov === f.fov ? 'selected' : ''}`}
                    onClick={() => onChangeFov(f.fov)}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="chip-grid">
                {FILTER_OPTIONS.map((fl) => {
                  const locked = Boolean(fl.unlockNeed && completedChallenges.length < fl.unlockNeed);
                  return (
                    <button
                      key={fl.id}
                      type="button"
                      disabled={locked}
                      title={locked ? `完成 ${fl.unlockNeed} 项摄影挑战后解锁` : fl.label}
                      className={`choice-chip ${filter === fl.id ? 'selected' : ''}`}
                      style={locked ? { opacity: 0.48, cursor: 'not-allowed' } : undefined}
                      onClick={() => {
                        if (!locked) setFilter(fl.id);
                      }}
                    >
                      {locked ? <Lock size={11} /> : <Sparkles size={12} />} {fl.label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                className="hud-btn"
                aria-pressed={hidePlayer}
                onClick={() => onToggleHidePlayer(!hidePlayer)}
              >
                {hidePlayer ? <Eye size={15} /> : <EyeOff size={15} />}
                <span>{hidePlayer ? '返回随行视角' : '自由取景'}</span>
              </button>
            </div>

            {hidePlayer && <label className="tripod-row">机位高度
              <input type="range" aria-label="机位高度" min=".52" max="2.45" step=".01"
                value={tripod} onChange={e=>onHeight(Number(e.target.value))}/>
              <output>{tripod.toFixed(2)} m</output>
            </label>}
            <div className="camera-bar-row bottom">
              <input
                type="text"
                className="hud-input"
                value={caption}
                maxLength={54}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="写一句印在明信片上的旅行寄语…"
                aria-label="明信片寄语"
              />

              <button type="button" className="shutter-btn" onClick={takeSnapshot}>
                <Camera size={20} />
                <span>按下快门生成明信片</span>
              </button>

              <button
                type="button"
                className="hud-btn"
                onClick={() => {
                  onClose();
                }}
              >
                <X size={16} />
                <span>退出取景</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="modal-backdrop" onClick={() => setPostcardUrl(null)}>
          <div className="hud-glass postcard-preview-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <span className="pill-badge accent">纪念明信片已冲印</span>
                <h2 className="modal-title">{destination.name} · 旅行纪念卡</h2>
              </div>
              <button
                type="button"
                className="icon-ghost-btn"
                onClick={() => {
                  setPostcardUrl(null);
                  onClose();
                }}
              >
                <X size={20} />
              </button>
            </div>

            <img src={postcardUrl} alt={`${destination.name} 旅行明信片`} className="postcard-img" />

            <div className="postcard-actions">
              <button type="button" className="hud-btn" onClick={() => setPostcardUrl(null)}>
                <RotateCcw size={15} />
                <span>重新取景重拍</span>
              </button>

              <a
                href={postcardUrl}
                download={`terra-odyssey-${destination.id}.png`}
                className="hud-btn primary"
              >
                <Download size={15} />
                <span>下载高清明信片 (.png)</span>
              </a>

              {onShareToPostcardWall && shareThumbUrl && (
                <button
                  type="button"
                  className="hud-btn"
                  disabled={sharingWall || sharedWallDone}
                  onClick={async () => {
                    setSharingWall(true);
                    try {
                      const ok = await onShareToPostcardWall(shareThumbUrl, caption || destination.tagline);
                      if (ok) setSharedWallDone(true);
                    } finally {
                      setSharingWall(false);
                    }
                  }}
                >
                  <Send size={15} />
                  <span>{sharedWallDone ? '已贴到联机明信片墙' : sharingWall ? '上传中…' : '贴到联机明信片墙'}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
