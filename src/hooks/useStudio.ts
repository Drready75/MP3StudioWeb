import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { shareAudioBlob, supportsFileShare, triggerDownload } from "../lib/audioActions";
import {
  DEFAULT_BITRATE,
  isAllowedBitrate,
  type Bitrate,
} from "../lib/conversionPlan";
import { ConversionCancelledError, ConversionError, FfmpegService } from "../lib/ffmpegService";
import { buildOutputFileName, isSupportedMediaFile, titleFromFileName } from "../lib/fileNames";
import { fetchMediaFromUrl } from "../lib/fetchMedia";
import {
  clearLibraryInDb,
  deleteLibraryItemFromDb,
  listLibraryItems,
  putLibraryItem,
} from "../lib/libraryDb";
import { validateMediaUrl } from "../lib/mediaUrl";
import type {
  ActivityItem,
  JobStatus,
  LibraryItem,
  Notice,
  NoticeTone,
  QueueJob,
  SourceKind,
} from "../types";

const BITRATE_STORAGE_KEY = "mp3studio-bitrate";
const NOTICE_DURATION_MS = 6500;

let jobSequence = 0;

function nextJobId(): string {
  jobSequence += 1;
  return `${Date.now().toString(36)}-${jobSequence.toString(36)}`;
}

function readInitialBitrate(): Bitrate {
  try {
    const raw = window.localStorage.getItem(BITRATE_STORAGE_KEY);
    const value = raw ? Number(raw) : Number.NaN;
    if (isAllowedBitrate(value)) return value;
  } catch {
    // Valeur par défaut ci-dessous.
  }
  return DEFAULT_BITRATE;
}

const STATUS_ORDER: Record<JobStatus, number> = {
  running: 0,
  queued: 1,
  error: 2,
  cancelled: 3,
  done: 4,
};

export interface StudioController {
  bitrate: Bitrate;
  setBitrate: (value: Bitrate) => void;
  activities: ActivityItem[];
  addFiles: (files: File[], kind?: SourceKind) => number;
  queueUrl: (rawUrl: string) => Promise<boolean>;
  cancelJob: (id: string) => void;
  removeJob: (id: string) => void;
  downloadItem: (id: string) => void;
  shareItem: (id: string) => Promise<void>;
  deleteLibraryItem: (id: string) => Promise<void>;
  clearLibrary: () => Promise<void>;
  isFetchingUrl: boolean;
  urlFetchProgress: number | null;
  notice: Notice | null;
  dismissNotice: () => void;
  notify: (message: string, tone?: NoticeTone) => void;
  canShare: boolean;
}

