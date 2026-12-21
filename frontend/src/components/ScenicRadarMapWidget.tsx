import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Compass, Eye, MapPin, Navigation } from 'lucide-react';
import { SHANGHAI_BOUNDS, SHANGHAI_STOPS } from '../data/shanghai';
import { CulturalHotspot, DestinationConfig } from '../types';

interface ScenicRadarMapWidgetProps {
  destination: DestinationConfig;
  hidden: boolean;
  playerCoords: [number, number, number];
  playerRotY: number;
  isFirstPerson: boolean;
  onTogglePerspective: () => void;
  onTeleport: (x: number, y: number, z: number, heading?: number, label?: string) => void;
}

interface SchematicShape {
  key: string;
  label?: string;
  rect?: [number, number, number, number]; // x, z, w, d in world coords
  circle?: [number, number, number]; // x, z, r
  fill: string;
  stroke?: string;
}

function getBiomeSchematics(biome: DestinationConfig['biomeType']): SchematicShape[] {
  switch (biome) {
    case 'royal_garden':
      return [
        { key: 'palace', label: '镜厅主殿', rect: [0, -16, 50, 15], fill: 'rgba(244, 162, 97, 0.24)', stroke: '#f4a261' },
        { key: 'waterL', rect: [-13.8, -4.4, 13.4, 5], fill: 'rgba(56, 189, 248, 0.26)' },
        { key: 'waterR', rect: [13.8, -4.4, 13.4, 5], fill: 'rgba(56, 189, 248, 0.26)' },
        { key: 'latona', circle: [0, 10, 3.8], fill: 'rgba(56, 189, 248, 0.3)', stroke: '#7dd3fc' },
        { key: 'apollo', circle: [0, 32, 5.8], fill: 'rgba(56, 189, 248, 0.34)', stroke: '#7dd3fc' },
        { key: 'canal', label: '皇家大运河', rect: [0, 46, 110, 18], fill: 'rgba(14, 116, 144, 0.32)' },
      ];
    case 'arctic_fjord':
      return [
        { key: 'cathedral', label: '北极大教堂', rect: [-2, -12, 9.2, 12], fill: 'rgba(186, 230, 253, 0.25)', stroke: '#7dd3fc' },
        { key: 'obs', label: '观测台', circle: [-16, 4, 3.9], fill: 'rgba(148, 163, 184, 0.28)', stroke: '#cbd5e1' },
        { key: 'rorbu1', rect: [15, 6, 6, 4.8], fill: 'rgba(239, 68, 68, 0.28)', stroke: '#f87171' },
        { key: 'rorbu2', rect: [23, 11, 6, 4.8], fill: 'rgba(239, 68, 68, 0.28)', stroke: '#f87171' },
        { key: 'pier', rect: [0, 25, 6.8, 15], fill: 'rgba(180, 130, 90, 0.34)' },
        { key: 'fjord', label: '特罗姆瑟峡湾', rect: [0, 39, 110, 30], fill: 'rgba(15, 118, 110, 0.28)' },
      ];
    case 'aegean_cliff':
      return [
        { key: 'domes', label: '三蓝顶教堂', rect: [-9, 4, 13, 8], fill: 'rgba(59, 130, 246, 0.26)', stroke: '#60a5fa' },
        { key: 'caves', rect: [6.8, 0.5, 11, 7], fill: 'rgba(248, 250, 252, 0.2)', stroke: '#e2e8f0' },
        { key: 'windmill', circle: [15, 6, 2.8], fill: 'rgba(251, 191, 36, 0.24)', stroke: '#fbbf24' },
        { key: 'aegean', label: '爱琴海破火山口', rect: [0, 38, 110, 28], fill: 'rgba(29, 78, 216, 0.32)' },
      ];
    case 'fuji_lake':
      return [
        { key: 'pagoda', label: '忠灵塔', rect: [-14, 6, 5.8, 5.8], fill: 'rgba(244, 63, 94, 0.26)', stroke: '#fb7185' },
        { key: 'teahouse', label: '望岳茶亭', rect: [17, 10, 6.5, 5.4], fill: 'rgba(251, 191, 36, 0.24)', stroke: '#fbbf24' },
        { key: 'bridge', rect: [-2, 19.2, 6, 2.5], fill: 'rgba(244, 63, 94, 0.3)' },
        { key: 'torii', rect: [8, 25.5, 6, 1.4], fill: 'rgba(239, 68, 68, 0.45)', stroke: '#f87171' },
        { key: 'lake', label: '河口湖', rect: [0, 37, 110, 28], fill: 'rgba(14, 165, 233, 0.28)' },
      ];
    case 'desert_oasis':
      return [
        { key: 'khufu', label: '胡夫金字塔(可步入)', rect: [-18, -16, 33, 33], fill: 'rgba(221, 161, 94, 0.22)', stroke: '#dda15e' },
        { key: 'chamber', rect: [-18, -16.2, 8.8, 8.4], fill: 'rgba(251, 191, 36, 0.36)', stroke: '#fde68a' },
        { key: 'khafre', rect: [17, -25, 29, 29], fill: 'rgba(221, 161, 94, 0.18)', stroke: '#d4a373' },
        { key: 'menkaure', rect: [37, -10, 16.5, 16.5], fill: 'rgba(221, 161, 94, 0.18)', stroke: '#d4a373' },
        { key: 'sphinx', label: '狮身人面像', rect: [14, 12, 11, 4.6], fill: 'rgba(234, 179, 8, 0.26)', stroke: '#facc15' },
        { key: 'nile', label: '尼罗绿洲', rect: [0, 44, 110, 16], fill: 'rgba(14, 116, 144, 0.32)' },
      ];
    case 'shanghai_metropolis':
      return [
        { key: 'huangpu', label: '黄浦江(380m)', rect: [0, 0, 380, 700], fill: 'rgba(14, 165, 233, 0.34)', stroke: 'rgba(56, 189, 248, 0.45)' },
        { key: 'suzhou', label: '外白渡桥', rect: [-238, -196, 96, 28], fill: 'rgba(148, 163, 184, 0.5)', stroke: '#cbd5e1' },
        { key: 'crossBridge', rect: [0, -312, 410, 24], fill: 'rgba(148, 163, 184, 0.45)', stroke: '#94a3b8' },
        { key: 'bund', label: '外滩万国建筑群', rect: [-256, 20, 120, 520], fill: 'rgba(251, 191, 36, 0.24)', stroke: '#f59e0b' },
        { key: 'xintiandi', label: '新天地', rect: [-422, 104, 115, 165], fill: 'rgba(244, 63, 94, 0.24)', stroke: '#fb7185' },
        { key: 'pearl', label: '东方明珠', circle: [365, -92, 52], fill: 'rgba(244, 63, 94, 0.32)', stroke: '#f43f5e' },
        { key: 'lujiazui', label: '陆家嘴摩天群', rect: [450, 45, 360, 440], fill: 'rgba(56, 189, 248, 0.2)', stroke: '#38bdf8' },
        { key: 'blvd', rect: [740, 0, 210, 44], fill: 'rgba(74, 222, 128, 0.18)' },
        { key: 'castleMoat', rect: [1045, -45, 100, 96], fill: 'rgba(14, 165, 233, 0.28)' },
        { key: 'castle', label: '迪士尼城堡', rect: [1045, -45, 68, 64], fill: 'rgba(59, 130, 246, 0.34)', stroke: '#fbbf24' },
        { key: 'tron', label: '创极速光轮', rect: [1158, 38, 96, 70], fill: 'rgba(6, 182, 212, 0.28)', stroke: '#22d3ee' },
      ];
    default:
      return [
        { key: 'pier', rect: [0, 25.5, 7, 12], fill: 'rgba(180, 130, 90, 0.32)' },
        { key: 'ocean', label: '远洋海岸', rect: [0, 38, 110, 28], fill: 'rgba(14, 165, 233, 0.28)' },
      ];
  }
}

