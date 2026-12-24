import React, { useState } from 'react';
import { Check, Dices, RotateCcw, Sparkles, X } from 'lucide-react';
import type {
  AvatarConfig,
  BottomStyle,
  EyewearId,
  FaceSculptKey,
  OutfitStyleId,
  ShoeStyle,
} from '../types';
import { faceShapes, femaleCuts, maleCuts, wardrobeTops } from '../engine/TravelerStyle';
import { portraits } from '../engine/Portrait';
import TravelerPreview, { type PreviewZoomMode } from './TravelerPreview';

const palette = [
  '#1d3557',
  '#8b2635',
  '#2d6a4f',
  '#bc6c25',
  '#3a86ff',
  '#5e548e',
  '#323235',
  '#d8cfc2',
  '#6b4c35',
  '#f4efe6',
];
const skin = [
  '#f7e4d6',
  '#f4dac9',
  '#f3cfb6',
  '#e2b99a',
  '#cba086',
  '#af826b',
  '#916c59',
  '#765547',
];
const hair = [
  '#181515',
  '#211c1c',
  '#2c221e',
  '#4e3328',
  '#664336',
  '#a05835',
  '#bd9564',
  '#a8a39c',
  '#69334b',
];

const kits: {
  id: OutfitStyleId;
  label: string;
  colors: [string, string, string, string];
  top: NonNullable<AvatarConfig['topStyle']>;
  bottom: BottomStyle;
  shoe: ShoeStyle;
  fit: NonNullable<AvatarConfig['trouserFit']>;
}[] = [
  {
    id: 'parisian',
    label: '左岸风衣',
    colors: ['#4a3b32', '#efe7da', '#24344d', '#2b231e'],
    top: 'trench',
    bottom: 'jeans',
    shoe: 'boots',
    fit: 'straight',
  },
  {
    id: 'louvre',
    label: '卢浮雅集',
    colors: ['#8b2635', '#f8fafc', '#181f2a', '#f5f5f4'],
    top: 'plain',
    bottom: 'tailored',
    shoe: 'classic',
    fit: 'taper',
  },
  {
    id: 'arctic',
    label: '极地探险',
    colors: ['#bc6c25', '#2a3342', '#262e3a', '#3b2d23'],
    top: 'vest',
    bottom: 'cargo',
    shoe: 'boots',
    fit: 'wide',
  },
  {
    id: 'resort',
    label: '爱琴假日',
    colors: ['#1d3557', '#f4efe6', '#dfd7c7', '#fafaf9'],
    top: 'stripe',
    bottom: 'palazzo',
    shoe: 'sneakers',
    fit: 'wide',
  },
  {
    id: 'royal',
    label: '凡尔赛红',
    colors: ['#7f1d32', '#e9c46a', '#1e2430', '#241f1f'],
    top: 'trench',
    bottom: 'tailored',
    shoe: 'classic',
    fit: 'taper',
  },
  {
    id: 'nordic',
    label: '北欧极简',
    colors: ['#d8cfc2', '#f8fafc', '#2c333f', '#f8fafc'],
    top: 'turtleneck',
    bottom: 'tailored',
    shoe: 'sneakers',
    fit: 'straight',
  },
  {
    id: 'academy',
    label: '塞纳学院',
    colors: ['#1e3a5f', '#ebe4d6', '#283c59', '#f8fafc'],
    top: 'varsity',
    bottom: 'jeans',
    shoe: 'sneakers',
    fit: 'straight',
  },
  {
    id: 'midnight',
    label: '午夜画廊',
    colors: ['#1f232a', '#8b2635', '#161920', '#1c1917'],
    top: 'trench',
    bottom: 'palazzo',
    shoe: 'boots',
    fit: 'wide',
  },
];

