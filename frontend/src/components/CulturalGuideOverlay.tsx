import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  Clock,
  Eye,
  Headphones,
  MessageCircle,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { ArtworkDetail, CulturalHotspot } from '../types';
import { renderMasterpieceToCanvas } from '../engine/proceduralTextures';

import { SculptureViewer } from './SculptureViewer';

function PaintingDetail({src,title}:{src:string;title:string}) {
  const [zoom,setZoom]=useState(1);
  const [offset,move]=useState([0,0]);
  const drag=useRef([0,0]);
  const resize=(n:number)=>{setZoom(n);move([0,0]);};
  return <div className="sculpture-view">
    <div className="gilded-frame">
      <div className="painting-window" style={{touchAction:zoom>1?'none':'pan-y'}}
        onPointerDown={e=>{
          if(zoom===1)return;
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current=[e.clientX-offset[0],e.clientY-offset[1]];
        }}
        onPointerMove={e=>{
          const el=e.currentTarget;
          if(!el.hasPointerCapture(e.pointerId) || zoom===1)return;
          const clamp=(v:number,size:number)=>Math.sign(v)*Math.min(Math.abs(v),size*(zoom-1)*.5);
          move([clamp(e.clientX-drag.current[0],el.clientWidth),clamp(e.clientY-drag.current[1],el.clientHeight)]);
        }}>
        <img src={src} alt={title} draggable={false} className="artwork-canvas"
          style={{transform:`translate(${offset[0]}px,${offset[1]}px) scale(${zoom})`}} />
      </div>
    </div>
    <div className="sculpture-tools" role="group" aria-label="画作放大">
      {[1,2,3,4].map(n=><button key={n} type="button" aria-pressed={zoom===n} onClick={()=>resize(n)}>{n===1?'全画':n+'×'}</button>)}
    </div>
    {zoom>1 && <div className="sculpture-credit">拖动画面查看细节</div>}
  </div>
}

interface CulturalGuideOverlayProps {
  hotspot: CulturalHotspot | null;
  directArtwork?: ArtworkDetail | null;
  onCloseDirectArtwork?: () => void;
  onApplyRecommendedTime: (hotspot: CulturalHotspot) => void;
  onAskAiAboutHotspot: (hotspot: CulturalHotspot) => void;
}

