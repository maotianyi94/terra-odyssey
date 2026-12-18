import React, { useState } from 'react';
import { Check, Dices, RotateCcw, X } from 'lucide-react';
import type { AvatarConfig, OutfitStyleId } from '../types';
import { faceShapes, cuts, tops } from '../engine/TravelerStyle';
import { portraits } from '../engine/Portrait';
import TravelerPreview from './TravelerPreview';

const palette = [
  '#1d3557',
  '#8b2635',
  '#2d6a4f',
  '#bc6c25',
  '#3a86ff',
  '#5e548e',
  '#323235',
  '#e7e1d4',
];
const skin = ['#f4dac9', '#f3cfb6', '#e2b99a', '#cba086', '#af826b', '#916c59', '#765547'];
const hair = ['#211c1c', '#2c221e', '#664336', '#a05835', '#bd9564', '#a8a39c', '#69334b'];
const kits: {
  id: OutfitStyleId;
  label: string;
  colors: string[];
  top: AvatarConfig['topStyle'];
  fit: AvatarConfig['trouserFit'];
}[] = [
  {
    id: 'parisian',
    label: '左岸漫步',
    colors: ['#1d3557', '#eee0c7', '#665b50', '#efeadf'],
    top: 'stripe',
    fit: 'straight',
  },
  {
    id: 'arctic',
    label: '极地暖橙',
    colors: ['#bc6c25', '#303745', '#29303b', '#503c30'],
    top: 'varsity',
    fit: 'wide',
  },
  {
    id: 'resort',
    label: '爱琴海岸',
    colors: ['#3877ac', '#e6f1eb', '#dad2be', '#f3f0e6'],
    top: 'vest',
    fit: 'wide',
  },
  {
    id: 'royal',
    label: '凡尔赛红',
    colors: ['#8b2635', '#e9c46a', '#302c33', '#241f1f'],
    top: 'plain',
    fit: 'taper',
  },
];
const titles = ['追光漫游者', '人文艺术巡礼家', '北极圈观星师', '环球机长', '四海摄影师'];
const tabs = ['面容与发型', '穿搭', '配饰', '名片'];
const pick = <T,>(values: T[]) => values[Math.floor(Math.random() * values.length)];
const fits = ['straight', 'taper', 'wide'] as const;
type Props = {
  avatar: AvatarConfig;
  onSave: (changes: Partial<AvatarConfig>) => Promise<boolean>;
  onClose: () => void;
};

