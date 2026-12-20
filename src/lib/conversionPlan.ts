import { sanitizeTitle } from "./fileNames";

export const ALLOWED_BITRATES = [128, 192, 256, 320] as const;
export type Bitrate = (typeof ALLOWED_BITRATES)[number];
export const DEFAULT_BITRATE: Bitrate = 192;

export function isAllowedBitrate(value: number): value is Bitrate {
  return (ALLOWED_BITRATES as readonly number[]).includes(value);
}

/** Construit les arguments FFmpeg sans passer par un shell. */
export function buildFfmpegArgs(
  inputPath: string,
  outputPath: string,
  bitrateKbps: Bitrate,
  title: string,
): string[] {
  if (!isAllowedBitrate(bitrateKbps)) {
    throw new Error(`Débit MP3 non pris en charge : ${String(bitrateKbps)}`);
  }
  const safeTitle = sanitizeTitle(title);
  return [
    "-hide_banner",
    "-nostdin",
    "-y",
    "-i", inputPath,
    "-map", "0:a:0",
    "-map_metadata", "0",
    "-vn",
    "-sn",
    "-dn",
    "-c:a", "libmp3lame",
    "-b:a", `${bitrateKbps}k`,
    "-ar", "44100",
    "-ac", "2",
    "-id3v2_version", "3",
    "-metadata", `title=${safeTitle}`,
    "-f", "mp3",
    outputPath,
  ];
}

