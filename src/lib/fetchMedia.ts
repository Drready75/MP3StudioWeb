import { validateMediaUrl } from "./mediaUrl";

export class MediaFetchError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "MediaFetchError";
  }
}

export const MAX_URL_BYTES = 512 * 1024 * 1024;

export const CORS_MESSAGE =
  "Impossible de récupérer ce fichier depuis le navigateur (CORS ou réseau). " +
  "Téléchargez-le depuis sa source, puis importez-le comme fichier local.";

const ACCEPTED_NON_AUDIO_TYPES = new Set([
  "application/octet-stream",
  "binary/octet-stream",
  "application/ogg",
  "application/x-ogg",
  "application/mp3",
  "application/x-matroska",
]);

const MIME_EXTENSIONS: Record<string, string> = {
  "audio/mpeg": "mp3",
  "audio/mp3": "mp3",
  "audio/mp4": "m4a",
  "audio/wav": "wav",
  "audio/x-wav": "wav",
  "audio/flac": "flac",
  "audio/ogg": "ogg",
  "audio/webm": "webm",
  "audio/aac": "aac",
  "video/mp4": "mp4",
  "video/webm": "webm",
  "video/x-matroska": "mkv",
  "video/quicktime": "mov",
  "video/x-msvideo": "avi",
};

const UTF8_FILENAME_STAR = /filename\*=([^']*)'[^']*'([^;]+)/i;
const QUOTED_FILENAME = /filename\s*=\s*"([^"]+)"/i;
const PLAIN_FILENAME = /filename\s*=\s*([^;]+)/i;

export interface FetchMediaOptions {
  signal?: AbortSignal;
  onProgress?: (ratio: number | null) => void;
}

function cleanFileName(raw: string): string {
  const withoutPath = raw.split(/[\\/]/).pop() ?? "";
  const cleaned = withoutPath
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 160);
  return cleaned || "media";
}

function parseContentDisposition(header: string | null): string | null {
  if (!header) return null;
  const starMatch = UTF8_FILENAME_STAR.exec(header);
  if (starMatch) {
    const encoded = starMatch[2].trim().replace(/^"|"$/g, "");
    try {
      return cleanFileName(decodeURIComponent(encoded.replace(/\+/g, "%2B")));
    } catch {
      // On essaie le nom simple ci-dessous.
    }
  }
  const quoted = QUOTED_FILENAME.exec(header)?.[1];
  const plain = PLAIN_FILENAME.exec(header)?.[1]?.trim().replace(/^"|"$/g, "");
  const value = quoted ?? plain;
  return value ? cleanFileName(value) : null;
}

function fileNameFromUrl(url: string, contentType: string): string {
  let segment: string;
  try {
    segment = new URL(url).pathname.split("/").filter(Boolean).pop() ?? "";
    segment = decodeURIComponent(segment);
  } catch {
    segment = "";
  }
  let name = cleanFileName(segment || "media");
  const extension = MIME_EXTENSIONS[contentType];
  if (extension && !/\.[a-z0-9]{1,5}$/i.test(name)) name = `${name}.${extension}`;
  return name;
}

export function isAcceptedMediaContentType(contentType: string): boolean {
  return (
    contentType.startsWith("audio/") ||
    contentType.startsWith("video/") ||
    ACCEPTED_NON_AUDIO_TYPES.has(contentType)
  );
}

function httpErrorMessage(status: number): string {
  if (status === 401 || status === 403) {
    return `Accès refusé (HTTP ${status}). Ce média n'est peut-être pas public ou nécessite une autorisation.`;
  }
  if (status === 404 || status === 410) return `Média introuvable (HTTP ${status}).`;
  if (status === 429) return "Le serveur limite les requêtes (HTTP 429). Réessayez plus tard.";
  if (status >= 500) return `Le serveur distant est indisponible (HTTP ${status}).`;
  return `Le serveur a refusé la requête (HTTP ${status}).`;
}

function tooLargeMessage(): string {
  return `Le fichier dépasse la limite de ${MAX_URL_BYTES / (1024 * 1024)} Mo pour un lien direct.`;
}

/**
 * Récupère un fichier via fetch(), dans les limites du navigateur et de CORS.
 * Aucun proxy n'est utilisé : un serveur sans en-tête CORS échoue proprement.
 */
export async function fetchMediaFromUrl(
  rawUrl: string,
  options: FetchMediaOptions = {},
): Promise<File> {
  const verdict = validateMediaUrl(rawUrl);
  if (!verdict.ok) throw new MediaFetchError(verdict.message);
  const { signal } = options;

  let response: Response;
  try {
    response = await fetch(verdict.normalized, {
      method: "GET",
      signal,
      redirect: "follow",
      credentials: "omit",
      cache: "no-store",
      referrerPolicy: "no-referrer",
      headers: {
        Accept: "audio/*, video/*, application/ogg;q=0.9, application/octet-stream;q=0.8, */*;q=0.1",
      },
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new MediaFetchError(CORS_MESSAGE, { cause: error });
  }

  const finalUrl = response.url || verdict.normalized;
  const finalVerdict = validateMediaUrl(finalUrl);
  if (!finalVerdict.ok) {
    throw new MediaFetchError(`La redirection aboutit à une adresse refusée. ${finalVerdict.message}`);
  }
  if (!response.ok) throw new MediaFetchError(httpErrorMessage(response.status));

  const contentType = (response.headers.get("content-type") ?? "")
    .split(";")[0]
    .trim()
    .toLowerCase();
  if (contentType && !isAcceptedMediaContentType(contentType)) {
    throw new MediaFetchError(
      `Ce lien renvoie « ${contentType} », pas un fichier audio ou vidéo direct.`,
    );
  }
  const blobType = contentType || "application/octet-stream";

  const announcedLength = Number(response.headers.get("content-length"));
  const totalBytes = Number.isFinite(announcedLength) && announcedLength > 0
    ? announcedLength
    : null;
  if (totalBytes !== null && totalBytes > MAX_URL_BYTES) throw new MediaFetchError(tooLargeMessage());

  const headerName = parseContentDisposition(response.headers.get("content-disposition"));
  const fileName = headerName ?? fileNameFromUrl(finalUrl, blobType);

  let blob: Blob;
  if (response.body) {
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let received = 0;
    try {
      while (true) {
        if (signal?.aborted) throw new DOMException("Téléchargement annulé", "AbortError");
        const { done, value } = await reader.read();
        if (done) break;
        if (!value) continue;
        received += value.byteLength;
        if (received > MAX_URL_BYTES) {
          await reader.cancel().catch(() => undefined);
          throw new MediaFetchError(tooLargeMessage());
        }
        chunks.push(value);
        options.onProgress?.(totalBytes !== null ? Math.min(received / totalBytes, 0.99) : null);
      }
    } finally {
      reader.releaseLock();
    }
    if (received === 0) throw new MediaFetchError("Le fichier téléchargé est vide.");
    blob = new Blob(chunks.map((chunk) => chunk.slice()), { type: blobType });
  } else {
    const buffer = await response.arrayBuffer();
    if (buffer.byteLength > MAX_URL_BYTES) throw new MediaFetchError(tooLargeMessage());
    if (buffer.byteLength === 0) throw new MediaFetchError("Le fichier téléchargé est vide.");
    blob = new Blob([buffer], { type: blobType });
  }

  options.onProgress?.(1);
  return new File([blob], fileName, { type: blobType });
}

