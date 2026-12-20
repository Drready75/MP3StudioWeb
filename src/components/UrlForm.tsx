import { useMemo, useState, type FormEvent } from "react";
import { Download, Link2, LoaderCircle } from "lucide-react";
import { validateMediaUrl } from "../lib/mediaUrl";

interface UrlFormProps {
  onSubmit: (url: string) => Promise<boolean>;
  isFetching: boolean;
  progress: number | null;
}

const DEFAULT_HELPER =
  "Lien direct vers un fichier autorisé. Le serveur doit autoriser l'accès depuis le navigateur (CORS).";

export function UrlForm({ onSubmit, isFetching, progress }: UrlFormProps) {
  const [url, setUrl] = useState("");
  const verdict = useMemo(() => (url.trim() ? validateMediaUrl(url) : null), [url]);
  const rejected = verdict && !verdict.ok ? verdict : null;
  const showError = Boolean(rejected && url.trim().length >= 8);
  const canSubmit = Boolean(verdict?.ok) && !isFetching;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isFetching) return;
    if (!verdict?.ok) {
      await onSubmit(url);
      return;
    }
    const accepted = await onSubmit(url);
    if (accepted) setUrl("");
  };

  const progressLabel =
    isFetching && progress !== null ? `${Math.round(Math.min(1, progress) * 100)} %` : null;

  return (
    <form className="url-form" onSubmit={(event) => void handleSubmit(event)} noValidate>
      <label className="field-label" htmlFor="media-url">
        URL HTTPS du média
      </label>
      <div className={`url-input-wrap${showError ? " has-error" : ""}`}>
        <Link2 className="url-input-icon" size={19} aria-hidden="true" />
        <input
          id="media-url"
          name="media-url"
          type="text"
          inputMode="url"
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          placeholder="https://exemple.fr/mon-audio.mp3"
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          aria-invalid={showError}
          aria-describedby="media-url-hint"
        />
      </div>
      <p
        id="media-url-hint"
        className={`field-hint url-hint${showError ? " is-error" : ""}`}
        aria-live="polite"
      >
        {showError && rejected ? rejected.message : DEFAULT_HELPER}
      </p>
      <button
        type="submit"
        className="button button-primary button-wide"
        disabled={!canSubmit}
        data-testid="url-submit"
      >
        {isFetching ? (
          <LoaderCircle className="spin" size={19} aria-hidden="true" />
        ) : (
          <Download size={19} aria-hidden="true" />
        )}
        <span>{isFetching ? "Téléchargement…" : "Télécharger et convertir"}</span>
        {progressLabel && <span className="button-progress">{progressLabel}</span>}
      </button>
    </form>
  );
}