export function AvatarWardrobeModal({ avatar, onSave, onClose }: Props) {
  // The initial profile may arrive after the user starts editing.
  const [changes, setChanges] = useState<Partial<AvatarConfig>>({});
  const draft = React.useMemo(() => ({ ...avatar, ...changes }), [avatar, changes]);
  const [previewed, setPreviewed] = useState<AvatarConfig>();
  const dialog = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    const previous = document.activeElement;
    dialog.current?.focus();
    return () => {
      if (previous instanceof HTMLElement) previous.focus();
    };
  }, []);
  function handleKeys(e: React.KeyboardEvent) {
    e.stopPropagation();
    if (e.key === 'Escape' && !saving) onClose();
    if (e.key !== 'Tab') return;
    const controls = dialog.current?.querySelectorAll<HTMLElement>('button:enabled, input:enabled');
    if (!controls?.length) return;
    const first = controls[0],
      last = controls[controls.length - 1];
    if (e.shiftKey && (e.target === first || e.target === dialog.current)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && e.target === last) {
      e.preventDefault();
      first.focus();
    }
  }
  const [tab, setTab] = useState(0);
  const [close, setClose] = useState(true);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const patch = (update: Partial<AvatarConfig>) => setChanges((prev) => ({ ...prev, ...update }));
  const female = draft.bodyModel !== 'male';
  function randomize() {
    patch({
      portrait: pick([...portraits]),
      faceShape: pick(faceShapes),
      hairCut: pick(cuts),
      hairColor: pick(hair),
      skinColor: pick(skin),
      hairStyle: 'natural',
      facialHair: Math.random() < 0.5 ? 'full' : 'light',
      primaryColor: pick(palette),
      accentColor: pick(palette),
      topStyle: pick(tops),
      trouserColor: pick(palette),
      trouserFit: pick([...fits]),
      shoeColor: pick(palette),
    });
  }
  function choices<K extends keyof AvatarConfig>(
    label: string,
    field: K,
    values: readonly AvatarConfig[K][],
    names: readonly string[]
  ) {
    return (
      <div className="form-group">
        <label>{label}</label>
        <div className="chip-grid">
          {values.map((id, i) => (
            <button
              key={String(id)}
              type="button"
              className="choice-chip"
              aria-pressed={(draft[field] ?? values[0]) === id}
              onClick={() => patch({ [field]: id })}
            >
              {names[i]}
            </button>
          ))}
        </div>
      </div>
    );
  }
  function swatches(
    label: string,
    field:
      | 'skinColor'
      | 'hairColor'
      | 'primaryColor'
      | 'accentColor'
      | 'trouserColor'
      | 'shoeColor'
      | 'hatColor',
    colors = palette
  ) {
    const value = draft[field] ?? (field === 'trouserColor' ? '#303c52' : '#e7e1d4');
    return (
      <div className="form-group">
        <label>{label}</label>
        <div className="swatch-row">
          {colors.map((color) => (
            <button
              key={color}
              className="color-swatch"
              aria-label={label + color}
              aria-pressed={color === value}
              style={{ backgroundColor: color }}
              onClick={() => patch({ [field]: color })}
            />
          ))}
          <input
            type="color"
            aria-label={'自定义' + label}
            title={'自定义' + label}
            value={value}
            onChange={(e) => patch({ [field]: e.target.value })}
          />
        </div>
      </div>
    );
  }
  return (
    <div className="modal-backdrop wardrobe-wrap" onKeyDown={handleKeys}>
      <div
        tabIndex={-1}
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-label="旅人衣橱"
        className="hud-glass wardrobe-studio"
      >
        <TravelerPreview avatar={draft} close={close} onZoom={setClose} onReady={setPreviewed} />
        <section className="wardrobe-options">
          <header>
            <h2>旅人衣橱</h2>
            <button className="tailor-tool" disabled={saving} onClick={randomize}>
              <Dices size={16} />
              随机搭配
            </button>
            <button
              className="icon-ghost-btn"
              disabled={saving}
              aria-label="放弃更改"
              onClick={onClose}
            >
              <X size={19} />
            </button>
          </header>
          <nav>
            {tabs.map((t, i) => (
              <button
                key={t}
                aria-pressed={tab === i}
                onClick={() => {
                  setTab(i);
                  setClose(i === 0);
                }}
              >
                {t}
              </button>
            ))}
          </nav>
          <fieldset className="wardrobe-scroll" disabled={saving} key={tab}>
            {tab === 0 && (
              <>
                {choices('体型', 'bodyModel', ['female', 'male'], ['女性', '男性'])}
                {choices('面孔', 'portrait', portraits, [
                  '东亚 · 清朗',
                  '东亚 · 沉静',
                  '南亚 · 明澈',
                  '经典',
                ])}
                {choices('脸型', 'faceShape', faceShapes, ['自然', '圆脸', '方脸', '心形', '长脸'])}
                {swatches('肤色', 'skinColor', skin)}
                {choices(
                  '发型',
                  'hairCut',
                  cuts,
                  female
                    ? ['长卷发', '齐颌短发', '侧分中长发', '蓬松波浪']
                    : ['自然短发', '贴头短发', '侧分背头', '蓬松卷发']
                )}
                {swatches('发色', 'hairColor', hair)}
                {!female && choices('胡须', 'facialHair', ['light', 'full'], ['淡胡茬', '络腮胡'])}
              </>
            )}
            {tab === 1 && (
              <>
                <div className="form-group">
                  <label>整套搭配</label>
                  <div className="outfit-grid">
                    {kits.map((k) => {
                      const [primaryColor, accentColor, trouserColor, shoeColor] = k.colors;
                      const selected =
                        draft.topStyle === k.top &&
                        draft.primaryColor === primaryColor &&
                        draft.accentColor === accentColor &&
                        draft.trouserColor === trouserColor &&
                        draft.shoeColor === shoeColor &&
                        draft.trouserFit === k.fit;
                      return (
                        <button
                          className="outfit-card"
                          key={k.id}
                          aria-pressed={selected}
                          onClick={() =>
                            patch({
                              outfitStyle: k.id,
                              topStyle: k.top,
                              trouserFit: k.fit,
                              primaryColor,
                              accentColor,
                              trouserColor,
                              shoeColor,
                            })
                          }
                        >
                          {k.label}
                          <span>
                            {k.colors.slice(0, 3).map((c) => (
                              <i key={c} style={{ background: c }} />
                            ))}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
                {choices('上衣', 'topStyle', tops, ['纯色', '海魂条纹', '运动拼色', '撞色叠穿'])}
                {swatches('上衣颜色', 'primaryColor')}
                {swatches('拼色与配饰', 'accentColor')}
                {choices('裤型', 'trouserFit', fits, ['直筒', '收脚', '宽松'])}
                {swatches('裤子颜色', 'trouserColor')}
                {swatches('鞋子颜色', 'shoeColor')}
              </>
            )}
            {tab === 2 && (
              <>
                {choices(
                  '帽饰',
                  'hairStyle',
                  ['natural', 'beret', 'explorerHat'],
                  ['不戴帽', '贝雷帽', '宽檐帽']
                )}
                {swatches('帽子颜色', 'hatColor')}
                {choices(
                  '随身装备',
                  'accessory',
                  ['none', 'camera', 'backpack', 'scarf'],
                  ['无', '相机', '背包', '围巾']
                )}
                {swatches('配饰颜色', 'accentColor')}
              </>
            )}
            {tab === 3 && (
              <>
                <div className="form-group">
                  <label htmlFor="avatar-nickname">旅人署名</label>
                  <input
                    id="avatar-nickname"
                    className="hud-input"
                    maxLength={18}
                    value={draft.nickname}
                    onChange={(e) => patch({ nickname: e.target.value })}
                  />
                </div>
                {choices('称号', 'title', titles, titles)}
              </>
            )}
          </fieldset>
          {failed && <p role="alert">保存失败，搭配仍在。请重试。</p>}
          <footer>
            <button
              className="tailor-tool"
              disabled={saving}
              onClick={() => {
                setChanges({});
                setFailed(false);
              }}
            >
              <RotateCcw size={15} />
              还原
            </button>
            <button
              disabled={
                saving ||
                ((draft.bodyModel !== avatar.bodyModel || draft.portrait !== avatar.portrait) &&
                  previewed !== draft)
              }
              className="hud-btn primary"
              onClick={async () => {
                setSaving(true);
                setFailed(false);
                try {
                  if (await onSave(changes)) onClose();
                  else setFailed(true);
                } catch {
                  setFailed(true);
                } finally {
                  setSaving(false);
                }
              }}
            >
              <Check size={16} />
              {saving ? '保存中…' : '保存形象'}
            </button>
          </footer>
        </section>
      </div>
    </div>
  );
}
