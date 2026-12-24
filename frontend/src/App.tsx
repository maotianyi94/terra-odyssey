import { RenderBudget } from './engine/RenderBudget';
import {inParis,locationAt,metres,floorAt,stops as parisStops,levels as parisLevels} from './data/paris';
import { SHANGHAI_BOUNDS, shanghaiLocationAt } from './data/shanghai';
import { loadParisStamps, PARIS_STAMPS, saveParisStamps } from './data/parisStamps';
import { PARIS_CITYWALK_ROUTES, type ParisCitywalkRoute } from './data/parisRoutes';
import {
  loadCompletedChallenges,
  matchPhotoChallenges,
  PHOTO_CHALLENGES,
  saveCompletedChallenges,
  type PhotoChallenge,
} from './data/photoChallenges';
import { ParisHudBar } from './components/ParisHudBar';
import { ParisPassportModal } from './components/ParisPassportModal';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  Armchair,
  ArrowDown,
  ArrowUp,
  ArrowUpFromLine,
  Bike,
  Camera,
  Car,
  ChevronDown,
  Cloud,
  Coffee,
  Compass,
  Eye,
  EyeOff,
  Film,
  Flag,
  Flower2,
  Globe,
  Hand,
  Leaf,
  MapPin,
  Megaphone,
  MessageCircle,
  Moon,
  MousePointer,
  Navigation,
  Plane,
  Radio,
  Ship,
  SlidersHorizontal,
  Snowflake,
  Sparkles,
  Star,
  Sun,
  Sunrise,
  Sunset,
  User,
  Users,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { WORLD_DESTINATIONS, createWildernessDestination } from './data/worldDestinations';
import {
  ArtworkDetail,
  AvatarConfig,
  CulturalHotspot,
  DestinationConfig,
  FlightTelemetry,
  FootprintItem,
  MultiplayerChatItem,
  PeerTraveler,
  RoomEnvSyncState,
  RoomPostcardItem,
  RoomSummonEvent,
  SeasonId,
  TravelerPose,
} from './types';
import type { EarthFlightController } from './engine/EarthFlightScene';
import { LouvreFloorTag } from './engine/LouvreAuthenticReplica';
import { OpenWorldController, prepareOtherWorlds, type ParisWeather } from './engine/OpenWorldScene';
import { CinematicPostPipeline } from './engine/CinematicPostPipeline';
import { AmbientAudioEngine } from './engine/ambientAudio';
import { CityRadioEngine, RADIO_STATIONS, type RadioStationId } from './engine/CityRadio';
import type { PlayerVehicleMode } from './engine/PlayerVehicles';
import { loadRingBestTimes, RING_COURSES, type RingChallengeStatus } from './engine/RingChallenge';
import { CulturalGuideOverlay } from './components/CulturalGuideOverlay';
import { LouvreFloorMapWidget } from './components/LouvreFloorMapWidget';
import { ScenicRadarMapWidget } from './components/ScenicRadarMapWidget';
import { WorldDestinationModal } from './components/WorldDestinationModal';
import { JoystickVector, VirtualJoystick } from './components/VirtualJoystick';

const INITIAL_AVATAR: AvatarConfig = {
  nickname: '寰宇旅人',
  title: '追光漫游者',
  bodyModel: 'female',
  portrait: 'lin',
  faceShape: 'natural',
  eyeSize: 0,
  eyeTilt: 0,
  noseBridge: 0,
  noseWidth: 0,
  cheekWidth: 0,
  jawWidth: 0,
  chinLength: 0,
  lipFullness: 0,
  mouthCorner: 0,
  hairCut: 'lob',
  topStyle: 'trench',
  bottomStyle: 'jeans',
  shoeStyle: 'boots',
  skinColor: '#f3cfb6',
  hairStyle: 'natural',
  hairColor: '#2c1f19',
  hatColor: '#9e2a2b',
  outfitStyle: 'parisian',
  primaryColor: '#b89066',
  accentColor: '#efe8dc',
  accessory: 'none',
};

const LOCAL_SEED_FOOTPRINTS: FootprintItem[] = [
  {
    id: 101,
    authorName: 'Camille · 艺术史旅人',
    landmarkId: 'louvre',
    ...locationAt(-26,9.5),
    posX: -26,
    posZ: 9.5,
    season: 'autumn',
    timeOfDay: 18.4,
    message: '日落时分站在拿破仑广场喷泉边，贝聿铭的玻璃金字塔把暮色切成无数片琥珀光，古典与现代在此刻和解。',
    mood: '赞叹',
    likes: 28,
    createdAt: new Date().toISOString(),
  },
  {
    id: 102,
    authorName: 'Henri · 园林漫步者',
    landmarkId: 'versailles',
    lat: 48.8049,
    lng: 2.1204,
    posX: -6.0,
    posZ: 16.5,
    season: 'spring',
    timeOfDay: 17.8,
    message: '从镜厅的拱窗望向阿波罗喷泉与大运河，夕阳正好沿着勒诺特尔设计的几何轴线铺满整座宫殿。',
    mood: '沉醉',
    likes: 34,
    createdAt: new Date().toISOString(),
  },
  {
    id: 103,
    authorName: 'Astrid · 追极光的人',
    landmarkId: 'tromso',
    lat: 69.6492,
    lng: 18.9553,
    posX: 4.5,
    posZ: 15.0,
    season: 'winter',
    timeOfDay: 23.2,
    message: '坐在特罗姆瑟峡湾篝火旁等到了557.7nm翠绿极光爆发！海面像一面流动的翡翠镜子，抬头就是北斗七星。',
    mood: '治愈',
    likes: 52,
    createdAt: new Date().toISOString(),
  },
  {
    id: 104,
    authorName: 'Elena · 爱琴海来信',
    landmarkId: 'santorini',
    lat: 36.4618,
    lng: 25.3753,
    posX: -6.5,
    posZ: 11.0,
    season: 'summer',
    timeOfDay: 6.1,
    message: '在伊亚蓝顶教堂的悬崖露台坐着看日出，爱琴海从深邃靛蓝慢慢染成玫瑰金，海浪声让人忘掉一切疲惫。',
    mood: '宁静',
    likes: 41,
    createdAt: new Date().toISOString(),
  },
  {
    id: 105,
    authorName: 'Sora · 四季巡礼',
    landmarkId: 'fuji',
    lat: 35.5012,
    lng: 138.8013,
    posX: 6.0,
    posZ: 14.0,
    season: 'spring',
    timeOfDay: 6.3,
    message: '切换到春天清晨六点，漫天樱花花瓣飘过朱红五重塔，远处的雪顶刚好被朝阳染成北斋笔下的赤富士！',
    mood: '浪漫',
    likes: 39,
    createdAt: new Date().toISOString(),
  },
  {
    id: 106,
    authorName: 'Tariq · 观星行者',
    landmarkId: 'giza',
    lat: 29.9792,
    lng: 31.1342,
    posX: 9.0,
    posZ: 20.0,
    season: 'autumn',
    timeOfDay: 22.0,
    message: '深夜十点的吉萨高原，猎户座腰带三星正悬在三座金字塔顶端，四千五百年的凝望。',
    mood: '敬畏',
    likes: 46,
    createdAt: new Date().toISOString(),
  },
  {
    id: 107,
    authorName: '林晚 · 海派漫游者',
    landmarkId: 'shanghai',
    ...shanghaiLocationAt(-198, 28),
    posX: -198,
    posY: 1.85,
    posZ: 28,
    season: 'autumn',
    timeOfDay: 19.5,
    message: '华灯初上站在外滩亲水平台吹着黄浦江的晚风，身后是一整排万国建筑群与海关大钟的鎏金灯光，对岸380米江面外东方明珠与陆家嘴天际线太震撼了！',
    mood: '惊艳',
    likes: 64,
    createdAt: new Date().toISOString(),
  },
  {
    id: 108,
    authorName: 'Mia · 童话追光人',
    landmarkId: 'shanghai',
    ...shanghaiLocationAt(1045, 42),
    posX: 1045,
    posY: 0.2,
    posZ: 42,
    season: 'spring',
    timeOfDay: 20.3,
    message: '刚从外滩万国建筑群和东方明珠259米全透明悬空廊逛到迪士尼！晚上八点奇幻童话城堡上空绽放3D烟花，旁边的创极速光轮蓝光太酷了！',
    mood: '浪漫',
    likes: 58,
    createdAt: new Date().toISOString(),
  },
];

function upgradeLegacyDefaultAvatar(saved: Partial<AvatarConfig>): AvatarConfig {
  const merged = { ...INITIAL_AVATAR, ...saved };
  const isOldOfficeDefault =
    (!saved.topStyle || saved.topStyle === 'plain') &&
    (saved.primaryColor === '#1d3557' || !saved.primaryColor) &&
    (saved.accentColor === '#e9c46a' || !saved.accentColor);
  if (isOldOfficeDefault) {
    merged.topStyle = 'trench';
    merged.bottomStyle = saved.bottomStyle || 'jeans';
    merged.shoeStyle = saved.shoeStyle || 'boots';
    merged.hairCut =
      saved.hairCut && saved.hairCut !== 'original'
        ? saved.hairCut
        : merged.bodyModel === 'male'
        ? 'swept'
        : 'lob';
    merged.hairColor = saved.hairColor === '#2c221e' ? '#36251d' : merged.hairColor;
    merged.primaryColor = merged.bodyModel === 'male' ? '#2c3e55' : '#b89066';
    merged.accentColor = '#efe8dc';
    if (merged.bodyModel === 'male' && (!saved.accessory || saved.accessory === 'none')) {
      merged.accessory = 'camera';
    }
  }
  return merged;
}
const SEASON_SHORT: Record<SeasonId, string> = {
  spring: '春',
  summer: '夏',
  autumn: '秋',
  winter: '冬',
};

function getRegionalWeatherOptions(
  biome: DestinationConfig['biomeType']
): ReadonlyArray<readonly [ParisWeather, string]> {
  switch (biome) {
    case 'parisian_plaza':
      return [
        ['clear', '晴天'],
        ['overcast', '阴天'],
        ['rain', '巴黎小雨'],
      ];
    case 'shanghai_metropolis':
      return [
        ['clear', '魔都晴空'],
        ['overcast', '江风轻云'],
        ['rain', '江南烟雨'],
      ];
    case 'royal_garden':
      return [
        ['clear', '晴昼'],
        ['overcast', '柔云'],
        ['rain', '春霖微雨'],
      ];
    case 'arctic_fjord':
      return [
        ['clear', '极夜澄澈'],
        ['overcast', '冰海薄雾'],
        ['rain', '北极风雪'],
      ];
    case 'fuji_lake':
      return [
        ['clear', '快晴望岳'],
        ['overcast', '河口湖朝雾'],
        ['rain', '漫天樱吹雪'],
      ];
    case 'aegean_cliff':
      return [
        ['clear', '爱琴晴空'],
        ['overcast', '海风柔云'],
        ['rain', '玫瑰海雾'],
      ];
    case 'desert_oasis':
      return [
        ['clear', '大漠澄澈'],
        ['overcast', '荒原薄霭'],
        ['rain', '金色沙尘雾'],
      ];
    default:
      return [
        ['clear', '碧海晴空'],
        ['overcast', '海天云幕'],
        ['rain', '远洋海雾'],
      ];
  }
}

function formatSolarClock(timeOfDay: number): { clock: string; phase: string } {
  const norm = ((timeOfDay % 24) + 24) % 24;
  const h = Math.floor(norm);
  const m = Math.floor((norm % 1) * 60);
  const clock = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  let phase = '白昼';
  if (norm >= 5 && norm < 7.2) phase = '日出';
  else if (norm >= 7.2 && norm < 16.8) phase = '白昼';
  else if (norm >= 16.8 && norm < 19.5) phase = '日落';
  else phase = '星夜';
  return { clock, phase };
}

function getInitialRoomFromUrl(): { code: string; fromInviteUrl: boolean } {
  try {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get('room');
    if (raw) {
      const clean = raw.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 12);
      if (clean && clean !== 'WORLD') {
        return { code: clean, fromInviteUrl: true };
      }
    }
  } catch {
    // ignore
  }
  return { code: 'WORLD', fromInviteUrl: false };
}

interface CloudStayPayload {
  id?: string;
  lat?: number;
  lng?: number;
  view?: OpenWorldController['viewpoint'];
}

function liveGeoAt(dest: DestinationConfig, x: number, z: number): { lat: number; lng: number } {
  if (dest.id === 'louvre') return locationAt(x, z);
  if (dest.id === 'shanghai') return shanghaiLocationAt(x, z);
  return { lat: dest.lat, lng: dest.lng };
}

function parseCloudStay(raw: CloudStayPayload | null | undefined) {
  try {
    const { id, lat, lng, view } = raw || {};
    if (
      !id ||
      !view ||
      ![lat, lng, view.x, view.y, view.z, view.yaw, view.pitch, view.heading, view.zoom].every(
        (n) => typeof n === 'number' && Number.isFinite(n)
      ) ||
      Math.abs(lat!) > 90 ||
      Math.abs(lng!) > 180
    ) {
      return undefined;
    }
    const place =
      WORLD_DESTINATIONS.find((d) => d.id === id) ??
      (id.startsWith('wild_') ? createWildernessDestination(lat!, lng!) : undefined);
    if (!place) return undefined;
    const validBounds =
      id === 'louvre'
        ? inParis(view.x, view.z) && view.y >= -20 && view.y <= 320
        : id === 'shanghai'
        ? view.x >= SHANGHAI_BOUNDS.minX &&
          view.x <= SHANGHAI_BOUNDS.maxX &&
          view.z >= SHANGHAI_BOUNDS.minZ &&
          view.z <= SHANGHAI_BOUNDS.maxZ &&
          view.y >= -15 &&
          view.y <= 320
        : Math.abs(view.x) <= 54 && Math.abs(view.z) <= 50 && Math.abs(view.y) <= 50;
    if (!validBounds) return undefined;
    return { place, view: view as OpenWorldController['viewpoint'] };
  } catch {
    return undefined;
  }
}

export default function App() {
  return <Journey />;
}

