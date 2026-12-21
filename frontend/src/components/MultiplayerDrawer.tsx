import React, { useEffect, useRef, useState } from 'react';
import {
  BellRing,
  Camera,
  Check,
  Copy,
  Globe,
  LogIn,
  LogOut,
  Navigation,
  Plus,
  Radio,
  Send,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { WORLD_DESTINATIONS } from '../data/worldDestinations';
import { MultiplayerChatItem, PeerTraveler, RoomPostcardItem } from '../types';

interface MultiplayerDrawerProps {
  open: boolean;
  roomCode: string;
  wsConnected: boolean;
  selfKey: string;
  currentLandmarkId: string;
  playerCoords: [number, number, number];
  peers: PeerTraveler[];
  chats: MultiplayerChatItem[];
  postcards?: RoomPostcardItem[];
  onCreateRoom: () => Promise<void>;
  onJoinRoom: (code: string) => void;
  onLeaveToPublic: () => void;
  onSyncEnvToRoom: () => void;
  onSummonSquad?: () => void;
  onTeleportToPeer: (peer: PeerTraveler) => void;
  onSendChat: (text: string) => Promise<void>;
  onClose: () => void;
}

const QUICK_PHRASES = [
  '快来看这件馆藏真迹！',
  '来我身边拍张双人合照',
  '这边的喷泉和天空绝美',
  '一起坐下看日落与星空吧',
];

function resolveLandmarkShortName(landmarkId: string, fallback?: string): string {
  if (fallback) return fallback.split(' · ')[0];
  const found = WORLD_DESTINATIONS.find((d) => d.id === landmarkId);
  if (found) return found.name.split(' · ')[0];
  if (landmarkId.startsWith('wild_')) return '自由秘境海岸';
  return landmarkId;
}

export const MultiplayerDrawer: React.FC<MultiplayerDrawerProps> = ({
  open,
  roomCode,
  wsConnected,
  selfKey,
  currentLandmarkId,
  playerCoords,
  peers,
  chats,
  postcards = [],
  onCreateRoom,
  onJoinRoom,
  onLeaveToPublic,
  onSyncEnvToRoom,
  onSummonSquad,
  onTeleportToPeer,
  onSendChat,
  onClose,
}) => {
  const [joinInput, setJoinInput] = useState('');
  const [chatInput, setChatInput] = useState('');
  const [copied, setCopied] = useState(false);
  const [creating, setCreating] = useState(false);
  const [mpTab, setMpTab] = useState<'squad' | 'wall'>('squad');
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open) {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chats.length, open]);

  if (!open) return null;

  const isPrivateRoom = roomCode !== 'WORLD';

  const handleCopyInvite = async () => {
    const url = new URL(window.location.href);
    if (isPrivateRoom) {
      url.searchParams.set('room', roomCode);
    } else {
      url.searchParams.delete('room');
    }
    const shareText = isPrivateRoom
      ? `快来《寰宇旅人》和我一起3D联机漫游世界！点击直达房间 #${roomCode}：${url.toString()}`
      : `快来《寰宇旅人》和我一起3D漫游世界：${url.toString()}`;
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // ignore clipboard permission fallback
    }
  };

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = joinInput.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (!clean) return;
    onJoinRoom(clean);
    setJoinInput('');
  };

  const handleChatSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = chatInput.trim();
    if (!clean) return;
    setChatInput('');
    await onSendChat(clean);
  };

  return (
    <aside className="hud-glass mp-drawer" aria-label="好友联机同游面板">
      <div className="mp-header">
        <div className="mp-title-group">
          <span className={`mp-live-dot ${wsConnected ? 'is-ws' : 'is-http'}`} />
          <div>
            <h3 className="mp-title">
              {isPrivateRoom ? `好友小队房 #${roomCode}` : '全球公共联机大厅'}
            </h3>
            <p className="mp-subtitle">
              {peers.length > 0
                ? `当前频道 ${peers.length + 1} 位真人旅人在线同游`
                : isPrivateRoom
                ? '复制邀请链接发给朋友，点击即可直达你身边'
                : '可偶遇同场景在线旅人，或创建6位房间号邀好友私密同游'}
            </p>
          </div>
        </div>

        <button
          type="button"
          className="icon-ghost-btn"
          onClick={onClose}
          aria-label="收起联机面板"
        >
          <X size={18} />
        </button>
      </div>

      {/* Room Controls */}
      <div className="mp-room-controls">
        {!isPrivateRoom ? (
          <>
            <button
              type="button"
              className="hud-btn primary"
              disabled={creating}
              onClick={async () => {
                setCreating(true);
                try {
                  await onCreateRoom();
                } finally {
                  setCreating(false);
                }
              }}
            >
              <Plus size={14} />
              <span>{creating ? '创建中...' : '创建好友房间'}</span>
            </button>

            <form className="mp-join-form" onSubmit={handleJoinSubmit}>
              <input
                type="text"
                value={joinInput}
                onChange={(e) => setJoinInput(e.target.value.toUpperCase())}
                placeholder="输入6位房间号"
                maxLength={10}
                className="mp-code-input"
              />
              <button type="submit" className="hud-btn" title="加入好友房间">
                <LogIn size={14} />
                <span>加入</span>
              </button>
            </form>
          </>
        ) : (
          <div className="mp-active-room-actions">
            <button type="button" className="hud-btn primary" onClick={handleCopyInvite}>
              {copied ? <Check size={14} /> : <Copy size={14} />}
              <span>{copied ? '已复制邀请链接' : `复制邀请 #${roomCode}`}</span>
            </button>

            <button
              type="button"
              className="hud-btn"
              onClick={onSyncEnvToRoom}
              title="将你当前的时间（日出/日落/星夜）与四季同步给房内所有好友"
            >
              <Sparkles size={14} />
              <span>同步天象</span>
            </button>

            {onSummonSquad && (
              <button
                type="button"
                className="hud-btn"
                onClick={onSummonSquad}
                title="向房内所有好友发送集合信号，好友点击即可瞬间传送到你身边"
              >
                <BellRing size={14} />
                <span>召集全队</span>
              </button>
            )}

            <button
              type="button"
              className="hud-btn"
              onClick={onLeaveToPublic}
              title="退出私密房间返回公共世界频道"
            >
              <LogOut size={14} />
              <span>回大厅</span>
            </button>
          </div>
        )}
      </div>

      {/* Squad / Shared Postcard Wall Switcher */}
      <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
        <button
          type="button"
          className={`mini-pill ${mpTab === 'squad' ? 'active' : ''}`}
          onClick={() => setMpTab('squad')}
          style={{ flex: 1, justifyContent: 'center', display: 'inline-flex', alignItems: 'center', gap: 5 }}
        >
          <Users size={12} /> 实时同游与聊天
        </button>
        <button
          type="button"
          className={`mini-pill ${mpTab === 'wall' ? 'active' : ''}`}
          onClick={() => setMpTab('wall')}
          style={{ flex: 1, justifyContent: 'center', display: 'inline-flex', alignItems: 'center', gap: 5 }}
        >
          <Camera size={12} /> 共享明信片墙 ({postcards.length})
        </button>
      </div>

      {mpTab === 'wall' ? (
        <div
          style={{
            flex: 1,
            overflowY: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            paddingRight: 2,
          }}
        >
          {postcards.length === 0 ? (
            <div className="mp-empty-box">
              <Camera size={16} className="sky-icon" />
              <span>
                {isPrivateRoom
                  ? `房间 #${roomCode} 还没有明信片。点右下角「拍照」冲印后，点击「贴到联机明信片墙」即可永久留念！`
                  : '公共明信片墙虚位以待，点击右下角「拍照」分享你的第一张风景明信片吧！'}
              </span>
            </div>
          ) : (
            postcards.map((pc) => (
              <div
                key={pc.id}
                style={{
                  borderRadius: 12,
                  overflow: 'hidden',
                  border: '1px solid rgba(148, 163, 184, 0.24)',
                  background: 'rgba(15, 23, 42, 0.65)',
                }}
              >
                <img
                  src={pc.imageData}
                  alt={pc.caption || pc.landmarkName}
                  style={{ width: '100%', display: 'block', aspectRatio: '560 / 368', objectFit: 'cover' }}
                />
                <div style={{ padding: '7px 10px', fontSize: 11.5 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: '#f8fafc', fontWeight: 600 }}>
                    <span>{pc.authorName}</span>
                    <span style={{ color: '#7dd3fc' }}>{pc.landmarkName || resolveLandmarkShortName(pc.landmarkId)}</span>
                  </div>
                  {pc.caption && (
                    <div style={{ color: 'rgba(203, 213, 225, 0.82)', marginTop: 2 }}>{pc.caption}</div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      ) : (
      <>

      {/* Online Friends & Peers List */}
      <div className="mp-peers-section">
        <div className="mp-section-label">
          <Users size={13} />
          <span>在线同行旅人 ({peers.length})</span>
          <span className="mp-sync-badge">
            <Radio size={11} />
            {wsConnected ? '实时极速同步' : '实时双通道同步'}
          </span>
        </div>

        {peers.length === 0 ? (
          <div className="mp-empty-box">
            <Globe size={16} className="sky-icon" />
            <span>
              {isPrivateRoom
                ? `房间 #${roomCode} 已就绪！把邀请链接或房间号发给好友即可实时同屏漫步。`
                : '暂未偶遇其他在线玩家，点击上方「创建好友房间」即可邀请真实朋友一起逛卢浮宫、看极光！'}
            </span>
          </div>
        ) : (
          <div className="mp-peer-list">
            {peers.map((p) => {
              const sameSpot = p.landmarkId === currentLandmarkId && p.mode === 'world';
              const distMeters = sameSpot
                ? Math.round(Math.hypot(p.x - playerCoords[0], p.z - playerCoords[2]))
                : null;
              return (
                <div key={p.key} className="mp-peer-card">
                  <div className="mp-peer-info">
                    <span
                      className="mp-avatar-dot"
                      style={{ backgroundColor: p.avatar?.primaryColor || '#38bdf8' }}
                    />
                    <div>
                      <strong className="mp-peer-name">{p.name}</strong>
                      <span className="mp-peer-loc">
                        {p.mode === 'earth'
                          ? '高空环球飞行中'
                          : `${resolveLandmarkShortName(p.landmarkId, p.landmarkName)}${
                              distMeters !== null ? ` · 距你 ${distMeters}m` : ''
                            }`}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    className="mini-pill active"
                    onClick={() => onTeleportToPeer(p)}
                    title="立即传送到这位好友的身边一起游玩"
                  >
                    <Navigation size={12} />
                    <span>传送至身边</span>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Real-Time Chat + 3D Overhead Speech Bubble Input */}
      <div className="mp-chat-section">
        <div className="mp-chat-feed">
          {chats.length === 0 ? (
            <p className="mp-chat-placeholder">
              发送消息将实时显示在人物头顶 3D 气泡中，和朋友边逛边聊
            </p>
          ) : (
            chats.slice(-16).map((c) => {
              const isMe = c.clientKey === selfKey;
              return (
                <div key={c.id} className={`mp-chat-line ${isMe ? 'is-me' : ''}`}>
                  <strong className="mp-chat-author">{c.authorName}：</strong>
                  <span>{c.message}</span>
                </div>
              );
            })
          )}
          <div ref={chatEndRef} />
        </div>

        <div className="mp-quick-chips">
          {QUICK_PHRASES.map((ph) => (
            <button
              key={ph}
              type="button"
              className="mp-phrase-chip"
              onClick={() => onSendChat(ph)}
            >
              {ph}
            </button>
          ))}
        </div>

        <form className="mp-chat-form" onSubmit={handleChatSubmit}>
          <input
            type="text"
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
            placeholder="和联机好友说点什么（头顶同步弹出3D气泡）..."
            maxLength={100}
            className="mp-chat-input"
          />
          <button type="submit" className="hud-btn primary mp-send-btn" aria-label="发送联机消息">
            <Send size={14} />
          </button>
        </form>
      </div>
      </>
      )}
    </aside>
  );
};
