import { ShieldCheck } from "lucide-react";

export function ScopeNotice() {
  return (
    <aside className="scope-card" aria-label="Périmètre de l'application">
      <div className="scope-icon" aria-hidden="true">
        <ShieldCheck size={21} />
      </div>
      <div>
        <h2>Périmètre volontairement limité</h2>
        <p>
          Pas de contournement DRM ni d'extraction YouTube, Spotify ou SoundCloud. Pour ces
          services, importez uniquement un fichier téléchargé avec l'accord de l'auteur ou que
          vous possédez.
        </p>
      </div>
    </aside>
  );
}