function Journey() {
  const initialRoomInfo = useMemo(() => getInitialRoomFromUrl(), []);
  const origin = WORLD_DESTINATIONS[0];
  const cloudStayAppliedRef = useRef(false);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const performanceRef = useRef({ first: 0, fps: 0, tier: 2 });
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const postPipelineRef = useRef<CinematicPostPipeline | null>(null);
  const envTexRef = useRef<THREE.Texture | null>(null);
  const earthCtrlRef = useRef<EarthFlightController | null>(null);
  const earthCtrlPromiseRef = useRef<Promise<EarthFlightController> | null>(null);
  const worldCtrlRef = useRef<OpenWorldController | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [webglLost, setWebglLost] = useState(false);
  const [bootReady, setBootReady] = useState(false);
  const audioRef = useRef<AmbientAudioEngine>(new AmbientAudioEngine());
  const radioRef = useRef<CityRadioEngine>(new CityRadioEngine());
  const keysRef = useRef<Set<string>>(new Set());
  const joystickRef = useRef<JoystickVector>({ x: 0, y: 0, active: false });
  const tabIdRef = useRef<string>(`tab_${Math.random().toString(36).slice(2, 9)}`);
  const liveMotionRef = useRef({
    x: origin.spawnPoint[0],
    y: origin.spawnPoint[1],
    z: origin.spawnPoint[2],
    rotY: origin.spawnHeading,
    speed: 0,
    pose: 'idle' as TravelerPose,
    vehicle: 'none' as PlayerVehicleMode,
    passengerOf: null as string | null,
  });
  const wsRef = useRef<WebSocket | null>(null);
  const lastChatIdRef = useRef<number>(0);
  const lastEnvSeqRef = useRef<number>(0);
  const autoTeleportedInviteRef = useRef<boolean>(!initialRoomInfo.fromInviteUrl);

  // Core Universe State
  const [mode, setMode] = useState<'world' | 'earth'>('world');
  const [destination, setDestination] = useState<DestinationConfig>(origin);
  const [timeOfDay, setTimeOfDayState] = useState<number>(origin.recommendedTime);
  // 游戏时钟的真相源：由 rAF 循环拥有并每帧推进；React state 只是节流后的 UI 镜像。
  // 不能在每次渲染时用 state 回写 stateRef，否则任何中间渲染都会把时间拉回上次提交值。
  const timeOfDayRef = useRef<number>(origin.recommendedTime);
  const [timeSpeed, setTimeSpeed] = useState<number>(1);
  const [weather,setWeather]=useState<ParisWeather>('clear');
  const [season, setSeason] = useState<SeasonId>(origin.recommendedSeason);
  const [forceAurora, setForceAurora] = useState<boolean>(false);
  const [showConstellations, setShowConstellations] = useState<boolean>(true);
  const [soundOn, setSoundOn] = useState<boolean>(false);
  const [celestialMenuOpen, setCelestialMenuOpen] = useState<boolean>(false);
  const [pureView, setPureView] = useState<boolean>(false);
  const [moveSpeedMult, setMoveSpeedMult] = useState<number>(1);

  // Traveler Profile & Social State
  const [avatar, setAvatar] = useState<AvatarConfig>(INITIAL_AVATAR);
  const avatarSaved = useRef(false);
  const [visitedIds, setVisitedIds] = useState<string[]>(['louvre']);
  const [pose, setPose] = useState<TravelerPose>('idle');
  const [currentFloor, setCurrentFloor] = useState<LouvreFloorTag>(floorAt(liveMotionRef.current.y));
  const [playerCoords, setPlayerCoords] = useState<[number, number, number]>(() => { const {x,y,z}=liveMotionRef.current; return [x,y,z]; });
  const coordinates =
    destination.id === 'louvre'
      ? locationAt(playerCoords[0], playerCoords[2])
      : destination.id === 'shanghai'
      ? shanghaiLocationAt(playerCoords[0], playerCoords[2])
      : { lat: destination.lat, lng: destination.lng };
  const [playerRotY, setPlayerRotY] = useState<number>(liveMotionRef.current.rotY);
  const [activeHotspot, setActiveHotspot] = useState<CulturalHotspot | null>(null);
  const [directInspectArt, setDirectInspectArt] = useState<ArtworkDetail | null>(null);
  const [hoveredArtTitle, setHoveredArtTitle] = useState<string | null>(null);
  const [isIndoors, setIsIndoors] = useState<boolean>(false);
  const [ridingBike, setRidingBike] = useState<boolean>(false);
  const [vehicleMode, setVehicleMode] = useState<PlayerVehicleMode>('none');
  const [holdingCoffee, setHoldingCoffee] = useState<boolean>(false);
  const [cinematicCamera, setCinematicCamera] = useState<boolean>(false);
  const [radioStation, setRadioStation] = useState<RadioStationId>('off');
  const [radioMenuOpen, setRadioMenuOpen] = useState<boolean>(false);
  const [ringMenuOpen, setRingMenuOpen] = useState<boolean>(false);
  const [ringStatus, setRingStatus] = useState<RingChallengeStatus | null>(null);
  const [nearbyRidePeer, setNearbyRidePeer] = useState<{
    key: string;
    name: string;
    vehicle: 'car' | 'heli';
  } | null>(null);
  const nearbyRidePeerRef = useRef(nearbyRidePeer);
  nearbyRidePeerRef.current = nearbyRidePeer;
  const [passengerOfPeer, setPassengerOfPeer] = useState<{
    key: string;
    name: string;
    vehicle: 'car' | 'heli';
  } | null>(null);
  const passengerOfPeerRef = useRef(passengerOfPeer);
  passengerOfPeerRef.current = passengerOfPeer;
  const [spectacleActive, setSpectacleActive] = useState<boolean>(false);
  const [spectacleLabel, setSpectacleLabel] = useState<string>('');
  const [aboardBoat, setAboardBoat] = useState<boolean>(false);
  const [boatZone, setBoatZone] = useState<string>('');
  const [nearbySeatLabel, setNearbySeatLabel] = useState<string | null>(null);
  const [seatedLabel, setSeatedLabel] = useState<string | null>(null);
  const [isFirstPerson, setIsFirstPerson] = useState<boolean>(false);
  const [cloudTransition, setCloudTransition] = useState<{
    dir: 'climbing' | 'diving';
    label: string;
  } | null>(null);
  const cloudTimersRef = useRef<number[]>([]);
  const [nearbyFootprint, setNearbyFootprint] = useState<FootprintItem | null>(null);
  const [footprints, setFootprints] = useState<FootprintItem[]>([]);
  const [selfUserId, setSelfUserId] = useState<string>('');
  const [telemetry, setTelemetry] = useState<FlightTelemetry | null>(null);

  // Modals, Drawers & Real-Time Multiplayer State
  const [destModalOpen, setDestModalOpen] = useState(false);
  const [passportOpen, setPassportOpen] = useState(false);
  const [pointerLocked, setPointerLocked] = useState(false);
  const [wardrobeOpen, setWardrobeOpen] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraFov, setCameraFov] = useState(52);
  const [hidePlayerInPhoto, setHidePlayerInPhoto] = useState(false);
  const [tripod,setTripod]=useState(1.62);
  const framing=useRef(false);
  framing.current=cameraOpen;
  useEffect(()=>{
    const ctrl=worldCtrlRef.current;
    if(!cameraOpen || !ctrl) return;
    const original=ctrl.camera.fov;
    const pitch=ctrl.viewpoint.pitch;
    ctrl.takingPhoto=true;
    ctrl.setCameraFov(55);
    setCameraFov(55);
    setTripod(1.62);
    setHidePlayerInPhoto(false);
    return ()=>{
      ctrl.takingPhoto=false;
      ctrl.tripod=null;
      ctrl.setPlayerVisible(true);
      ctrl.setCameraFov(original);
      ctrl.restorePhotoPitch(pitch);
    };
  },[cameraOpen]);
  useEffect(()=>{
    const ctrl=worldCtrlRef.current;
    if(!ctrl || !cameraOpen) return;
    ctrl.tripod=hidePlayerInPhoto?tripod:null;
    ctrl.setPlayerVisible(!hidePlayerInPhoto);
    if(!hidePlayerInPhoto) ctrl.restorePhotoPitch(ctrl.viewpoint.pitch);
  },[cameraOpen,hidePlayerInPhoto,tripod]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<'guide' | 'footprints'>('guide');
  const [mpOpen, setMpOpen] = useState(false);
  const [roomCode, setRoomCode] = useState<string>(initialRoomInfo.code);
  const [selfKey, setSelfKey] = useState<string>('');
  const [wsConnected, setWsConnected] = useState<boolean>(false);
  const [onlinePeers, setOnlinePeers] = useState<PeerTraveler[]>([]);
  // 联机 peer 的真相源：ref 保存最新数据并直接驱动 3D 场景；onlinePeers state 只是给抽屉/HUD 的节流镜像，
  // 避免每条 peer_move（每人约 10Hz）都触发整个 App 重渲染。
  const peersRef = useRef<Map<string, PeerTraveler>>(new Map());
  const peerWsAtRef = useRef<Map<string, number>>(new Map());
  const wsConnectedRef = useRef(false);
  const peersPublishRef = useRef({ last: 0, timer: 0, keys: '' });
  const lastHttpAvatarRef = useRef<{ avatar: AvatarConfig | null; at: number }>({ avatar: null, at: 0 });
  const publishPeers = useCallback(() => {
    const st = peersPublishRef.current;
    const keys = Array.from(peersRef.current.keys()).sort().join('|');
    const flush = () => {
      st.last = Date.now();
      st.keys = keys;
      if (st.timer) {
        clearTimeout(st.timer);
        st.timer = 0;
      }
      setOnlinePeers(Array.from(peersRef.current.values()));
    };
    // 有人加入/离开：立即刷新；仅位置/地点变化：最多每秒刷新一次
    if (keys !== st.keys || Date.now() - st.last >= 1000) {
      flush();
    } else if (!st.timer) {
      st.timer = window.setTimeout(() => {
        st.timer = 0;
        st.last = Date.now();
        st.keys = Array.from(peersRef.current.keys()).sort().join('|');
        setOnlinePeers(Array.from(peersRef.current.values()));
      }, 1000 - (Date.now() - st.last));
    }
  }, []);
  const resetPeers = useCallback(() => {
    peersRef.current.clear();
    peerWsAtRef.current.clear();
    const st = peersPublishRef.current;
    if (st.timer) clearTimeout(st.timer);
    st.timer = 0;
    st.keys = '';
    st.last = Date.now();
    setOnlinePeers([]);
    worldCtrlRef.current?.syncPeers([]);
  }, []);
  const [mpChats, setMpChats] = useState<MultiplayerChatItem[]>([]);
  const [mpToast, setMpToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setMpToast(msg);
  }, []);

  const ensureEarthCtrl = useCallback(async (): Promise<EarthFlightController> => {
    if (earthCtrlRef.current) return earthCtrlRef.current;
    if (earthCtrlPromiseRef.current) return earthCtrlPromiseRef.current;
    const p = import('./engine/EarthFlightScene')
      .then(({ EarthFlightController: EarthCtor }) => {
        if (earthCtrlRef.current) return earthCtrlRef.current;
        const mount = mountRef.current;
        const w = mount?.clientWidth || window.innerWidth;
        const h = mount?.clientHeight || window.innerHeight;
        const ctrl = new EarthCtor(w / Math.max(1, h), stateRef.current.destination);
        if (envTexRef.current) {
          ctrl.scene.environment = envTexRef.current;
        }
        earthCtrlRef.current = ctrl;
        return ctrl;
      })
      .finally(() => {
        earthCtrlPromiseRef.current = null;
      });
    earthCtrlPromiseRef.current = p;
    return p;
  }, []);

  const cycleMoveSpeedMultiplier = useCallback(() => {
    setMoveSpeedMult((prev) => {
      const next = prev < 1.3 ? 1.6 : prev < 2.0 ? 2.4 : 1;
      worldCtrlRef.current?.setSpeedMultiplier(next);
      const label =
        next === 1 ? '1x 轻快漫步' : next === 1.6 ? '1.6x 疾跑巡礼' : '2.4x 极速穿梭';
      showToast(`移动速度已切换至 ${label}（按住 Shift 可双倍冲刺）`);
      return next;
    });
  }, [showToast]);

  useEffect(() => {
    if (!mpToast) return;
    const t = window.setTimeout(() => setMpToast(null), 4200);
    return () => clearTimeout(t);
  }, [mpToast]);

  const [panels,setPanels]=useState<typeof import('./components/TravelPanels')>();
  const needsPanels=wardrobeOpen||cameraOpen||drawerOpen||mpOpen;
  useEffect(()=>{
    if(panels || !needsPanels)return;
    let alive=true;
    import('./components/TravelPanels').then(m=>{if(alive)setPanels(m);}).catch(()=>{
      if(!alive)return;
      setWardrobeOpen(false);setCameraOpen(false);setDrawerOpen(false);setMpOpen(false);
      showToast('面板加载失败，请重新打开');
    });
    return ()=>{alive=false;};
  },[needsPanels,panels]);
  const anyUiOpen =
    destModalOpen ||
    passportOpen ||
    wardrobeOpen ||
    cameraOpen ||
    drawerOpen ||
    mpOpen ||
    celestialMenuOpen ||
    Boolean(directInspectArt);
  const anyUiOpenRef = useRef(anyUiOpen);
  anyUiOpenRef.current = anyUiOpen;

  useEffect(() => {
    if (anyUiOpen) {
      keysRef.current.clear();
    }
  }, [anyUiOpen]);

  useEffect(() => {
    if ((anyUiOpen || mode === 'earth') && document.pointerLockElement) {
      try {
        document.exitPointerLock?.();
      } catch {
        // ignore
      }
    }
  }, [anyUiOpen, mode]);
  const stateRef = useRef({
    mode,
    destination,
    timeOfDay,
    timeSpeed,
    season,
    forceAurora,
    avatar,
    roomCode,
  });
  stateRef.current = {
    mode,
    destination,
    timeOfDay: timeOfDayRef.current,
    timeSpeed,
    season,
    forceAurora,
    avatar,
    roomCode,
  };

  // 用户操作（滑杆/快捷按钮/落地推荐时刻/房间天象同步）改时间：同时写入循环真相源与 UI state
  const setTimeOfDay = useCallback((t: number) => {
    const norm = ((t % 24) + 24) % 24;
    timeOfDayRef.current = norm;
    stateRef.current.timeOfDay = norm;
    setTimeOfDayState(norm);
  }, []);

  useEffect(() => {
    const request = new AbortController();
    fetch('/api/whoami', { signal: request.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!request.signal.aborted && data?.user?.userId) setSelfUserId(String(data.user.userId));
        if (!request.signal.aborted && data?.profile) {
          if (!avatarSaved.current && data.profile.avatar) {
            const upgraded = upgradeLegacyDefaultAvatar(data.profile.avatar);
            setAvatar(upgraded);
            worldCtrlRef.current?.updateAvatar(upgraded);
          }
          if (Array.isArray(data.profile.visitedLandmarks)) {
            setVisitedIds((prev) => Array.from(new Set([...data.profile.visitedLandmarks, ...prev])));
          }
          if (!cloudStayAppliedRef.current && !initialRoomInfo.fromInviteUrl && data.profile.lastStay) {
            const parsed = parseCloudStay(data.profile.lastStay);
            const ctrl = worldCtrlRef.current;
            // Only auto-restore cloud checkpoint if player hasn't manually walked away from spawn yet
            if (
              parsed &&
              ctrl &&
              Math.hypot(
                ctrl.viewpoint.x - origin.spawnPoint[0],
                ctrl.viewpoint.z - origin.spawnPoint[2]
              ) < 1.5
            ) {
              cloudStayAppliedRef.current = true;
              void (async () => {
                if (parsed.place.id !== stateRef.current.destination.id) {
                  const ok = await landRef.current(parsed.place, 0);
                  if (!ok) return;
                }
                worldCtrlRef.current?.restoreView(parsed.view);
                setCurrentFloor(floorAt(parsed.view.y));
                setPlayerCoords([parsed.view.x, parsed.view.y, parsed.view.z]);
                setPlayerRotY(parsed.view.heading);
                showToast('已从云端恢复上次漫游位置 · 可在切换地点中回到起点');
              })();
            }
          }
        }
      })
      .catch(() => {});
    return () => request.abort();
  }, [initialRoomInfo.fromInviteUrl, origin.spawnPoint, showToast]);

  // Each destination owns one request. A slow list response may arrive after a post.
  const footprintVersion = useRef(0);
  useEffect(() => {
    const landmarkId = destination.id;
    const request = new AbortController();
    footprintVersion.current++;
    setFootprints([]);
    setNearbyFootprint(null);
    async function refresh() {
      let items = LOCAL_SEED_FOOTPRINTS.filter((f) => f.landmarkId === landmarkId);
      try {
        const resp = await fetch('/api/footprints?landmarkId=' + encodeURIComponent(landmarkId),
          { signal: request.signal });
        if (resp.ok) {
          const data = await resp.json();
          if (Array.isArray(data.items)) items = data.items;
        }
      } catch { /* keep the local fallback */ }
      if (request.signal.aborted) return;
      setFootprints((current) => {
        const ids = new Set(current.map(f => f.id));
        return [...current, ...items.filter(f => !ids.has(f.id))];
      });
    }
    void refresh();
    return () => request.abort();
  }, [destination.id]);

  useEffect(() => {
    worldCtrlRef.current?.setFootprints(footprints);
  }, [footprints]);

  const persistProfile = useCallback(
    async (patch: { avatar: Partial<AvatarConfig> } | { visitedLandmarks: string[]; addFlightKm: number }) => {
      const request = new AbortController();
      const timeout = window.setTimeout(() => request.abort(), 12000);
      try {
        const resp = await fetch('/api/profile', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          signal: request.signal,
          body: JSON.stringify(patch),
        });
        if (!resp.ok) return false;
        const { profile } = await resp.json();
        if ('avatar' in patch) {
          if (!profile?.avatar) return false;
          // Use the merged record and ignore any older whoami response still in flight.
          avatarSaved.current = true;
          const next = { ...INITIAL_AVATAR, ...profile.avatar };
          setAvatar(next);
          worldCtrlRef.current?.updateAvatar(next);
        }
        return true;
      } catch {
        return false;
      } finally {
        window.clearTimeout(timeout);
      }
    },
    []
  );

  const landing = useRef(0);
  useEffect(()=>{
    // A destination picker or a flight gives us time to warm the chunks.
    if(destModalOpen || mode==='earth') {
      void prepareOtherWorlds().catch(()=>{});
      void import('./engine/EarthFlightScene').catch(()=>{});
    }
  },[destModalOpen,mode]);
  const landAtDestination = useCallback(
    async (target: DestinationConfig, addedKm = 0) => {
      const ticket=++landing.current;
      let parisPoint: [number, number] | undefined;
      if (target.id.startsWith('wild_')) {
        const [x,z] = metres(target.lat,target.lng);
        if (inParis(x,z)) {
          parisPoint = [x,z];
          target = WORLD_DESTINATIONS[0];
        }
      }
      if(target.biomeType!=='parisian_plaza'){
        try { await prepareOtherWorlds(); }
        catch {
          if(ticket===landing.current) showToast('地点资源未加载成功，请重试');
          return false;
        }
      }
      if(ticket!==landing.current || !worldCtrlRef.current) return false;
      setDestination(target);
      setTimeOfDay(target.recommendedTime);
      setSeason(target.recommendedSeason);
      setForceAurora(target.auroraCapable);
      const defaultWeather: ParisWeather = 'clear';
      setWeather(defaultWeather);
      if (worldCtrlRef.current) worldCtrlRef.current.weather = defaultWeather;
      setDirectInspectArt(null);
      setHoveredArtTitle(null);
      setActiveHotspot(null);
      setNearbySeatLabel(null);
      setSeatedLabel(null);
      setBoatZone('');
      setPassportOpen(false);
      setActiveCitywalk(null);
      setPendingSummon(null);
      setRidingBike(false);
      setAboardBoat(false);
      setCelestialMenuOpen(false);
      if (target.id !== stateRef.current.destination.id) worldCtrlRef.current?.loadDestination(target);
      else if (!parisPoint) worldCtrlRef.current?.teleportToCoords(...target.spawnPoint, target.spawnHeading);
      if (parisPoint) worldCtrlRef.current?.teleportToCoords(parisPoint[0],0,parisPoint[1],target.spawnHeading);
      worldCtrlRef.current?.setSeason(target.recommendedSeason);
      const vp = worldCtrlRef.current.viewpoint;
      setPlayerCoords([vp.x, vp.y, vp.z]);
      setPlayerRotY(vp.heading);
      setCurrentFloor(floorAt(vp.y));
      earthCtrlRef.current?.setPositionToDestination(target);
      setMode('world');

      setVisitedIds((prev) => (prev.includes(target.id) ? prev : [...prev, target.id]));
      void persistProfile({ visitedLandmarks: [target.id], addFlightKm: addedKm });
      return true;
    },
    [persistProfile, setTimeOfDay, showToast]
  );

  const clearCloudTimers = useCallback(() => {
    for (const id of cloudTimersRef.current) window.clearTimeout(id);
    cloudTimersRef.current = [];
  }, []);

  useEffect(() => clearCloudTimers, [clearCloudTimers]);

  const runWithCloudTransition = useCallback(
    (dir: 'climbing' | 'diving', label: string, onPeakCover: () => void) => {
      clearCloudTimers();
      setCloudTransition({ dir, label });
      const tMid = window.setTimeout(() => {
        onPeakCover();
      }, 420);
      const tEnd = window.setTimeout(() => {
        setCloudTransition(null);
      }, 1120);
      cloudTimersRef.current = [tMid, tEnd];
    },
    [clearCloudTimers]
  );

  const depart = useCallback(async () => {
    ++landing.current;
    const ec = await ensureEarthCtrl();
    const place = stateRef.current.destination;
    if (stateRef.current.mode === 'world' && worldCtrlRef.current) {
      const v = worldCtrlRef.current.viewpoint;
      ec.setPositionToDestination(
        place.id === 'louvre'
          ? { ...place, ...locationAt(v.x, v.z) }
          : place.id === 'shanghai'
          ? { ...place, ...shanghaiLocationAt(v.x, v.z) }
          : place
      );
    }
    return ec;
  }, [ensureEarthCtrl]);

  const climbToEarthFlight = useCallback(
    (afterClimb?: (ec: EarthFlightController) => void, routeLabel?: string) => {
      const ecPromise = depart();
      runWithCloudTransition(
        'climbing',
        routeLabel || '万米平流层环球航线',
        () => {
          void ecPromise
            .then((ec) => {
              setMode('earth');
              afterClimb?.(ec);
            })
            .catch(() => {
              showToast('环球飞行模块加载失败，请重试');
            });
        }
      );
    },
    [depart, runWithCloudTransition, showToast]
  );

  const landBelow = useCallback(() => {
    const ec = earthCtrlRef.current;
    if (!ec) return;
    const target = ec.getCurrentLandingDestination();
    const km = ec.travelledKm;
    runWithCloudTransition('diving', target.name.split(' · ')[0], () => {
      void landAtDestination(target, km);
    });
  }, [landAtDestination, runWithCloudTransition]);

  const handleToggleBicycle = useCallback(() => {
    const ctrl = worldCtrlRef.current;
    const destId = stateRef.current.destination.id;
    if (!ctrl || (destId !== 'louvre' && destId !== 'shanghai')) return;
    if (!ctrl.ridingBike && stateRef.current.mode === 'world') {
      const next = ctrl.toggleBicycle();
      setRidingBike(next);
      setVehicleMode(ctrl.vehicleMode);
      if (next) {
        showToast(
          destId === 'shanghai'
            ? '已骑上城市单车 · 可跨外白渡桥畅游外滩、新天地、东方明珠与迪士尼大道（按 B 下车）'
            : '已骑上巴黎复古单车 · 沿香榭丽舍大道直抵凯旋门（按 B 键停靠下车）'
        );
      } else {
        showToast(
          destId === 'shanghai'
            ? '请在户外街道或滨江步道使用单车（悬空观光廊与室内禁行）'
            : '请在卢浮宫馆外广场或街道使用复古单车'
        );
      }
      return;
    }
    const next = ctrl.toggleBicycle();
    setRidingBike(next);
    setVehicleMode(ctrl.vehicleMode);
    showToast('已停靠单车，恢复步行漫游');
  }, [showToast]);

  const handleSetVehicleMode = useCallback(
    (nextMode: PlayerVehicleMode) => {
      const ctrl = worldCtrlRef.current;
      const destId = stateRef.current.destination.id;
      if (!ctrl || (destId !== 'louvre' && destId !== 'shanghai')) return;
      const actual = ctrl.setVehicleMode(nextMode);
      setVehicleMode(actual);
      setRidingBike(ctrl.ridingBike);
      if (actual !== nextMode) {
        showToast('请在户外开阔区域或街道召唤载具（室内展厅与塔顶暂不可用）');
        return;
      }
      if (nextMode === 'car') {
        showToast(
          destId === 'shanghai'
            ? '🚗 已坐进滨江敞篷跑车 · WASD 驾驶，空格按喇叭，V 切车内驾驶视角'
            : '🚗 已坐进法式复古敞篷跑车 · WASD 巡游香榭丽舍，空格鸣笛吸引路人，V 切车内视角'
        );
      } else if (nextMode === 'heli') {
        showToast('🚁 观光直升机已起飞 · WASD 飞行，空格爬升，Q/C 下降，360° 俯瞰全城！');
      } else if (nextMode === 'none') {
        showToast('已停稳载具并回到步行漫游');
      }
    },
    [showToast]
  );

  const handleHonkHorn = useCallback(() => {
    const ctrl = worldCtrlRef.current;
    if (!ctrl || ctrl.vehicleMode !== 'car') return;
    ctrl.honkVehicleHorn();
    radioRef.current.playCarHorn();
  }, []);

  const handleToggleCinematic = useCallback(() => {
    const ctrl = worldCtrlRef.current;
    if (!ctrl) return;
    const next = ctrl.toggleCinematicCamera();
    setCinematicCamera(next);
    showToast(
      next
        ? '🎬 已开启 GTA 电影漫游镜头（自动环绕俯拍 · 按 K 键或拖拽随时退出）'
        : '已切回常规自由漫游视角'
    );
  }, [showToast]);

  const handleSelectRadio = useCallback(
    (stationId: RadioStationId) => {
      radioRef.current.setStation(stationId);
      setRadioStation(stationId);
      setRadioMenuOpen(false);
      const meta = RADIO_STATIONS.find((s) => s.id === stationId);
      if (stationId === 'off') {
        showToast('📻 城市电台已关闭');
      } else if (meta) {
        showToast(`📻 正在收听「${meta.name}」(${meta.freq}) · 按 J 快捷切台`);
      }
    },
    [showToast]
  );

  const handleToggleCoffee = useCallback(() => {
    const ctrl = worldCtrlRef.current;
    if (!ctrl) return;
    const holding = ctrl.toggleCoffee();
    setHoldingCoffee(holding);
    showToast(
      holding
        ? '☕ 手持一杯热拿铁 · 可边走边喝，或找把露天椅子坐下小憩'
        : '已收起手冲咖啡杯'
    );
  }, [showToast]);

  const handleStartRingCourse = useCallback(
    (courseId: string) => {
      const ctrl = worldCtrlRef.current;
      if (!ctrl) return;
      const course = ctrl.startRingChallenge(courseId);
      setRingMenuOpen(false);
      if (!course) {
        showToast('当前城市暂无该穿环赛道');
        return;
      }
      setVehicleMode(ctrl.vehicleMode);
      setRidingBike(ctrl.ridingBike);
      showToast(
        `🏁 「${course.title}」开始！穿过全部 ${course.checkpoints.length} 道金色光环刷新纪录！`
      );
    },
    [showToast]
  );

  const handleTriggerSpectacle = useCallback(() => {
    const ctrl = worldCtrlRef.current;
    if (!ctrl) return;
    const st = stateRef.current;
    if (st.timeOfDay > 6.5 && st.timeOfDay < 19.2) {
      setTimeOfDay(21.2);
    }
    const label = ctrl.triggerSpectacleShow(38);
    setSpectacleActive(true);
    setSpectacleLabel(label);
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(
        JSON.stringify({
          type: 'spectacle',
          tabId: tabIdRef.current,
          roomCode: st.roomCode,
          landmarkId: st.destination.id,
          nickname: st.avatar.nickname,
        })
      );
    }
    showToast(`🎆 已同步开启「${label}」！全房好友可共赏奇观（每逢整点亦会自动点亮）`);
  }, [setTimeOfDay, showToast]);

  const handleToggleSeineBoat = useCallback(() => {
    const ctrl = worldCtrlRef.current;
    const destId = stateRef.current.destination.id;
    if (!ctrl || (destId !== 'louvre' && destId !== 'shanghai')) return;
    const next = ctrl.toggleSeineBoat();
    setAboardBoat(next);
    if (next) {
      setRidingBike(false);
      showToast(
        destId === 'shanghai'
          ? '已登上黄浦江双层观光游轮 · 可在甲板自由走动饱览外滩与东方明珠两岸风光'
          : '已登上塞纳河游船顶层观景甲板 · 可在甲板自由走动赏景'
      );
    } else {
      showToast(
        destId === 'shanghai' ? '已下船回到黄浦江滨江岸畔' : '已下船回到卡鲁塞尔桥塞纳河岸'
      );
    }
  }, [showToast]);

  const handleTogglePearlSkywalk = useCallback(() => {
    const ctrl = worldCtrlRef.current;
    if (!ctrl || stateRef.current.destination.id !== 'shanghai') return;
    const onSkywalk = ctrl.togglePearlSkywalk();
    setRidingBike(false);
    setAboardBoat(false);
    const vp = ctrl.viewpoint;
    setPlayerCoords([vp.x, vp.y, vp.z]);
    setPlayerRotY(vp.heading);
    showToast(
      onSkywalk
        ? '已乘高速观光电梯直达东方明珠 259米全透明悬空观光廊 · 低头即可透过玻璃俯瞰黄浦江！'
        : '已乘观光电梯返回东方明珠塔下环形广场'
    );
  }, [showToast]);

  const handleGoEiffelDeck = useCallback(
    (target: '1F' | '2F' | 'summit' | 'ground') => {
      const ctrl = worldCtrlRef.current;
      if (!ctrl || stateRef.current.destination.id !== 'louvre') return;
      const deck = ctrl.goToEiffelDeck(target);
      setRidingBike(false);
      setAboardBoat(false);
      const vp = ctrl.viewpoint;
      setPlayerCoords([vp.x, vp.y, vp.z]);
      setPlayerRotY(vp.heading);
      const msgMap = {
        '1F': '已乘斜向电梯登上埃菲尔铁塔 1F 玻璃观景层 (57.6 m) · 可环绕四面俯瞰战神广场',
        '2F': '已登上埃菲尔铁塔 2F 露天全景廊 (121.8 m) · 360° 饱览塞纳河与荣军院金顶',
        summit: '已乘顶层直梯直达埃菲尔铁塔 282 m 香槟观景台 · 整个巴黎尽收眼底！',
        ground: '已乘电梯返回埃菲尔铁塔底层前广场',
      } as const;
      showToast(msgMap[deck ?? 'ground']);
    },
    [showToast]
  );

  // Paris 8-Landmark Discovery Check-in Stamps + Citywalk Route + Photo Challenges + Multiplayer Wall/Summon
  const [parisStamps, setParisStamps] = useState<string[]>(() => loadParisStamps());
  const visitedParisRef = useRef<Set<string>>(new Set(parisStamps));
  const [completedChallenges, setCompletedChallenges] = useState<string[]>(() => loadCompletedChallenges());
  const [activeCitywalk, setActiveCitywalk] = useState<{ route: ParisCitywalkRoute; stopIndex: number } | null>(null);
  const [pendingSummon, setPendingSummon] = useState<RoomSummonEvent | null>(null);
  const [roomPostcards, setRoomPostcards] = useState<RoomPostcardItem[]>([]);

  useEffect(() => {
    const t = window.setTimeout(() => setBootReady(true), 3500);
    return () => clearTimeout(t);
  }, []);

  // Sync 3D glowing Citywalk ground trail & waypoint beacon + auto-advance on stop arrival
  useEffect(() => {
    const ctrl = worldCtrlRef.current;
    if (!activeCitywalk || destination.id !== 'louvre' || mode !== 'world') {
      ctrl?.setCitywalkTarget(null);
      return;
    }
    const stop = activeCitywalk.route.stops[activeCitywalk.stopIndex];
    if (!stop) {
      ctrl?.setCitywalkTarget(null);
      return;
    }
    ctrl?.setCitywalkTarget({ x: stop.x, y: 0, z: stop.z });
    const dist = Math.hypot(playerCoords[0] - stop.x, playerCoords[2] - stop.z);
    if (dist < 30 && playerCoords[1] < 25) {
      showToast(`✨ 已抵达「${stop.title}」：${stop.story}`);
      if (activeCitywalk.stopIndex + 1 < activeCitywalk.route.stops.length) {
        setActiveCitywalk((prev) =>
          prev ? { ...prev, stopIndex: prev.stopIndex + 1 } : null
        );
      } else {
        setActiveCitywalk(null);
        ctrl?.setCitywalkTarget(null);
        showToast(`🎉 恭喜完成「${activeCitywalk.route.name}」全部打卡！`);
      }
    }
  }, [activeCitywalk, destination.id, mode, playerCoords, showToast]);

  const handleStartCitywalk = useCallback(
    (route: ParisCitywalkRoute) => {
      const first = route.stops[0];
      setTimeOfDay(route.recommendedTime);
      if (first && Math.hypot(playerCoords[0] - first.x, playerCoords[2] - first.z) > 120) {
        worldCtrlRef.current?.teleportToCoords(first.x, 0, first.z, first.heading);
        setPlayerCoords([first.x, 0, first.z]);
        setPlayerRotY(first.heading);
        setCurrentFloor('0F');
        setActiveCitywalk({ route, stopIndex: route.stops.length > 1 ? 1 : 0 });
        showToast(`🚶 已开启「${route.name}」· ${first.title}：${first.story}`);
      } else {
        const startIdx =
          first && Math.hypot(playerCoords[0] - first.x, playerCoords[2] - first.z) < 30 && route.stops.length > 1
            ? 1
            : 0;
        setActiveCitywalk({ route, stopIndex: startIdx });
        showToast(`🚶 已开启「${route.name}」· 跟随地面 3D 光带前往「${route.stops[startIdx].title}」`);
      }
    },
    [playerCoords, setTimeOfDay, showToast]
  );

  const handleGoPhotoChallenge = useCallback(
    async (ch: PhotoChallenge) => {
      if (ch.destinationId === 'shanghai' && stateRef.current.destination.id !== 'shanghai') {
        const sh = WORLD_DESTINATIONS.find((d) => d.id === 'shanghai');
        if (sh) {
          const ok = await landRef.current(sh, 0);
          if (!ok) return;
        }
      }
      if (ch.id === 'eiffel-summit') {
        handleGoEiffelDeck('2F');
      } else if (ch.id === 'seine-cruise' || ch.id === 'shanghai-huangpu-cruise') {
        if (!aboardBoat) handleToggleSeineBoat();
      } else if (ch.id === 'shanghai-pearl-skywalk') {
        if (playerCoords[1] < 160) handleTogglePearlSkywalk();
      } else if (ch.id === 'paris-heli-aerial') {
        const stop = ch.stopId ? parisStops[ch.stopId] : parisStops.concorde;
        worldCtrlRef.current?.teleportToCoords(stop.x, 2, stop.z, Math.PI * 0.15);
        handleSetVehicleMode('heli');
        setPlayerCoords([stop.x, 42, stop.z]);
      } else if (ch.stopId) {
        const stop = parisStops[ch.stopId];
        worldCtrlRef.current?.teleportToCoords(stop.x, parisLevels[stop.floor], stop.z, stop.heading);
        setPlayerCoords([stop.x, parisLevels[stop.floor], stop.z]);
        setPlayerRotY(stop.heading);
        setCurrentFloor(stop.floor);
      } else if (ch.coords) {
        const [cx, cy, cz] = ch.coords;
        worldCtrlRef.current?.teleportToCoords(cx, cy, cz, 0);
        setPlayerCoords([cx, cy, cz]);
      }
      setTimeOfDay(ch.recommendedTime);
      setCameraOpen(true);
      showToast(`📸 已就位「${ch.title}」推荐机位与时刻，按下快门完成挑战！`);
    },
    [
      aboardBoat,
      handleGoEiffelDeck,
      handleSetVehicleMode,
      handleTogglePearlSkywalk,
      handleToggleSeineBoat,
      playerCoords,
      setTimeOfDay,
      showToast,
    ]
  );

  const matchingPhotoChallenges = useMemo(
    () =>
      matchPhotoChallenges({
        destinationId: destination.id,
        x: playerCoords[0],
        y: playerCoords[1],
        z: playerCoords[2],
        timeOfDay,
        aboardBoat,
        seated: Boolean(seatedLabel || pose === 'sit'),
        vehicleMode,
        spectacleActive,
      }),
    [destination.id, playerCoords, timeOfDay, aboardBoat, seatedLabel, pose, vehicleMode, spectacleActive]
  );

  const handlePhotoCaptured = useCallback(() => {
    const hits = matchPhotoChallenges({
      destinationId: destination.id,
      x: playerCoords[0],
      y: playerCoords[1],
      z: playerCoords[2],
      timeOfDay,
      aboardBoat,
      seated: Boolean(seatedLabel || pose === 'sit'),
      vehicleMode,
      spectacleActive,
    });
    if (hits.length === 0) return;
    setCompletedChallenges((prev) => {
      const set = new Set(prev);
      const newly: PhotoChallenge[] = [];
      for (const h of hits) {
        if (!set.has(h.id)) {
          set.add(h.id);
          newly.push(h);
        }
      }
      if (newly.length === 0) return prev;
      const next = Array.from(set);
      saveCompletedChallenges(next);
      const unlockMsg =
        prev.length < 2 && next.length >= 2
          ? ' · 已解锁「卢米埃尔暖金」胶片滤镜！'
          : prev.length < 4 && next.length >= 4
          ? ' · 已解锁「午夜巴黎胶片」滤镜！'
          : '';
      showToast(
        `🏆 摄影挑战达成 (${next.length}/${PHOTO_CHALLENGES.length})：「${newly[0].title}」${unlockMsg}`
      );
      return next;
    });
  }, [destination.id, playerCoords, timeOfDay, aboardBoat, seatedLabel, pose, showToast]);

  const handleSummonSquad = useCallback(async () => {
    const st = stateRef.current;
    const m = liveMotionRef.current;
    try {
      const resp = await fetch('/api/multiplayer/summon', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tabId: tabIdRef.current,
          roomCode: st.roomCode,
          nickname: st.avatar.nickname,
          landmarkId: st.destination.id,
          landmarkName: st.destination.name,
          x: m.x,
          y: m.y,
          z: m.z,
          ...liveGeoAt(st.destination, m.x, m.z),
        }),
      });
      if (resp.ok) {
        showToast(`📣 已向房间 #${st.roomCode} 发出集合信号`);
      } else {
        const d = await resp.json().catch(() => null);
        showToast((d && d.error) || '集合信号发送失败');
      }
    } catch {
      showToast('网络异常，未能发送集合信号');
    }
  }, [showToast]);

  const handleAcceptSummon = useCallback(
    async (ev: RoomSummonEvent) => {
      setPendingSummon(null);
      const curDest = stateRef.current.destination;
      if (ev.landmarkId !== curDest.id || stateRef.current.mode !== 'world') {
        const known = WORLD_DESTINATIONS.find((d) => d.id === ev.landmarkId);
        const targetDest = known || createWildernessDestination(ev.lat || 0, ev.lng || 0);
        if (!(await landRef.current(targetDest, 0))) return;
      }
      worldCtrlRef.current?.teleportToCoords(ev.x + 1.6, ev.y, ev.z + 1.2);
      setPlayerCoords([ev.x + 1.6, ev.y, ev.z + 1.2]);
      setCurrentFloor(floorAt(ev.y));
      showToast(`已响应 ${ev.senderName} 的召集，传送至其身边！`);
    },
    [showToast]
  );

  const handleSharePostcardToWall = useCallback(
    async (imageData: string, caption: string): Promise<boolean> => {
      const st = stateRef.current;
      try {
        const resp = await fetch('/api/multiplayer/postcards', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            roomCode: st.roomCode,
            authorName: `${st.avatar.nickname} · ${st.avatar.title}`,
            landmarkId: st.destination.id,
            landmarkName: st.destination.name.split(' · ')[0],
            caption,
            imageData,
          }),
        });
        if (resp.ok) {
          const data = await resp.json();
          if (data.item) {
            setRoomPostcards((prev) => [data.item, ...prev.filter((p) => p.id !== data.item.id)].slice(0, 24));
          }
          showToast(`🖼️ 明信片已贴到 ${st.roomCode === 'WORLD' ? '公共' : `#${st.roomCode} `}明信片墙！`);
          return true;
        }
        const err = await resp.json().catch(() => null);
        showToast((err && err.error) || '分享明信片失败');
      } catch {
        showToast('网络异常，未能分享明信片');
      }
      return false;
    },
    [showToast]
  );

  useEffect(() => {
    const req = new AbortController();
    fetch('/api/multiplayer/postcards?roomCode=' + encodeURIComponent(roomCode), { signal: req.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!req.signal.aborted && Array.isArray(d?.items)) setRoomPostcards(d.items);
      })
      .catch(() => {});
    return () => req.abort();
  }, [roomCode, mpOpen]);
  useEffect(() => {
    if (destination.id !== 'louvre' || mode !== 'world') return;
    const [px, py, pz] = playerCoords;
    for (const stamp of PARIS_STAMPS) {
      if (visitedParisRef.current.has(stamp.id)) continue;
      if (Math.hypot(px - stamp.cx, pz - stamp.cz) <= stamp.radius || (stamp.checkHeight && py > 45)) {
        visitedParisRef.current.add(stamp.id);
        const next = Array.from(visitedParisRef.current);
        saveParisStamps(next);
        setParisStamps(next);
        showToast(`✨ 巴黎打卡 (${next.length}/${PARIS_STAMPS.length})：已抵达「${stamp.name}」`);
        break;
      }
    }
  }, [destination.id, mode, playerCoords, showToast]);
  const landRef = useRef(landAtDestination);
  landRef.current = landAtDestination;

  // Initialize Three.js WebGL Engine + Multi-touch Orbit & Pinch-Zoom
  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const width = mount.clientWidth || window.innerWidth;
    const height = mount.clientHeight || window.innerHeight;

    const budget = new RenderBudget(width, navigator);
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        preserveDrawingBuffer: false,
        powerPreference: 'high-performance',
      });
    } catch (err) {
      setWebglError(
        err instanceof Error ? err.message : '当前浏览器或显卡环境不支持 WebGL 三维渲染'
      );
      return;
    }
    setWebglError(null);
    renderer.setPixelRatio(budget.ratio(width, height, window.devicePixelRatio || 1));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    mount.innerHTML = '';
    mount.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const aspect = width / height;
    // Lazy-init EarthFlightController only when entering Earth flight mode (eliminates 1.7MB of 2K globe textures from initial boot!)
    const worldCtrl = new OpenWorldController(aspect, origin, INITIAL_AVATAR);
    (window as unknown as { __terraCtrl?: OpenWorldController }).__terraCtrl = worldCtrl;
    let previous = '';
    const remember = () => {
      if (stateRef.current.mode !== 'world' || initialRoomInfo.fromInviteUrl) return;
      const { id, lat, lng } = stateRef.current.destination;
      const vp = worldCtrl.viewpoint;
      // Quantize hash to 0.5m so idle camera jitter doesn't spam cloud saves
      const hash = `${id}|${Math.round(vp.x * 2)}|${Math.round(vp.y * 2)}|${Math.round(vp.z * 2)}|${vp.first ? 1 : 0}`;
      if (previous !== hash) {
        previous = hash;
        fetch('/api/profile', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          keepalive: true,
          body: JSON.stringify({ lastStay: { id, lat, lng, view: vp } }),
        }).catch(() => {});
      }
    };
    const saveTimer = window.setInterval(() => {
      if (!document.hidden) remember();
    }, 9000);
    const hidden = () => {
      if (document.hidden) remember();
    };
    window.addEventListener('pagehide', remember);
    document.addEventListener('visibilitychange', hidden);

    // Physically-based IBL environment for lifelike human skin, eyes, fabric & architectural reflections
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnvironment=new RoomEnvironment();
    const envRT = pmrem.fromScene(roomEnvironment, 0.04);
    roomEnvironment.dispose();
    envTexRef.current = envRT.texture;
    worldCtrl.scene.environment = envRT.texture;
    pmrem.dispose();

    worldCtrlRef.current = worldCtrl;
    const postPipeline = new CinematicPostPipeline(
      renderer,
      worldCtrl.scene,
      worldCtrl.camera,
      width,
      height
    );
    postPipelineRef.current = postPipeline;

    const handleResize = () => {
      const w = mount.clientWidth || window.innerWidth;
      const h = mount.clientHeight || window.innerHeight;
      const ratio = budget.ratio(w,h,window.devicePixelRatio || 1);
      if (ratio !== renderer.getPixelRatio()) renderer.setPixelRatio(ratio);
      renderer.setSize(w, h);
      postPipeline.setSize(w, h);
      if (earthCtrlRef.current) {
        earthCtrlRef.current.camera.aspect = w / h;
        earthCtrlRef.current.camera.updateProjectionMatrix();
      }
      worldCtrl.syncCameraProjection(w / h);
    };
    window.addEventListener('resize', handleResize);

    // Multi-touch pointer map on canvas (works simultaneously alongside Left Virtual Joystick!)
    const pointers = new Map<number, { x: number; y: number; startX: number; startY: number }>();
    let lastPinchDist: number | null = null;

    const onPointerDown = (e: PointerEvent) => {
      setCelestialMenuOpen(false);
      setRadioMenuOpen(false);
      setRingMenuOpen(false);
      pointers.set(e.pointerId, {
        x: e.clientX,
        y: e.clientY,
        startX: e.clientX,
        startY: e.clientY,
      });
      if (pointers.size === 2) {
        const pts = Array.from(pointers.values());
        lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      }
    };

    let lastHoverCheckAt = 0;
    const onPointerMove = (e: PointerEvent) => {
      const rec = pointers.get(e.pointerId);
      if (!rec) {
        if (
          pointers.size === 0 &&
          e.pointerType === 'mouse' &&
          stateRef.current.mode === 'world' &&
          !anyUiOpenRef.current &&
          document.pointerLockElement !== renderer.domElement
        ) {
          const nowMs = performance.now();
          if (nowMs - lastHoverCheckAt > 85) {
            lastHoverCheckAt = nowMs;
            const rect = renderer.domElement.getBoundingClientRect();
            const ndcX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
            const ndcY = -((e.clientY - rect.top) / rect.height) * 2 + 1;
            const hit = worldCtrl.pickArtworkAt(ndcX, ndcY);
            renderer.domElement.style.cursor = hit ? 'pointer' : '';
            const nextTitle = hit?.title ?? null;
            setHoveredArtTitle((prev) => (prev === nextTitle ? prev : nextTitle));
          }
        }
        return;
      }
      const dx = e.clientX - rec.x;
      const dy = e.clientY - rec.y;
      rec.x = e.clientX;
      rec.y = e.clientY;

      if (document.pointerLockElement === renderer.domElement) return;

      if (pointers.size === 1) {
        if (stateRef.current.mode === 'earth') {
          earthCtrlRef.current?.orbitCamera(dx, dy);
        } else {
          worldCtrl.orbitCamera(dx, dy);
        }
      } else if (pointers.size >= 2) {
        const pts = Array.from(pointers.values());
        const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (lastPinchDist !== null) {
          const pinchDelta = (lastPinchDist - dist) * 16;
          if (stateRef.current.mode === 'earth') {
            earthCtrlRef.current?.zoomCamera(pinchDelta);
          } else {
            worldCtrl.zoomCamera(pinchDelta);
          }
        }
        lastPinchDist = dist;
      }
    };

    // Effortless PC Mouse Free-Look (Pointer Lock): move mouse/trackpad without holding buttons!
    const onFreeLookMouseMove = (e: MouseEvent) => {
      if (document.pointerLockElement !== renderer.domElement) return;
      if (stateRef.current.mode === 'world') {
        worldCtrl.orbitCamera(e.movementX, e.movementY);
      } else {
        earthCtrlRef.current?.orbitCamera(e.movementX, e.movementY);
      }
    };

    const onPointerLockChange = () => {
      setPointerLocked(document.pointerLockElement === renderer.domElement);
    };

    const onPointerUp = (e: PointerEvent) => {
      const rec = pointers.get(e.pointerId);
      pointers.delete(e.pointerId);
      if (pointers.size < 2) lastPinchDist = null;

      if (rec && pointers.size === 0) {
        const moved = Math.hypot(e.clientX - rec.startX, e.clientY - rec.startY);
        if (moved < 8 && stateRef.current.mode === 'earth') {
          const ec = earthCtrlRef.current;
          if (!ec) return;
          const rect = renderer.domElement.getBoundingClientRect();
          const ndcX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
          const ndcY = -((e.clientY - rect.top) / rect.height) * 2 + 1;
          const picked = ec.pickEarthPoint(ndcX, ndcY);
          if (picked) {
            ec.startAutopilotFlight(picked.destination, (arrived, distKm) => {
              landRef.current(arrived, distKm);
            });
          }
        } else if (
          moved < 8 &&
          stateRef.current.mode === 'world' &&
          !anyUiOpenRef.current &&
          (e.pointerType !== 'mouse' || e.button === 0)
        ) {
          const isLocked = document.pointerLockElement === renderer.domElement;
          const rect = renderer.domElement.getBoundingClientRect();
          const ndcX = isLocked ? 0 : ((e.clientX - rect.left) / rect.width) * 2 - 1;
          const ndcY = isLocked ? 0 : -((e.clientY - rect.top) / rect.height) * 2 + 1;
          const hitArt = worldCtrl.pickArtworkAt(ndcX, ndcY);
          if (hitArt) {
            if (isLocked) {
              try {
                document.exitPointerLock?.();
              } catch {
                // ignore
              }
            }
            renderer.domElement.style.cursor = '';
            setHoveredArtTitle(null);
            setDirectInspectArt(hitArt);
            return;
          }
          if (e.pointerType === 'mouse' && e.button === 0 && !isLocked) {
            try {
              const p = renderer.domElement.requestPointerLock?.() as unknown as
                | Promise<void>
                | undefined;
              if (p && typeof p.catch === 'function') p.catch(() => {});
            } catch {
              // graceful fallback to drag or Q/E keyboard camera
            }
          }
        }
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (stateRef.current.mode === 'earth') {
        earthCtrlRef.current?.zoomCamera(e.deltaY);
      } else {
        worldCtrl.zoomCamera(e.deltaY);
      }
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglLost(true);
    };
    const onContextRestored = () => {
      setWebglLost(false);
    };

    const dom = renderer.domElement;
    dom.addEventListener('webglcontextlost', onContextLost);
    dom.addEventListener('webglcontextrestored', onContextRestored);
    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('mousemove', onFreeLookMouseMove);
    document.addEventListener('pointerlockchange', onPointerLockChange);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    dom.addEventListener('wheel', onWheel, { passive: true });

    let rafId = 0;
    let prevTime = performance.now();
    let elapsed = 0;
    let uiSyncAccum = 0;
    let lastUiTimeMin = -1;
    let lastUiPosX = NaN;
    let lastUiPosY = NaN;
    let lastUiPosZ = NaN;
    let lastUiRotY = NaN;

    const stats = performanceRef.current;
    let submitted = false;
    let shadowFrame = 0;
    worldCtrl.economy = budget.tier === 0;
    stats.tier = budget.tier;
    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      if (submitted && !stats.first && !document.hidden) {
        stats.first = Math.round(performance.now());
        performance.mark('terra-first-world-frame');
        setBootReady(true);
      }
      if (budget.sample(now - prevTime, document.hidden)) {
        stats.fps = budget.fps;
        if (budget.tier !== stats.tier) {
          stats.tier = budget.tier;
          worldCtrl.economy = budget.tier === 0;
          handleResize();
        }
      }
      const dt = Math.min(0.05, Math.max(0, now - prevTime) / 1000);
      prevTime = now;
      elapsed += dt;

      const st = stateRef.current;
      const hoursDelta = (dt * st.timeSpeed) / 240;
      const nextTime = (st.timeOfDay + hoursDelta) % 24;
      timeOfDayRef.current = nextTime;
      stateRef.current.timeOfDay = nextTime;

      if (st.mode === 'earth') {
        const ec = earthCtrlRef.current;
        if (!ec) return;
        const tel = ec.update(
          dt,
          elapsed,
          keysRef.current,
          // 游戏时钟 = 出发地的当地太阳时；地球晨昏线需要 UTC：UTC = 当地时 - 经度/15
          (((nextTime - st.destination.lng / 15) % 24) + 24) % 24,
          st.season,
          joystickRef.current
        );
        renderer.render(ec.scene, ec.camera);
        audioRef.current.updateSpatialMix(st.destination.biomeType, 40, st.season, true);

        uiSyncAccum += dt;
        if (uiSyncAccum > 0.14) {
          uiSyncAccum = 0;
          const timeMin = Math.floor(nextTime * 60);
          if (timeMin !== lastUiTimeMin) {
            lastUiTimeMin = timeMin;
            setTimeOfDayState(nextTime);
          }
          setTelemetry(tel);
        }
      } else {
        const frame = worldCtrl.update(
          dt,
          elapsed,
          keysRef.current,
          nextTime,
          st.forceAurora,
          joystickRef.current
        );
        liveMotionRef.current = {
          x: Number(frame.playerPos[0].toFixed(3)),
          y: Number(frame.playerPos[1].toFixed(3)),
          z: Number(frame.playerPos[2].toFixed(3)),
          rotY: Number(frame.playerRotY.toFixed(3)),
          speed: Number(frame.playerSpeed.toFixed(2)),
          pose: frame.pose,
          vehicle: frame.vehicleMode,
          passengerOf: frame.passengerOfPeer?.key ?? null,
        };
        // Throttled shadow-map refresh cuts GPU shadow pass cost by 50–67%
        shadowFrame += 1;
        const shadowCadence = budget.tier >= 2 ? 2 : 3;
        if (shadowFrame <= 10 || shadowFrame % shadowCadence === 0) {
          renderer.shadowMap.needsUpdate = true;
        }
        postPipeline.render(worldCtrl.scene, worldCtrl.camera, budget.tier > 0);
        submitted = true;
        if (frame.stepTriggered) {
          audioRef.current.playFootstep(frame.pose === 'run');
        }
        radioRef.current.setRotorLevel(
          frame.vehicleMode === 'heli' ? 0.52 + Math.min(0.45, frame.playerSpeed / 36) : 0
        );
        if (frame.ringPassed) {
          radioRef.current.playRingChime(false);
          showToast(
            `🏁 穿过光环 (${frame.ringPassed.index}/${frame.ringPassed.total}) · ${frame.ringPassed.label}`
          );
        }
        if (frame.ringFinished) {
          radioRef.current.playRingChime(true);
          const tStr = frame.ringFinished.timeSec.toFixed(1);
          const bStr = frame.ringFinished.bestSec.toFixed(1);
          showToast(
            frame.ringFinished.isNewBest
              ? `🏆 穿环新纪录！「${frame.ringFinished.course.title}」用时 ${tStr}s！`
              : `🎉 完成「${frame.ringFinished.course.title}」用时 ${tStr}s（个人最佳 ${bStr}s）`
          );
        }
        if (frame.fireworkBurst) {
          radioRef.current.playFireworkBurst();
        }
        if (frame.spectacleAutoStarted) {
          showToast(`✨ 整点奇观自动点亮：${frame.spectacleAutoStarted}！`);
        }
        audioRef.current.updateSpatialMix(
          st.destination.biomeType,
          frame.distanceToWater,
          st.season,
          false,
          st.destination.id==='louvre' ? worldCtrl : undefined, frame.isIndoors
        );

        uiSyncAccum += dt;
        if (uiSyncAccum > 0.20) {
          uiSyncAccum = 0;
          const timeMin = Math.floor(nextTime * 60);
          if (timeMin !== lastUiTimeMin) {
            lastUiTimeMin = timeMin;
            setTimeOfDayState(nextTime);
          }
          setPose((prev) => (prev === frame.pose ? prev : frame.pose));
          setCurrentFloor((prev) => (prev === frame.floorTag ? prev : frame.floorTag));
          const [px, py, pz] = frame.playerPos;
          if (
            Number.isNaN(lastUiPosX) ||
            Math.hypot(px - lastUiPosX, py - lastUiPosY, pz - lastUiPosZ) > 0.15
          ) {
            lastUiPosX = px;
            lastUiPosY = py;
            lastUiPosZ = pz;
            setPlayerCoords(frame.playerPos);
          }
          if (Number.isNaN(lastUiRotY) || Math.abs(frame.playerRotY - lastUiRotY) > 0.04) {
            lastUiRotY = frame.playerRotY;
            setPlayerRotY(frame.playerRotY);
          }
          setIsIndoors((prev) => (prev === frame.isIndoors ? prev : frame.isIndoors));
          setRidingBike((prev) => (prev === frame.ridingBike ? prev : frame.ridingBike));
          setVehicleMode((prev) => (prev === frame.vehicleMode ? prev : frame.vehicleMode));
          setHoldingCoffee((prev) => (prev === frame.holdingCoffee ? prev : frame.holdingCoffee));
          setCinematicCamera((prev) =>
            prev === frame.cinematicCamera ? prev : frame.cinematicCamera
          );
          setNearbyRidePeer((prev) =>
            prev?.key === frame.nearbyRidePeer?.key &&
            prev?.vehicle === frame.nearbyRidePeer?.vehicle
              ? prev
              : frame.nearbyRidePeer
          );
          setPassengerOfPeer((prev) =>
            prev?.key === frame.passengerOfPeer?.key &&
            prev?.vehicle === frame.passengerOfPeer?.vehicle
              ? prev
              : frame.passengerOfPeer
          );
          setRingStatus((prev) => {
            if (!frame.ringStatus && !prev) return prev;
            return frame.ringStatus;
          });
          setSpectacleActive((prev) =>
            prev === frame.spectacleActive ? prev : frame.spectacleActive
          );
          setSpectacleLabel((prev) =>
            prev === frame.spectacleLabel ? prev : frame.spectacleLabel
          );
          setAboardBoat((prev) => (prev === frame.aboardSeineBoat ? prev : frame.aboardSeineBoat));
          setBoatZone((prev) => (prev === frame.boatZone ? prev : frame.boatZone));
          setNearbySeatLabel((prev) =>
            prev === frame.nearbySeatLabel ? prev : frame.nearbySeatLabel
          );
          setSeatedLabel((prev) =>
            prev === frame.seatedLabel ? prev : frame.seatedLabel
          );
          setIsFirstPerson((prev) => (prev === frame.firstPerson ? prev : frame.firstPerson));
          setActiveHotspot((prev) =>
            prev?.id === frame.activeHotspot?.id ? prev : frame.activeHotspot
          );
          setNearbyFootprint((prev) =>
            prev?.id === frame.nearbyFootprint?.id ? prev : frame.nearbyFootprint
          );
        }
      }
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      ++landing.current;
      clearInterval(saveTimer);
      window.removeEventListener('pagehide',remember);
      document.removeEventListener('visibilitychange',hidden);
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      dom.removeEventListener('webglcontextlost', onContextLost);
      dom.removeEventListener('webglcontextrestored', onContextRestored);
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('mousemove', onFreeLookMouseMove);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      dom.removeEventListener('wheel', onWheel);
      audioRef.current.stop();
      radioRef.current.dispose();
      earthCtrlRef.current?.dispose();
      earthCtrlRef.current = null;
      worldCtrl.dispose();envRT.dispose();
      postPipelineRef.current = null;
      postPipeline.dispose();
      renderer.dispose();
    };
  }, []);

  // 深链 ?dest=<id>：直接降落到指定目的地（分享链接 + 发布前冒烟测试用），优先级高于云端恢复位置。
  // 同时暴露只读的 window.__terra 状态，供冒烟脚本判断当前目的地与首帧/帧率。
  useEffect(() => {
    (window as unknown as { __terra?: unknown }).__terra = {
      get dest() {
        return stateRef.current.destination.id;
      },
      get mode() {
        return stateRef.current.mode;
      },
      get first() {
        return performanceRef.current.first;
      },
      get fps() {
        return performanceRef.current.fps;
      },
      get tier() {
        return performanceRef.current.tier;
      },
      get peers() {
        return peersRef.current.size;
      },
      get pos() {
        const m = liveMotionRef.current;
        return [m.x, m.y, m.z];
      },
    };
    let id: string | null = null;
    try {
      id = new URLSearchParams(window.location.search).get('dest');
    } catch {
      // ignore
    }
    const target = id ? WORLD_DESTINATIONS.find((d) => d.id === id) : undefined;
    if (!target) return;
    cloudStayAppliedRef.current = true;
    const params = new URLSearchParams(window.location.search);
    // 可选：&at=<巴黎站点 id>（如 concorde / etoile / tuileries）或 &pos=x,z[,heading]；&time=<小时>
    const at = params.get('at');
    const pos = params.get('pos');
    const timeRaw = params.get('time');
    const time = timeRaw !== null && timeRaw.trim() !== '' ? Number(timeRaw) : NaN;
    void (async () => {
      if (target.id !== stateRef.current.destination.id) {
        const ok = await landRef.current(target, 0);
        if (!ok) return;
      }
      if (Number.isFinite(time)) setTimeOfDay(time);
      const stop = target.id === 'louvre' && at && at in parisStops ? parisStops[at as keyof typeof parisStops] : null;
      const coords = pos ? pos.split(',').map((s) => (s.trim() === '' ? NaN : Number(s))) : null;
      if (stop) worldCtrlRef.current?.teleportToCoords(stop.x, parisLevels[stop.floor], stop.z, stop.heading);
      else if (coords && coords.length >= 2 && coords.every(Number.isFinite))
        worldCtrlRef.current?.teleportToCoords(coords[0], 0, coords[1], coords[2]);
      // &boat=1&deck=upper|lower|bow|stern：直接登上塞纳河双层游船
      const deckParam = params.get('deck');
      const deckSpot = (deckParam === 'lower' || deckParam === 'bow' || deckParam === 'stern' ? deckParam : 'upper') as 'upper' | 'lower' | 'bow' | 'stern';
      if (target.id === 'louvre' && params.get('boat') === '1' && worldCtrlRef.current?.setSeineBoatBoarding(true, deckSpot)) {
        setAboardBoat(true);
      }
      // &eiffel=1F|2F|summit：直达埃菲尔铁塔高空观景台
      const eiffelParam = params.get('eiffel');
      if (
        target.id === 'louvre' &&
        (eiffelParam === '1F' || eiffelParam === '2F' || eiffelParam === 'summit')
      ) {
        worldCtrlRef.current?.goToEiffelDeck(eiffelParam);
      }
      const pitchRaw = params.get('pitch');
      const zoomRaw = params.get('zoom');
      const pitchP =
        pitchRaw !== null && pitchRaw.trim() !== '' && Number.isFinite(Number(pitchRaw))
          ? Number(pitchRaw)
          : undefined;
      const zoomP =
        zoomRaw !== null && zoomRaw.trim() !== '' && Number.isFinite(Number(zoomRaw))
          ? Number(zoomRaw)
          : undefined;
      if (pitchP !== undefined || zoomP !== undefined) {
        worldCtrlRef.current?.setCameraOrbit(pitchP, zoomP);
      }
    })();
  }, [setTimeOfDay]);

  useEffect(() => {
    const isTyping = (el: EventTarget | null) => {
      if (!(el instanceof HTMLElement)) return false;
      const tag = el.tagName.toLowerCase();
      return tag === 'input' || tag === 'textarea' || el.isContentEditable;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (isTyping(e.target) || e.isComposing || e.defaultPrevented) return;
      if (framing.current && (e.code === 'Escape' || e.code === 'KeyC')) {
        if (!e.repeat) setCameraOpen(false);
        return;
      }
      if (anyUiOpenRef.current) {
        keysRef.current.clear();
        if (e.code === 'Escape' && !e.repeat) {
          setPassportOpen(false);
          setDestModalOpen(false);
          setDrawerOpen(false);
          setMpOpen(false);
          setCelestialMenuOpen(false);
          setRadioMenuOpen(false);
          setRingMenuOpen(false);
          setDirectInspectArt(null);
          setWardrobeOpen(false);
        }
        return;
      }
      if (e.code === 'Space') {
        if (document.querySelector('.modal-backdrop, .louvre-floor-panel')) return;
        e.preventDefault();
        if (stateRef.current.mode === 'earth') {
          if (!e.repeat) landBelow();
          return;
        }
        const ctrl = worldCtrlRef.current;
        if (ctrl?.vehicleMode === 'heli') {
          keysRef.current.add('Space');
          return;
        }
        if (e.repeat) return;
        if (ctrl?.vehicleMode === 'car') {
          handleHonkHorn();
        } else {
          ctrl?.requestJump();
        }
        return;
      }
      keysRef.current.add(e.code);

      if(e.code==='KeyV'&&!e.repeat&&stateRef.current.mode==='world'){
        const ctrl=worldCtrlRef.current;
        ctrl?.togglePerspective();
        setIsFirstPerson(Boolean(ctrl?.isFirstPerson()));
        if(ctrl?.viewpoint.first)showToast('第一人称 · 滚轮或双指缩放查看细节');
      } else if (e.code === 'KeyK' && !e.repeat && stateRef.current.mode === 'world') {
        handleToggleCinematic();
      } else if (e.code === 'KeyJ' && !e.repeat && stateRef.current.mode === 'world') {
        const nextId = radioRef.current.cycleStation();
        setRadioStation(nextId);
        const meta = RADIO_STATIONS.find((s) => s.id === nextId);
        showToast(
          nextId === 'off'
            ? '📻 城市电台已关闭'
            : `📻 切台至「${meta?.name ?? nextId}」(${meta?.freq ?? ''})`
        );
      } else if (
        e.code === 'KeyB' &&
        !e.repeat &&
        stateRef.current.mode === 'world' &&
        (stateRef.current.destination.id === 'louvre' ||
          stateRef.current.destination.id === 'shanghai')
      ) {
        handleToggleBicycle();
      } else if (e.code === 'KeyF' && !e.repeat && stateRef.current.mode === 'world') {
        const ctrl = worldCtrlRef.current;
        if (passengerOfPeerRef.current) {
          ctrl?.exitPeerVehicle();
          showToast('已从好友载具副驾下车');
        } else if (nearbyRidePeerRef.current && ctrl?.boardPeerVehicle(nearbyRidePeerRef.current.key)) {
          const p = nearbyRidePeerRef.current;
          showToast(`🚗 已坐上 ${p.name} 的${p.vehicle === 'heli' ? '观光直升机' : '敞篷跑车'}副驾！按 F 下车`);
        } else {
          const res = ctrl?.triggerPose('sit');
          if (res?.seated && res.label) {
            showToast(`已落座：${res.label} · 移动或按 F 起身`);
          }
        }
      } else if (e.code === 'KeyH' && !e.repeat && stateRef.current.mode === 'world') {
        worldCtrlRef.current?.triggerPose('wave');
      } else if (e.code === 'KeyR' && !e.repeat && stateRef.current.mode === 'world') {
        cycleMoveSpeedMultiplier();
      } else if (e.code === 'KeyC' && !e.repeat && stateRef.current.mode === 'world') {
        setCameraOpen((v) => !v);
      } else if ((e.code === 'KeyM' || e.code === 'Tab') && !e.repeat) {
        if (e.code === 'Tab') e.preventDefault();
        setCelestialMenuOpen(false);
        setDestModalOpen((v) => !v);
      } else if (e.code === 'KeyG' && !e.repeat) {
        if (stateRef.current.mode === 'world') {
          setDestModalOpen(false);
          climbToEarthFlight();
        } else {
          landBelow();
        }
      } else if (e.code === 'Enter' && !e.repeat && stateRef.current.mode === 'earth') {
        e.preventDefault();
        landBelow();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };
    const onBlur = () => keysRef.current.clear();
    window.addEventListener('blur', onBlur);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [
    climbToEarthFlight,
    cycleMoveSpeedMultiplier,
    handleHonkHorn,
    handleToggleBicycle,
    handleToggleCinematic,
    landBelow,
    showToast,
  ]);

  const syncUrlRoomParam = useCallback((nextCode: string) => {
    try {
      const url = new URL(window.location.href);
      if (nextCode && nextCode !== 'WORLD') {
        url.searchParams.set('room', nextCode);
      } else {
        url.searchParams.delete('room');
      }
      window.history.replaceState({}, '', url.toString());
    } catch {
      // ignore
    }
  }, []);

  const handleTeleportToPeer = useCallback(
    async (peer: PeerTraveler) => {
      const curDest = stateRef.current.destination;
      if (peer.landmarkId !== curDest.id || stateRef.current.mode !== 'world') {
        const known = WORLD_DESTINATIONS.find((d) => d.id === peer.landmarkId);
        const targetDest =
          known || createWildernessDestination(peer.lat || 0, peer.lng || 0);
        if(!await landRef.current(targetDest, 0)) return;
      }
      // 抽屉里的 peer 是最多 1s 前的节流快照，传送时取 ref 里的最新位置
      worldCtrlRef.current?.teleportNearPeer(peersRef.current.get(peer.key) ?? peer);
      setMpOpen(false);
      showToast(`已传送至好友 ${peer.name} 身边`);
    },
    [showToast]
  );

  const applyIncomingRoomEnv = useCallback(
    (env: RoomEnvSyncState | null | undefined) => {
      if (!env || env.seq <= lastEnvSeqRef.current) return;
      lastEnvSeqRef.current = env.seq;
      setTimeOfDay(env.timeOfDay);
      setSeason(env.season);
      setForceAurora(env.forceAurora);
      worldCtrlRef.current?.setSeason(env.season);
    },
    []
  );

  // Real-Time WebSocket Channel (low-latency <20ms peer motion & chat broadcast)
  useEffect(() => {
    let closed = false;
    let reconnectTimer = 0;
    let reconnectAttempt = 0;

    const scheduleReconnect = () => {
      if (closed) return;
      // 指数退避 + 随机抖动：1.5s → 3s → 6s … 上限 30s，避免服务重启时所有客户端同时重连
      const base = Math.min(30000, 1500 * 2 ** reconnectAttempt);
      reconnectAttempt = Math.min(reconnectAttempt + 1, 6);
      reconnectTimer = window.setTimeout(connectWs, base * (0.7 + Math.random() * 0.6));
    };

    const connectWs = () => {
      if (closed) return;
      try {
        const wsUrl = new URL('./ws', window.location.href);
        wsUrl.protocol = wsUrl.protocol === 'https:' ? 'wss:' : 'ws:';
        const ws = new WebSocket(wsUrl.toString());
        wsRef.current = ws;

        ws.onopen = () => {
          if (closed || wsRef.current !== ws) return;
          reconnectAttempt = 0;
          wsConnectedRef.current = true;
          setWsConnected(true);
          ws.send(
            JSON.stringify({
              type: 'join',
              tabId: tabIdRef.current,
              roomCode: stateRef.current.roomCode,
            })
          );
        };

        ws.onmessage = (ev) => {
          if (closed || wsRef.current !== ws) return;
          try {
            const msg = JSON.parse(String(ev.data));
            if (msg.type === 'peer_move' && msg.peer) {
              const p = msg.peer as PeerTraveler;
              if (p.key.endsWith(':' + tabIdRef.current)) return;
              if (p.roomCode && p.roomCode !== stateRef.current.roomCode) return;
              peersRef.current.set(p.key, p);
              peerWsAtRef.current.set(p.key, Date.now());
              worldCtrlRef.current?.upsertSinglePeer(p);
              publishPeers();
            } else if (msg.type === 'peer_leave' && msg.key) {
              const leftKey = String(msg.key);
              if (peersRef.current.delete(leftKey)) {
                peerWsAtRef.current.delete(leftKey);
                worldCtrlRef.current?.syncPeers(Array.from(peersRef.current.values()));
                publishPeers();
              }
            } else if (msg.type === 'chat' && msg.chat) {
              const chat = msg.chat as MultiplayerChatItem;
              if (chat.roomCode && chat.roomCode !== stateRef.current.roomCode) return;
              if (chat.id > lastChatIdRef.current) {
                lastChatIdRef.current = chat.id;
                setMpChats((prev) => [...prev.slice(-39), chat]);
                if (!chat.clientKey || !chat.clientKey.endsWith(':' + tabIdRef.current)) {
                  worldCtrlRef.current?.showPeerChatBubble(chat.clientKey, chat.message);
                  showToast(`${chat.authorName}：${chat.message}`);
                }
              }
            } else if (msg.type === 'env_sync' && msg.roomEnv) {
              applyIncomingRoomEnv(msg.roomEnv);
              showToast(`${msg.roomEnv.updatedBy} 同步了全队时间与季节天象`);
            } else if (msg.type === 'summon' && msg.summon) {
              const s = msg.summon as RoomSummonEvent;
              if (s.roomCode === stateRef.current.roomCode && !s.senderKey.endsWith(':' + tabIdRef.current)) {
                setPendingSummon(s);
              }
            } else if (msg.type === 'postcard' && msg.postcard) {
              const pc = msg.postcard as RoomPostcardItem;
              if (pc.roomCode === stateRef.current.roomCode) {
                setRoomPostcards((prev) => [pc, ...prev.filter((p) => p.id !== pc.id)].slice(0, 24));
              }
            } else if (msg.type === 'spectacle') {
              if (
                (!msg.landmarkId || msg.landmarkId === stateRef.current.destination.id) &&
                (!msg.senderKey || !String(msg.senderKey).endsWith(':' + tabIdRef.current))
              ) {
                const label = worldCtrlRef.current?.triggerSpectacleShow(38);
                if (label) {
                  setSpectacleActive(true);
                  setSpectacleLabel(label);
                }
                showToast(`🎆 ${msg.senderName || '好友'} 开启了全房烟花闪灯奇观！`);
              }
            }
          } catch {
            // ignore
          }
        };

        ws.onclose = () => {
          if (wsRef.current === ws) {
            wsConnectedRef.current = false;
            setWsConnected(false);
            wsRef.current = null;
          }
          if (!closed && wsRef.current === null) {
            scheduleReconnect();
          }
        };

        ws.onerror = () => {
          if (wsRef.current === ws) ws.close();
        };
      } catch {
        wsConnectedRef.current = false;
        setWsConnected(false);
        scheduleReconnect();
      }
    };

    connectWs();

    // Stream 10Hz WebSocket motion frames while moving or changing pose
    let lastSentHash = '';
    let lastSentAvatar: AvatarConfig | undefined;
    const streamTimer = window.setInterval(() => {
      const ws = wsRef.current;
      if (!ws || ws.readyState !== WebSocket.OPEN) return;
      const st = stateRef.current;
      const m = liveMotionRef.current;
      const hash = `${st.roomCode}|${st.mode}|${st.destination.id}|${m.x.toFixed(2)}|${m.y.toFixed(2)}|${m.z.toFixed(2)}|${m.rotY.toFixed(2)}|${m.pose}|${m.vehicle}|${m.passengerOf ?? ''}`;
      if (hash === lastSentHash && lastSentAvatar === st.avatar) return;
      lastSentAvatar = st.avatar;
      lastSentHash = hash;
      ws.send(
        JSON.stringify({
          type: 'move',
          tabId: tabIdRef.current,
          roomCode: st.roomCode,
          nickname: st.avatar.nickname,
          avatar: st.avatar,
          mode: st.mode,
          landmarkId: st.destination.id,
          landmarkName: st.destination.name,
          x: m.x,
          y: m.y,
          z: m.z,
          rotY: m.rotY,
          speed: m.speed,
          pose: m.pose,
          vehicle: m.vehicle,
          passengerOf: m.passengerOf,
          ...liveGeoAt(st.destination, m.x, m.z),
        })
      );
    }, 105);

    return () => {
      closed = true;
      clearTimeout(reconnectTimer);
      clearInterval(streamTimer);
      const prevWs = wsRef.current;
      wsRef.current = null;
      prevWs?.close();
    };
  }, [applyIncomingRoomEnv, showToast, publishPeers]);

  // Update WebSocket room subscription whenever roomCode changes
  useEffect(() => {
    syncUrlRoomParam(roomCode);
    resetPeers();
    setMpChats([]);
    lastChatIdRef.current = 0;
    lastEnvSeqRef.current = 0;
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: 'join',
          tabId: tabIdRef.current,
          roomCode,
        })
      );
    }
  }, [roomCode, syncUrlRoomParam, resetPeers]);

  // HTTP 通道：WS 在线时只是低频 presence 心跳 + 成员对账；WS 断开时才接管位置同步
  const runHttpMultiplayerSync = useCallback(
    async (pushEnv = false) => {
      const st = stateRef.current;
      const m = liveMotionRef.current;
      const wsLive = wsConnectedRef.current;
      // avatar 只在变化时或每 20s 带一次（服务端会沿用上次的 avatar）
      const av = lastHttpAvatarRef.current;
      const sendAvatar = av.avatar !== st.avatar || Date.now() - av.at > 20000;
      if (sendAvatar) lastHttpAvatarRef.current = { avatar: st.avatar, at: Date.now() };
      try {
        const resp = await fetch('/api/multiplayer/sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            tabId: tabIdRef.current,
            roomCode: st.roomCode,
            nickname: st.avatar.nickname,
            ...(sendAvatar ? { avatar: st.avatar } : {}),
            wsActive: wsLive,
            mode: st.mode,
            landmarkId: st.destination.id,
            landmarkName: st.destination.name,
            x: m.x,
            y: m.y,
            z: m.z,
            rotY: m.rotY,
            speed: m.speed,
            pose: m.pose,
            vehicle: m.vehicle,
            passengerOf: m.passengerOf,
            ...liveGeoAt(st.destination, m.x, m.z),
            timeOfDay: st.timeOfDay,
            season: st.season,
            forceAurora: st.forceAurora,
            syncEnv: pushEnv,
            sinceChatId: lastChatIdRef.current,
          }),
        });
        if (!resp.ok) return;
        const data = await resp.json();
        if (data.selfKey) setSelfKey(data.selfKey);

        if (Array.isArray(data.peers) && data.roomCode === stateRef.current.roomCode) {
          const serverPeers: PeerTraveler[] = data.peers.filter(
            (p: PeerTraveler) => p.key !== data.selfKey
          );
          const map = peersRef.current;
          const wsAt = peerWsAtRef.current;
          const now = Date.now();
          const live = wsConnectedRef.current;
          const seen = new Set<string>();
          for (const p of serverPeers) {
            seen.add(p.key);
            // WS 在线且 2.5s 内收到过该 peer 的 WS 帧：保留更新鲜的 WS 数据，不用 HTTP 快照覆盖
            if (live && now - (wsAt.get(p.key) ?? 0) < 2500) continue;
            map.set(p.key, p);
          }
          for (const k of Array.from(map.keys())) {
            if (seen.has(k)) continue;
            // 服务端已没有这个人，且 WS 也 5s 没听到他 → 移除
            if (!live || now - (wsAt.get(k) ?? 0) > 5000) {
              map.delete(k);
              wsAt.delete(k);
            }
          }
          const peers = Array.from(map.values());
          worldCtrlRef.current?.syncPeers(peers);
          publishPeers();

          // If user opened a friend's ?room=XXXXXX invite link, auto-teleport beside friend on join!
          if (!autoTeleportedInviteRef.current && peers.length > 0) {
            autoTeleportedInviteRef.current = true;
            handleTeleportToPeer(peers[0]);
          }
        }

        if (Array.isArray(data.chats) && data.chats.length > 0) {
          const fresh = (data.chats as MultiplayerChatItem[]).filter(
            (c) => c.id > lastChatIdRef.current
          );
          if (fresh.length > 0) {
            lastChatIdRef.current = fresh[fresh.length - 1].id;
            setMpChats((prev) => [...prev.slice(-39), ...fresh]);
            for (const c of fresh) {
              if (c.clientKey !== data.selfKey) {
                worldCtrlRef.current?.showPeerChatBubble(c.clientKey, c.message);
                showToast(`${c.authorName}：${c.message}`);
              }
            }
          }
        }

        if (data.roomEnv && st.roomCode !== 'WORLD' && !pushEnv) {
          applyIncomingRoomEnv(data.roomEnv);
        }
      } catch {
        // silent network retry
      }
    },
    [applyIncomingRoomEnv, handleTeleportToPeer, showToast, publishPeers]
  );

  const hasPeers = onlinePeers.length > 0;
  useEffect(() => {
    runHttpMultiplayerSync(false);
    // WS 在线：4s presence 心跳；WS 断开：有同伴/在房间 500ms，独自漫游 1.4s
    const intervalMs = wsConnected ? 4000 : roomCode !== 'WORLD' || hasPeers ? 500 : 1400;
    const timer = window.setInterval(() => {
      runHttpMultiplayerSync(false);
    }, intervalMs);
    return () => clearInterval(timer);
  }, [roomCode, hasPeers, wsConnected, runHttpMultiplayerSync]);

  const handleCreateFriendRoom = useCallback(async () => {
    const st = stateRef.current;
    try {
      const resp = await fetch('/api/multiplayer/room/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nickname: st.avatar.nickname,
          landmarkId: st.destination.id,
          timeOfDay: st.timeOfDay,
          season: st.season,
          forceAurora: st.forceAurora,
        }),
      });
      if (resp.ok) {
        const data = await resp.json();
        if (data.roomCode) {
          if (data.roomEnv) lastEnvSeqRef.current = data.roomEnv.seq;
          autoTeleportedInviteRef.current = true;
          setRoomCode(data.roomCode);
          showToast(`已创建好友联机房间 #${data.roomCode}`);
        }
      }
    } catch {
      // fallback local code
      const fallback = Math.random().toString(36).slice(2, 8).toUpperCase();
      setRoomCode(fallback);
    }
  }, [showToast]);

  const handleJoinFriendRoom = useCallback(
    (code: string) => {
      autoTeleportedInviteRef.current = false;
      setRoomCode(code);
      showToast(`已加入好友联机房间 #${code}`);
    },
    [showToast]
  );

  const handleSendMultiplayerChat = useCallback(
    async (text: string) => {
      const clean = text.trim().slice(0, 100);
      if (!clean) return;
      worldCtrlRef.current?.showLocalChatBubble(clean);
      const st = stateRef.current;
      try {
        const resp = await fetch('/api/multiplayer/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            tabId: tabIdRef.current,
            roomCode: st.roomCode,
            nickname: st.avatar.nickname,
            landmarkId: st.destination.id,
            message: clean,
          }),
        });
        if (resp.ok) {
          const data = await resp.json();
          if (data.chat && data.chat.id > lastChatIdRef.current) {
            lastChatIdRef.current = data.chat.id;
            setMpChats((prev) => [...prev.slice(-39), data.chat]);
          }
        }
      } catch {
        // ignore
      }
    },
    []
  );

  const handleChangeSeason = (next: SeasonId) => {
    setSeason(next);
    worldCtrlRef.current?.setSeason(next);
  };

  const handleToggleConstellations = () => {
    setShowConstellations((prev) => {
      const next = !prev;
      worldCtrlRef.current?.setConstellationsVisible(next);
      return next;
    });
  };

  const handleToggleSound = () => {
    const active = audioRef.current.toggle();
    setSoundOn(active);
  };

  const handleApplyHotspotTime = (hs: CulturalHotspot) => {
    const match = hs.bestTimeHint.match(/(\d{1,2}):(\d{2})/);
    if (match) {
      const h = Number(match[1]) + Number(match[2]) / 60;
      setTimeOfDay(h);
    } else {
      setTimeOfDay(destination.recommendedTime);
    }
  };

  const handleAskGuide = async (question: string): Promise<string> => {
    try {
      const resp = await fetch('/api/guide/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question,
          landmarkId: destination.id,
          landmarkTitle: destination.name,
          hotspotTitle: activeHotspot?.title || '',
          season,
          timeOfDay,
          ...coordinates,
        }),
      });
      if (resp.ok) {
        const data = await resp.json();
        if (data && data.answer) return data.answer;
      }
    } catch {
      // fallback
    }
    return activeHotspot
      ? `${activeHotspot.narration}（建议观察提示：${activeHotspot.bestTimeHint}）`
      : `${destination.intro} 推动左下角虚拟摇杆走向水岸，点右下角「坐下」即可静看日出、海浪与漫天繁星。`;
  };

  const handleCreateFootprint = async (message: string, mood: string) => {
    const version = footprintVersion.current;
    const active = () => version === footprintVersion.current &&
      stateRef.current.destination.id === destination.id;
    function insert(item: FootprintItem) {
      if (active()) setFootprints(prev => [item, ...prev.filter(fp => fp.id !== item.id)]);
    }
    const v = worldCtrlRef.current!.viewpoint;
    const payload = {
      landmarkId: destination.id,
      ...liveGeoAt(destination, v.x, v.z),
      posX: Number(v.x.toFixed(2)),
      posY: Number(v.y.toFixed(3)),
      posZ: Number(v.z.toFixed(2)),
      season,
      timeOfDay,
      message,
      mood,
    };

    try {
      const resp = await fetch('/api/footprints', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (resp.ok) {
        const data = await resp.json();
        if (data.item) {
          insert(data.item);
          return;
        }
      }
    } catch {
      // fallback
    }

    if (!active()) return;
    showToast('网络异常，星标仅在当前场景可见');
    const localItem: FootprintItem = {
      id: Date.now(),
      authorName: `${avatar.nickname} · ${avatar.title}`,
      authorAvatar: avatar,
      ...payload,
      likes: 1,
      createdAt: new Date().toISOString(),
    };
    insert(localItem);
  };

  const handleLikeFootprint = async (id: number) => {
    const bump = (delta: number) =>
      setFootprints((prev) => prev.map((f) => (f.id === id ? { ...f, likes: f.likes + delta } : f)));
    bump(1);
    try {
      const resp = await fetch(`/api/footprints/${id}/like`, { method: 'POST' });
      const data = await resp.json().catch(() => null);
      if (resp.ok && data && typeof data.likes === 'number') {
        // 以服务端计数为准（重复点赞不会再加）
        setFootprints((prev) => prev.map((f) => (f.id === id ? { ...f, likes: data.likes } : f)));
      } else {
        bump(-1);
        if (resp.status === 404) setFootprints((prev) => prev.filter((f) => f.id !== id));
        showToast((data && data.error) || '共鸣没有送达，请稍后再试');
      }
    } catch {
      bump(-1);
      showToast('网络开小差了，共鸣没有送达');
    }
  };

  const handleDeleteFootprint = async (id: number) => {
    if (!window.confirm('删除这条足迹留言？删除后所有人都将看不到。')) return;
    try {
      const resp = await fetch(`/api/footprints/${id}`, { method: 'DELETE' });
      const data = await resp.json().catch(() => null);
      if (resp.ok || resp.status === 404) {
        setFootprints((prev) => prev.filter((f) => f.id !== id));
        showToast('足迹已删除');
      } else {
        showToast((data && data.error) || '删除失败，请稍后再试');
      }
    } catch {
      showToast('网络开小差了，删除失败');
    }
  };

  const handleCaptureCanvas = (): string | null => {
    audioRef.current.playShutterClick();
    if (!hidePlayerInPhoto) worldCtrlRef.current?.triggerPose('photo');
    const renderer = rendererRef.current;
    const ctrl = stateRef.current.mode === 'earth' ? earthCtrlRef.current : worldCtrlRef.current;
    if (!renderer || !ctrl) return null;
    // Only the shutter needs the back buffer, read it in the same task.
    if (stateRef.current.mode === 'world' && postPipelineRef.current) {
      postPipelineRef.current.render(ctrl.scene, ctrl.camera, true);
    } else {
      renderer.render(ctrl.scene, ctrl.camera);
    }
    return renderer.domElement.toDataURL('image/png');
  };

  const solarInfo = useMemo(() => formatSolarClock(timeOfDay), [timeOfDay]);

  return (
    <div className="terra-viewport">
      <div ref={mountRef} className="webgl-mount" />

      {/* Smooth Atmospheric Boot Loading Veil — fades cleanly once first WebGL frame submits */}
      {!bootReady && !webglError && (
        <div className="boot-loading-veil" aria-live="polite">
          <div className="boot-loading-card">
            <div className="boot-loading-crest">TERRA ODYSSEY</div>
            <h2>寰宇旅人 · 正在铺展巴黎光影</h2>
            <p>加载塞纳河两岸、3D 建筑群与大气天穹中…</p>
            <div className="boot-loading-bar">
              <div className="boot-loading-fill" />
            </div>
          </div>
        </div>
      )}

      {(webglError || webglLost) && (
        <div className="webgl-fallback-overlay" role="alert">
          <div className="hud-glass webgl-fallback-card">
            <h2>{webglError ? '无法启动三维渲染引擎' : '显卡渲染上下文暂时中断'}</h2>
            <p>
              {webglError
                ? '请开启浏览器硬件加速或使用最新版 Chrome / Safari 访问寰宇旅人。'
                : '系统正在尝试恢复 WebGL 渲染，如长时间未恢复可点击刷新页面。'}
            </p>
            {webglError && <pre className="webgl-fallback-detail">{webglError}</pre>}
            <button
              type="button"
              className="hud-btn primary"
              onClick={() => window.location.reload()}
            >
              刷新页面
            </button>
          </div>
        </div>
      )}

      {/* Always-available Analog Virtual Thumbstick (Left Thumb — Zero Screen Clutter!) */}
      {!cameraOpen && !anyUiOpen && !webglError && (
        <VirtualJoystick
          vectorRef={joystickRef}
          label={mode === 'earth' ? '飞行操控摇杆' : '人物漫步摇杆'}
        />
      )}

      {/* Pure Immersive View Restore Button */}
      {pureView && !cameraOpen && (
        <button
          type="button"
          className="hud-glass pure-restore-btn"
          onClick={() => setPureView(false)}
          title="显示界面工具"
        >
          <Eye size={16} />
        </button>
      )}

      {/* Ultra-Slim Non-Blocking Top Bar (Single Row on Mobile & Desktop!) */}
      {!pureView && !cameraOpen && (
        <header className="top-slim-bar">
          {/* Left: Location & Celestial Trigger Pill + Explicit Direct Destination Switcher */}
          <div className="top-left-group">
            <button
              type="button"
              className={`hud-glass location-time-pill ${celestialMenuOpen ? 'active' : ''}`}
              onClick={() => {
                setDestModalOpen(false);
                setCelestialMenuOpen((v) => !v);
              }}
              title="调节24小时日照、四季与极光天象"
            >
              {mode === 'earth' ? (
                <Globe size={15} className="sky-icon" />
              ) : timeOfDay >= 6 && timeOfDay < 18.5 ? (
                <Sun size={15} color="#fbbf24" />
              ) : (
                <Moon size={15} color="#93c5fd" />
              )}
              <span className="loc-pill-name">
                {mode === 'earth'
                  ? telemetry?.autopilotTarget
                    ? `飞往 ${telemetry.autopilotTarget.name.split(' · ')[0]}`
                    : telemetry?.regionLabel.split(' · ')[0] || '环球飞行'
                  : destination.name.split(' · ')[0]}
              </span>
              <span className="loc-pill-divider">·</span>
              <span className="loc-pill-clock">
                {solarInfo.clock} {SEASON_SHORT[season]}
              </span>
              <SlidersHorizontal size={13} className="muted-icon" />
              <ChevronDown size={13} className="muted-icon" />
            </button>

            <button
              type="button"
              className={`hud-glass switch-dest-top-pill ${destModalOpen ? 'active' : ''}`}
              onClick={() => {
                setCelestialMenuOpen(false);
                setWardrobeOpen(false);
                setDrawerOpen(false);
                setMpOpen(false);
                setDestModalOpen((v) => !v);
              }}
              title="直接切换世界奇观地点或开启3D飞机航线 (M)"
            >
              <MapPin size={14} className="sky-icon" />
              <span>切换地点</span>
            </button>

            {mode === 'world' && (
              <button
                type="button"
                className={`hud-glass speed-boost-top-pill ${moveSpeedMult > 1 ? 'active' : ''}`}
                onClick={cycleMoveSpeedMultiplier}
                title="切换人物移动倍速 (快捷键 R · 按住 Shift 双倍冲刺)"
              >
                <Zap size={13} className="speed-zap-icon" />
                <span>移速 {moveSpeedMult}x</span>
              </button>
            )}
          </div>

          {/* Right: Live Multiplayer Friends Pill, Sound, Pure-View & Flight/Land CTA */}
          <div className="top-right-group">
            <button
              type="button"
              className={`hud-glass mp-top-pill ${mpOpen || roomCode !== 'WORLD' ? 'active' : ''}`}
              onClick={() => {
                setCelestialMenuOpen(false);
                setWardrobeOpen(false);
                setDrawerOpen(false);
                setMpOpen((v) => !v);
              }}
              title="与真实好友联机同游、实时语音气泡与传送汇合"
            >
              <span className="mp-pill-dot" />
              <Users size={14} />
              <span>
                {roomCode !== 'WORLD'
                  ? `#${roomCode} (${onlinePeers.length + 1})`
                  : onlinePeers.length > 0
                  ? `联机 · ${onlinePeers.length + 1}`
                  : '联机'}
              </span>
            </button>

            <button
              type="button"
              className={`hud-glass circle-icon-btn ${soundOn ? 'active' : ''}`}
              onClick={handleToggleSound}
              title={soundOn ? '关闭环境音' : '开启空间环境音'}
              aria-label="环境音开关"
            >
              {soundOn ? <Volume2 size={16} /> : <VolumeX size={16} />}
            </button>

            <button
              type="button"
              className="hud-glass circle-icon-btn"
              onClick={() => {
                setCelestialMenuOpen(false);
                setWardrobeOpen(false);
                setDrawerOpen(false);
                setMpOpen(false);
                setPureView(true);
              }}
              title="纯净无遮挡视野"
              aria-label="隐藏界面纯享风景"
            >
              <EyeOff size={16} />
            </button>

            {mode === 'world' ? (
              <button
                type="button"
                className="hud-btn warm-cta compact-cta"
                onClick={() => {
                  setCelestialMenuOpen(false);
                  setDestModalOpen(false);
                  setWardrobeOpen(false);
                  setDrawerOpen(false);
                  climbToEarthFlight();
                }}
                title="升空驾驶3D飞机环游地球 (G)"
              >
                <Plane size={14} />
                <span>开飞机</span>
              </button>
            ) : (
              <button
                type="button"
                className="hud-btn warm-cta compact-cta"
                onClick={() => {
                  landBelow();
                }}
                title="在当前位置降落 (Space / G)"
              >
                <Navigation size={14} />
                <span>立即降落</span>
              </button>
            )}
          </div>
        </header>
      )}

      {/* Non-Blocking Live Multiplayer Toast Whisper */}
      {!pureView && mpToast && (
        <div className="hud-glass mp-toast-pill" role="status">
          <Users size={13} className="sky-icon" />
          <span>{mpToast}</span>
        </div>
      )}

      {/* Incoming Squad Summon Invite Banner */}
      {!pureView && !cameraOpen && pendingSummon && (
        <div className="hud-glass summon-banner-pill" role="alert">
          <Users size={14} className="sky-icon" />
          <span>
            <strong>{pendingSummon.senderName}</strong> 正在「
            {pendingSummon.landmarkName.split(' · ')[0] || pendingSummon.landmarkId}」召集全队集合
          </span>
          <button
            type="button"
            className="mini-pill active"
            onClick={() => void handleAcceptSummon(pendingSummon)}
          >
            立即集合
          </button>
          <button
            type="button"
            className="mini-pill"
            onClick={() => setPendingSummon(null)}
          >
            稍后
          </button>
        </div>
      )}

      {/* Active Ring Checkpoint Challenge Live Timer Banner */}
      {!pureView && !cameraOpen && ringStatus && mode === 'world' && (
        <div className="hud-glass ring-hud-pill" role="status">
          <Flag size={14} className="accent-icon" />
          <span>
            <strong>{ringStatus.title}</strong> ({ringStatus.checkpointIndex + 1}/
            {ringStatus.totalCheckpoints}) · {ringStatus.nextLabel} <strong>{ringStatus.distanceM}m</strong>
          </span>
          <span className="ring-hud-timer">{ringStatus.elapsedSec.toFixed(1)}s</span>
          <button
            type="button"
            className="mini-pill"
            onClick={() => {
              worldCtrlRef.current?.stopRingChallenge();
              setRingStatus(null);
              showToast('已退出限时穿环挑战');
            }}
          >
            退出
          </button>
        </div>
      )}

      {/* Subtle Widescreen Film Letterbox when GTA Cinematic Camera is Active */}
      {mode === 'world' && cinematicCamera && !cameraOpen && (
        <>
          <div className="cinema-letterbox-top" aria-hidden="true" />
          <div className="cinema-letterbox-bottom" aria-hidden="true" />
        </>
      )}

      {/* Active Paris Outdoor Citywalk 3D Route Banner */}
      {!pureView && !cameraOpen && activeCitywalk && destination.id === 'louvre' && mode === 'world' && (() => {
        const stop = activeCitywalk.route.stops[activeCitywalk.stopIndex];
        if (!stop) return null;
        const distM = Math.round(Math.hypot(playerCoords[0] - stop.x, playerCoords[2] - stop.z));
        return (
          <div className="hud-glass citywalk-hud-pill" role="status">
            <Compass size={14} className="accent-icon" />
            <span>
              <strong>{activeCitywalk.route.name}</strong> ({activeCitywalk.stopIndex + 1}/
              {activeCitywalk.route.stops.length}) · 前往「{stop.title}」余 <strong>{distM}m</strong>
            </span>
            <button
              type="button"
              className="mini-pill active"
              onClick={() => {
                worldCtrlRef.current?.teleportToCoords(stop.x, 0, stop.z, stop.heading);
                setPlayerCoords([stop.x, 0, stop.z]);
                setPlayerRotY(stop.heading);
                setCurrentFloor('0F');
              }}
            >
              直达本站
            </button>
            <button
              type="button"
              className="mini-pill"
              onClick={() => setActiveCitywalk(null)}
            >
              结束
            </button>
          </div>
        );
      })()}

      {needsPanels && !panels && <div role="status" className="hud-glass mp-toast-pill">正在打开…</div>}
      {/* Friend Multiplayer Party, Teleport, Squad Summon & Shared Postcard Wall Drawer */}
      {panels && <panels.MultiplayerDrawer
        open={mpOpen && !pureView && !cameraOpen}
        roomCode={roomCode}
        wsConnected={wsConnected}
        selfKey={selfKey}
        currentLandmarkId={destination.id}
        playerCoords={playerCoords}
        peers={onlinePeers}
        chats={mpChats}
        postcards={roomPostcards}
        onCreateRoom={handleCreateFriendRoom}
        onJoinRoom={handleJoinFriendRoom}
        onLeaveToPublic={() => {
          setRoomCode('WORLD');
          showToast('已返回全球公共联机大厅');
        }}
        onSyncEnvToRoom={() => {
          runHttpMultiplayerSync(true);
          showToast('已将你的当前时间与四季天象同步给全队好友');
        }}
        onSummonSquad={handleSummonSquad}
        onTeleportToPeer={handleTeleportToPeer}
        onSendChat={handleSendMultiplayerChat}
        onClose={() => setMpOpen(false)}
      />}

      {/* Collapsible Celestial Time, Speed & Four-Seasons Popover (Opens Only on Tap!) */}
      {!pureView && !cameraOpen && celestialMenuOpen && (
        <section className="hud-glass celestial-popover" aria-label="时间流速与四季天象调节">
          <div className="popover-row" aria-label="渲染性能">
            <span className="popover-label">自动画质 · {['流畅','均衡','高清'][performanceRef.current.tier]}</span>
            <span className="popover-sub">{performanceRef.current.fps || '–'} FPS · 首帧 {performanceRef.current.first || '–'} ms</span>
          </div>
          <div className="popover-row">
            <span className="popover-label">
              当地时刻 <strong>{solarInfo.clock} · {solarInfo.phase}</strong>
            </span>
            <span className="popover-sub">
              {Math.abs(coordinates.lat).toFixed(4)}°{coordinates.lat >= 0 ? 'N' : 'S'},{' '}
              {Math.abs(coordinates.lng).toFixed(4)}°{coordinates.lng >= 0 ? 'E' : 'W'}
            </span>
          </div>

          <input
            type="range"
            min={0}
            max={23.95}
            step={0.05}
            value={timeOfDay}
            onChange={(e) => setTimeOfDay(parseFloat(e.target.value))}
            className="time-slider full"
            aria-label="24小时时间轴"
          />

          <div className="popover-chips">
            <button type="button" className="mini-pill" onClick={() => setTimeOfDay(6.15)}>
              <Sunrise size={13} /> 日出
            </button>
            <button type="button" className="mini-pill" onClick={() => setTimeOfDay(12.5)}>
              <Sun size={13} /> 正午
            </button>
            <button type="button" className="mini-pill" onClick={() => setTimeOfDay(18.25)}>
              <Sunset size={13} /> 日落
            </button>
            <button type="button" className="mini-pill" onClick={() => setTimeOfDay(22.6)}>
              <Star size={13} /> 观星
            </button>
          </div>

          <div className="popover-split">
            <div>
              <span className="popover-micro">时间流速</span>
              <div className="speed-pills">
                {[
                  { s: 1, label: '1x' },
                  { s: 60, label: '60x' },
                  { s: 300, label: '300x' },
                ].map((sp) => (
                  <button
                    key={sp.s}
                    type="button"
                    className={`mini-pill ${timeSpeed === sp.s ? 'active' : ''}`}
                    onClick={() => setTimeSpeed(sp.s)}
                  >
                    {sp.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="popover-micro">四季流转</span>
              <div className="season-pills">
                {(
                  [
                    { id: 'spring', label: '春', icon: <Flower2 size={12} /> },
                    { id: 'summer', label: '夏', icon: <Sun size={12} /> },
                    { id: 'autumn', label: '秋', icon: <Leaf size={12} /> },
                    { id: 'winter', label: '冬', icon: <Snowflake size={12} /> },
                  ] as const
                ).map((sn) => (
                  <button
                    key={sn.id}
                    type="button"
                    className={`mini-pill ${season === sn.id ? 'active' : ''}`}
                    onClick={() => handleChangeSeason(sn.id)}
                  >
                    {sn.icon}
                    {sn.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {mode === 'world' && (
            <div className="popover-row" role="group" aria-label="当地天象气候">
              <span className="popover-label">当地气候</span>
              <div className="season-pills">
                {getRegionalWeatherOptions(destination.biomeType).map(([id, label]) => (
                  <button
                    type="button"
                    key={id}
                    aria-pressed={weather === id}
                    className={`mini-pill ${weather === id ? 'active' : ''}`}
                    onClick={() => {
                      setWeather(id);
                      if (worldCtrlRef.current) worldCtrlRef.current.weather = id;
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="popover-chips">
            <button
              type="button"
              className={`mini-pill ${forceAurora ? 'aurora-active' : ''}`}
              onClick={() => {
                const next = !forceAurora;
                setForceAurora(next);
                if (next && timeOfDay > 7 && timeOfDay < 19.5) setTimeOfDay(22.8);
              }}
            >
              <Sparkles size={13} /> 极光帷幕
            </button>
            <button
              type="button"
              className={`mini-pill ${showConstellations ? 'active' : ''}`}
              onClick={handleToggleConstellations}
            >
              <Compass size={13} /> 星座连线
            </button>
          </div>
        </section>
      )}

      {/* World Destination Direct-Switch & 3D Flight Route Modal */}
      <WorldDestinationModal
        open={destModalOpen && !cameraOpen}
        currentDestination={destination}
        visitedIds={visitedIds}
        onDirectTeleport={(target) => {
          setDestModalOpen(false);
          landAtDestination(target, 0);
          showToast(`已直接切换至 ${target.name}`);
        }}
        onFlyByAirplane={(target) => {
          setDestModalOpen(false);
          climbToEarthFlight((ec) => {
            setTelemetry({
              ...coordinates,
              altitudeKm: 10.5,
              speedKmh: 940,
              headingDeg: 0,
              nearestDestination: destination,
              nearestDistanceKm: 0,
              autopilotTarget: target,
              autopilotProgress: 0,
              regionLabel: destination.country,
            });
            ec.startAutopilotFlight(target, (arrived, km) => {
              runWithCloudTransition('diving', arrived.name.split(' · ')[0], () => {
                void landAtDestination(arrived, km);
                showToast(`航班已穿云降落至 ${arrived.name}`);
              });
            });
          }, `执飞前往 ${target.name.split(' · ')[0]}`);
        }}
        onEnterFreeEarthFlight={() => {
          setDestModalOpen(false);
          climbToEarthFlight();
        }}
        onClose={() => setDestModalOpen(false)}
      />

      {/* LAYER 1: EARTH FLIGHT — Slim Non-Blocking Destination Strip (Next to Left Flight Joystick!) */}
      {mode === 'earth' && !pureView && (
        <footer className="earth-slim-strip" aria-label="世界奇观航线">
          {telemetry?.autopilotTarget ? (
            <div className="hud-glass earth-autopilot-bar">
              <Plane size={14} className="sky-icon" />
              <span>
                正在飞往 <strong>{telemetry.autopilotTarget.name}</strong> ·{' '}
                {Math.round(telemetry.autopilotProgress * 100)}%
              </span>
              <div className="autopilot-track">
                <div
                  className="autopilot-fill"
                  style={{ width: `${Math.round(telemetry.autopilotProgress * 100)}%` }}
                />
              </div>
              <button
                type="button"
                className="autopilot-skip-btn"
                onClick={() => earthCtrlRef.current?.skipAutopilotAndArrive()}
              >
                <Zap size={12} />
                <span>跳过飞行直达</span>
              </button>
            </div>
          ) : (
            <div className="earth-flight-hint">
              {telemetry
                ? `${Math.abs(telemetry.lat).toFixed(1)}°${telemetry.lat >= 0 ? 'N' : 'S'}, ${Math.abs(telemetry.lng).toFixed(1)}°${telemetry.lng >= 0 ? 'E' : 'W'} · ${telemetry.speedKmh} km/h · 时间加速飞行 · WASD/左摇杆自由驾驶，点击地球城市路标自动飞往，按空格随时降落`
                : 'WASD/左摇杆操控航向 · 点击地球城市信标自动执飞 · 按空格或右上角「立即降落」落地'}
            </div>
          )}
          <div className="earth-pills-scroll">
            <button
              type="button"
              className="hud-glass dest-chip highlight-switch"
              onClick={() => setDestModalOpen(true)}
            >
              <span className="dest-chip-country">秒切 / 坐标</span>
              <strong>全部地点面板</strong>
            </button>
            {WORLD_DESTINATIONS.map((d) => (
              <button
                key={d.id}
                type="button"
                className={`hud-glass dest-chip ${destination.id === d.id ? 'active' : ''}`}
                onClick={() => {
                  earthCtrlRef.current?.startAutopilotFlight(d, (arrived, km) => {
                    runWithCloudTransition('diving', arrived.name.split(' · ')[0], () => {
                      void landAtDestination(arrived, km);
                    });
                  });
                }}
              >
                <span className="dest-chip-country">{d.country.split(' · ')[0]} · 执飞</span>
                <strong>{d.name.split(' · ')[0]}</strong>
              </button>
            ))}
          </div>
        </footer>
      )}

      {/* LAYER 2: GROUND OPEN WORLD — Louvre 3-Story Map + Cultural Pill + Right-Corner Icon Cluster */}
      {mode === 'world' && (
        <>
          {destination.id === 'louvre' ? (
            <LouvreFloorMapWidget
              hidden={pureView || cameraOpen || drawerOpen || mpOpen || wardrobeOpen || destModalOpen || passportOpen}
              controller={worldCtrlRef.current}
              onPerspective={() => {
                worldCtrlRef.current?.togglePerspective();
                setIsFirstPerson(Boolean(worldCtrlRef.current?.isFirstPerson()));
              }}
              currentFloor={currentFloor}
              playerCoords={playerCoords}
              playerRotY={playerRotY}
              onTeleport={(x, y, z, heading, label) => {
                worldCtrlRef.current?.teleportToCoords(x, y, z, heading);
                setPlayerCoords([x, y, z]);
                if (typeof heading === 'number') setPlayerRotY(heading);
                setCurrentFloor(floorAt(y));
                if (label) showToast(`已到达：${label}`);
              }}
            />
          ) : (
            <ScenicRadarMapWidget
              destination={destination}
              hidden={pureView || cameraOpen || drawerOpen || mpOpen || wardrobeOpen || destModalOpen || passportOpen}
              playerCoords={playerCoords}
              playerRotY={playerRotY}
              isFirstPerson={isFirstPerson}
              onTogglePerspective={() => {
                worldCtrlRef.current?.togglePerspective();
                setIsFirstPerson(Boolean(worldCtrlRef.current?.isFirstPerson()));
              }}
              onTeleport={(x, y, z, heading, label) => {
                worldCtrlRef.current?.teleportToCoords(x, y, z, heading);
                setPlayerCoords([x, y, z]);
                if (typeof heading === 'number') setPlayerRotY(heading);
                if (label) showToast(`已到达：${label}`);
              }}
            />
          )}

          {/* Top-Right Stack: City Mobility (Bike / Convertible / Helicopter / Boat / Tower) + GTA Roaming Bar */}
          {!pureView && !cameraOpen && !anyUiOpen && (
            <div className="world-top-right-stack">
              {destination.id === 'louvre' && !isIndoors && (
                <ParisHudBar
                  vehicleMode={vehicleMode}
                  ridingBike={ridingBike}
                  aboardBoat={aboardBoat}
                  boatZone={boatZone}
                  playerY={playerCoords[1]}
                  stampCount={parisStamps.length}
                  onToggleBike={handleToggleBicycle}
                  onSetVehicleMode={handleSetVehicleMode}
                  onHonkHorn={handleHonkHorn}
                  onHeliVert={(dir) => worldCtrlRef.current?.setHeliVerticalInput(dir)}
                  onToggleBoat={handleToggleSeineBoat}
                  onSelectBoatSpot={(spot) => worldCtrlRef.current?.setBoatViewSpot(spot)}
                  onGoEiffelDeck={handleGoEiffelDeck}
                  onOpenPassport={() => setPassportOpen(true)}
                />
              )}

              {destination.id === 'shanghai' && !isIndoors && (
                <div className="paris-mobility-bar" role="group" aria-label="上海水陆空立体漫游">
                  {!(playerCoords[1] > 160 && vehicleMode !== 'heli') && !aboardBoat && (
                    <>
                      <button
                        type="button"
                        className={`hud-glass mobility-chip ${ridingBike ? 'active' : ''}`}
                        onClick={handleToggleBicycle}
                        title="骑乘城市单车巡游外滩、新天地、陆家嘴与迪士尼迎宾大道 (B)"
                      >
                        <Bike size={14} />
                        <span>{ridingBike ? '停靠单车' : '单车'}</span>
                      </button>
                      <button
                        type="button"
                        className={`hud-glass mobility-chip ${vehicleMode === 'car' ? 'active' : ''}`}
                        onClick={() => handleSetVehicleMode(vehicleMode === 'car' ? 'none' : 'car')}
                        title="驾驶滨江敞篷跑车，空格鸣笛，V 切车内驾驶视角"
                      >
                        <Car size={14} />
                        <span>{vehicleMode === 'car' ? '下车' : '敞篷车'}</span>
                      </button>
                      <button
                        type="button"
                        className={`hud-glass mobility-chip ${vehicleMode === 'heli' ? 'active' : ''}`}
                        onClick={() => handleSetVehicleMode(vehicleMode === 'heli' ? 'none' : 'heli')}
                        title="起飞观光直升机，高空掠过外滩与东方明珠（空格爬升 · Q/C 下降）"
                      >
                        <Plane size={14} />
                        <span>{vehicleMode === 'heli' ? '降落收机' : '直升机'}</span>
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    className={`hud-glass mobility-chip ${aboardBoat ? 'active' : ''}`}
                    onClick={handleToggleSeineBoat}
                    title="登上黄浦江双层观光游轮"
                  >
                    <Ship size={14} />
                    <span>{aboardBoat ? '下船' : '游轮'}</span>
                  </button>
                  <button
                    type="button"
                    className={`hud-glass mobility-chip ${playerCoords[1] > 160 && vehicleMode !== 'heli' ? 'active' : ''}`}
                    onClick={handleTogglePearlSkywalk}
                    title="乘东方明珠高速观光电梯直达259米全透明悬空玻璃观光廊"
                  >
                    <ArrowUpFromLine size={14} />
                    <span>{playerCoords[1] > 160 && vehicleMode !== 'heli' ? '回地面' : '259m悬空廊'}</span>
                  </button>

                  {vehicleMode === 'car' && (
                    <div
                      className="boat-deck-bar"
                      role="group"
                      aria-label="敞篷车控制"
                      style={{ display: 'flex', gap: 4, flexWrap: 'wrap', justifyContent: 'flex-end' }}
                    >
                      <button
                        type="button"
                        className="hud-glass mobility-chip active"
                        style={{ padding: '4px 10px', fontSize: 11 }}
                        onClick={handleHonkHorn}
                      >
                        <Megaphone size={12} />
                        <span>按喇叭 (Space)</span>
                      </button>
                      <button
                        type="button"
                        className="hud-glass mobility-chip"
                        style={{ padding: '4px 10px', fontSize: 11 }}
                        onClick={() => handleSetVehicleMode('none')}
                      >
                        <span>停靠下车</span>
                      </button>
                    </div>
                  )}

                  {vehicleMode === 'heli' && (
                    <div
                      className="boat-deck-bar"
                      role="group"
                      aria-label="直升机高度控制"
                      style={{ display: 'flex', gap: 4, flexWrap: 'wrap', justifyContent: 'flex-end' }}
                    >
                      <button
                        type="button"
                        className="hud-glass mobility-chip active"
                        style={{ padding: '4px 10px', fontSize: 11 }}
                        onPointerDown={() => worldCtrlRef.current?.setHeliVerticalInput(1)}
                        onPointerUp={() => worldCtrlRef.current?.setHeliVerticalInput(0)}
                        onPointerLeave={() => worldCtrlRef.current?.setHeliVerticalInput(0)}
                        onPointerCancel={() => worldCtrlRef.current?.setHeliVerticalInput(0)}
                      >
                        <ArrowUp size={12} />
                        <span>上升 (Space)</span>
                      </button>
                      <button
                        type="button"
                        className="hud-glass mobility-chip"
                        style={{ padding: '4px 10px', fontSize: 11 }}
                        onPointerDown={() => worldCtrlRef.current?.setHeliVerticalInput(-1)}
                        onPointerUp={() => worldCtrlRef.current?.setHeliVerticalInput(0)}
                        onPointerLeave={() => worldCtrlRef.current?.setHeliVerticalInput(0)}
                        onPointerCancel={() => worldCtrlRef.current?.setHeliVerticalInput(0)}
                      >
                        <ArrowDown size={12} />
                        <span>下降 (Q)</span>
                      </button>
                      <span
                        className="hud-glass mobility-chip"
                        style={{ padding: '4px 9px', fontSize: 11, cursor: 'default' }}
                      >
                        高度 {Math.max(0, Math.round(playerCoords[1]))}m
                      </span>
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
                          onClick={() => worldCtrlRef.current?.setBoatViewSpot(spot)}
                        >
                          <span>{label}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* GTA Roaming Strip: City Radio / Cinema Camera / Handheld Coffee / Ring Races / Fireworks */}
              <div className="gta-roam-bar" role="group" aria-label="城市电台、电影视角、道具与奇观">
                <button
                  type="button"
                  className={`hud-glass gta-chip ${radioStation !== 'off' ? 'active' : ''}`}
                  onClick={() => {
                    setRingMenuOpen(false);
                    setRadioMenuOpen((v) => !v);
                  }}
                  title="打开 GTA 城市车载/漫游电台轮盘（快捷键 J 切台）"
                >
                  <Radio size={13} />
                  <span>
                    {radioStation === 'off'
                      ? '电台'
                      : RADIO_STATIONS.find((s) => s.id === radioStation)?.name.slice(0, 4) ?? '电台'}
                  </span>
                </button>

                <button
                  type="button"
                  className={`hud-glass gta-chip ${cinematicCamera ? 'warm-active' : ''}`}
                  onClick={handleToggleCinematic}
                  title="开启 GTA 电影自动环绕航拍镜头（快捷键 K）"
                >
                  <Film size={13} />
                  <span>{cinematicCamera ? '电影镜中' : '电影镜'}</span>
                </button>

                {vehicleMode === 'none' && (
                  <button
                    type="button"
                    className={`hud-glass gta-chip ${holdingCoffee ? 'warm-active' : ''}`}
                    onClick={handleToggleCoffee}
                    title="手持一杯法式热拿铁边走边喝，也可带到椅子上坐着小憩"
                  >
                    <Coffee size={13} />
                    <span>{holdingCoffee ? '收起咖啡' : '拿铁'}</span>
                  </button>
                )}

                {!isIndoors && (destination.id === 'louvre' || destination.id === 'shanghai') && (
                  <button
                    type="button"
                    className={`hud-glass gta-chip ${ringStatus || ringMenuOpen ? 'warm-active' : ''}`}
                    onClick={() => {
                      setRadioMenuOpen(false);
                      setRingMenuOpen((v) => !v);
                    }}
                    title="开启限时 3D 金色穿环挑战赛（自动召唤敞篷车或观光直升机）"
                  >
                    <Flag size={13} />
                    <span>
                      {ringStatus
                        ? `穿环 ${ringStatus.checkpointIndex + 1}/${ringStatus.totalCheckpoints}`
                        : '穿环赛'}
                    </span>
                  </button>
                )}

                {!isIndoors && (
                  <button
                    type="button"
                    className={`hud-glass gta-chip ${spectacleActive ? 'warm-active' : ''}`}
                    onClick={handleTriggerSpectacle}
                    title="一键点亮埃菲尔铁塔整点钻石闪灯 / 全城同步盛大烟花秀（联机全房同步）"
                  >
                    <Sparkles size={13} />
                    <span>{spectacleActive ? spectacleLabel.slice(0, 6) || '奇观绽放中' : '烟花秀'}</span>
                  </button>
                )}
              </div>

              {/* City Radio Wheel Popover */}
              {radioMenuOpen && (
                <div className="hud-glass gta-popover-panel" role="menu" aria-label="城市电台选择">
                  <div className="gta-popover-head">
                    <span>📻 城市漫游电台 · 按 J 快捷切台</span>
                    <button
                      type="button"
                      className="mini-pill"
                      onClick={() => setRadioMenuOpen(false)}
                    >
                      收起
                    </button>
                  </div>
                  <div className="gta-popover-list">
                    {RADIO_STATIONS.map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        className={`gta-popover-item ${radioStation === st.id ? 'active' : ''}`}
                        onClick={() => handleSelectRadio(st.id)}
                      >
                        <div>
                          <strong>{st.name}</strong>
                          <small>{st.subtitle}</small>
                        </div>
                        <span className="gta-popover-badge">{st.freq}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Timed Ring Challenge Course Picker Popover */}
              {ringMenuOpen && (
                <div className="hud-glass gta-popover-panel" role="menu" aria-label="选择限时穿环挑战赛">
                  <div className="gta-popover-head">
                    <span>🏁 限时 3D 穿环挑战</span>
                    <button
                      type="button"
                      className="mini-pill"
                      onClick={() => setRingMenuOpen(false)}
                    >
                      收起
                    </button>
                  </div>
                  <div className="gta-popover-list">
                    {(() => {
                      const bestMap = loadRingBestTimes();
                      return RING_COURSES.filter((c) => c.destinationId === destination.id).map((course) => {
                        const best = bestMap[course.id];
                        return (
                          <button
                            key={course.id}
                            type="button"
                            className={`gta-popover-item ${ringStatus?.courseId === course.id ? 'active' : ''}`}
                            onClick={() => handleStartRingCourse(course.id)}
                          >
                            <div>
                              <strong>{course.title}</strong>
                              <small>{course.subtitle}</small>
                            </div>
                            <span className="gta-popover-badge">
                              {typeof best === 'number' ? `最佳 ${best.toFixed(1)}s` : `${course.checkpoints.length} 环`}
                            </span>
                          </button>
                        );
                      });
                    })()}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Multiplayer Co-Riding Prompt Pill (Priority over Chair Seating) */}
          {!pureView && !cameraOpen && !anyUiOpen && (passengerOfPeer || nearbyRidePeer) && (
            <button
              type="button"
              className={`hud-glass seat-prompt-pill ${passengerOfPeer ? 'is-seated' : ''}`}
              onClick={() => {
                const ctrl = worldCtrlRef.current;
                if (!ctrl) return;
                if (passengerOfPeer) {
                  ctrl.exitPeerVehicle();
                  showToast('已从好友载具副驾下车');
                } else if (nearbyRidePeer && ctrl.boardPeerVehicle(nearbyRidePeer.key)) {
                  showToast(
                    `🚗 已坐上 ${nearbyRidePeer.name} 的${
                      nearbyRidePeer.vehicle === 'heli' ? '观光直升机' : '敞篷跑车'
                    }副驾！按 F 随时下车`
                  );
                }
              }}
            >
              {passengerOfPeer?.vehicle === 'heli' || nearbyRidePeer?.vehicle === 'heli' ? (
                <Plane size={14} className="accent-icon" />
              ) : (
                <Car size={14} className="accent-icon" />
              )}
              <span>
                {passengerOfPeer
                  ? `正搭乘 ${passengerOfPeer.name} 的${
                      passengerOfPeer.vehicle === 'heli' ? '直升机' : '敞篷车'
                    } · 按 F 下车`
                  : `按 F 坐上 ${nearbyRidePeer?.name} 的${
                      nearbyRidePeer?.vehicle === 'heli' ? '直升机' : '敞篷车'
                    }副驾`}
              </span>
            </button>
          )}

          {/* Interactive Chair / Bench Proximity & Seated Prompt Pill */}
          {!pureView &&
            !cameraOpen &&
            !anyUiOpen &&
            !passengerOfPeer &&
            !nearbyRidePeer &&
            (nearbySeatLabel || seatedLabel) && (
            <button
              type="button"
              className={`hud-glass seat-prompt-pill ${seatedLabel ? 'is-seated' : ''}`}
              onClick={() => {
                const res = worldCtrlRef.current?.triggerPose('sit');
                if (res?.seated && res.label) {
                  showToast(`已落座：${res.label} · 移动或按 F 起身`);
                }
              }}
            >
              <Armchair size={14} className="accent-icon" />
              <span>
                {seatedLabel
                  ? `已在「${seatedLabel}」就座 · 按 F 或移动起身`
                  : `按 F 坐上「${nearbySeatLabel}」`}
              </span>
            </button>
          )}

          {/* 3D Raycast Hover Artwork Tooltip */}
          {!pureView && !cameraOpen && !anyUiOpen && hoveredArtTitle && (
            <div className="hud-glass artwork-hover-badge" role="status">
              <Eye size={13} className="accent-icon" />
              <span>点击直接鉴赏《{hoveredArtTitle}》</span>
            </div>
          )}

          {/* Desktop-Only Compact PC Free-Look & Keybind Guide Pill (Hidden on Mobile!) */}
          {!pureView && !cameraOpen && !anyUiOpen && (
            <div className={`hud-glass pc-control-hint-pill ${pointerLocked ? 'is-locked' : ''}`}>
              <MousePointer size={12} className="sky-icon" />
              {pointerLocked ? (
                <span>
                  鼠标自由视角已开启（移鼠标看四周 · 按 <strong>ESC</strong> 释放鼠标） ·{' '}
                  <strong>WASD</strong>快速移动 · <strong>空格</strong>跳跃 · <strong>Shift</strong>冲刺 · <strong>R</strong>切换倍速({moveSpeedMult}x)
                </span>
              ) : (
                <span>
                  点击3D画面开启<strong>鼠标自由视角</strong> · <strong>WASD</strong>移动 ·{' '}
                  <strong>空格</strong>跳跃/鸣笛/爬升 · <strong>K</strong>电影镜 · <strong>J</strong>切电台 ·{' '}
                  <strong>V</strong>视角 · <strong>M</strong>换地点
                </span>
              )}
            </div>
          )}
          {!pureView && !cameraOpen && (
            <CulturalGuideOverlay
              hotspot={activeHotspot}
              directArtwork={directInspectArt}
              onCloseDirectArtwork={() => setDirectInspectArt(null)}
              onApplyRecommendedTime={handleApplyHotspotTime}
              onAskAiAboutHotspot={() => {
                setWardrobeOpen(false);
                setDrawerTab('guide');
                setDrawerOpen(true);
              }}
            />
          )}

          {/* Slim Non-Blocking Footprint Whisper Chip when standing next to a bottle */}
          {!pureView && !cameraOpen && nearbyFootprint && !drawerOpen && !wardrobeOpen && (
            <button
              type="button"
              className="hud-glass footprint-whisper-pill"
              onClick={() => {
                setDrawerTab('footprints');
                setDrawerOpen(true);
              }}
            >
              <MapPin size={13} className="accent-icon" />
              <span>
                {nearbyFootprint.authorName.split(' · ')[0]}：“{nearbyFootprint.message.slice(0, 20)}…”
              </span>
            </button>
          )}

          {/* Compact Bottom-Right Circular Icon Cluster (Zero Obstruction of Center Character!) */}
          {!pureView && !cameraOpen && (
            <nav className="right-action-cluster" aria-label="人物互动快捷按钮">
              <button
                type="button"
                className={`hud-glass fab-btn ${isFirstPerson ? 'active' : ''}`}
                onClick={() => {
                  const ctrl = worldCtrlRef.current;
                  ctrl?.togglePerspective();
                  const fp = Boolean(ctrl?.isFirstPerson());
                  setIsFirstPerson(fp);
                  if (fp) showToast('第一人称展厅视角 · 双指或滚轮缩放查看细节');
                }}
                title="切换第一人称 / 第三人称视角 (V)"
              >
                <Eye size={18} />
                <span>{isFirstPerson ? '第三人' : '第一人'}</span>
              </button>

              <button
                type="button"
                className="hud-glass fab-btn"
                onClick={() => worldCtrlRef.current?.requestJump()}
                title="人物跳跃 (空格)"
              >
                <ArrowUpFromLine size={18} />
                <span>跳跃</span>
              </button>

              <button
                type="button"
                className={`hud-glass fab-btn ${pose === 'sit' ? 'active' : ''}`}
                onClick={() => {
                  const res = worldCtrlRef.current?.triggerPose('sit');
                  if (res?.seated) {
                    if (res.label) {
                      showToast(`已落座：${res.label} · 移动或按 F 起身`);
                    } else if (destination.id === 'louvre' && !isIndoors) {
                      showToast(
                        playerCoords[1] > 45
                          ? '已在埃菲尔铁塔观景廊小憩 · 静赏巴黎全景'
                          : '已就地坐下小憩 · 漫赏巴黎风景'
                      );
                    }
                  }
                }}
                title="坐上附近椅子 / 原地坐下 (F)"
              >
                <Armchair size={18} />
                <span>{pose === 'sit' ? '起身' : nearbySeatLabel ? '入座' : '坐下'}</span>
              </button>

              <button
                type="button"
                className="hud-glass fab-btn"
                onClick={() => worldCtrlRef.current?.triggerPose('wave')}
                title="挥手致意 (H)"
              >
                <Hand size={18} />
                <span>挥手</span>
              </button>

              <button
                type="button"
                className="hud-glass fab-btn"
                onClick={() => {
                  setCelestialMenuOpen(false);
                  setWardrobeOpen(false);
                  setDrawerOpen(false);
                  setCameraOpen(true);
                }}
                title="旅行相机与明信片 (C)"
              >
                <Camera size={18} />
                <span>拍照</span>
              </button>

              <button
                type="button"
                className={`hud-glass fab-btn ${wardrobeOpen ? 'active' : ''}`}
                onClick={() => {
                  setCelestialMenuOpen(false);
                  setDrawerOpen(false);
                  setWardrobeOpen((v) => !v);
                }}
                title="打扮真实人物形象"
              >
                <User size={18} />
                <span>换装</span>
              </button>

              <button
                type="button"
                className={`hud-glass fab-btn ${drawerOpen && drawerTab === 'guide' ? 'active' : ''}`}
                onClick={() => {
                  setCelestialMenuOpen(false);
                  setWardrobeOpen(false);
                  setDrawerTab('guide');
                  setDrawerOpen((v) => (drawerTab === 'guide' ? !v : true));
                }}
                title="AI 随行人文导游"
              >
                <MessageCircle size={18} />
                <span>导游</span>
              </button>

              <button
                type="button"
                className={`hud-glass fab-btn ${drawerOpen && drawerTab === 'footprints' ? 'active' : ''}`}
                onClick={() => {
                  setCelestialMenuOpen(false);
                  setWardrobeOpen(false);
                  setDrawerTab('footprints');
                  setDrawerOpen((v) => (drawerTab === 'footprints' ? !v : true));
                }}
                title="世界足迹漂流瓶"
              >
                <MapPin size={18} />
                <span>足迹</span>
              </button>
            </nav>
          )}

          {destination.id === 'louvre' && (
            <ParisPassportModal
              open={passportOpen && !pureView && !cameraOpen}
              visitedIds={parisStamps}
              completedChallenges={completedChallenges}
              activeRouteId={activeCitywalk?.route.id ?? null}
              onClose={() => setPassportOpen(false)}
              onTeleportStamp={(x, y, z, heading, label) => {
                worldCtrlRef.current?.teleportToCoords(x, y, z, heading);
                setRidingBike(false);
                setAboardBoat(false);
                setPlayerCoords([x, y, z]);
                setPlayerRotY(heading);
                setCurrentFloor(floorAt(y));
                showToast(`已直达「${label}」`);
              }}
              onGoEiffelSummit={() => handleGoEiffelDeck('summit')}
              onStartCitywalk={handleStartCitywalk}
              onStopCitywalk={() => {
                setActiveCitywalk(null);
                showToast('已结束 Citywalk 路线导览');
              }}
              onGoPhotoChallenge={handleGoPhotoChallenge}
            />
          )}

          {wardrobeOpen && panels && (
            <panels.AvatarWardrobeModal
              avatar={avatar}
              onClose={() => setWardrobeOpen(false)}
              onSave={(changes) => persistProfile({ avatar: changes })}
            />
          )}

          {panels && cameraOpen && <panels.PostcardCameraModal
            open={cameraOpen}
            destination={{...destination,...coordinates}}
            liveCoords={coordinates}
            parisStampCount={parisStamps.length}
            completedChallenges={completedChallenges}
            matchingChallenges={matchingPhotoChallenges}
            onPhotoCaptured={handlePhotoCaptured}
            onShareToPostcardWall={handleSharePostcardToWall}
            timeOfDay={timeOfDay}
            season={season}
            avatar={avatar}
            hidePlayer={hidePlayerInPhoto}
            fov={cameraFov}
            tripod={tripod}
            onHeight={setTripod}
            onToggleHidePlayer={setHidePlayerInPhoto}
            onChangeFov={(nextFov) => {
              setCameraFov(nextFov);
              worldCtrlRef.current?.setCameraFov(nextFov);
            }}
            onCaptureCanvasDataUrl={handleCaptureCanvas}
            onClose={() => setCameraOpen(false)}
          />}

          {panels && <panels.AiGuideAndFootprintsDrawer
            open={drawerOpen}
            initialTab={drawerTab}
            destination={destination}
            activeHotspot={activeHotspot}
            season={season}
            timeOfDay={timeOfDay}
            footprints={footprints}
            onAskGuide={handleAskGuide}
            onCreateFootprint={handleCreateFootprint}
            onLikeFootprint={handleLikeFootprint}
            selfUserId={selfUserId}
            onDeleteFootprint={handleDeleteFootprint}
            onTeleportFootprint={(fp) => { worldCtrlRef.current?.teleportToFootprint(fp); setDrawerOpen(false); }}
            onClose={() => setDrawerOpen(false)}
          />}
        </>
      )}

      {/* Cinematic Atmospheric Cloud-Climb / Cloud-Dive Transition Layer */}
      {cloudTransition && (
        <div
          className={`cloud-transition-veil is-${cloudTransition.dir}`}
          aria-live="polite"
        >
          <div className="cloud-wisp-layer layer-a" />
          <div className="cloud-wisp-layer layer-b" />
          <div className="hud-glass cloud-flight-badge">
            <Cloud size={16} className="sky-icon" />
            <span>
              {cloudTransition.dir === 'climbing'
                ? `正在穿云爬升至平流层 · ${cloudTransition.label}`
                : `正在穿过云海降落 · ${cloudTransition.label}`}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
