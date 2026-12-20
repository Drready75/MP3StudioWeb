import {
  AudioLines,
  Ban,
  CircleAlert,
  CircleCheck,
  Clock3,
  Cpu,
  Download,
  FileOutput,
  FileUp,
  HardDriveDownload,
  Save,
  Share2,
  Trash2,
  X,
  type LucideIcon,
} from "lucide-react";
import { formatBytes, toPercent } from "../lib/format";
import type { ActivityItem, JobPhase } from "../types";

interface JobCardProps {
  item: ActivityItem;
  canShare: boolean;
  onCancel: () => void;
  onRemove: () => void;
  onDownload: () => void;
  onShare: () => void;
  onDelete: () => void;
}

type JobTone = "muted" | "working" | "done" | "error";

const PHASE_LABELS: Record<JobPhase, string> = {
  "loading-engine": "Chargement du moteur audio",
  writing: "Préparation du fichier",
  converting: "Encodage MP3",
  reading: "Finalisation du MP3",
  saving: "Enregistrement local",
};

const PHASE_ICONS: Record<JobPhase, LucideIcon> = {
  "loading-engine": Cpu,
  writing: FileUp,
  converting: AudioLines,
  reading: FileOutput,
  saving: Save,
};

function jobVisual(item: ActivityItem): { icon: LucideIcon; tone: JobTone; label: string } {
  switch (item.status) {
    case "queued":
      return { icon: Clock3, tone: "muted", label: "En attente" };
    case "running": {
      const phase = item.phase ?? "loading-engine";
      return { icon: PHASE_ICONS[phase], tone: "working", label: PHASE_LABELS[phase] };
    }
    case "done":
      return { icon: CircleCheck, tone: "done", label: "Terminé" };
    case "error":
      return { icon: CircleAlert, tone: "error", label: "Échec" };
    case "cancelled":
      return { icon: Ban, tone: "muted", label: "Annulé" };
  }
}

function runningDetail(item: ActivityItem): string {
  switch (item.phase) {
    case "loading-engine":
      return "Premier lancement : chargement de FFmpeg.wasm";
    case "writing":
      return "Copie du média dans l'espace de travail";
    case "converting":
      return "Extraction audio et encodage libmp3lame";
    case "reading":
      return "Lecture du fichier MP3 produit";
    case "saving":
      return "Conservation dans l'historique local";
    default:
      return "Traitement en cours…";
  }
}

export function JobCard({
  item,
  canShare,
  onCancel,
  onRemove,
  onDownload,
  onShare,
  onDelete,
}: JobCardProps) {
  const visual = jobVisual(item);
  const VisualIcon = visual.icon;
  const percent = toPercent(item.progress);
  const sourceLabel = item.sourceKind === "url" ? "Lien direct" : "Fichier local";
  const meta =
    item.status === "done"
      ? ["MP3", `${item.bitrateKbps} kb/s`, item.size !== undefined ? formatBytes(item.size) : null]
          .filter(Boolean)
          .join(" · ")
      : `${sourceLabel} · ${item.bitrateKbps} kb/s`;

  return (
    <article
      className={`job-card tone-${visual.tone}`}
      aria-label={`${item.title} — ${visual.label}`}
      data-testid="job-card"
      data-status={item.status}
    >
      <div className="job-main">
        <span className={`job-icon tone-${visual.tone}`} aria-hidden="true">
          <VisualIcon size={23} />
        </span>
        <div className="job-copy">
          <h3 className="job-title">{item.title}</h3>
          <p className="job-meta">{meta}</p>
          <p className={`job-status tone-${visual.tone}`}>
            <span className="status-dot" aria-hidden="true" />
            {visual.label}
          </p>
        </div>
      </div>

      {item.status === "running" && (
        <div className="job-progress">
          <div
            className="progress-track"
            role="progressbar"
            aria-label="Progression de la conversion"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent ?? undefined}
          >
            <span
              className={`progress-fill${percent === null ? " is-indeterminate" : ""}`}
              style={percent !== null ? { width: `${percent}%` } : undefined}
            />
          </div>
          <div className="progress-meta">
            <span>{runningDetail(item)}</span>
            {percent !== null && <strong>{percent} %</strong>}
          </div>
        </div>
      )}

      {item.status === "error" && (
        <div className="job-error" role="alert">
          <CircleAlert size={17} aria-hidden="true" />
          <p>{item.error ?? "La conversion a échoué sans message détaillé."}</p>
        </div>
      )}

      {item.status === "done" && (
        <div className="job-done">
          <div className="job-actions">
            <button type="button" className="button button-secondary" onClick={onDownload}>
              <Download size={18} aria-hidden="true" />
              <span>Télécharger</span>
            </button>
            {canShare && (
              <button type="button" className="button button-ghost" onClick={onShare}>
                <Share2 size={18} aria-hidden="true" />
                <span>Partager</span>
              </button>
            )}
            <button
              type="button"
              className="icon-button job-delete"
              onClick={onDelete}
              aria-label={`Supprimer ${item.title} de l'historique`}
              title="Supprimer de l'historique"
            >
              <Trash2 size={18} aria-hidden="true" />
            </button>
          </div>
          <p className="job-saved">
            <HardDriveDownload size={14} aria-hidden="true" />
            <span>Conservé localement dans ce navigateur</span>
          </p>
        </div>
      )}

      {(item.status === "queued" || item.status === "running") && (
        <div className="job-footer-actions">
          <button type="button" className="button button-quiet" onClick={onCancel}>
            <X size={17} aria-hidden="true" />
            <span>Annuler</span>
          </button>
        </div>
      )}

      {(item.status === "error" || item.status === "cancelled") && (
        <div className="job-footer-actions">
          <button type="button" className="button button-quiet" onClick={onRemove}>
            <X size={17} aria-hidden="true" />
            <span>Retirer</span>
          </button>
        </div>
      )}
    </article>
  );
}