function formatAudioSec(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const s = Math.floor(sec);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export const CulturalGuideOverlay: React.FC<CulturalGuideOverlayProps> = ({
  hotspot,
  directArtwork,
  onCloseDirectArtwork,
  onApplyRecommendedTime,
  onAskAiAboutHotspot,
}) => {
  const [speaking, setSpeaking] = useState(false);
  const [autoNarrate, setAutoNarrate] = useState(false);
  const [audioProgress, setAudioProgress] = useState(0);
  const [audioClock, setAudioClock] = useState('');
  const [expanded, setExpanded] = useState(false);
  const [inspectingArt, setInspectingArt] = useState<ArtworkDetail | null>(null);
  const artCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const narrationTokenRef = useRef<number>(0);
  const lastAutoPlayedIdRef = useRef<string>('');

  const closeArtworkModal = () => {
    setInspectingArt(null);
    onCloseDirectArtwork?.();
  };

  const stopNarration = () => {
    narrationTokenRef.current += 1;
    if (audioElRef.current) {
      audioElRef.current.onended = null;
      audioElRef.current.onerror = null;
      audioElRef.current.ontimeupdate = null;
      audioElRef.current.pause();
      audioElRef.current.currentTime = 0;
      audioElRef.current = null;
    }
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
    setAudioProgress(0);
    setAudioClock('');
  };

  const startNarrationFor = (target: CulturalHotspot) => {
    stopNarration();
    const token = narrationTokenRef.current;

    const speakText = () => {
      if (narrationTokenRef.current !== token) return;
      audioElRef.current = null;
      setAudioProgress(0);
      setAudioClock('');
      if ('speechSynthesis' in window) {
        const utter = new SpeechSynthesisUtterance(`${target.title}。${target.narration}`);
        utter.lang = 'zh-CN';
        const voices = window.speechSynthesis.getVoices();
        const neuralVoice = voices.find(
          (v) =>
            v.lang.startsWith('zh') &&
            (v.name.includes('Natural') || v.name.includes('Neural') || v.name.includes('Premium'))
        );
        if (neuralVoice) utter.voice = neuralVoice;
        utter.rate = 0.98;
        utter.onend = () => {
          if (narrationTokenRef.current === token) setSpeaking(false);
        };
        utter.onerror = () => {
          if (narrationTokenRef.current === token) setSpeaking(false);
        };
        window.speechSynthesis.speak(utter);
      } else {
        setSpeaking(false);
      }
    };

    setSpeaking(true);
    // Secondary wall-atlas works (paris-v2-art-*) use lightweight browser TTS; all 24 Louvre landmarks & world wonders play studio Neural MP3s!
    if (target.id.startsWith('paris-v2-art-')) {
      speakText();
      return;
    }

    const mp3Id = target.id.startsWith('wild') ? 'wild-cape' : target.id;
    const audio = new Audio(`./audio/narration/${mp3Id}.mp3`);
    audio.volume = 0.95;
    audioElRef.current = audio;

    audio.ontimeupdate = () => {
      if (narrationTokenRef.current !== token || audioElRef.current !== audio) return;
      const dur = audio.duration;
      if (Number.isFinite(dur) && dur > 0) {
        setAudioProgress(Math.min(1, audio.currentTime / dur));
        setAudioClock(`${formatAudioSec(audio.currentTime)} / ${formatAudioSec(dur)}`);
      }
    };

    audio.onended = () => {
      if (narrationTokenRef.current !== token || audioElRef.current !== audio) return;
      setSpeaking(false);
      setAudioProgress(0);
      setAudioClock('');
      audioElRef.current = null;
    };

    audio.onerror = () => {
      if (narrationTokenRef.current !== token || audioElRef.current !== audio) return;
      speakText();
    };
    audio.play().catch(() => {
      if (narrationTokenRef.current !== token || audioElRef.current !== audio) return;
      speakText();
    });
  };

  useEffect(() => {
    setInspectingArt(directArtwork ?? null);
  }, [directArtwork]);

  useEffect(() => {
    if (!inspectingArt) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        closeArtworkModal();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [inspectingArt]);

  useEffect(() => {
    setExpanded(false);
    setInspectingArt((art) =>
      !directArtwork && art?.id === 'art-mona_lisa' && hotspot?.artwork?.id !== art.id ? null : art
    );
    stopNarration();
    if (
      autoNarrate &&
      hotspot &&
      !hotspot.id.startsWith('paris-v2-art-') &&
      lastAutoPlayedIdRef.current !== hotspot.id
    ) {
      lastAutoPlayedIdRef.current = hotspot.id;
      startNarrationFor(hotspot);
    }
  }, [hotspot?.id]);

  useEffect(() => {
    if (inspectingArt && !inspectingArt.photoUrl && artCanvasRef.current) {
      renderMasterpieceToCanvas(artCanvasRef.current, inspectingArt.canvasStyle);
    }
  }, [inspectingArt]);

  useEffect(() => {
    return () => {
      stopNarration();
    };
  }, []);

  const toggleVoiceNarration = () => {
    if (!hotspot) return;
    if (speaking) {
      stopNarration();
      return;
    }
    startNarrationFor(hotspot);
  };

  const toggleAutoNarrate = () => {
    setAutoNarrate((prev) => {
      const next = !prev;
      if (next && hotspot && !speaking && !hotspot.id.startsWith('paris-v2-art-')) {
        lastAutoPlayedIdRef.current = hotspot.id;
        startNarrationFor(hotspot);
      }
      return next;
    });
  };

  return (
    <>
      {hotspot && (
        <aside
          className={`cultural-floating-wrap ${expanded ? 'is-expanded' : 'is-compact'}`}
          aria-label="人文历史随行解说"
        >
          {!expanded ? (
            <div className="hud-glass cultural-slim-pill">
              <button
                type="button"
                className="slim-pill-main"
                onClick={() => setExpanded(true)}
                title="点击展开人文历史介绍"
              >
                <BookOpen size={14} className="accent-icon" />
                <span className="slim-pill-title">{hotspot.title}</span>
                <ChevronDown size={14} />
              </button>

              <button
                type="button"
                className={`slim-pill-action ${speaking ? 'active' : ''}`}
                onClick={toggleVoiceNarration}
                title="边走边听真人级导览讲解"
              >
                {speaking ? <VolumeX size={14} /> : <Volume2 size={14} />}
                <span>{speaking ? (audioClock ? audioClock.split(' / ')[0] : '停播') : '听讲解'}</span>
              </button>

              <button
                type="button"
                className={`slim-pill-action ${autoNarrate ? 'active' : ''}`}
                onClick={toggleAutoNarrate}
                title="开启后走到新景点自动播报真人语音导览"
              >
                <Headphones size={13} />
                <span>边走边听</span>
              </button>

              {hotspot.artwork && (
                <button
                  type="button"
                  className="slim-pill-action primary"
                  onClick={() => setInspectingArt(hotspot.artwork!)}
                >
                  <Eye size={14} />
                  <span>真迹</span>
                </button>
              )}

              {speaking && audioProgress > 0 && (
                <div className="narration-progress-rail" aria-hidden="true">
                  <div
                    className="narration-progress-fill"
                    style={{ width: `${Math.round(audioProgress * 100)}%` }}
                  />
                </div>
              )}
            </div>
          ) : (
            <div className="hud-glass cultural-card">
              <div className="cultural-card-header">
                <div className="badge-row">
                  <span className="pill-badge accent">
                    <BookOpen size={12} />
                    {hotspot.category}
                  </span>
                  <span className="era-label">{hotspot.era}</span>
                </div>
                <button
                  type="button"
                  className="icon-ghost-btn"
                  onClick={() => setExpanded(false)}
                  title="收起为轻提示条"
                >
                  <ChevronUp size={16} />
                </button>
              </div>

              <h3 className="cultural-title">{hotspot.title}</h3>
              <p className="cultural-narration">{hotspot.narration}</p>

              <div className="cultural-hint-bar">
                <Clock size={13} />
                <span>{hotspot.bestTimeHint}</span>
              </div>

              {speaking && (
                <div className="cultural-audio-meter">
                  <div className="narration-card-rail">
                    <div
                      className="narration-progress-fill"
                      style={{ width: `${Math.max(4, Math.round(audioProgress * 100))}%` }}
                    />
                  </div>
                  {audioClock && <span className="narration-clock-label">{audioClock}</span>}
                </div>
              )}

              <div className="cultural-actions">
                <button
                  type="button"
                  className={`hud-btn ${speaking ? 'active' : ''}`}
                  onClick={toggleVoiceNarration}
                >
                  {speaking ? <VolumeX size={14} /> : <Volume2 size={14} />}
                  <span>{speaking ? '停止讲解' : '真人导览讲解'}</span>
                </button>

                <button
                  type="button"
                  className={`hud-btn ${autoNarrate ? 'active' : ''}`}
                  onClick={toggleAutoNarrate}
                  title="走到新展品或地标时自动开始真人语音播报"
                >
                  <Headphones size={14} />
                  <span>{autoNarrate ? '连播已开' : '边走边听'}</span>
                </button>

                <button
                  type="button"
                  className="hud-btn"
                  onClick={() => onApplyRecommendedTime(hotspot)}
                >
                  <Sparkles size={14} />
                  <span>最佳光影</span>
                </button>

                {hotspot.artwork && (
                  <button
                    type="button"
                    className="hud-btn primary"
                    onClick={() => setInspectingArt(hotspot.artwork!)}
                  >
                    <Eye size={14} />
                    <span>{hotspot.artwork.sculpture ? '3D 鉴赏' : '鉴赏真迹'}</span>
                  </button>
                )}

                <button
                  type="button"
                  className="hud-btn"
                  onClick={() => {
                    setExpanded(false);
                    onAskAiAboutHotspot(hotspot);
                  }}
                >
                  <MessageCircle size={14} />
                  <span>问导游</span>
                </button>
              </div>
            </div>
          )}
        </aside>
      )}

      {inspectingArt && (
        <div className="modal-backdrop" onClick={closeArtworkModal}>
          <div className="hud-glass artwork-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <span className="pill-badge accent">馆藏艺术与科学深度鉴赏</span>
                <h2 className="modal-title">{inspectingArt.title}</h2>
                <p className="modal-subtitle">{inspectingArt.subtitle}</p>
              </div>
              <button
                type="button"
                className="icon-ghost-btn"
                onClick={closeArtworkModal}
                aria-label="关闭鉴赏窗口"
              >
                <X size={20} />
              </button>
            </div>

            <div className="artwork-modal-grid">
              <div className="artwork-frame-wrap">
                {inspectingArt.sculpture ? (
                  <SculptureViewer key={inspectingArt.id} id={inspectingArt.sculpture} photo={inspectingArt.photoUrl} />
                ) : inspectingArt.photoUrl ? (
                  <PaintingDetail key={inspectingArt.id} src={inspectingArt.photoUrl} title={inspectingArt.title}/>
                ) : <div className="gilded-frame">
                  <canvas ref={artCanvasRef} width={440} height={540} className="artwork-canvas" />
                </div>}
              </div>

              <div className="artwork-meta-col">
                <div className="meta-kv-grid">
                  <div>
                    <span className="kv-label">创作者 / 机构</span>
                    <strong className="kv-val">{inspectingArt.artist}</strong>
                  </div>
                  <div>
                    <span className="kv-label">年代</span>
                    <strong className="kv-val">{inspectingArt.year}</strong>
                  </div>
                  <div className="full-span">
                    <span className="kv-label">材质与形制</span>
                    <strong className="kv-val">{inspectingArt.medium}</strong>
                  </div>
                </div>

                <p className="artwork-desc">
                  {inspectingArt.description}
                  {inspectingArt.catalogueUrl && (
                    <a href={inspectingArt.catalogueUrl} target="_blank" rel="noopener noreferrer" style={{color:'inherit'}}>
                      查看卢浮宫馆藏记录 ↗
                    </a>
                  )}
                </p>

                <div className="highlights-box">
                  <h4>核心鉴赏看点</h4>
                  <ul>
                    {inspectingArt.highlights.map((h, i) => (
                      <li key={i}>{h}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
