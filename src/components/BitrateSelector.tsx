import { ALLOWED_BITRATES, type Bitrate } from "../lib/conversionPlan";

interface BitrateSelectorProps {
  bitrate: Bitrate;
  onChange: (value: Bitrate) => void;
}

const BITRATE_HINTS: Record<Bitrate, string> = {
  128: "Fichier léger",
  192: "Bon compromis",
  256: "Haute qualité",
  320: "Qualité maximale",
};

export function BitrateSelector({ bitrate, onChange }: BitrateSelectorProps) {
  return (
    <div className="bitrate-block">
      <div className="bitrate-head">
        <div>
          <h3 className="bitrate-title">Débit MP3</h3>
          <p className="field-hint">Pour les prochaines conversions</p>
        </div>
        <span className="bitrate-current">{bitrate} kb/s</span>
      </div>
      <div className="bitrate-row" role="group" aria-label="Débit MP3">
        {ALLOWED_BITRATES.map((option) => {
          const selected = option === bitrate;
          return (
            <button
              key={option}
              type="button"
              className={`bitrate-option${selected ? " is-selected" : ""}`}
              aria-pressed={selected}
              title={BITRATE_HINTS[option]}
              onClick={() => onChange(option)}
            >
              <span className="bitrate-number">{option}</span>
              <span className="bitrate-unit">kb/s</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

