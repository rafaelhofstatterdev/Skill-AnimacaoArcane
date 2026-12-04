export type LightingPreset =
  | "piltover_institutional"
  | "au_golden_organic"
  | "zaun_intimate_lowkey"
  | "hextech_chaos_rupture";

export type CadenceMode = "on_1s" | "on_2s" | "hybrid_2s_actor_1s_cam" | "hold";

export interface HoldWindow {
  startFrame: number;
  endFrame: number;
}

export interface BeatMarker {
  id: string;
  frame: number;
  kind: "dialogue" | "silence" | "reaction_eyes" | "action_peak" | "impact_flash" | "turn";
  text?: string;
}

export interface CameraSpec {
  focalLengthMm: number;
  shotScale: "ECU" | "MCU" | "MS" | "WS" | "OTS" | "ZENITHAL";
  dutchDeg: number;
  handheldAmp: number;
  pushInRate: number;
  basePos: [number, number, number];
  lookAt: [number, number, number];
  craneUpRate?: number;
}

export interface ShotSpec {
  shotId: "S01" | "S02" | "S03" | "S04" | "S05";
  title: string;
  startFrame: number; // inclusivo
  endFrame: number;   // exclusivo
  lighting: LightingPreset;
  keyLightHex: string;
  fillLightHex: string;
  rimLightHex: string;
  shadowTintHex: string;
  fogHex: string;
  fogDensity: number;
  cadence: CadenceMode;
  holdWindows?: HoldWindow[];
  camera: CameraSpec;
  beats: BeatMarker[];
}

export interface SceneScript {
  title: string;
  fps: 24;
  width: 1280;
  height: 720;
  totalFrames: 240;
  shots: ShotSpec[];
}