export function useStudio(): StudioController {
  const [bitrate, setBitrateState] = useState<Bitrate>(readInitialBitrate);
  const bitrateRef = useRef<Bitrate>(bitrate);
  const [jobs, setJobs] = useState<QueueJob[]>([]);
  const [library, setLibrary] = useState<LibraryItem[]>([]);
  const libraryRef = useRef<LibraryItem[]>([]);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [isFetchingUrl, setIsFetchingUrl] = useState(false);
  const [urlFetchProgress, setUrlFetchProgress] = useState<number | null>(null);
  const isFetchingUrlRef = useRef(false);
  const urlAbortRef = useRef<AbortController | null>(null);
  const [canShare, setCanShare] = useState(false);

  const pendingRef = useRef<QueueJob[]>([]);
  const runningRef = useRef(false);
  const controllersRef = useRef(new Map<string, AbortController>());
  const ffmpegRef = useRef<FfmpegService | null>(null);
  const noticeCounterRef = useRef(0);

  const notify = useCallback((message: string, tone: NoticeTone = "info") => {
    noticeCounterRef.current += 1;
    setNotice({ id: Date.now() + noticeCounterRef.current, tone, message });
  }, []);

  const dismissNotice = useCallback(() => setNotice(null), []);

  const commitLibrary = useCallback((items: LibraryItem[]) => {
    libraryRef.current = items;
    setLibrary(items);
  }, []);

  const updateJob = useCallback(
    (id: string, updater: (job: QueueJob) => QueueJob) => {
      setJobs((previous) => previous.map((job) => (job.id === id ? updater(job) : job)));
    },
    [],
  );

  const getService = useCallback(() => {
    if (!ffmpegRef.current) ffmpegRef.current = new FfmpegService();
    return ffmpegRef.current;
  }, []);

  const pump = useCallback(async () => {
    if (runningRef.current) return;
    runningRef.current = true;
    try {
      while (pendingRef.current.length > 0) {
        const job = pendingRef.current.shift();
        if (!job) break;
        const controller = new AbortController();
        controllersRef.current.set(job.id, controller);
        updateJob(job.id, (current) => ({
          ...current,
          status: "running",
          phase: "loading-engine",
          progress: null,
          error: undefined,
        }));

        try {
          const blob = await getService().convert({
            file: job.file,
            title: job.title,
            bitrateKbps: job.bitrateKbps as Bitrate,
            signal: controller.signal,
            onPhase: (phase) =>
              updateJob(job.id, (current) =>
                current.status === "running" ? { ...current, phase } : current,
              ),
            onProgress: (progress) =>
              updateJob(job.id, (current) =>
                current.status === "running" ? { ...current, progress } : current,
              ),
          });
          if (controller.signal.aborted) throw new ConversionCancelledError();

          updateJob(job.id, (current) => ({ ...current, phase: "saving", progress: 1 }));
          const item: LibraryItem = {
            id: job.id,
            title: job.title,
            sourceKind: job.sourceKind,
            fileName: buildOutputFileName(job.title),
            bitrateKbps: job.bitrateKbps,
            size: blob.size,
            createdAt: Date.now(),
            blob,
          };
          try {
            await putLibraryItem(item);
          } catch (error) {
            console.warn("Historique IndexedDB indisponible :", error);
            notify(
              "MP3 prêt, mais l'historique local n'a pas pu être enregistré (stockage indisponible).",
              "error",
            );
          }
          if (controller.signal.aborted) {
            try {
              await deleteLibraryItemFromDb(item.id);
            } catch {
              // Suppression best-effort si l'utilisateur annule pendant l'écriture.
            }
            throw new ConversionCancelledError();
          }
          commitLibrary([item, ...libraryRef.current.filter((existing) => existing.id !== item.id)]);
          setJobs((previous) => previous.filter((existing) => existing.id !== job.id));
        } catch (error) {
          if (controller.signal.aborted || error instanceof ConversionCancelledError) {
            updateJob(job.id, (current) => ({
              ...current,
              status: "cancelled",
              phase: undefined,
              progress: null,
              error: undefined,
            }));
          } else {
            const message =
              error instanceof ConversionError
                ? error.message
                : error instanceof Error
                  ? error.message
                  : "La conversion a échoué.";
            updateJob(job.id, (current) => ({
              ...current,
              status: "error",
              phase: undefined,
              progress: null,
              error: message,
            }));
            notify(message, "error");
          }
        } finally {
          controllersRef.current.delete(job.id);
        }
      }
    } finally {
      runningRef.current = false;
    }
  }, [commitLibrary, getService, notify, updateJob]);

  const addFiles = useCallback(
    (files: File[], kind: SourceKind = "file"): number => {
      const accepted: QueueJob[] = [];
      for (const file of files) {
        if (kind === "file" && !isSupportedMediaFile(file)) {
          notify(`« ${file.name} » n'est pas un format audio ou vidéo reconnu.`, "error");
          continue;
        }
        if (file.size === 0) {
          notify(`« ${file.name} » est vide.`, "error");
          continue;
        }
        accepted.push({
          id: nextJobId(),
          title: titleFromFileName(file.name),
          sourceKind: kind,
          fileName: file.name,
          bitrateKbps: bitrateRef.current,
          status: "queued",
          progress: null,
          createdAt: Date.now(),
          file,
        });
      }
      if (accepted.length === 0) return 0;
      pendingRef.current.push(...accepted);
      setJobs((previous) => [...previous, ...accepted]);
      void pump();
      return accepted.length;
    },
    [notify, pump],
  );

  const queueUrl = useCallback(
    async (rawUrl: string): Promise<boolean> => {
      if (isFetchingUrlRef.current) {
        notify("Un téléchargement de lien est déjà en cours.", "info");
        return false;
      }
      const verdict = validateMediaUrl(rawUrl);
      if (!verdict.ok) {
        notify(verdict.message, "error");
        return false;
      }
      const controller = new AbortController();
      urlAbortRef.current = controller;
      isFetchingUrlRef.current = true;
      setIsFetchingUrl(true);
      setUrlFetchProgress(null);
      try {
        const file = await fetchMediaFromUrl(verdict.normalized, {
          signal: controller.signal,
          onProgress: (progress) => setUrlFetchProgress(progress),
        });
        addFiles([file], "url");
        return true;
      } catch (error) {
        if (controller.signal.aborted) return false;
        notify(
          error instanceof Error ? error.message : "Téléchargement du lien impossible.",
          "error",
        );
        return false;
      } finally {
        if (urlAbortRef.current === controller) urlAbortRef.current = null;
        isFetchingUrlRef.current = false;
        setIsFetchingUrl(false);
        setUrlFetchProgress(null);
      }
    },
    [addFiles, notify],
  );

  const cancelJob = useCallback(
    (id: string) => {
      const pendingIndex = pendingRef.current.findIndex((job) => job.id === id);
      if (pendingIndex >= 0) {
        pendingRef.current.splice(pendingIndex, 1);
        setJobs((previous) => previous.filter((job) => job.id !== id));
        return;
      }
      const controller = controllersRef.current.get(id);
      if (controller) {
        controller.abort();
        return;
      }
      updateJob(id, (job) => ({
        ...job,
        status: "cancelled",
        phase: undefined,
        progress: null,
      }));
    },
    [updateJob],
  );

  const removeJob = useCallback((id: string) => {
    if (controllersRef.current.has(id)) return;
    pendingRef.current = pendingRef.current.filter((job) => job.id !== id);
    setJobs((previous) => previous.filter((job) => job.id !== id));
  }, []);

  const downloadItem = useCallback((id: string) => {
    const item = libraryRef.current.find((entry) => entry.id === id);
    if (item) triggerDownload(item.blob, item.fileName);
  }, []);

  const shareItem = useCallback(
    async (id: string) => {
      const item = libraryRef.current.find((entry) => entry.id === id);
      if (!item) return;
      const outcome = await shareAudioBlob(item.blob, item.fileName, item.title);
      if (outcome === "unsupported") {
        notify(
          "Le partage de fichiers n'est pas disponible dans ce navigateur. Utilisez Télécharger.",
          "info",
        );
      } else if (outcome === "failed") {
        notify("Le partage a échoué. Utilisez Télécharger.", "error");
      }
    },
    [notify],
  );

  const deleteLibraryItem = useCallback(
    async (id: string) => {
      try {
        await deleteLibraryItemFromDb(id);
      } catch (error) {
        console.warn("Suppression IndexedDB impossible :", error);
        notify("Impossible de supprimer ce MP3 du stockage local.", "error");
      }
      commitLibrary(libraryRef.current.filter((item) => item.id !== id));
    },
    [commitLibrary, notify],
  );

  const clearLibrary = useCallback(async () => {
    try {
      await clearLibraryInDb();
    } catch (error) {
      console.warn("Purge IndexedDB impossible :", error);
      notify("Impossible d'effacer l'historique du stockage local.", "error");
    }
    commitLibrary([]);
  }, [commitLibrary, notify]);

  const setBitrate = useCallback((value: Bitrate) => {
    if (!isAllowedBitrate(value)) return;
    bitrateRef.current = value;
    setBitrateState(value);
    try {
      window.localStorage.setItem(BITRATE_STORAGE_KEY, String(value));
    } catch {
      // Le choix reste appliqué pour la session en cours.
    }
  }, []);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const items = await listLibraryItems();
        if (active) commitLibrary(items);
      } catch (error) {
        console.warn("Lecture IndexedDB impossible :", error);
        if (active) {
          notify(
            "Impossible de lire l'historique local. Les fichiers terminés resteront disponibles dans cet onglet.",
            "error",
          );
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [commitLibrary, notify]);

  useEffect(() => {
    setCanShare(supportsFileShare());
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => {
      setNotice((current) => (current?.id === notice.id ? null : current));
    }, NOTICE_DURATION_MS);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  useEffect(
    () => () => {
      pendingRef.current = [];
      urlAbortRef.current?.abort();
      controllersRef.current.forEach((controller) => controller.abort());
      ffmpegRef.current?.dispose();
      ffmpegRef.current = null;
    },
    [],
  );

  const activities = useMemo<ActivityItem[]>(() => {
    const jobItems: ActivityItem[] = jobs.map((job) => ({
      id: job.id,
      title: job.title,
      sourceKind: job.sourceKind,
      fileName: job.fileName,
      bitrateKbps: job.bitrateKbps,
      status: job.status,
      phase: job.phase,
      progress: job.progress,
      error: job.error,
      createdAt: job.createdAt,
    }));
    const libraryItems: ActivityItem[] = library.map((item) => ({
      ...item,
      status: "done",
    }));
    return [...jobItems, ...libraryItems].sort(
      (a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || b.createdAt - a.createdAt,
    );
  }, [jobs, library]);

  return {
    bitrate,
    setBitrate,
    activities,
    addFiles,
    queueUrl,
    cancelJob,
    removeJob,
    downloadItem,
    shareItem,
    deleteLibraryItem,
    clearLibrary,
    isFetchingUrl,
    urlFetchProgress,
    notice,
    dismissNotice,
    notify,
    canShare,
  };
}

