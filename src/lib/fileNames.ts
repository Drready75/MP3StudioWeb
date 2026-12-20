const FORBIDDEN_CHARACTERS = /[\\/:*?"<>|\u0000-\u001f\u007f]/g;
const REPEATED_WHITESPACE = /\s+/g;
const MAX_TITLE_LENGTH = 100;

export const MEDIA_EXTENSIONS = [
  "mp3", "m4a", "m4b", "mp4", "m4v", "mov", "3gp", "3g2", "mkv", "webm",
  "avi", "flv", "ts", "mts", "m2ts", "wav", "flac", "ogg", "oga", "opus",
  "aac", "amr", "aiff", "aif", "wma",
] as const;

const KNOWN_EXTENSIONS = new Set<string>(MEDIA_EXTENSIONS);

export function sanitizeTitle(raw: string): string {
  const cleaned = raw
    .replace(FORBIDDEN_CHARACTERS, " ")
    .replace(REPEATED_WHITESPACE, " ")
    .trim()
    .replace(/^[.\s]+|[.\s]+$/g, "")
    .slice(0, MAX_TITLE_LENGTH)
    .trim()
    .replace(/^[.\s]+|[.\s]+$/g, "");
  return cleaned || "Audio";
}

export function titleFromFileName(fileName: string): string {
  const trimmed = fileName.trim();
  const dot = trimmed.lastIndexOf(".");
  if (dot >= 0) {
    const extension = trimmed.slice(dot + 1).toLowerCase();
    if (KNOWN_EXTENSIONS.has(extension)) {
      return sanitizeTitle(trimmed.slice(0, dot));
    }
  }
  return sanitizeTitle(trimmed);
}

export function buildOutputFileName(title: string): string {
  return `${sanitizeTitle(title)}.mp3`;
}

export function isSupportedMediaFile(file: Pick<File, "name" | "type">): boolean {
  const mime = (file.type || "").toLowerCase();
  if (mime.startsWith("audio/") || mime.startsWith("video/")) return true;
  if (mime === "application/ogg" || mime === "application/x-matroska") return true;
  const dot = file.name.lastIndexOf(".");
  if (dot <= 0) return false;
  return KNOWN_EXTENSIONS.has(file.name.slice(dot + 1).toLowerCase());
}