const FACE_REGIONS: {
  id: string;
  label: string;
  sliders: { key: FaceSculptKey; label: string; minHint: string; maxHint: string }[];
}[] = [
  {
    id: 'brow',
    label: '眉毛',
    sliders: [
      { key: 'browHeight', label: '眉位高低', minHint: '低敛', maxHint: '高挑' },
      { key: 'browTilt', label: '眉峰挑度', minHint: '平柔', maxHint: '扬峰' },
      { key: 'browSpacing', label: '眉头间距', minHint: '紧凑', maxHint: '舒展' },
    ],
  },
  {
    id: 'eye',
    label: '眼睛',
    sliders: [
      { key: 'eyeSize', label: '眼睛大小', minHint: '内敛', maxHint: '灵动' },
      { key: 'eyeOpen', label: '眼睑开合', minHint: '细长', maxHint: '圆杏' },
      { key: 'eyeSpacing', label: '眼距宽窄', minHint: '聚拢', maxHint: '宽距' },
      { key: 'eyeTilt', label: '眼尾弧度', minHint: '微垂', maxHint: '上扬' },
    ],
  },
  {
    id: 'nose',
    label: '鼻子',
    sliders: [
      { key: 'noseBridge', label: '山根鼻梁', minHint: '柔和', maxHint: '高挺' },
      { key: 'noseWidth', label: '鼻翼宽窄', minHint: '精致', maxHint: '饱满' },
      { key: 'noseTip', label: '鼻尖翘度', minHint: '微垂', maxHint: '微翘' },
    ],
  },
  {
    id: 'contour',
    label: '轮廓',
    sliders: [
      { key: 'cheekWidth', label: '颧骨立体', minHint: '平缓', maxHint: '骨感' },
      { key: 'jawWidth', label: '下颌宽窄', minHint: 'V脸', maxHint: '方颌' },
      { key: 'chinLength', label: '下巴长短', minHint: '短巧', maxHint: '修长' },
    ],
  },
  {
    id: 'mouth',
    label: '嘴巴',
    sliders: [
      { key: 'mouthWidth', label: '唇形宽窄', minHint: '小巧', maxHint: '舒展' },
      { key: 'lipFullness', label: '嘴唇厚薄', minHint: '清薄', maxHint: '丰盈' },
      { key: 'mouthCorner', label: '嘴角弧度', minHint: '清冷', maxHint: '微笑' },
    ],
  },
];

const ALL_SCULPT_KEYS: FaceSculptKey[] = FACE_REGIONS.flatMap((r) => r.sliders.map((s) => s.key));

const titles = ['追光漫游者', '人文艺术巡礼家', '北极圈观星师', '环球机长', '四海摄影师'];
const tabs = ['五官', '发型', '穿搭', '配饰', '名片'];
const pick = <T,>(values: readonly T[]) => values[Math.floor(Math.random() * values.length)];
const fits = ['straight', 'taper', 'wide'] as const;
const bottoms: BottomStyle[] = ['tailored', 'jeans', 'cargo', 'palazzo'];
const shoes: ShoeStyle[] = ['classic', 'sneakers', 'boots'];
const eyewears: EyewearId[] = ['none', 'sunglasses', 'roundGlasses'];

type Props = {
  avatar: AvatarConfig;
  onSave: (changes: Partial<AvatarConfig>) => Promise<boolean>;
  onClose: () => void;
};

