import { useState } from "react";
import { FolderOpen, Link2 } from "lucide-react";
import type { Bitrate } from "../lib/conversionPlan";
import { BitrateSelector } from "./BitrateSelector";
import { FileDropzone } from "./FileDropzone";
import { UrlForm } from "./UrlForm";

type SourceTab = "file" | "url";

interface SourceCardProps {
  bitrate: Bitrate;
  onBitrateChange: (value: Bitrate) => void;
  onAddFiles: (files: File[]) => void;
  onQueueUrl: (url: string) => Promise<boolean>;
  isFetchingUrl: boolean;
  urlFetchProgress: number | null;
}

export function SourceCard({
  bitrate,
  onBitrateChange,
  onAddFiles,
  onQueueUrl,
  isFetchingUrl,
  urlFetchProgress,
}: SourceCardProps) {
  const [tab, setTab] = useState<SourceTab>("file");

  return (
    <section className="card source-card" aria-labelledby="source-title">
      <div className="section-heading">
        <span className="step-badge" aria-hidden="true">
          1
        </span>
        <h2 id="source-title">Choisir la source</h2>
      </div>

      <div className="tabs" role="tablist" aria-label="Type de source">
        <button
          type="button"
          id="tab-file"
          role="tab"
          aria-selected={tab === "file"}
          aria-controls="panel-file"
          className={`tab${tab === "file" ? " is-selected" : ""}`}
          onClick={() => setTab("file")}
        >
          <FolderOpen size={18} aria-hidden="true" />
          <span>Fichier</span>
        </button>
        <button
          type="button"
          id="tab-url"
          role="tab"
          aria-selected={tab === "url"}
          aria-controls="panel-url"
          className={`tab${tab === "url" ? " is-selected" : ""}`}
          onClick={() => setTab("url")}
        >
          <Link2 size={18} aria-hidden="true" />
          <span>Lien direct</span>
        </button>
      </div>

      <div
        id="panel-file"
        role="tabpanel"
        aria-labelledby="tab-file"
        className="tab-panel"
        hidden={tab !== "file"}
      >
        <FileDropzone onFiles={onAddFiles} />
      </div>
      <div
        id="panel-url"
        role="tabpanel"
        aria-labelledby="tab-url"
        className="tab-panel"
        hidden={tab !== "url"}
      >
        <UrlForm
          onSubmit={onQueueUrl}
          isFetching={isFetchingUrl}
          progress={urlFetchProgress}
        />
      </div>

      <div className="source-divider" aria-hidden="true" />
      <BitrateSelector bitrate={bitrate} onChange={onBitrateChange} />
    </section>
  );
}

