import { describe, expect, it } from "vitest";
import {
  SOUNDCLOUD_MESSAGE,
  SPOTIFY_MESSAGE,
  YOUTUBE_MESSAGE,
  suggestedTitleFromUrl,
  validateMediaUrl,
} from "./mediaUrl";

function rejection(raw: string): string {
  const verdict = validateMediaUrl(raw);
  expect(verdict.ok).toBe(false);
  return verdict.ok ? "" : verdict.message;
}

describe("validateMediaUrl", () => {
  it("accepte une URL HTTPS directe et retire le fragment", () => {
    expect(validateMediaUrl("https://media.example.org/audio/track.mp3?dl=1#partie")).toEqual({
      ok: true,
      normalized: "https://media.example.org/audio/track.mp3?dl=1",
    });
  });

  it("refuse HTTP et les URL mal formées ou avec identifiants", () => {
    expect(rejection("http://media.example.org/track.mp3")).toMatch(/HTTPS/);
    expect(rejection("media.example.org/track.mp3")).toMatch(/URL valide/);
    expect(rejection("https://")).toMatch(/URL valide/);
    expect(rejection("https://user:pass@media.example.org/a.mp3")).toMatch(/identifiants/);
    expect(rejection("")).toMatch(/Saisissez/);
  });

  it("refuse les services de streaming avec un message dédié", () => {
    for (const url of [
      "https://www.youtube.com/watch?v=abc123",
      "https://youtu.be/abc123",
      "https://music.youtube.com/watch?v=abc123",
      "https://rr1---sn.googlevideo.com/videoplayback?id=1",
    ]) {
      expect(rejection(url)).toBe(YOUTUBE_MESSAGE);
    }
    for (const url of [
      "https://open.spotify.com/track/abc",
      "https://spoti.fi/abc",
      "https://p.scdn.co/mp3-preview/abc",
    ]) {
      expect(rejection(url)).toBe(SPOTIFY_MESSAGE);
    }
    for (const url of [
      "https://soundcloud.com/artiste/titre",
      "https://m.soundcloud.com/artiste/titre",
      "https://cf-hls-media.sndcdn.com/playlist/abc",
    ]) {
      expect(rejection(url)).toBe(SOUNDCLOUD_MESSAGE);
    }
  });

  it("accepte les domaines qui ressemblent sans être des services bloqués", () => {
    for (const url of [
      "https://youtube.com.example.org/audio.mp3",
      "https://notyoutube.com/audio.mp3",
      "https://spotify.example.net/audio.mp3",
      "https://soundcloud.example.com/audio.mp3",
    ]) {
      expect(validateMediaUrl(url).ok).toBe(true);
    }
  });

  it("refuse les adresses locales, privées et les littéraux IPv6", () => {
    for (const url of [
      "https://localhost/audio.mp3",
      "https://printer.local/audio.mp3",
      "https://service.internal/audio.mp3",
      "https://127.0.0.1/audio.mp3",
      "https://10.1.2.3/audio.mp3",
      "https://172.16.5.4/audio.mp3",
      "https://192.168.1.20/audio.mp3",
      "https://169.254.169.254/latest/meta-data",
      "https://100.64.0.1/audio.mp3",
      "https://0.0.0.0/audio.mp3",
      "https://[::1]/audio.mp3",
      "https://[fc00::1]/audio.mp3",
    ]) {
      expect(rejection(url)).toMatch(/locales ou privées/);
    }
  });

  it("accepte une adresse IPv4 publique littérale", () => {
    expect(validateMediaUrl("https://8.8.8.8/audio.mp3").ok).toBe(true);
  });
});

describe("suggestedTitleFromUrl", () => {
  it("propose un titre lisible depuis le chemin", () => {
    expect(
      suggestedTitleFromUrl(
        "https://media.example.org/dir/Mon%20%C3%A9t%C3%A9%20%28live%29.mp3?x=1",
      ),
    ).toBe("Mon été (live)");
    expect(suggestedTitleFromUrl("https://media.example.org/")).toBe("Média en ligne");
  });
});

