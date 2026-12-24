export type SeasonId = 'spring' | 'summer' | 'autumn' | 'winter';

export type HumanBodyModel = 'female' | 'male';
export type FaceShape = 'natural' | 'round' | 'angular' | 'heart' | 'long';
export type HairCut =
  | 'original'
  | 'short'
  | 'swept'
  | 'wavy'
  | 'lob'
  | 'pixie'
  | 'sleek'
  | 'crop'
  | 'bun'
  | 'hush'
  | 'ponytail'
  | 'chignon'
  | 'ivy'
  | 'curtain'
  | 'wolf'
  | 'broflow';
export type TopStyle = 'plain' | 'trench' | 'turtleneck' | 'stripe' | 'varsity' | 'vest';
export type BottomStyle = 'tailored' | 'jeans' | 'cargo' | 'palazzo';
export type ShoeStyle = 'classic' | 'sneakers' | 'boots';
export type EyewearId = 'none' | 'sunglasses' | 'roundGlasses';
export type TrouserFit = 'straight' | 'wide' | 'taper';
export type HairStyleId = 'natural' | 'beret' | 'explorerHat';
export type OutfitStyleId =
  | 'parisian'
  | 'louvre'
  | 'arctic'
  | 'resort'
  | 'royal'
  | 'nordic'
  | 'academy'
  | 'midnight';
export type AccessoryId = 'camera' | 'backpack' | 'scarf' | 'none';
export type TravelerPose = 'idle' | 'walk' | 'run' | 'sit' | 'wave' | 'photo';

export type FaceSculptKey =
  | 'browHeight'
  | 'browTilt'
  | 'browSpacing'
  | 'eyeSize'
  | 'eyeOpen'
  | 'eyeSpacing'
  | 'eyeTilt'
  | 'noseBridge'
  | 'noseWidth'
  | 'noseTip'
  | 'cheekWidth'
  | 'jawWidth'
  | 'chinLength'
  | 'mouthWidth'
  | 'lipFullness'
  | 'mouthCorner';

export interface AvatarConfig {
  nickname: string;
  title: string;
  bodyModel?: HumanBodyModel;
  portrait?: 'lin' | 'chen' | 'arya' | 'classic';
  faceShape?: FaceShape;
  hairCut?: HairCut;
  facialHair?: 'full' | 'light';
  topStyle?: TopStyle;
  bottomStyle?: BottomStyle;
  shoeStyle?: ShoeStyle;
  eyewear?: EyewearId;
  trouserFit?: TrouserFit;
  trouserColor?: string;
  shoeColor?: string;
  skinColor: string;
  hairStyle: HairStyleId | string;
  hairColor: string;
  hatColor: string;
  outfitStyle: OutfitStyleId;
  primaryColor: string;
  accentColor: string;
  accessory: AccessoryId;
  // 5-Region Fine-Grained Facial Micro-Sculpting (-1.0 .. +1.0)
  browHeight?: number;
  browTilt?: number;
  browSpacing?: number;
  eyeSize?: number;
  eyeOpen?: number;
  eyeSpacing?: number;
  eyeTilt?: number;
  noseBridge?: number;
  noseWidth?: number;
  noseTip?: number;
  cheekWidth?: number;
  jawWidth?: number;
  chinLength?: number;
  mouthWidth?: number;
  lipFullness?: number;
  mouthCorner?: number;
}

export interface ArtworkDetail {
  catalogueUrl?: string;
  id: string;
  title: string;
  subtitle: string;
  artist: string;
  year: string;
  medium: string;
  photoUrl?: string;
  sculpture?: import('./data/sculptures').SculptureId | {asset:string; title:string; yaw:number};
  canvasStyle:
    | 'mona_lisa'
    | 'winged_victory'
    | 'hall_of_mirrors'
    | 'red_fuji'
    | 'aurora_physics'
    | 'khufu_stars'
    | 'shanghai_skyline'
    | 'shikumen_heritage'
    | 'disney_castle';
  description: string;
  highlights: string[];
}

export interface CulturalHotspot {
  id: string;
  title: string;
  era: string;
  category: '建筑奇迹' | '馆藏真迹' | '皇家园林' | '自然天象' | '远古文明';
  position: [number, number, number];
  triggerRadius: number;
  summary: string;
  narration: string;
  bestTimeHint: string;
  artwork?: ArtworkDetail;
}

export interface DestinationConfig {
  id: string;
  name: string;
  englishName: string;
  country: string;
  regionTag: string;
  lat: number;
  lng: number;
  timezoneOffset: number;
  recommendedTime: number;
  recommendedSeason: SeasonId;
  auroraCapable: boolean;
  waterLevel: number;
  spawnPoint: [number, number, number];
  spawnHeading: number;
  tagline: string;
  intro: string;
  biomeType:
    | 'parisian_plaza'
    | 'shanghai_metropolis'
    | 'royal_garden'
    | 'arctic_fjord'
    | 'aegean_cliff'
    | 'fuji_lake'
    | 'desert_oasis'
    | 'wilderness_coast';
  accentHex: string;
  hotspots: CulturalHotspot[];
}

export interface FootprintItem {
  id: number;
  ssoId?: string;
  authorName: string;
  authorAvatar?: Partial<AvatarConfig>;
  landmarkId: string;
  lat: number;
  lng: number;
  posX: number;
  posY?: number | null;
  posZ: number;
  season: SeasonId | string;
  timeOfDay: number;
  message: string;
  mood: string;
  likes: number;
  createdAt: string;
}

export interface PeerTraveler {
  key: string;
  userId: string;
  name: string;
  avatar: AvatarConfig;
  roomCode?: string;
  mode: 'earth' | 'world';
  landmarkId: string;
  landmarkName?: string;
  x: number;
  y: number;
  z: number;
  rotY: number;
  speed?: number;
  pose: TravelerPose;
  vehicle?: 'none' | 'bike' | 'car' | 'heli';
  passengerOf?: string | null;
  lat: number;
  lng: number;
  chatText?: string;
}

export interface MultiplayerChatItem {
  id: number;
  clientKey: string;
  userId: string;
  authorName: string;
  roomCode: string;
  landmarkId: string;
  message: string;
  createdAt: string;
}

export interface RoomEnvSyncState {
  seq: number;
  timeOfDay: number;
  season: SeasonId;
  forceAurora: boolean;
  landmarkId: string;
  updatedBy: string;
  updatedAt: number;
}

export interface RoomSummonEvent {
  id: number;
  roomCode: string;
  senderKey: string;
  senderName: string;
  landmarkId: string;
  landmarkName: string;
  x: number;
  y: number;
  z: number;
  lat: number;
  lng: number;
  createdAt: string;
}

export interface RoomPostcardItem {
  id: number;
  roomCode: string;
  ssoId?: string;
  authorName: string;
  landmarkId: string;
  landmarkName: string;
  caption: string;
  imageData: string;
  createdAt: string;
}

export interface FlightTelemetry {
  lat: number;
  lng: number;
  altitudeKm: number;
  speedKmh: number;
  headingDeg: number;
  nearestDestination: DestinationConfig;
  nearestDistanceKm: number;
  autopilotTarget: DestinationConfig | null;
  autopilotProgress: number;
  regionLabel: string;
}
