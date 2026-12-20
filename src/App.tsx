import { ActivityPanel } from "./components/ActivityPanel";
import { BrandHeader } from "./components/BrandHeader";
import { HeroCard } from "./components/HeroCard";
import { PrivacyFooter } from "./components/PrivacyFooter";
import { ScopeNotice } from "./components/ScopeNotice";
import { SourceCard } from "./components/SourceCard";
import { Toast } from "./components/Toast";
import { useInstallPrompt } from "./hooks/useInstallPrompt";
import { useStudio } from "./hooks/useStudio";
import { useTheme } from "./hooks/useTheme";

export default function App() {
  const studio = useStudio();
  const { theme, toggleTheme } = useTheme();
  const { canInstall, install } = useInstallPrompt();

  return (
    <div className="app">
      <div className="ambient ambient-one" aria-hidden="true" />
      <div className="ambient ambient-two" aria-hidden="true" />

      <div className="shell">
        <BrandHeader
          theme={theme}
          onToggleTheme={toggleTheme}
          canInstall={canInstall}
          onInstall={install}
        />

        <main className="workspace">
          <div className="primary-column">
            <HeroCard />
            <SourceCard
              bitrate={studio.bitrate}
              onBitrateChange={studio.setBitrate}
              onAddFiles={studio.addFiles}
              onQueueUrl={studio.queueUrl}
              isFetchingUrl={studio.isFetchingUrl}
              urlFetchProgress={studio.urlFetchProgress}
            />
            <ScopeNotice />
          </div>

          <div className="secondary-column">
            <ActivityPanel
              activities={studio.activities}
              canShare={studio.canShare}
              onCancel={studio.cancelJob}
              onRemove={studio.removeJob}
              onDownload={studio.downloadItem}
              onShare={(id) => void studio.shareItem(id)}
              onDelete={(id) => void studio.deleteLibraryItem(id)}
              onClear={() => void studio.clearLibrary()}
            />
            <PrivacyFooter />
          </div>
        </main>
      </div>

      <Toast key={studio.notice?.id ?? "none"} notice={studio.notice} onDismiss={studio.dismissNotice} />
    </div>
  );
}

