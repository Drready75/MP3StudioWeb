import { useRef, useState, type ChangeEvent, type DragEvent, type KeyboardEvent } from "react";
import { FileAudio, FolderOpen, UploadCloud } from "lucide-react";

interface FileDropzoneProps {
  onFiles: (files: File[]) => void;
}

const ACCEPTED_FILES =
  "audio/*,video/*,.mp3,.m4a,.m4b,.mp4,.m4v,.mov,.mkv,.webm,.wav,.flac,.ogg,.oga,.opus,.aac,.aiff,.aif,.ts,.mts,.m2ts,.avi,.3gp";

export function FileDropzone({ onFiles }: FileDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = useState(false);

  const openPicker = () => inputRef.current?.click();

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (files.length > 0) onFiles(files);
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
    if (!dragActive) setDragActive(true);
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setDragActive(false);
    }
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragActive(false);
    const files = Array.from(event.dataTransfer.files);
    if (files.length > 0) onFiles(files);
  };

  const handleZoneKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      openPicker();
    }
  };

  return (
    <div
      className={`dropzone${dragActive ? " is-dragging" : ""}`}
      data-testid="file-dropzone"
      onClick={openPicker}
      onKeyDown={handleZoneKeyDown}
      onDragEnter={handleDragOver}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      role="group"
      aria-label="Importer des fichiers audio ou vidéo"
    >
      <input
        ref={inputRef}
        className="file-input"
        type="file"
        multiple
        accept={ACCEPTED_FILES}
        onChange={handleChange}
        data-testid="media-input"
      />
      <div className="dropzone-icon" aria-hidden="true">
        {dragActive ? <UploadCloud size={28} /> : <FileAudio size={28} />}
      </div>
      <h3 className="dropzone-title">
        {dragActive ? "Déposez pour convertir" : "Un ou plusieurs fichiers audio ou vidéo"}
      </h3>
      <p className="dropzone-formats">MP4, MKV, WebM, M4A, WAV, FLAC, OGG…</p>
      <button
        type="button"
        className="button button-primary"
        onClick={(event) => {
          event.stopPropagation();
          openPicker();
        }}
      >
        <FolderOpen size={18} aria-hidden="true" />
        <span>Choisir un fichier</span>
      </button>
      <p className="dropzone-hint">
        Glissez-déposez vos fichiers ou parcourez votre appareil.
        <br />
        Vous devez détenir les droits sur le média importé.
      </p>
    </div>
  );
}