export const ScenicRadarMapWidget: React.FC<ScenicRadarMapWidgetProps> = ({
  destination,
  hidden,
  playerCoords,
  playerRotY,
  isFirstPerson,
  onTogglePerspective,
  onTeleport,
}) => {
  const [open, setOpen] = useState(false);
  const [targetId, setTargetId] = useState<string | null>(null);

  const schematics = useMemo(
    () => getBiomeSchematics(destination.biomeType),
    [destination.biomeType]
  );

  if (hidden) return null;

  const [px, py, pz] = playerCoords;
  const targetHotspot: CulturalHotspot | undefined =
    destination.hotspots.find((h) => h.id === targetId) ??
    destination.hotspots.reduce<{ hs?: CulturalHotspot; dist: number }>(
      (best, hs) => {
        const d = Math.hypot(hs.position[0] - px, hs.position[2] - pz);
        return d < best.dist ? { hs, dist: d } : best;
      },
      { hs: undefined, dist: Infinity }
    ).hs;

  const distToTarget = targetHotspot
    ? Math.round(Math.hypot(targetHotspot.position[0] - px, targetHotspot.position[2] - pz))
    : 0;
  const bearingAngle = targetHotspot
    ? Math.atan2(targetHotspot.position[0] - px, targetHotspot.position[2] - pz) - playerRotY
    : 0;

  // Map world coords into SVG [0..220] x [0..196]
  const isShanghai = destination.biomeType === 'shanghai_metropolis';
  const scaleX = isShanghai ? 204 / (SHANGHAI_BOUNDS.maxX - SHANGHAI_BOUNDS.minX) : 2.0;
  const scaleZ = isShanghai ? 176 / (SHANGHAI_BOUNDS.maxZ - SHANGHAI_BOUNDS.minZ) : 2.0;
  const toU = (wx: number) =>
    isShanghai ? 8 + (wx - SHANGHAI_BOUNDS.minX) * scaleX : 110 + wx * 2.0;
  const toV = (wz: number) =>
    isShanghai ? 10 + (wz - SHANGHAI_BOUNDS.minZ) * scaleZ : 92 + wz * 2.0;
  const headingDeg = (-playerRotY * 180) / Math.PI + 180;

  const shanghaiZoneBadge = isShanghai
    ? py > 160
      ? '259m 悬空廊'
      : px < -350
      ? '上海新天地'
      : px < -188
      ? pz < -175
        ? '外白渡桥·北外滩'
        : '黄浦江·外滩'
      : px < 190
      ? pz < -290
        ? '跨江观光大桥'
        : '黄浦江游轮'
      : px < 780
      ? '陆家嘴·东方明珠'
      : '上海迪士尼'
    : null;

  return (
    <aside className="louvre-floor-widget scenic-radar-widget" aria-label="奇观雷达导览小地图">
      <div className="scenic-radar-top-row">
        <button
          type="button"
          aria-expanded={open}
          className="hud-glass louvre-floor-toggle"
          onClick={() => setOpen((v) => !v)}
          title="展开奇观建筑平面导览与一键直达"
        >
          {shanghaiZoneBadge ? (
            <span className="floor-badge-tag floor-0f">
              {py > 160 ? '259m' : 'SH'}
            </span>
          ) : (
            <Compass size={14} className="sky-icon" />
          )}
          <span className="scenic-radar-title">
            {shanghaiZoneBadge ? `${shanghaiZoneBadge} · 上海地图` : `${destination.name.split(' · ')[0]} · 导览雷达`}
          </span>
          {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>

        {targetHotspot && distToTarget > 5 && (
          <button
            type="button"
            className="hud-glass scenic-waypoint-chip"
            onClick={() => {
              const [tx, ty, tz] = targetHotspot.position;
              onTeleport(tx, ty, tz + 1.8, Math.PI, targetHotspot.title.split(' · ')[0]);
            }}
            title="点击直接抵达该奇观节点"
          >
            <Navigation
              size={12}
              className="accent-icon"
              style={{ transform: `rotate(${Math.round((-bearingAngle * 180) / Math.PI)}deg)` }}
            />
            <span>
              {targetHotspot.title.split(' · ')[0].slice(0, 8)} · {distToTarget}m
            </span>
          </button>
        )}
      </div>

      {isShanghai && !open && (
        <div
          className="shanghai-quick-stops-row"
          role="group"
          aria-label="上海地标快速直达"
          style={{
            display: 'flex',
            gap: 5,
            flexWrap: 'wrap',
            marginTop: 6,
            maxWidth: 360,
          }}
        >
          {SHANGHAI_STOPS.map((st) => (
            <button
              key={st.id}
              type="button"
              className="hud-glass mini-pill"
              style={{ padding: '4px 9px', fontSize: 11.5 }}
              onClick={() => onTeleport(st.x, st.y, st.z, st.heading, st.label)}
              title={st.detail}
            >
              <span>{st.shortLabel}</span>
            </button>
          ))}
        </div>
      )}

      {open && (
        <div className="hud-glass louvre-floor-panel scenic-radar-panel">
          <div className="scenic-radar-header">
            <span>{destination.country}</span>
            <button
              type="button"
              className={`mini-pill ${isFirstPerson ? 'active' : ''}`}
              onClick={onTogglePerspective}
            >
              <Eye size={12} />
              <span>{isFirstPerson ? '第三人称' : '第一人称'}</span>
            </button>
          </div>

          <svg
            viewBox="0 0 220 196"
            className="scenic-radar-svg"
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const svgX = ((e.clientX - rect.left) / rect.width) * 220;
              const svgY = ((e.clientY - rect.top) / rect.height) * 196;
              const wx = isShanghai
                ? Math.max(
                    SHANGHAI_BOUNDS.minX + 10,
                    Math.min(SHANGHAI_BOUNDS.maxX - 10, SHANGHAI_BOUNDS.minX + (svgX - 8) / scaleX)
                  )
                : Math.max(-48, Math.min(48, (svgX - 110) / 2.0));
              const wz = isShanghai
                ? Math.max(
                    SHANGHAI_BOUNDS.minZ + 10,
                    Math.min(SHANGHAI_BOUNDS.maxZ - 10, SHANGHAI_BOUNDS.minZ + (svgY - 10) / scaleZ)
                  )
                : Math.max(-40, Math.min(34, (svgY - 92) / 2.0));
              onTeleport(wx, isShanghai ? 0.4 : py, wz, undefined, '地图选点');
            }}
          >
            <rect x="0" y="0" width="220" height="196" rx="10" fill="rgba(10, 18, 32, 0.78)" />
            {/* Subtle radar rings */}
            <circle cx="110" cy="92" r="38" fill="none" stroke="rgba(148,163,184,0.12)" strokeDasharray="3 3" />
            <circle cx="110" cy="92" r="76" fill="none" stroke="rgba(148,163,184,0.1)" strokeDasharray="3 3" />

            {schematics.map((s) =>
              s.rect ? (
                <g key={s.key}>
                  <rect
                    x={toU(s.rect[0] - s.rect[2] / 2)}
                    y={toV(s.rect[1] - s.rect[3] / 2)}
                    width={s.rect[2] * scaleX}
                    height={s.rect[3] * scaleZ}
                    rx={3}
                    fill={s.fill}
                    stroke={s.stroke || 'none'}
                    strokeWidth={0.9}
                  />
                  {s.label && (
                    <text
                      x={toU(s.rect[0])}
                      y={toV(s.rect[1]) + 3}
                      textAnchor="middle"
                      fill="rgba(226,232,240,0.78)"
                      fontSize="7.5"
                    >
                      {s.label}
                    </text>
                  )}
                </g>
              ) : s.circle ? (
                <g key={s.key}>
                  <circle
                    cx={toU(s.circle[0])}
                    cy={toV(s.circle[1])}
                    r={s.circle[2] * scaleX}
                    fill={s.fill}
                    stroke={s.stroke || 'none'}
                    strokeWidth={0.9}
                  />
                  {s.label && (
                    <text
                      x={toU(s.circle[0])}
                      y={toV(s.circle[1]) + 3}
                      textAnchor="middle"
                      fill="rgba(226,232,240,0.82)"
                      fontSize="7.5"
                    >
                      {s.label}
                    </text>
                  )}
                </g>
              ) : null
            )}

            {/* Hotspot pins */}
            {destination.hotspots.map((hs, idx) => {
              const ux = toU(hs.position[0]);
              const vz = toV(hs.position[2]);
              const isSelected = targetHotspot?.id === hs.id;
              return (
                <g
                  key={hs.id}
                  style={{ cursor: 'pointer' }}
                  onClick={(ev) => {
                    ev.stopPropagation();
                    setTargetId(hs.id);
                    onTeleport(
                      hs.position[0],
                      hs.position[1],
                      hs.position[2] + 1.5,
                      Math.PI,
                      hs.title.split(' · ')[0]
                    );
                  }}
                >
                  <circle
                    cx={ux}
                    cy={vz}
                    r={isSelected ? 6.2 : 4.6}
                    fill={isSelected ? '#fbbf24' : '#38bdf8'}
                    stroke="#0f172a"
                    strokeWidth={1.4}
                  />
                  <text
                    x={ux}
                    y={vz + 2.5}
                    textAnchor="middle"
                    fill="#0f172a"
                    fontSize="6.5"
                    fontWeight="700"
                  >
                    {idx + 1}
                  </text>
                </g>
              );
            })}

            {/* Live player heading arrow */}
            <g transform={`translate(${toU(px)}, ${toV(pz)}) rotate(${headingDeg})`}>
              <circle r="7" fill="rgba(250, 204, 21, 0.22)" />
              <polygon points="0,-6 4.5,5 0,2.5 -4.5,5" fill="#facc15" stroke="#0f172a" strokeWidth="1" />
            </g>
          </svg>

          <div className="scenic-hotspot-list">
            {isShanghai
              ? SHANGHAI_STOPS.map((st, idx) => (
                  <button
                    key={st.id}
                    type="button"
                    className="scenic-hotspot-btn"
                    onClick={() => {
                      onTeleport(st.x, st.y, st.z, st.heading, st.label);
                      setOpen(false);
                    }}
                  >
                    <span className="scenic-hs-num">{idx + 1}</span>
                    <span className="scenic-hs-name">{st.label}</span>
                    <MapPin size={12} className="accent-icon" />
                  </button>
                ))
              : destination.hotspots.map((hs, idx) => (
                  <button
                    key={hs.id}
                    type="button"
                    className={`scenic-hotspot-btn ${targetHotspot?.id === hs.id ? 'active' : ''}`}
                    onClick={() => {
                      setTargetId(hs.id);
                      onTeleport(
                        hs.position[0],
                        hs.position[1],
                        hs.position[2] + 1.5,
                        Math.PI,
                        hs.title.split(' · ')[0]
                      );
                      setOpen(false);
                    }}
                  >
                    <span className="scenic-hs-num">{idx + 1}</span>
                    <span className="scenic-hs-name">{hs.title.split(' · ')[0]}</span>
                    <MapPin size={12} className="accent-icon" />
                  </button>
                ))}
          </div>
        </div>
      )}
    </aside>
  );
};
