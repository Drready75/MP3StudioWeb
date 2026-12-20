import { LockKeyhole } from "lucide-react";

export function PrivacyFooter() {
  return (
    <footer className="privacy-footer">
      <div className="privacy-line">
        <LockKeyhole size={15} aria-hidden="true" />
        <p>Vos fichiers restent dans votre navigateur. Aucun envoi, aucun compte, aucune télémétrie.</p>
      </div>
      <p className="footer-version">
        MP3 Studio Web · v{__APP_VERSION__} · PWA locale ·{" "}
        <a
          href={`${import.meta.env.BASE_URL}notices/THIRD_PARTY_NOTICES.md`}
          target="_blank"
          rel="noreferrer"
        >
          Licences
        </a>
      </p>
    </footer>
  );
}
