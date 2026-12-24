import React from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpFromLine,
  Award,
  Bike,
  Car,
  Megaphone,
  Plane,
  Ship,
} from 'lucide-react';
import type { BoatViewSpot } from '../engine/SeineBoat';
import type { EiffelDeckId } from '../data/parisBounds';
import { PARIS_STAMPS } from '../data/parisStamps';
import type { PlayerVehicleMode } from '../engine/PlayerVehicles';

interface ParisHudBarProps {
  vehicleMode: PlayerVehicleMode;
  ridingBike: boolean;
  aboardBoat: boolean;
  boatZone: string;
  playerY: number;
  stampCount: number;
  onToggleBike: () => void;
  onSetVehicleMode: (mode: PlayerVehicleMode) => void;
  onHonkHorn: () => void;
  onHeliVert: (dir: -1 | 0 | 1) => void;
  onToggleBoat: () => void;
  onSelectBoatSpot: (spot: BoatViewSpot) => void;
  onGoEiffelDeck: (deck: EiffelDeckId | 'ground') => void;
  onOpenPassport: () => void;
}

export const ParisHudBar: React.FC<ParisHudBarProps> = ({
  vehicleMode,
  ridingBike,
  aboardBoat,
  boatZone,
  playerY,
  stampCount,
  onToggleBike,
  onSetVehicleMode,
  onHonkHorn,
  onHeliVert,
  onToggleBoat,
  onSelectBoatSpot,
  onGoEiffelDeck,
  onOpenPassport,
}) => {
  const onEiffel = playerY > 45 && vehicleMode !== 'heli';
  const inCar = vehicleMode === 'car';
  const inHeli = vehicleMode === 'heli';

  return (
    <div
      className="paris-mobility-bar"
      role="group"
      aria-label="巴黎海陆空载具、登塔与集章护照"
    >
      {!aboardBoat && !onEiffel && (
        <>
          <button
            type="button"
            className={`hud-glass mobility-chip ${ridingBike ? 'active' : ''}`}
            onClick={onToggleBike}
            title="骑乘巴黎复古单车巡游香榭丽舍大道与凯旋门 (快捷键 B)"
          >
            <Bike size={14} />
            <span>{ridingBike ? '停靠单车' : '单车'}</span>
          </button>
          <button
            type="button"
            className={`hud-glass mobility-chip ${inCar ? 'active' : ''}`}
            onClick={() => onSetVehicleMode(inCar ? 'none' : 'car')}
            title="驾驶法式复古敞篷跑车，按空格鸣笛吸引路人挥手，按 V 切车内驾驶视角"
          >
            <Car size={14} />
            <span>{inCar ? '下车' : '敞篷车'}</span>
          </button>
          <button
            type="button"
            className={`hud-glass mobility-chip ${inHeli ? 'active' : ''}`}
            onClick={() => onSetVehicleMode(inHeli ? 'none' : 'heli')}
            title="起飞观光直升机，360° 高空掠过埃菲尔铁塔与卢浮宫（空格上升 · Q/C 下降）"
          >
            <Plane size={14} />
            <span>{inHeli ? '降落收机' : '直升机'}</span>
          </button>
        </>
      )}
      <button
        type="button"
        className={`hud-glass mobility-chip ${aboardBoat ? 'active' : ''}`}
        onClick={onToggleBoat}
        title="登上塞纳河双层观光游船"
      >
        <Ship size={14} />
        <span>{aboardBoat ? '下船' : '游船'}</span>
      </button>
      <button
        type="button"
        className={`hud-glass mobility-chip ${onEiffel ? 'active' : ''}`}
        onClick={() => onGoEiffelDeck(onEiffel ? 'ground' : 'summit')}
        title="乘观光电梯直达埃菲尔铁塔 1F / 2F / 282m 塔顶"
      >
        <ArrowUpFromLine size={14} />
        <span>{onEiffel ? '下铁塔' : '铁塔'}</span>
      </button>
      <button
        type="button"
        className="hud-glass mobility-chip"
        onClick={onOpenPassport}
        title="查看巴黎地标集章、Citywalk 路线与摄影挑战"
      >
        <Award size={14} />
        <span>
          护照 {stampCount}/{PARIS_STAMPS.length}
        </span>
      </button>

      {inCar && (
        <div
          className="boat-deck-bar"
          role="group"
          aria-label="敞篷车驾驶控制"
          style={{ display: 'flex', gap: 4, flexWrap: 'wrap', justifyContent: 'flex-end' }}
        >
          <button
            type="button"
            className="hud-glass mobility-chip active"
            style={{ padding: '4px 10px', fontSize: 11 }}
            onClick={onHonkHorn}
            title="按喇叭 (空格) · 附近路人会回头挥手致意"
          >
            <Megaphone size={12} />
            <span>按喇叭 (Space)</span>
          </button>
          <button
            type="button"
            className="hud-glass mobility-chip"
            style={{ padding: '4px 10px', fontSize: 11 }}
            onClick={() => onSetVehicleMode('none')}
          >
            <span>停靠下车</span>
          </button>
        </div>
      )}

      {inHeli && (
        <div
          className="boat-deck-bar"
          role="group"
          aria-label="观光直升机高度控制"
          style={{ display: 'flex', gap: 4, flexWrap: 'wrap', justifyContent: 'flex-end' }}
        >
          <button
            type="button"
            className="hud-glass mobility-chip active"
            style={{ padding: '4px 10px', fontSize: 11 }}
            onPointerDown={() => onHeliVert(1)}
            onPointerUp={() => onHeliVert(0)}
            onPointerLeave={() => onHeliVert(0)}
            onPointerCancel={() => onHeliVert(0)}
          >
            <ArrowUp size={12} />
            <span>上升 (Space)</span>
          </button>
          <button
            type="button"
            className="hud-glass mobility-chip"
            style={{ padding: '4px 10px', fontSize: 11 }}
            onPointerDown={() => onHeliVert(-1)}
            onPointerUp={() => onHeliVert(0)}
            onPointerLeave={() => onHeliVert(0)}
            onPointerCancel={() => onHeliVert(0)}
          >
            <ArrowDown size={12} />
            <span>下降 (Q)</span>
          </button>
          <span
            className="hud-glass mobility-chip"
            style={{ padding: '4px 9px', fontSize: 11, cursor: 'default' }}
          >
            高度 {Math.max(0, Math.round(playerY))}m
          </span>
        </div>
      )}

      {onEiffel && (
        <div
          className="boat-deck-bar"
          role="group"
          aria-label="埃菲尔铁塔观景层切换"
          style={{ display: 'flex', gap: 4, flexWrap: 'wrap', justifyContent: 'flex-end' }}
        >
          {(
            [
              ['1F', '1F 57m', playerY >= 45 && playerY <= 95],
              ['2F', '2F 122m', playerY > 95 && playerY <= 240],
              ['summit', '塔顶 282m', playerY > 240],
              ['ground', '回地面', false],
            ] as const
          ).map(([deck, label, active]) => (
            <button
              key={deck}
              type="button"
              className={`hud-glass mobility-chip ${active ? 'active' : ''}`}
              style={{ padding: '4px 9px', fontSize: 11 }}
              onClick={() => onGoEiffelDeck(deck)}
            >
              <span>{label}</span>
            </button>
          ))}
        </div>
      )}

      {aboardBoat && (
        <div
          className="boat-deck-bar"
          role="group"
          aria-label="游船观景层切换"
          style={{ display: 'flex', gap: 4, flexWrap: 'wrap', justifyContent: 'flex-end' }}
        >
          {(
            [
              ['upper', '2F露台', '2F'],
              ['lower', '1F玻璃舱', '1F'],
              ['bow', '船头甲板', '船头'],
              ['stern', '船尾甲板', '船尾'],
            ] as const
          ).map(([spot, label, key]) => (
            <button
              key={spot}
              type="button"
              className={`hud-glass mobility-chip ${boatZone.includes(key) ? 'active' : ''}`}
              style={{ padding: '4px 9px', fontSize: 11 }}
              onClick={() => onSelectBoatSpot(spot)}
            >
              <span>{label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
