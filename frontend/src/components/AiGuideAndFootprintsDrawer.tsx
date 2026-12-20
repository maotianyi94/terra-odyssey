import { floorAt } from '../data/paris';
import React, { useState } from 'react';
import {
  Compass,
  Heart,
  MapPin,
  MessageCircle,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import {
  CulturalHotspot,
  DestinationConfig,
  FootprintItem,
  SeasonId,
} from '../types';

interface ChatMessage {
  id: string;
  role: 'user' | 'guide';
  text: string;
}

interface AiGuideAndFootprintsDrawerProps {
  open: boolean;
  initialTab: 'guide' | 'footprints';
  destination: DestinationConfig;
  activeHotspot: CulturalHotspot | null;
  season: SeasonId;
  timeOfDay: number;
  footprints: FootprintItem[];
  onAskGuide: (question: string) => Promise<string>;
  onCreateFootprint: (message: string, mood: string) => Promise<void>;
  onLikeFootprint: (id: number) => Promise<void>;
  selfUserId?: string;
  onDeleteFootprint?: (id: number) => Promise<void>;
  onTeleportFootprint: (fp: FootprintItem) => void;
  onClose: () => void;
}

const MOODS = ['赞叹', '宁静', '治愈', '浪漫', '敬畏', '自由'];

export const AiGuideAndFootprintsDrawer: React.FC<AiGuideAndFootprintsDrawerProps> = ({
  open,
  initialTab,
  destination,
  activeHotspot,
  footprints,
  onAskGuide,
  onCreateFootprint,
  onLikeFootprint,
  selfUserId,
  onDeleteFootprint,
  onTeleportFootprint,
  onClose,
}) => {
  const [tab, setTab] = useState<'guide' | 'footprints'>(initialTab);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'guide',
      text: `你好旅人！我是你的随行人文与天象导游。我们此刻位于「${destination.name}」，无论想了解眼前建筑的历史秘辛、馆藏名作细节，还是最佳看日出与观星时刻，都可以随时问我。`,
    },
  ]);
  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);

  const [fpText, setFpText] = useState('');
  const [fpMood, setFpMood] = useState('赞叹');
  const [postingFp, setPostingFp] = useState(false);

  React.useEffect(() => {
    setTab(initialTab);
  }, [initialTab, open]);

  if (!open) return null;

  const quickQuestions = [
    `讲讲「${activeHotspot ? activeHotspot.title : destination.name}」最不为人知的历史故事`,
    '在这里几点、站在哪里看日出或星空最震撼？',
    '为什么这座建筑/自然奇观在人类文明史上独一无二？',
  ];

  const handleSendQuestion = async (qText?: string) => {
    const clean = (qText ?? question).trim();
    if (!clean || asking) return;
    setQuestion('');
    const userMsg: ChatMessage = { id: `u_${Date.now()}`, role: 'user', text: clean };
    setMessages((prev) => [...prev, userMsg]);
    setAsking(true);
    try {
      const answer = await onAskGuide(clean);
      setMessages((prev) => [
        ...prev,
        { id: `g_${Date.now()}`, role: 'guide', text: answer },
      ]);
    } finally {
      setAsking(false);
    }
  };

  const handleDropFootprint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fpText.trim() || postingFp) return;
    setPostingFp(true);
    try {
      await onCreateFootprint(fpText.trim(), fpMood);
      setFpText('');
    } finally {
      setPostingFp(false);
    }
  };

  return (
    <div className="wardrobe-drawer-wrap">
      <div className="hud-glass side-drawer">
        <div className="modal-header">
          <div className="tab-switch-row">
            <button
              type="button"
              className={`tab-pill ${tab === 'guide' ? 'active' : ''}`}
              onClick={() => setTab('guide')}
            >
              <Sparkles size={14} />
              <span>AI 随行导游</span>
            </button>
            <button
              type="button"
              className={`tab-pill ${tab === 'footprints' ? 'active' : ''}`}
              onClick={() => setTab('footprints')}
            >
              <MapPin size={14} />
              <span>世界足迹漂流瓶 ({footprints.length})</span>
            </button>
          </div>
          <button type="button" className="icon-ghost-btn" onClick={onClose} aria-label="关闭面板">
            <X size={20} />
          </button>
        </div>

        {tab === 'guide' ? (
          <div className="drawer-body">
            <div className="quick-prompts">
              {quickQuestions.map((q, idx) => (
                <button
                  key={idx}
                  type="button"
                  className="prompt-chip"
                  onClick={() => handleSendQuestion(q)}
                  disabled={asking}
                >
                  <MessageCircle size={13} />
                  <span>{q}</span>
                </button>
              ))}
            </div>

            <div className="chat-list">
              {messages.map((m) => (
                <div key={m.id} className={`chat-bubble ${m.role}`}>
                  <p>{m.text}</p>
                </div>
              ))}
              {asking && (
                <div className="chat-bubble guide">
                  <p>正在翻阅当地史料与星象历表为你解答…</p>
                </div>
              )}
            </div>

            <form
              className="chat-input-row"
              onSubmit={(e) => {
                e.preventDefault();
                handleSendQuestion();
              }}
            >
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="随时提问眼前的建筑典故、艺术细节或观星指南…"
                className="hud-input"
              />
              <button type="submit" className="hud-btn primary" disabled={asking || !question.trim()}>
                <Send size={15} />
              </button>
            </form>
          </div>
        ) : (
          <div className="drawer-body">
            <form className="footprint-form" onSubmit={handleDropFootprint}>
              <label htmlFor="fp-input">在你站立的坐标留下 3D 发光星标漂流瓶</label>
              <textarea
                id="fp-input"
                rows={2}
                maxLength={240}
                value={fpText}
                onChange={(e) => setFpText(e.target.value)}
                placeholder={`记录此刻在「${destination.name}」看到日出、极光或古迹的心情…`}
                className="hud-textarea"
              />
              <div className="fp-form-footer">
                <div className="chip-grid">
                  {MOODS.map((m) => (
                    <button
                      key={m}
                      type="button"
                      className={`choice-chip ${fpMood === m ? 'selected' : ''}`}
                      onClick={() => setFpMood(m)}
                    >
                      {m}
                    </button>
                  ))}
                </div>
                <button
                  type="submit"
                  className="hud-btn primary"
                  disabled={postingFp || !fpText.trim()}
                >
                  <MapPin size={14} />
                  <span>投下星标</span>
                </button>
              </div>
            </form>

            <div className="footprint-list">
              {footprints.map((fp) => (
                <div key={fp.id} className="footprint-card">
                  <div className="fp-card-top">
                    <strong>{fp.authorName}</strong>
                    <span className="pill-badge">{fp.mood}</span>
                  </div>
                  <p className="fp-msg">{fp.message}</p>
                  <div className="fp-card-actions">
                    <button
                      type="button"
                      className="fp-action-link"
                      onClick={() => onTeleportFootprint(fp)}
                    >
                      <Compass size={13} />
                      <span>前往星标{fp.landmarkId === 'louvre' && fp.posY != null ? ' · ' + floorAt(fp.posY) : ''}</span>
                    </button>
                    <button
                      type="button"
                      className="fp-action-link"
                      onClick={() => onLikeFootprint(fp.id)}
                    >
                      <Heart size={13} />
                      <span>共鸣 {fp.likes}</span>
                    </button>
                    {selfUserId && fp.ssoId === selfUserId && onDeleteFootprint && (
                      <button
                        type="button"
                        className="fp-action-link fp-action-danger"
                        onClick={() => onDeleteFootprint(fp.id)}
                        title="删除我的这条足迹"
                      >
                        <span>删除</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
