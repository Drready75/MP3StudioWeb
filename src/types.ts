export type SourceKind = "file" | "url";

export type JobStatus = "queued" | "running" | "done" | "error" | "cancelled";

export type JobPhase =
  | "loading-engine"
  | "writing"
  | "converting"
  | "reading"
  | "saving";

export type NoticeTone = "info" | "success" | "error";

export interface Notice {
  id: number;
  tone: NoticeTone;
  message: string;
}

export interface QueueJob {
  id: string;
  title: string;
  sourceKind: SourceKind;
  fileName: string;
  bitrateKbps: number;
  status: Exclude<JobStatus, "done">;
  phase?: JobPhase;
  /** Ratio entre 0 et 1, ou null si la progression n'est pas mesurable. */
  progress?: number | null;
  error?: string;
  createdAt: number;
  file: File;
}

export interface LibraryItem {
  id: string;
  title: string;
  sourceKind: SourceKind;
  fileName: string;
  bitrateKbps: number;
  size: number;
  createdAt: number;
  blob: Blob;
}

export interface ActivityItem {
  id: string;
  title: string;
  sourceKind: SourceKind;
  fileName: string;
  bitrateKbps: number;
  status: JobStatus;
  phase?: JobPhase;
  progress?: number | null;
  error?: string;
  size?: number;
  createdAt: number;
  blob?: Blob;
}

