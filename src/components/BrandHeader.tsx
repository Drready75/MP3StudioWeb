import { AudioLines, Download, Moon, ShieldCheck, Sun } from "lucide-react";
import type { Theme } from "../hooks/useTheme";

interface BrandHeaderProps {
  theme: Theme;
  onToggleTheme: () => void;
  canInstall: boolean;
  onInstall: () => void | Promise<void>;
}

export function BrandHeader({
  theme,
  onToggleTheme,
  canInstall,
  onInstall,
}: BrandHeaderProps) {
  return (
    <header className="brand-header">
      <div className="brand">
        <span className="brand-mark" aria-hidden="true">
          <AudioLines size={25} strokeWidth={2.4} />
        </span>
        <span className="brand-copy">
          <span className="brand-name">MP3 Studio</span>
          <span className="brand-tag">CONVERTISSEUR AUDIO LOCAL</span>
        </span>
      </div>

      <div className="header-actions">
        <span className="local-pill">
          <ShieldCheck size={15} aria-hidden="true" />
          <span>100 % local</span>
        </span>
        <button
          type="button"
          className="icon-button"
          onClick={onToggleTheme}
          aria-label={theme === "dark" ? "Passer au thème clair" : "Passer au thème sombre"}
          title={theme === "dark" ? "Thème clair" : "Thème sombre"}
        >
          {theme === "dark" ? <Sun size={19} aria-hidden="true" /> : <Moon size={19} aria-hidden="true" />}
        </button>
        {canInstall && (
          <button type="button" className="button button-install" onClick={() => void onInstall()}>
            <Download size={17} aria-hidden="true" />
            <span>Installer l'app</span>
          </button>
        )}
      </div>
    </header>
  );
}

