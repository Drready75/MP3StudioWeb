import { FFmpeg } from "@ffmpeg/ffmpeg";
import { buildFfmpegArgs, type Bitrate } from "./conversionPlan";
import type { JobPhase } from "../types";

export class ConversionCancelledError extends Error {
  constructor() {
    super("Conversion annulée.");
    this.name = "ConversionCancelledError";
  }
}

export class ConversionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ConversionError";
  }
}

export interface ConvertOptions {
  file: File;
  title: string;
  bitrateKbps: Bitrate;
  signal: AbortSignal;
  onPhase?: (phase: JobPhase) => void;
  onProgress?: (ratio: number | null) => void;
}

let runCounter = 0;

function engineAssetUrl(fileName: string): string {
  const base = new URL(import.meta.env.BASE_URL, window.location.href);
  return new URL(`ffmpeg/${fileName}`, base).href;
}

/**
 * Un seul worker FFmpeg est chargé à la fois. L'annulation d'AbortSignal
 * rejette l'appel en cours ; comme le worker continue sinon son exécution,
 * on le termine aussi et on recrée une instance au besoin.
 */
export class FfmpegService {
  private instance: FFmpeg | null = null;
  private loading: Promise<FFmpeg> | null = null;
  private progressListener: ((ratio: number | null) => void) | null = null;
  private logTail: string[] = [];

  private createInstance(): FFmpeg {
    const ffmpeg = new FFmpeg();
    ffmpeg.on("progress", ({ progress }) => {
      const value = Number.isFinite(progress) ? Math.min(1, Math.max(0, progress)) : null;
      this.progressListener?.(value);
    });
    ffmpeg.on("log", ({ message }) => {
      this.logTail.push(message);
      if (this.logTail.length > 24) this.logTail.shift();
    });
    return ffmpeg;
  }

  private ensureInstance(signal: AbortSignal): Promise<FFmpeg> {
    if (this.instance?.loaded) return Promise.resolve(this.instance);
    if (this.loading) return this.loading;

    const instance = this.createInstance();
    const loading = (async () => {
      try {
        onPhaseLog(`Chargement de ${engineAssetUrl("ffmpeg-core.js")}`);
        await instance.load(
          {
            coreURL: engineAssetUrl("ffmpeg-core.js"),
            wasmURL: engineAssetUrl("ffmpeg-core.wasm"),
          },
          { signal },
        );
        if (signal.aborted) throw new DOMException("Chargement annulé", "AbortError");
        this.instance = instance;
        return instance;
      } catch (error) {
        try {
          instance.terminate();
        } catch {
          // Worker déjà arrêté.
        }
        throw error;
      }
    })();
    this.loading = loading;
    void loading.catch(() => {
      if (this.loading === loading) this.loading = null;
    });
    return loading;
  }

  private hardReset(): void {
    const instance = this.instance;
    this.instance = null;
    this.loading = null;
    this.progressListener = null;
    this.logTail = [];
    if (instance) {
      try {
        instance.terminate();
      } catch {
        // Worker déjà arrêté.
      }
    }
  }

  dispose(): void {
    this.hardReset();
  }

  async convert(options: ConvertOptions): Promise<Blob> {
    const { file, title, bitrateKbps, signal, onPhase, onProgress } = options;
    if (signal.aborted) throw new ConversionCancelledError();

    const abortListener = () => this.hardReset();
    signal.addEventListener("abort", abortListener, { once: true });

    runCounter += 1;
    const inputName = `input-${runCounter}.bin`;
    const outputName = `output-${runCounter}.mp3`;
    let instance: FFmpeg | null = null;

    this.logTail = [];
    this.progressListener = (ratio) => {
      if (!signal.aborted) onProgress?.(ratio);
    };

    try {
      onPhase?.("loading-engine");
      onProgress?.(null);
      instance = await this.ensureInstance(signal);
      if (signal.aborted) throw new ConversionCancelledError();

      onPhase?.("writing");
      const source = new Uint8Array(await file.arrayBuffer());
      await instance.writeFile(inputName, source, { signal });
      if (signal.aborted) throw new ConversionCancelledError();

      onPhase?.("converting");
      onProgress?.(0);
      const code = await instance.exec(
        buildFfmpegArgs(inputName, outputName, bitrateKbps, title),
        undefined,
        { signal },
      );
      if (signal.aborted) throw new ConversionCancelledError();
      if (code !== 0) {
        console.warn("FFmpeg a échoué :", this.logTail.slice(-8).join("\n"));
        throw new ConversionError(
          "La conversion MP3 a échoué. Le média est peut-être corrompu, protégé " +
          "ou sans piste audio compatible.",
        );
      }

      onPhase?.("reading");
      const output = await instance.readFile(outputName, undefined, { signal });
      if (signal.aborted) throw new ConversionCancelledError();
      if (typeof output === "string") {
        throw new ConversionError("La sortie MP3 est illisible.");
      }
      if (output.byteLength === 0) throw new ConversionError("Le fichier MP3 produit est vide.");

      const copy = new Uint8Array(output.byteLength);
      copy.set(output);
      const blob = new Blob([copy.buffer], { type: "audio/mpeg" });
      onProgress?.(1);
      return blob;
    } catch (error) {
      if (
        signal.aborted ||
        error instanceof ConversionCancelledError ||
        (error instanceof Error && /aborted|terminated/i.test(error.message))
      ) {
        if (signal.aborted) this.hardReset();
        throw new ConversionCancelledError();
      }
      if (error instanceof ConversionError) throw error;
      console.warn("Erreur du moteur audio :", error);
      const message = error instanceof Error ? error.message : "";
      if (/load|fetch|import|network|module/i.test(message)) {
        throw new ConversionError(
          "Impossible de charger le moteur audio (FFmpeg.wasm). Vérifiez la connexion puis réessayez.",
        );
      }
      throw new ConversionError(
        "La conversion MP3 a échoué. Le média est peut-être corrompu, protégé " +
        "ou sans piste audio compatible.",
      );
    } finally {
      signal.removeEventListener("abort", abortListener);
      this.progressListener = null;
      if (!signal.aborted && instance?.loaded) {
        try {
          await instance.deleteFile(inputName);
        } catch {
          // Nettoyage mémoire best-effort.
        }
        try {
          await instance.deleteFile(outputName);
        } catch {
          // Nettoyage mémoire best-effort.
        }
      }
    }
  }
}

function onPhaseLog(message: string): void {
  if (import.meta.env.DEV) console.debug(`[MP3 Studio] ${message}`);
}
