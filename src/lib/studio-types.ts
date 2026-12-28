export type StudioShotState = "planned" | "queued" | "active" | "done" | "failed";
export type StudioFrameState = "missing" | "generating" | "ready" | "approved" | "failed";
export type StudioScriptState = "draft" | "approved" | "changes_requested";

export interface StudioShotPlan {
  id: string;
  label: string;
  framing: string;
  camera: string;
  action: string;
  image: string;
  frameState: StudioFrameState;
  frameSource?: "generated" | "uploaded" | undefined;
  state: StudioShotState;
  start: number;
  notes: string;
  tags: string[];
  video?: string | undefined;
  job?: string | undefined;
  error?: string | undefined;
  speaker: string;
  line: string;
}

export interface StudioScenePlan {
  chapter?: number | undefined;
  id: string;
  title: string;
  purpose: string;
  location: string;
  action: string;
  continuity: string;
  progress: number;
  shots: StudioShotPlan[];
}

export interface StudioStoryPlan {
  title: string;
  logline: string;
  characterBible: string;
  visualBible: string;
  scriptState: StudioScriptState;
  scenes: StudioScenePlan[];
}