export function AvatarWardrobeModal({ avatar, onSave, onClose }: Props) {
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

  const [tab, setTab] = useState(0);
  const [faceRegionIdx, setFaceRegionIdx] = useState(0);
  const [zoomMode, setZoomMode] = useState<PreviewZoomMode>('face');
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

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

  const patch = (update: Partial<AvatarConfig>) => setChanges((prev) => ({ ...prev, ...update }));
  const female = draft.bodyModel !== 'male';
  const activeCuts = female ? femaleCuts : maleCuts;

  function resetFaceSculpt() {
    const zeroed: Partial<AvatarConfig> = { faceShape: 'natural' };
    for (const k of ALL_SCULPT_KEYS) zeroed[k] = 0;
    patch(zeroed);
  }

  function randomize() {
    const kit = pick(kits);
    const randSculpt: Partial<AvatarConfig> = {};
    for (const k of ALL_SCULPT_KEYS) {
      randSculpt[k] = Math.round((Math.random() * 0.8 - 0.4) * 20) / 20;
    }
    patch({
      ...randSculpt,
      portrait: pick(portraits),
      faceShape: pick(faceShapes),
      hairCut: pick(activeCuts),
      hairColor: pick(hair),
      skinColor: pick(skin),
      hairStyle: Math.random() < 0.7 ? 'natural' : pick(['beret', 'explorerHat'] as const),
      eyewear: Math.random() < 0.72 ? 'none' : pick(['sunglasses', 'roundGlasses'] as const),
      outfitStyle: kit.id,
      topStyle: kit.top,
      bottomStyle: kit.bottom,
      shoeStyle: kit.shoe,
      trouserFit: kit.fit,
      primaryColor: kit.colors[0],
      accentColor: kit.colors[1],
      trouserColor: kit.colors[2],
      shoeColor: kit.colors[3],
    });
  }

  function choices<K extends keyof AvatarConfig>(
    label: string,
    field: K,
    values: readonly AvatarConfig[K][],
    names: readonly string[]
  ) {
    const curVal = draft[field] ?? values[0];
    return (
      <div className="form-group">
        <label>{label}</label>
        <div className="chip-grid">
          {values.map((id, i) => (
            <button
              key={String(id)}
              type="button"
              className="choice-chip"
              aria-pressed={curVal === id}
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
    const value = draft[field] ?? (field === 'trouserColor' ? '#263040' : '#f4efe6');
    return (
      <div className="form-group">
        <label>{label}</label>
        <div className="swatch-row">
          {colors.map((color) => (
            <button
              key={color}
              type="button"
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

  const activeRegion = FACE_REGIONS[faceRegionIdx] ?? FACE_REGIONS[0];
  const hasAnySculpt =
    (draft.faceShape && draft.faceShape !== 'natural') ||
    ALL_SCULPT_KEYS.some((k) => Math.abs(Number(draft[k] || 0)) > 0.01);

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
        <TravelerPreview
          avatar={draft}
          zoomMode={zoomMode}
          onZoomMode={setZoomMode}
          onReady={setPreviewed}
        />
        <section className="wardrobe-options">
          <header>
            <h2>旅人衣橱</h2>
            <button type="button" className="tailor-tool" disabled={saving} onClick={randomize}>
              <Dices size={16} />
              随机搭配
            </button>
            <button
              type="button"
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
                type="button"
                aria-pressed={tab === i}
                onClick={() => {
                  setTab(i);
                  setZoomMode(i === 0 ? 'face' : i === 2 ? 'full' : 'close');
                }}
              >
                {t}
              </button>
            ))}
          </nav>
          <fieldset className="wardrobe-scroll" disabled={saving} key={tab}>
            {tab === 0 && (
              <>
                <div className="sculpt-card">
                  <div className="sculpt-card-head">
                    <span>
                      <Sparkles size={13} /> 五官精雕微调
                    </span>
                    {hasAnySculpt && (
                      <button type="button" className="sculpt-reset-btn" onClick={resetFaceSculpt}>
                        重置五官
                      </button>
                    )}
                  </div>
                  <div className="sculpt-region-bar" role="tablist" aria-label="五官分区">
                    {FACE_REGIONS.map((r, idx) => (
                      <button
                        key={r.id}
                        type="button"
                        role="tab"
                        aria-selected={faceRegionIdx === idx}
                        className="sculpt-region-pill"
                        onClick={() => {
                          setFaceRegionIdx(idx);
                          setZoomMode('face');
                        }}
                      >
                        {r.label}
                      </button>
                    ))}
                  </div>
                  <div className="sculpt-slider-list">
                    {activeRegion.sliders.map((s) => {
                      const raw = Number(draft[s.key] ?? 0);
                      const pct = Math.round(raw * 100);
                      return (
                        <div className="sculpt-slider-row" key={s.key}>
                          <div className="sculpt-slider-top">
                            <span
                              className="sculpt-slider-label"
                              title="点击归零"
                              onClick={() => patch({ [s.key]: 0 })}
                            >
                              {s.label}
                            </span>
                            <output className="sculpt-slider-val">
                              {pct > 0 ? `+${pct}` : pct}
                            </output>
                          </div>
                          <div className="sculpt-slider-track">
                            <small>{s.minHint}</small>
                            <input
                              type="range"
                              min={-100}
                              max={100}
                              step={2}
                              aria-label={s.label}
                              value={pct}
                              onChange={(e) => {
                                if (zoomMode === 'full') setZoomMode('face');
                                patch({ [s.key]: Number(e.target.value) / 100 });
                              }}
                            />
                            <small>{s.maxHint}</small>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
                {choices('基础脸型', 'faceShape', faceShapes, ['自然', '圆润', '立体', '鹅蛋', '修长'])}
                {choices('神态气质', 'portrait', portraits, [
                  '温婉 · 微笑',
                  '沉静 · 清冷',
                  '明朗 · 活力',
                  '典雅 · 从容',
                ])}
                {swatches('肤色', 'skinColor', skin)}
              </>
            )}
            {tab === 1 && (
              <>
                <div className="form-group">
                  <label>体型</label>
                  <div className="chip-grid">
                    {(['female', 'male'] as const).map((bm, idx) => (
                      <button
                        key={bm}
                        type="button"
                        className="choice-chip"
                        aria-pressed={(draft.bodyModel ?? 'female') === bm}
                        onClick={() =>
                          patch({
                            bodyModel: bm,
                            hairCut: bm === 'female' ? 'lob' : 'original',
                          })
                        }
                      >
                        {idx === 0 ? '女性' : '男性'}
                      </button>
                    ))}
                  </div>
                </div>
                {choices(
                  '三维发型',
                  'hairCut',
                  activeCuts,
                  female
                    ? [
                        '精灵超短发',
                        '法式耳下波波',
                        '知性微翘锁骨发',
                        '轻盈羽毛狼尾剪',
                        '清冷一刀切长直',
                        '浪漫法式大波浪',
                        '温柔公主半扎发',
                        '元气高扎丸子头',
                        '活力高扎马尾',
                        '法式慵懒低盘发',
                      ]
                    : [
                        '利落美式圆寸',
                        '常春藤前刺短发',
                        '蓬松微分碎盖',
                        '韩系中分括号刘海',
                        '法式慵懒羊毛卷',
                        '清爽露额背头',
                        '雅痞三七绅士侧分',
                        '日系层次短狼尾',
                        '文艺后撩及肩中长',
                        '艺术家高扎丸子头',
                      ]
                )}
                {swatches('发色', 'hairColor', hair)}
              </>
            )}
            {tab === 2 && (
              <>
                <div className="form-group">
                  <label>整套主题穿搭</label>
                  <div className="outfit-grid">
                    {kits.map((k) => {
                      const [primaryColor, accentColor, trouserColor, shoeColor] = k.colors;
                      const selected =
                        draft.topStyle === k.top &&
                        (draft.bottomStyle ?? (female ? 'tailored' : 'jeans')) === k.bottom &&
                        (draft.shoeStyle ?? 'classic') === k.shoe &&
                        draft.primaryColor === primaryColor;
                      return (
                        <button
                          type="button"
                          className="outfit-card"
                          key={k.id}
                          aria-pressed={selected}
                          onClick={() =>
                            patch({
                              outfitStyle: k.id,
                              topStyle: k.top,
                              bottomStyle: k.bottom,
                              shoeStyle: k.shoe,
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
                            {k.colors.slice(0, 3).map((c, ci) => (
                              <i key={ci} style={{ background: c }} />
                            ))}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
                {choices('上衣款式', 'topStyle', wardrobeTops, [
                  '法式西装叠穿',
                  '巴黎长款风衣',
                  '高领羊绒针织',
                  '海魂条纹针织',
                  '撞色学院夹克',
                  '机能马甲叠穿',
                ])}
                {swatches('上衣主色', 'primaryColor')}
                {swatches('内搭与撞色', 'accentColor')}
                {choices(
                  '下装款式',
                  'bottomStyle',
                  bottoms,
                  ['高腰西装裤', '经典修身牛仔', '街头廓形工装', '垂感阔腿长裤']
                )}
                {choices('裤型剪裁', 'trouserFit', fits, ['直筒', '收脚', '宽松'])}
                {swatches('下装颜色', 'trouserColor')}
                {choices(
                  '鞋履款式',
                  'shoeStyle',
                  shoes,
                  [female ? '法式高跟鞋' : '经典休闲鞋', '复古运动板鞋', '切尔西马丁靴']
                )}
                {swatches('鞋履颜色', 'shoeColor')}
              </>
            )}
            {tab === 3 && (
              <>
                {choices(
                  '帽饰',
                  'hairStyle',
                  ['natural', 'beret', 'explorerHat'],
                  ['不戴帽', '法式贝雷帽', '探险宽檐帽']
                )}
                {swatches('帽子颜色', 'hatColor')}
                {choices(
                  '眼镜',
                  'eyewear',
                  eyewears,
                  ['不戴眼镜', '复古飞行墨镜', '金丝圆框眼镜']
                )}
                {choices(
                  '随身装备',
                  'accessory',
                  ['none', 'camera', 'backpack', 'scarf'],
                  ['无', '徕卡相机', '复古双肩包', '羊绒围巾']
                )}
                {swatches('配饰颜色', 'accentColor')}
              </>
            )}
            {tab === 4 && (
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
              type="button"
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
              type="button"
              disabled={
                saving ||
                ((draft.bodyModel !== avatar.bodyModel || draft.portrait !== avatar.portrait) &&
                  previewed !== draft)
              }
              className="hud-btn primary"
              onClick={async () => {
                if (Object.keys(changes).length === 0) {
                  onClose();
                  return;
                }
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
