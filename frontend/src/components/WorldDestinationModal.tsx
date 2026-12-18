import React, { useState } from 'react';
import {
  CheckCircle2,
  Compass,
  Globe,
  MapPin,
  Navigation,
  Plane,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import { WORLD_DESTINATIONS, createWildernessDestination } from '../data/worldDestinations';
import { DestinationConfig } from '../types';

interface WorldDestinationModalProps {
  open: boolean;
  currentDestination: DestinationConfig;
  visitedIds: string[];
  onDirectTeleport: (dest: DestinationConfig) => void;
  onFlyByAirplane: (dest: DestinationConfig) => void;
  onEnterFreeEarthFlight: () => void;
  onClose: () => void;
}

export const WorldDestinationModal: React.FC<WorldDestinationModalProps> = ({
  open,
  currentDestination,
  visitedIds,
  onDirectTeleport,
  onFlyByAirplane,
  onEnterFreeEarthFlight,
  onClose,
}) => {
  const [customLat, setCustomLat] = useState<string>('64.1466');
  const [customLng, setCustomLng] = useState<string>('-21.9426');

  if (!open) return null;

  const lat = Number(customLat), lng = Number(customLng);
  const validLat = customLat.trim() !== '' && Math.abs(lat) <= 90;
  const validLng = customLng.trim() !== '' && Math.abs(lng) <= 180;
  const valid = validLat && validLng;
  const handleCustomGo = (viaPlane: boolean) => {
    if (!valid) return;
    const wild = createWildernessDestination(lat, lng);
    if (viaPlane) {
      onFlyByAirplane(wild);
    } else {
      onDirectTeleport(wild);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <section
        className="hud-glass world-dest-modal"
        onClick={(e) => e.stopPropagation()}
        aria-label="切换世界目的地与3D飞机环球航线"
      >
        <header className="dest-modal-header">
          <div className="dest-modal-title-group">
            <Globe size={20} className="sky-icon" />
            <div>
              <h2>世界目的地切换 · 环球航线台</h2>
              <p>
                任选世界奇观：点击<strong>「直接前往」</strong>0秒落地漫游，或点<strong>「坐飞机飞往」</strong>体验3D地球航线
              </p>
            </div>
          </div>

          <div className="dest-modal-header-actions">
            <button
              type="button"
              className="hud-btn warm-cta compact-cta"
              onClick={onEnterFreeEarthFlight}
            >
              <Plane size={14} />
              <span>自由驾驶飞机看地球</span>
            </button>
            <button
              type="button"
              className="hud-glass circle-icon-btn"
              onClick={onClose}
              aria-label="关闭目的地切换面板"
            >
              <X size={16} />
            </button>
          </div>
        </header>

        {/* Curated 6 World Wonders Grid — Each Card has Direct Switch AND 3D Airplane Flight */}
        <div className="dest-cards-grid">
          {WORLD_DESTINATIONS.map((dest) => {
            const isCurrent = currentDestination.id === dest.id;
            const isVisited = visitedIds.includes(dest.id);
            return (
              <article
                key={dest.id}
                className={`dest-choice-card ${isCurrent ? 'is-current' : ''}`}
                style={{ '--dest-accent': dest.accentHex } as React.CSSProperties}
              >
                <div className="dest-card-top">
                  <div className="dest-card-badges">
                    <span className="dest-country-tag">{dest.country}</span>
                    <span className="dest-region-tag">{dest.regionTag}</span>
                    {dest.auroraCapable && (
                      <span className="dest-aurora-tag">
                        <Sparkles size={11} /> 极光带
                      </span>
                    )}
                  </div>
                  {isCurrent ? (
                    <span className="dest-status-pill current">当前所在</span>
                  ) : isVisited ? (
                    <span className="dest-status-pill visited">
                      <CheckCircle2 size={11} /> 已到访
                    </span>
                  ) : null}
                </div>

                <h3 className="dest-card-name">{dest.name}</h3>
                <p className="dest-card-en">
                  {dest.englishName} · {Math.abs(dest.lat).toFixed(2)}°
                  {dest.lat >= 0 ? 'N' : 'S'}, {Math.abs(dest.lng).toFixed(2)}°
                  {dest.lng >= 0 ? 'E' : 'W'}
                </p>
                <p className="dest-card-tagline">{dest.tagline}</p>

                <div className="dest-card-actions">
                  <button
                    type="button"
                    className="dest-btn direct-btn"
                    onClick={() => onDirectTeleport(dest)}
                  >
                    <Zap size={14} />
                    <span>{isCurrent ? '回到起点' : '直接前往'}</span>
                  </button>
                  <button
                    type="button"
                    className="dest-btn fly-btn"
                    onClick={() => onFlyByAirplane(dest)}
                  >
                    <Plane size={14} />
                    <span>坐飞机飞往</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>

        {/* Free Earth Latitude/Longitude Coordinate Teleport or Flight */}
        <footer className="dest-custom-coord-bar">
          <div className="coord-bar-label">
            <Compass size={15} className="sky-icon" />
            <span>探索地球任意经纬度（如冰岛雷克雅未克 64.15, -21.94）：</span>
          </div>
          <div className="coord-inputs-row">
            <label className="coord-field">
              <span>纬度 Lat</span>
              <input
                type="number"
                step="any"
                min="-90"
                max="90"
                aria-invalid={!validLat}
                value={customLat}
                onChange={(e) => setCustomLat(e.target.value)}
              />
            </label>
            <label className="coord-field">
              <span>经度 Lng</span>
              <input
                type="number"
                step="any"
                min="-180"
                max="180"
                aria-invalid={!validLng}
                value={customLng}
                onChange={(e) => setCustomLng(e.target.value)}
              />
            </label>
            <button
              type="button"
              className="dest-btn direct-btn compact"
              disabled={!valid}
              onClick={() => handleCustomGo(false)}
            >
              <MapPin size={13} />
              <span>直接落地该坐标</span>
            </button>
            <button
              type="button"
              className="dest-btn fly-btn compact"
              disabled={!valid}
              onClick={() => handleCustomGo(true)}
            >
              <Navigation size={13} />
              <span>开飞机飞往该坐标</span>
            </button>
          </div>
          {!valid && <span role="alert">请输入有效坐标，纬度为 −90 至 90，经度为 −180 至 180。</span>}
        </footer>
      </section>
    </div>
  );
};
