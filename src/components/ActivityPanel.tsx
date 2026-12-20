import { LibraryBig, Trash2 } from "lucide-react";
import type { ActivityItem } from "../types";
import { JobCard } from "./JobCard";

interface ActivityPanelProps {
  activities: ActivityItem[];
  canShare: boolean;
  onCancel: (id: string) => void;
  onRemove: (id: string) => void;
  onDownload: (id: string) => void;
  onShare: (id: string) => void;
  onDelete: (id: string) => void;
  onClear: () => void;
}

export function ActivityPanel({
  activities,
  canShare,
  onCancel,
  onRemove,
  onDownload,
  onShare,
  onDelete,
  onClear,
}: ActivityPanelProps) {
  const activeCount = activities.filter(
    (item) => item.status === "queued" || item.status === "running",
  ).length;
  const hasCompleted = activities.some((item) => item.status === "done");

  const handleClear = () => {
    if (window.confirm("Effacer tous les MP3 de l'historique local ? Cette action est définitive.")) {
      onClear();
    }
  };

  return (
    <section className="activity" aria-labelledby="activity-title">
      <div className="activity-head">
        <div>
          <h2 id="activity-title">Activité</h2>
          <p>Vos conversions récentes</p>
        </div>
        {activeCount > 0 && (
          <span className="count-pill" data-testid="active-count">
            {activeCount} en cours
          </span>
        )}
      </div>

      {activities.length === 0 ? (
        <div className="empty-card">
          <span className="empty-icon" aria-hidden="true">
            <LibraryBig size={26} />
          </span>
          <h3>Aucune conversion pour l'instant</h3>
          <p>
            Vos MP3 apparaîtront ici et resteront disponibles dans ce navigateur.
          </p>
        </div>
      ) : (
        <>
          {hasCompleted && (
            <div className="activity-tools">
              <button type="button" className="text-button" onClick={handleClear}>
                <Trash2 size={15} aria-hidden="true" />
                <span>Effacer l'historique</span>
              </button>
            </div>
          )}
          <ul className="activity-list" aria-label="Conversions">
            {activities.map((item) => (
              <li key={item.id}>
                <JobCard
                  item={item}
                  canShare={canShare}
                  onCancel={() => onCancel(item.id)}
                  onRemove={() => onRemove(item.id)}
                  onDownload={() => onDownload(item.id)}
                  onShare={() => onShare(item.id)}
                  onDelete={() => onDelete(item.id)}
                />
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

