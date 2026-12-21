import React, { useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Eye,
  Hand,
  MapPin,
  Sparkles,
  Sun,
  User,
  X,
} from 'lucide-react';
import {
  VRM_PRESETS,
  type VrmPresetId,
  type VrmProtoMode,
} from '../engine/VrmAvatarEngine';

export type ProtoSceneId =
  | 'louvre_sunset'
  | 'louvre_day'
  | 'louvre_711'
  | 'shanghai_bund';

export type ProtoCameraId = 'portrait' | 'fullbody' | 'roam';

interface VrmPrototypePanelProps {
  mode: VrmProtoMode;
  presetId: VrmPresetId;
  activeCamera: ProtoCameraId;
  activeScene: ProtoSceneId | null;
  onChangeMode: (next: VrmProtoMode) => void;
  onChangePreset: (next: VrmPresetId) => void;
  onChangeCamera: (next: ProtoCameraId) => void;
  onSelectScene: (scene: ProtoSceneId) => void;
  onTriggerWave: () => void;
  onClose: () => void;
}

const PRESET_LIST: VrmPresetId[] = ['female_a', 'female_b', 'male_a', 'male_b'];

export const VrmPrototypePanel: React.FC<VrmPrototypePanelProps> = ({
  mode,
  presetId,
  activeCamera,
  activeScene,
  onChangeMode,
  onChangePreset,
  onChangeCamera,
  onSelectScene,
  onTriggerWave,
  onClose,
}) => {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <aside
      className={`hud-glass vrm-proto-dock ${collapsed ? 'is-collapsed' : ''}`}
      aria-label="新版 VRM 2.5D 角色融合实机原型对比台"
    >
      <div className="vrm-proto-header">
        <div className="vrm-proto-title-wrap">
          <span className="vrm-proto-badge">PROTOTYPE</span>
          <strong className="vrm-proto-title">VRM 2.5D 写实场景融合对比台</strong>
          <span className="vrm-proto-sub">建筑/天空/藏品 100% 原样保留 · 仅升级人物</span>
        </div>
        <div className="vrm-proto-head-actions">
          <button
            type="button"
            className="vrm-proto-icon-btn"
            onClick={() => setCollapsed((v) => !v)}
            title={collapsed ? '展开对比控制项' : '折叠面板'}
          >
            {collapsed ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
          </button>
          <button
            type="button"
            className="vrm-proto-icon-btn"
            onClick={onClose}
            title="收起原型对比台（顶部可随时重开）"
          >
            <X size={15} />
          </button>
        </div>
      </div>

      {!collapsed && (
        <div className="vrm-proto-body">
          {/* Row 1: Shading Mode A/B/C */}
          <div className="vrm-proto-row">
            <span className="vrm-proto-label">
              <Sparkles size={12} /> 渲染风格
            </span>
            <div className="vrm-proto-chips">
              <button
                type="button"
                className={`vrm-chip ${mode === '2.5d' ? 'active accent' : ''}`}
                onClick={() => onChangeMode('2.5d')}
              >
                ✨ VRM 2.5D 融合（无黑边）
              </button>
              <button
                type="button"
                className={`vrm-chip ${mode === 'toon' ? 'active' : ''}`}
                onClick={() => onChangeMode('toon')}
              >
                🎨 VRM 经典三渲二（微轮廓）
              </button>
              <button
                type="button"
                className={`vrm-chip ${mode === 'off' ? 'active legacy' : ''}`}
                onClick={() => onChangeMode('off')}
              >
                🏛️ 旧版写实人物对比
              </button>
            </div>
          </div>

          {/* Row 2: CC0 VRM Traveler Presets */}
          {mode !== 'off' && (
            <div className="vrm-proto-row">
              <span className="vrm-proto-label">
                <User size={12} /> 旅人预设
              </span>
              <div className="vrm-proto-chips">
                {PRESET_LIST.map((pid) => {
                  const meta = VRM_PRESETS[pid];
                  return (
                    <button
                      key={pid}
                      type="button"
                      className={`vrm-chip ${presetId === pid ? 'active' : ''}`}
                      onClick={() => onChangePreset(pid)}
                      title={meta.subtitle}
                    >
                      {meta.shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Row 3: Inspection Camera & Motion Test */}
          <div className="vrm-proto-row">
            <span className="vrm-proto-label">
              <Camera size={12} /> 检视镜头
            </span>
            <div className="vrm-proto-chips">
              <button
                type="button"
                className={`vrm-chip ${activeCamera === 'portrait' ? 'active' : ''}`}
                onClick={() => onChangeCamera('portrait')}
              >
                <Eye size={12} /> 近景特写（眼神/飘发）
              </button>
              <button
                type="button"
                className={`vrm-chip ${activeCamera === 'fullbody' ? 'active' : ''}`}
                onClick={() => onChangeCamera('fullbody')}
              >
                全身比例
              </button>
              <button
                type="button"
                className={`vrm-chip ${activeCamera === 'roam' ? 'active' : ''}`}
                onClick={() => onChangeCamera('roam')}
              >
                漫游跟拍（WASD/摇杆）
              </button>
              <button
                type="button"
                className="vrm-chip action"
                onClick={onTriggerWave}
              >
                <Hand size={12} /> 挥手微笑
              </button>
            </div>
          </div>

          {/* Row 4: Cross-Lighting Real World Scene Teleports */}
          <div className="vrm-proto-row">
            <span className="vrm-proto-label">
              <MapPin size={12} /> 光影实测
            </span>
            <div className="vrm-proto-chips">
              <button
                type="button"
                className={`vrm-chip ${activeScene === 'louvre_sunset' ? 'active' : ''}`}
                onClick={() => onSelectScene('louvre_sunset')}
              >
                <Sun size={12} /> 卢浮宫·落日金辉
              </button>
              <button
                type="button"
                className={`vrm-chip ${activeScene === 'louvre_day' ? 'active' : ''}`}
                onClick={() => onSelectScene('louvre_day')}
              >
                卢浮宫·晴空日光
              </button>
              <button
                type="button"
                className={`vrm-chip ${activeScene === 'louvre_711' ? 'active' : ''}`}
                onClick={() => onSelectScene('louvre_711')}
              >
                711 蒙娜丽莎厅·室内光
              </button>
              <button
                type="button"
                className={`vrm-chip ${activeScene === 'shanghai_bund' ? 'active' : ''}`}
                onClick={() => onSelectScene('shanghai_bund')}
              >
                上海外滩·璀璨夜景
              </button>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
};
