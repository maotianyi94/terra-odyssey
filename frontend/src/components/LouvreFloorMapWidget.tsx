import React, { useEffect, useState, useRef } from 'react';
import { ChevronDown, ChevronUp, Layers, Navigation } from 'lucide-react';
import type { Guide } from '../engine/LouvreRoute';
import type { OpenWorldController } from '../engine/OpenWorldScene';
import { Floor, StopId, levels, stops, axis, outdoorStops as outside } from '../data/paris';
import { rooms, stairs, roomAt } from '../data/palace';

interface Props {
  controller: OpenWorldController | null;
  hidden: boolean;
  onPerspective: () => void;
  currentFloor: Floor;
  playerCoords: [number, number, number];
  playerRotY: number;
  onTeleport: (x: number, y: number, z: number, heading?: number, label?: string) => void;
}
const hints: Record<Floor, string> = {
  B2: '南侧去德农馆，北侧去黎塞留馆，东侧去叙利馆。',
  B1: '德农馆南梯上 0F。中世纪遗址西侧通往金字塔。',
  '0F': '从金字塔西门下到 B2。馆外向西可走到杜乐丽花园。',
  '1F': '从 703 沿 709 向南，右转进大画廊，再右转到 711。',
  '2F': '北欧绘画展区东端的楼梯通往下层。',
};
const options = Object.values(stops);
const ids = Object.keys(stops) as StopId[];
const tours: [string, StopId[]][] = [
  ['镇馆三宝', ['venus', 'victory', 'mona']],
  ['德农绘画', ['grande', 'mona', 'cana', 'liberty', 'medusa']],
  ['古代文明', ['moat', 'sphinx', 'scribe']],
];
export const LouvreFloorMapWidget: React.FC<Props> = ({
  controller,
  hidden,
  onPerspective,
  currentFloor,
  playerCoords,
  playerRotY,
  onTeleport,
}) => {
  const [open, setOpen] = useState(false);
  const [level, setLevel] = useState<Floor>(currentFloor);
  useEffect(() => setLevel(currentFloor), [currentFloor]);
  const [trip, setTrip] = useState<{ guide: Guide; ids: StopId[]; index: number }>();
  const [notice, setNotice] = useState('');
  const request = useRef(0);
  async function start(ids: StopId[], index = 0) {
    const token = ++request.current;
    setNotice('正在规划路线…');
    try {
      const { Guide } = await import('../engine/LouvreRoute');
      if (token !== request.current) return;
      setTrip({ ids, index, guide: new Guide(ids[index]) });
      setOpen(false);
      setLevel(currentFloor);
      setNotice('');
    } catch {
      if (token === request.current) setNotice('路线加载失败，请重新选择');
    }
  }
  function cancel() {
    request.current++;
    setTrip(undefined);
    setNotice('');
  }
  if (hidden) return null;
  const [x, , z] = playerCoords;
  const view = controller?.viewpoint;
  const y = view?.y ?? playerCoords[1];
  const nav = controller && trip?.guide.update([x, z, y], controller.canWalk.bind(controller));
  const here = roomAt(x, z, y);
  let near: (typeof options)[number] | undefined;
  let nearest = 12;
  for (const stop of options) {
    if (stop.floor !== currentFloor) continue;
    const distance = Math.hypot(stop.x - x, stop.z - z);
    if (distance < nearest) {
      nearest = distance;
      near = stop;
    }
  }
  const far = level === '0F' && (x < -117 || z > 155 || z < -146 || x > 312);
  const scale = far ? 0.044 : 0.62;
  const u = (a: number) => (far ? 240 + a * scale : 78 + a * scale);
  const v = (a: number) => (far ? 68 + a * scale : 95 + a * scale);
  const eiffelLabel =
    y > 240 ? '埃菲尔铁塔 · 282m 塔顶' : y > 95 ? '埃菲尔铁塔 · 122m 2F' : y > 45 ? '埃菲尔铁塔 · 58m 1F' : null;
  const label =
    eiffelLabel ??
    near?.label ??
    (here ? here.name : currentFloor === '0F' ? (far ? '巴黎 · 历史轴线' : '拿破仑广场') : '楼梯');
  return (
    <aside className="louvre-floor-widget" aria-label="卢浮宫导览">
      <button
        type="button"
        aria-expanded={open}
        className="hud-glass louvre-floor-toggle"
        onClick={() => setOpen(!open)}
      >
        <span className={'floor-badge-tag floor-' + currentFloor.toLowerCase()}>{currentFloor}</span>
        <span className="louvre-zone-text">{label}</span>
        <Layers size={13} />
        <span className="louvre-map-hint">地图与导览</span>
        {open ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
      </button>
      {trip && nav && (
        <div className="hud-glass tour-guide">
          {nav.heading != null && (
            <span
              className="tour-compass"
              style={{ transform: 'rotate(' + ((view?.yaw ?? 0) + Math.PI - nav.heading) + 'rad)' }}
            >
              ↑
            </span>
          )}
          <div>
            <strong>
              {trip.ids.length > 1 && trip.index + 1 + '/' + trip.ids.length + ' · '}
              {stops[trip.guide.id].label}
            </strong>
            <div>
              {nav.instruction}
              {nav.heading != null && ' · 余 ' + Math.ceil(nav.remaining) + ' m'}
            </div>
          </div>
          {nav.arrived && trip.index + 1 < trip.ids.length && (
            <button onClick={() => start(trip.ids, trip.index + 1)}>下一站</button>
          )}
          {!nav.arrived && nav.heading == null && (
            <button
              onClick={() => {
                const p = stops.entrance;
                onTeleport(p.x, 0, p.z, p.heading, p.label);
                setOpen(false);
              }}
            >
              回入口
            </button>
          )}
          <button aria-label="结束导览" onClick={cancel}>
            ×
          </button>
        </div>
      )}
      {notice && <div className="hud-glass tour-guide">{notice}</div>}
      {open && (
        <div
          className="hud-glass louvre-floor-panel"
          style={trip ? { maxHeight: 'calc(100dvh - 200px)' } : undefined}
        >
          <div className="louvre-floor-tabs">
            {(Object.keys(levels) as Floor[]).map((f) => (
              <button
                type="button"
                key={f}
                aria-pressed={level === f}
                onClick={() => setLevel(f)}
                className={'louvre-tab-btn ' + (level === f ? 'active' : '')}
              >
                <strong>{f}</strong>
              </button>
            ))}
          </div>
          <div className="louvre-svg-wrap">
            <svg viewBox="0 0 272 190" className="louvre-svg-map" aria-label="米制平面示意图">
              <g transform={`translate(20 25) rotate(${(-axis * 180) / Math.PI})`}>
                <path d="M0 -10 L-4 4 L0 1 L4 4Z" fill="#e3c280" />
                <text y={15} textAnchor="middle" fill="white" fontSize={9}>
                  N
                </text>
              </g>
              {!far &&
                rooms
                  .filter((r) =>
                    level === '0F' ? r.floor === '0F' || r.floor === '1F' : r.floor === level
                  )
                  .map(({ box: [a, b, c, d], name, floor }, i) => (
                    <g key={i}>
                      <rect
                        x={u(a)}
                        y={v(c)}
                        width={(b - a) * scale}
                        height={(d - c) * scale}
                        rx={1}
                        stroke="#98aaba"
                        strokeWidth=".6"
                        fill={
                          level !== floor
                            ? '#405162'
                            : name === '711'
                              ? '#387592'
                              : name === '700' || name === '702'
                                ? '#984938'
                                : '#657577'
                        }
                        opacity={level !== floor ? 0.22 : 0.94}
                      />
                      {b - a > 18 && floor === level && (
                        <text
                          x={u((a + b) / 2)}
                          y={v((c + d) / 2) + 2.5}
                          fontSize="7"
                          fill="white"
                          textAnchor="middle"
                        >
                          {name}
                        </text>
                      )}
                    </g>
                  ))}
              {!far &&
                stairs
                  .filter((t) => t.to === levels[level] || t.from === levels[level])
                  .map((t, i) => (
                    <path
                      key={i}
                      d={`M${u(t.x)} ${v(t.z)} l${t.dx * scale} ${t.dz * scale}`}
                      stroke="#f9ce78"
                      strokeWidth="3"
                    />
                  ))}
              {level === '0F' &&
                (far ? (
                  <>
                    <path d="M95 56 L188 64 L230 68 L240 68" stroke="#efc078" strokeWidth="2" fill="none" />
                    {['etoile', 'concorde', 'entrance', 'eiffel', 'maillot'].map((key, i) => {
                      const p = stops[key as keyof typeof stops];
                      return (
                        <g key={key}>
                          <circle cx={u(p.x)} cy={v(p.z)} r="2" fill="#fed789" />
                          <text
                            x={u(p.x)}
                            y={v(p.z) + (i === 0 || i === 2 ? 18 : -9)}
                            textAnchor="middle"
                            fontSize="9"
                            fill="white"
                          >
                            {p.label}
                          </text>
                        </g>
                      );
                    })}
                  </>
                ) : (
                  <>
                    <rect x={u(-17.5)} y={v(-17.5)} width="21.7" height="21.7" className="svg-pyramid" />
                    <text x="78" y="118" fontSize="8" textAnchor="middle" fill="white">
                      金字塔
                    </text>
                  </>
                ))}
              {!far &&
                nav?.path.slice(1).map(([a, b, h], i) => {
                  const [sx, sz, sy] = nav.path[i];
                  if (levels[level] !== h && levels[level] !== sy && !(i === 0 && level === currentFloor))
                    return null;
                  return (
                    <path
                      key={i}
                      d={`M${u(sx)} ${v(sz)} L${u(a)} ${v(b)}`}
                      stroke="#6fffe3"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                    />
                  );
                })}
              {!far && trip && stops[trip.guide.id].floor === level && (
                <circle
                  cx={u(stops[trip.guide.id].x)}
                  cy={v(trip.guide.id === 'mona' ? 96.72 : stops[trip.guide.id].z)}
                  r="3"
                  fill="#80ffdc"
                  stroke="#152333"
                />
              )}
              {level === currentFloor && (
                <g transform={`translate(${u(x)},${v(z)}) rotate(${90 - (playerRotY * 180) / Math.PI})`}>
                  <circle r="6" className="svg-player-pulse" />
                  <polygon points="7,0 -4,-4 -2,0 -4,4" className="svg-player-arrow" />
                </g>
              )}
              <path d={`M12 172 v4 h${scale * (far ? 1000 : 50)} v-4`} stroke="white" fill="none" />
              <text x="12" y="169" fontSize="8" fill="white">
                {far ? '1 km' : '50 m'}
              </text>
            </svg>
          </div>
          <div className="louvre-stair-guide">{hints[level]}</div>
          <div className="tour-options">
            {tours.map(([label, path]) => (
              <button
                key={label}
                title={path.map((id) => stops[id].label).join(' → ')}
                onClick={() => start(path)}
              >
                {label} · {path.length}站
              </button>
            ))}
          </div>
          <div className="louvre-quick-title">点地点直达 · 下方为直线距离</div>
          <div className="louvre-quick-grid" key={level}>
            {ids
              .filter((id) => stops[id].floor === level)
              .map((id) => {
                const p = stops[id];
                return (
                  <div key={id} className="tour-stop">
                    <button
                      key={p.label}
                      type="button"
                      className="louvre-spot-chip"
                      onClick={() => {
                        cancel();
                        onTeleport(p.x, levels[p.floor], p.z, p.heading, p.label);
                        setOpen(false);
                      }}
                    >
                      <div className="spot-chip-top">
                        <Navigation size={10} />
                        <strong>{p.label}</strong>
                      </div>
                      <span>
                        {Math.round(Math.hypot(p.x - x, p.z - z))} m · {p.detail}
                      </span>
                    </button>
                    {!outside.has(id) && (
                      <button aria-label={'步行至' + p.label} onClick={() => start([id])}>
                        步行
                      </button>
                    )}
                  </div>
                );
              })}
          </div>
          <button type="button" className="louvre-tab-btn" onClick={onPerspective}>
            切换第一 / 第三人称 · V
          </button>
          <small>第一人称下可用双指或滚轮缩放</small>
          <small>
            馆内为示意复原 ·{' '}
            <a style={{ color: 'inherit' }} href="./paris/SOURCES.txt" target="_blank" rel="noreferrer">
              © OpenStreetMap · OpenFreeMap
            </a>
          </small>
        </div>
      )}
    </aside>
  );
};
