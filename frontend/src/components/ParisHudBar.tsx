import React from 'react';
import { ArrowUpFromLine, Award, Bike, Ship } from 'lucide-react';
import type { BoatViewSpot } from '../engine/SeineBoat';
import type { EiffelDeckId } from '../data/parisBounds';
import { PARIS_STAMPS } from '../data/parisStamps';

interface ParisHudBarProps {
  ridingBike: boolean;
  aboardBoat: boolean;
  boatZone: string;
  playerY: number;
  stampCount: number;
  onToggleBike: () => void;
  onToggleBoat: () => void;
  onSelectBoatSpot: (spot: BoatViewSpot) => void;
  onGoEiffelDeck: (deck: EiffelDeckId | 'ground') => void;
  onOpenPassport: () => void;
}

export const ParisHudBar: React.FC<ParisHudBarProps> = ({
  ridingBike,
  aboardBoat,
  boatZone,
  playerY,
  stampCount,
  onToggleBike,
  onToggleBoat,
  onSelectBoatSpot,
  onGoEiffelDeck,
  onOpenPassport,
}) => {
  const onEiffel = playerY > 45;
  return (
    <div
      className="paris-mobility-bar"
      role="group"
      aria-label="巴黎户外骑行、游船、登塔与集章护照"
    >
      {!aboardBoat && !onEiffel && (
        <button
          type="button"
          className={`hud-glass mobility-chip ${ridingBike ? 'active' : ''}`}
          onClick={onToggleBike}
          title="骑乘巴黎复古单车，高速巡游杜乐丽花园、协和广场、香榭丽舍大道与大凯旋门 (快捷键 B)"
        >
          <Bike size={14} />
          <span>{ridingBike ? '停靠单车' : '骑单车游凯旋门'}</span>
        </button>
      )}
      <button
        type="button"
        className={`hud-glass mobility-chip ${aboardBoat ? 'active' : ''}`}
        onClick={onToggleBoat}
        title="登上塞纳河双层观光游船，贯通巴黎圣母院、卢浮宫、奥赛、亚历山大三世桥与埃菲尔铁塔"
      >
        <Ship size={14} />
        <span>{aboardBoat ? '下船回江岸' : '登塞纳河游船'}</span>
      </button>
      <button
        type="button"
        className={`hud-glass mobility-chip ${onEiffel ? 'active' : ''}`}
        onClick={() => onGoEiffelDeck(onEiffel ? 'ground' : 'summit')}
        title="乘观光电梯直达埃菲尔铁塔 1F (57m) / 2F (122m) / 塔顶 (282m)，360° 俯瞰全巴黎"
      >
        <ArrowUpFromLine size={14} />
        <span>{onEiffel ? '乘梯下铁塔' : '登埃菲尔铁塔'}</span>
      </button>
      <button
        type="button"
        className="hud-glass mobility-chip"
        onClick={onOpenPassport}
        title="查看巴黎 8 大经典地标集章护照，一键直达未打卡景点"
      >
        <Award size={14} />
        <span>
          巴黎护照 {stampCount}/{PARIS_STAMPS.length}
        </span>
      </button>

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
