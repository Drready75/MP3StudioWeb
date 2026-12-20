import { titleFromFileName } from "./fileNames";

export type UrlVerdict =
  | { ok: true; normalized: string }
  | { ok: false; message: string };

const MAX_URL_LENGTH = 2048;

export const YOUTUBE_MESSAGE =
  "YouTube n'autorise pas l'extraction de ses flux. Utilisez uniquement un fichier " +
  "que vous possédez ou exporté avec l'accord du titulaire des droits.";
export const SPOTIFY_MESSAGE =
  "Spotify est protégé par DRM et ne propose pas de téléchargement MP3. " +
  "Ce lien ne peut pas être converti ici.";
export const SOUNDCLOUD_MESSAGE =
  "Les pages et flux SoundCloud ne sont pas extractibles ici. Utilisez le " +
  "téléchargement fourni par l'artiste s'il est activé, puis convertissez ce fichier.";

const BLOCKED_DOMAINS: ReadonlyArray<readonly [string, string]> = [
  ["youtube.com", YOUTUBE_MESSAGE],
  ["youtu.be", YOUTUBE_MESSAGE],
  ["youtube-nocookie.com", YOUTUBE_MESSAGE],
  ["googlevideo.com", YOUTUBE_MESSAGE],
  ["ytimg.com", YOUTUBE_MESSAGE],
  ["spotify.com", SPOTIFY_MESSAGE],
  ["spoti.fi", SPOTIFY_MESSAGE],
  ["scdn.co", SPOTIFY_MESSAGE],
  ["spotifycdn.com", SPOTIFY_MESSAGE],
  ["soundcloud.com", SOUNDCLOUD_MESSAGE],
  ["sndcdn.com", SOUNDCLOUD_MESSAGE],
];

const FORBIDDEN_HOST_SUFFIXES = [".localhost", ".local", ".internal", ".home.arpa"];
const IPV4_LITERAL = /^\d{1,3}(\.\d{1,3}){3}$/;

function reject(message: string): UrlVerdict {
  return { ok: false, message };
}

function parseIpv4(host: string): number[] | null {
  if (!IPV4_LITERAL.test(host)) return null;
  const parts = host.split(".").map(Number);
  return parts.every((part) => Number.isInteger(part) && part >= 0 && part <= 255) ? parts : null;
}

function isPrivateIpv4(octets: number[]): boolean {
  const [a, b, c] = octets;
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    a >= 240 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 192 && b === 0 && c === 0) ||
    (a === 192 && b === 0 && c === 2) ||
    (a === 198 && (b === 18 || b === 19)) ||
    (a === 198 && b === 51 && c === 100) ||
    (a === 203 && b === 0 && c === 113)
  );
}

/**
 * Stratégie locale et fermée : HTTPS, pas d'identifiants, pas de services de
 * streaming, pas d'adresses locales/privées littérales. Le navigateur ne
 * permet pas de résoudre un nom de domaine avant la requête : la protection
 * DNS/réseau reste donc limitée par CORS, contrairement à l'application Android.
 */
export function validateMediaUrl(raw: string): UrlVerdict {
  const trimmed = raw.trim();
  if (!trimmed) return reject("Saisissez une URL HTTPS directe.");
  if (trimmed.length > MAX_URL_LENGTH) {
    return reject(`L'URL dépasse ${MAX_URL_LENGTH} caractères.`);
  }

  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return reject("L'adresse n'est pas une URL valide.");
  }
  if (url.protocol !== "https:") return reject("Seules les URL HTTPS sont acceptées.");
  if (url.username || url.password) {
    return reject("Une URL avec identifiants intégrés n'est pas acceptée.");
  }

  const host = url.hostname.toLowerCase().replace(/\.+$/, "");
  if (!host) return reject("L'adresse n'est pas une URL valide.");

  const blocked = BLOCKED_DOMAINS.find(([domain]) => host === domain || host.endsWith(`.${domain}`));
  if (blocked) return reject(blocked[1]);

  if (host === "localhost" || FORBIDDEN_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix))) {
    return reject("Les adresses locales ou privées ne sont pas autorisées.");
  }

  if (host.startsWith("[") || host.includes(":")) {
    // Les littéraux IPv6 sont rares comme URL de fichier : on les refuse par prudence.
    return reject("Les adresses locales ou privées ne sont pas autorisées.");
  }

  const ipv4 = parseIpv4(host);
  if (ipv4) {
    if (isPrivateIpv4(ipv4)) {
      return reject("Les adresses locales ou privées ne sont pas autorisées.");
    }
  } else if (IPV4_LITERAL.test(host)) {
    return reject("L'adresse n'est pas une URL valide.");
  }

  url.hash = "";
  return { ok: true, normalized: url.href };
}

export function suggestedTitleFromUrl(raw: string): string {
  try {
    const url = new URL(raw.trim());
    const segment = url.pathname.replace(/\/+$/, "").split("/").pop();
    if (!segment) return "Média en ligne";
    let decoded = segment;
    try {
      decoded = decodeURIComponent(segment);
    } catch {
      // On garde le segment brut s'il contient un pourcentage invalide.
    }
    return titleFromFileName(decoded);
  } catch {
    return "Média en ligne";
  }
}

