import React, { useState } from 'react';
import { Award, Camera, CheckCircle2, Compass, Footprints, Play, Sparkles, Square, X } from 'lucide-react';
import { levels, stops } from '../data/paris';
import { getStampTarget, PARIS_STAMPS, type ParisLandmarkStamp } from '../data/parisStamps';
import { PARIS_CITYWALK_ROUTES, type ParisCitywalkRoute } from '../data/parisRoutes';
import { PHOTO_CHALLENGES, type PhotoChallenge } from '../data/photoChallenges';

interface ParisPassportModalProps {
  open: boolean;
  visitedIds: string[];
  completedChallenges: string[];
  activeRouteId: string | null;
  onClose: () => void;
  onTeleportStamp: (x: number, y: number, z: number, heading: number, label: string) => void;
  onGoEiffelSummit: () => void;
  onStartCitywalk: (route: ParisCitywalkRoute) => void;
  onStopCitywalk: () => void;
  onGoPhotoChallenge: (ch: PhotoChallenge) => void;
}

export const ParisPassportModal: React.FC<ParisPassportModalProps> = ({
  open,
  visitedIds,
  completedChallenges,
  activeRouteId,
  onClose,
  onTeleportStamp,
  onGoEiffelSummit,
  onStartCitywalk,
  onStopCitywalk,
  onGoPhotoChallenge,
}) => {
  const [tab, setTab] = useState<'stamps' | 'routes' | 'photo'>('stamps');

  if (!open) return null;

  const visited = new Set(visitedIds);
  const donePhoto = new Set(completedChallenges);
  const count = PARIS_STAMPS.filter((s) => visited.has(s.id)).length;
  const total = PARIS_STAMPS.length;
  const pct = Math.round((count / total) * 100);
  const photoCount = PHOTO_CHALLENGES.filter((c) => donePhoto.has(c.id)).length;

  const handleGo = (stamp: ParisLandmarkStamp) => {
    const target = getStampTarget(stamp);
    onTeleportStamp(target.x, levels[target.floor], target.z, target.heading, target.label);
    onClose();
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="巴黎漫游护照、Citywalk路线与摄影挑战"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 65,
        background: 'rgba(6, 12, 24, 0.62)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
    >
      <div
        className="hud-glass"
        style={{
          width: 'min(670px, 94vw)',
          maxHeight: '86dvh',
          overflowY: 'auto',
          borderRadius: 20,
          padding: '20px 22px',
          color: '#f8fafc',
          border: '1px solid rgba(244, 211, 130, 0.28)',
          boxShadow: '0 24px 60px rgba(0, 0, 0, 0.5)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 38,
                height: 38,
                borderRadius: 12,
                background: 'linear-gradient(135deg, #f59e0b, #d97706)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#0f172a',
              }}
            >
              <Award size={20} />
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: 17, fontWeight: 700, letterSpacing: '0.02em' }}>
                巴黎漫游护照 · Passeport de Paris
              </h3>
              <div style={{ fontSize: 12, color: 'rgba(226, 232, 240, 0.78)', marginTop: 2 }}>
                地标集章 <strong style={{ color: '#fcd34d' }}>{count}/{total}</strong> · 摄影挑战{' '}
                <strong style={{ color: '#7dd3fc' }}>{photoCount}/{PHOTO_CHALLENGES.length}</strong>
              </div>
            </div>
          </div>
          <button
            type="button"
            className="hud-glass icon-pill"
            onClick={onClose}
            aria-label="关闭护照"
            style={{ width: 32, height: 32, borderRadius: 999 }}
          >
            <X size={16} />
          </button>
        </div>

        {/* 3 Mode Tabs */}
        <div style={{ display: 'flex', gap: 6, marginBottom: 14, flexWrap: 'wrap' }}>
          {(
            [
              ['stamps', `地标集章 (${count}/${total})`, Award],
              ['routes', `Citywalk 漫游路线 (${PARIS_CITYWALK_ROUTES.length})`, Footprints],
              ['photo', `摄影挑战 (${photoCount}/${PHOTO_CHALLENGES.length})`, Camera],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              className={`mini-pill ${tab === id ? 'active' : ''}`}
              onClick={() => setTab(id)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                padding: '6px 12px',
                fontSize: 12,
              }}
            >
              <Icon size={13} />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {tab === 'stamps' && (
          <>
            <div
              style={{
                height: 7,
                borderRadius: 99,
                background: 'rgba(148, 163, 184, 0.22)',
                overflow: 'hidden',
                marginBottom: 14,
              }}
            >
              <div
                style={{
                  width: `${pct}%`,
                  height: '100%',
                  background: 'linear-gradient(90deg, #f59e0b, #fde68a)',
                  borderRadius: 99,
                  transition: 'width 0.35s ease',
                }}
              />
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
                gap: 10,
              }}
            >
              {PARIS_STAMPS.map((stamp) => {
                const done = visited.has(stamp.id);
                return (
                  <div
                    key={stamp.id}
                    style={{
                      borderRadius: 14,
                      padding: '12px 13px',
                      background: done
                        ? 'linear-gradient(135deg, rgba(245, 158, 11, 0.16), rgba(30, 41, 59, 0.65))'
                        : 'rgba(15, 23, 42, 0.56)',
                      border: done
                        ? '1px solid rgba(251, 191, 36, 0.48)'
                        : '1px solid rgba(148, 163, 184, 0.2)',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      gap: 8,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                      <div>
                        <div style={{ fontSize: 14, fontWeight: 700, color: done ? '#fef3c7' : '#e2e8f0' }}>
                          {stamp.name}
                        </div>
                        <div style={{ fontSize: 11, color: 'rgba(203, 213, 225, 0.72)', fontStyle: 'italic' }}>
                          {stamp.french}
                        </div>
                      </div>
                      {done ? (
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            fontSize: 11,
                            fontWeight: 700,
                            color: '#fbbf24',
                            background: 'rgba(245, 158, 11, 0.16)',
                            border: '1px solid rgba(251, 191, 36, 0.45)',
                            padding: '2px 7px',
                            borderRadius: 99,
                            whiteSpace: 'nowrap',
                          }}
                        >
                          <CheckCircle2 size={12} /> 已集章
                        </span>
                      ) : (
                        <span
                          style={{
                            fontSize: 11,
                            color: 'rgba(148, 163, 184, 0.85)',
                            background: 'rgba(51, 65, 85, 0.45)',
                            padding: '2px 7px',
                            borderRadius: 99,
                            whiteSpace: 'nowrap',
                          }}
                        >
                          待探索
                        </span>
                      )}
                    </div>

                    <div style={{ fontSize: 11.5, color: 'rgba(203, 213, 225, 0.82)' }}>{stamp.desc}</div>

                    <div style={{ display: 'flex', gap: 6, marginTop: 2 }}>
                      <button
                        type="button"
                        className="mini-pill"
                        onClick={() => handleGo(stamp)}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11.5, padding: '4px 10px' }}
                      >
                        <Compass size={12} />
                        <span>{done ? '重游此地' : '前往打卡'}</span>
                      </button>
                      {stamp.id === 'eiffel' && (
                        <button
                          type="button"
                          className="mini-pill active"
                          onClick={() => {
                            onGoEiffelSummit();
                            onClose();
                          }}
                          style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11.5, padding: '4px 10px' }}
                        >
                          <Sparkles size={12} />
                          <span>直达 282m 塔顶</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {tab === 'routes' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ fontSize: 12, color: 'rgba(203, 213, 225, 0.82)', marginBottom: 2 }}>
              开启任意主题 Citywalk 后，地面将浮现 3D 光带指引与下一站信标，每抵达一站自动触发人文故事。
            </div>
            {PARIS_CITYWALK_ROUTES.map((route) => {
              const isRunning = activeRouteId === route.id;
              return (
                <div
                  key={route.id}
                  style={{
                    borderRadius: 14,
                    padding: '13px 15px',
                    background: isRunning
                      ? 'linear-gradient(135deg, rgba(14, 165, 233, 0.2), rgba(15, 23, 42, 0.72))'
                      : 'rgba(15, 23, 42, 0.56)',
                    border: isRunning
                      ? '1px solid rgba(56, 189, 248, 0.6)'
                      : '1px solid rgba(148, 163, 184, 0.22)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                    <div>
                      <div style={{ fontSize: 14.5, fontWeight: 700, color: '#f8fafc' }}>{route.name}</div>
                      <div style={{ fontSize: 11.5, color: 'rgba(203, 213, 225, 0.8)', marginTop: 2 }}>{route.subtitle}</div>
                    </div>
                    <span style={{ fontSize: 11, color: '#7dd3fc', whiteSpace: 'nowrap' }}>{route.durationHint}</span>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                    {route.stops.map((st, idx) => (
                      <span
                        key={st.stopId + idx}
                        style={{
                          fontSize: 11,
                          padding: '2px 8px',
                          borderRadius: 99,
                          background: 'rgba(30, 41, 59, 0.82)',
                          border: '1px solid rgba(148, 163, 184, 0.2)',
                          color: '#e2e8f0',
                        }}
                      >
                        {idx + 1}. {st.title}
                      </span>
                    ))}
                  </div>
                  <div style={{ display: 'flex', gap: 8, marginTop: 2 }}>
                    {isRunning ? (
                      <button
                        type="button"
                        className="mini-pill"
                        onClick={() => {
                          onStopCitywalk();
                          onClose();
                        }}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, padding: '5px 12px' }}
                      >
                        <Square size={12} /> 结束当前导览
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="mini-pill active"
                        onClick={() => {
                          onStartCitywalk(route);
                          onClose();
                        }}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, padding: '5px 12px' }}
                      >
                        <Play size={12} /> 开启 3D 光带漫游（自动切换推荐光影时刻）
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'photo' && (
          <>
            <div
              style={{
                borderRadius: 12,
                padding: '9px 12px',
                marginBottom: 12,
                background: 'rgba(14, 165, 233, 0.12)',
                border: '1px solid rgba(56, 189, 248, 0.28)',
                fontSize: 12,
                color: '#e0f2fe',
              }}
            >
              完成 <strong>2 项</strong> 解锁相机专属滤镜「卢米埃尔暖金」；完成 <strong>4 项</strong> 解锁「午夜巴黎胶片」
              （当前已完成 <strong>{photoCount}</strong> 项）
            </div>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
                gap: 10,
              }}
            >
              {PHOTO_CHALLENGES.map((ch) => {
                const done = donePhoto.has(ch.id);
                const stopMeta = ch.stopId ? stops[ch.stopId] : null;
                const spotLabel = stopMeta
                  ? stopMeta.label
                  : ch.destinationId === 'shanghai'
                  ? '上海 · 外滩/陆家嘴'
                  : '巴黎 · 塞纳河高空';
                return (
                  <div
                    key={ch.id}
                    style={{
                      borderRadius: 14,
                      padding: '12px 13px',
                      background: done
                        ? 'linear-gradient(135deg, rgba(16, 185, 129, 0.16), rgba(30, 41, 59, 0.65))'
                        : 'rgba(15, 23, 42, 0.56)',
                      border: done
                        ? '1px solid rgba(52, 211, 153, 0.48)'
                        : '1px solid rgba(148, 163, 184, 0.2)',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      gap: 7,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                      <div>
                        <div style={{ fontSize: 13.5, fontWeight: 700, color: done ? '#d1fae5' : '#f1f5f9' }}>
                          {ch.title}
                        </div>
                        <div style={{ fontSize: 11, color: '#94a3b8' }}>
                          {ch.badge} · {spotLabel}
                        </div>
                      </div>
                      {done ? (
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            fontSize: 11,
                            fontWeight: 700,
                            color: '#34d399',
                            background: 'rgba(16, 185, 129, 0.16)',
                            border: '1px solid rgba(52, 211, 153, 0.45)',
                            padding: '2px 7px',
                            borderRadius: 99,
                            whiteSpace: 'nowrap',
                          }}
                        >
                          <CheckCircle2 size={12} /> 已达成
                        </span>
                      ) : (
                        <span
                          style={{
                            fontSize: 11,
                            color: '#cbd5e1',
                            background: 'rgba(51, 65, 85, 0.5)',
                            padding: '2px 7px',
                            borderRadius: 99,
                            whiteSpace: 'nowrap',
                          }}
                        >
                          待拍摄
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: 11.5, color: 'rgba(203, 213, 225, 0.84)' }}>{ch.desc}</div>
                    <div>
                      <button
                        type="button"
                        className="mini-pill"
                        onClick={() => {
                          onGoPhotoChallenge(ch);
                          onClose();
                        }}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11.5, padding: '4px 10px' }}
                      >
                        <Camera size={12} />
                        <span>{done ? '再拍一张' : '前往机位并取景'}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
