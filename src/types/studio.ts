export type AspectRatio = '16:9' | '9:16' | '1:1';

export type ProductionEngine = 'master_cinema' | 'quick_board';

export type TopicCategory =
  | 'recent_news'
  | 'malaysian_historical'
  | 'biological_animal'
  | 'historical'
  | 'ufo';
export type CategoryId = 'mixed' | TopicCategory;

export type SurfaceId =
  | 'map_board'
  | 'paper_press'
  | 'scrapbook_dossier'
  | 'chalk_case_board'
  | 'digital_coda';

export type BeatRecipe =
  | 'REVEAL_PHOTO'
  | 'YEAR_CARD'
  | 'NAME_TAG'
  | 'DOC_FOCUS'
  | 'THESIS'
  | 'STAMP'
  | 'CONNECT'
  | 'NETWORK_REVEAL'
  | 'VINTAGE_2D_INSERT'
  | 'TITLE_GLITCH';

export type StepId = 'step1' | 'step2' | 'step3' | 'step4';

export type StudioMode = 'simple' | 'advanced';

export type BeatMotion = 'zoom_in' | 'zoom_out' | 'pan_left' | 'pan_right' | 'static';

export type TtsVoiceName = 'Charon' | 'Kore' | 'Fenrir' | 'Puck' | 'Zephyr';

export type FpsOption = 24 | 30 | 60;
export type ExportQuality = 'master_crf18' | 'balanced_crf24' | 'draft_crf28';
export type MotionIntensity = 'subtle' | 'documentary' | 'kinetic';
export type FilmGrainLevel = 'off' | 'subtle' | 'heavy';
export type VignetteLevel = 'off' | 'cinema' | 'deep';
export type MusicMood = 'dark_tension' | 'newsroom_pulse' | 'archival_minimal' | 'silent';
export type LoudnessTarget = -14 | -16;

export interface AdvancedVideoSettings {
  fps: FpsOption;
  quality: ExportQuality;
  motionIntensity: MotionIntensity;
  cardTiltDeg: number;
  filmGrain: FilmGrainLevel;
  vignette: VignetteLevel;
  accentOverride: string;
  musicMood: MusicMood;
  loudnessLufs: LoudnessTarget;
  enableHeartbeat: boolean;
  enableProjectorSfx: boolean;
}

export interface BeatItem {
  id: string;
  index: number;
  t_start: number;
  t_end: number;
  recipe: BeatRecipe;
  motion?: BeatMotion;
  label: string;
  note: string;
  weight: number;
  sfxWhoosh: boolean;
  sfxType: boolean;
  sfxThud: boolean;
}

export interface TopicOption {
  id: string;
  title: string;
  subtitle: string;
  category: TopicCategory;
  surface: SurfaceId;
  premise: string;
  starterScript?: string;
  source?: 'curated' | 'imported' | 'live';
}

export interface GroundingSource {
  title: string;
  uri: string;
}

export interface DocumentaryProject {
  id: string;
  updatedAt: string;
  title: string;
  subtitle: string;
  category: TopicCategory;
  aspect: AspectRatio;
  duration: number;
  wpm: number;
  surface: SurfaceId;
  premise: string;
  voFilename: string;
  voScript: string;
  beats: BeatItem[];
  scriptManuallyEdited: boolean;
  autoBeatsForGemini: boolean;
  productionEngine: ProductionEngine;
  includeVintageInsert: boolean;
  videoSettings: AdvancedVideoSettings;
}

export interface ScriptLintIssue {
  type: 'timestamp' | 'beat_tag' | 'stage_direction' | 'markdown';
  label: string;
  matches: string[];
}

export interface BundleFileEntry {
  name: string;
  role: string;
  data: string | Uint8Array;
  sizeBytes: number;
  isBinary: boolean;
  status: 'ready' | 'fallback';
}

export interface BeatImageAsset {
  beatIndex: number;
  filename: string;
  ext: string;
  bytes: Uint8Array;
  url: string;
}
