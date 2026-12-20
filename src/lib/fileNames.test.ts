import { describe, expect, it } from "vitest";
import {
  buildOutputFileName,
  isSupportedMediaFile,
  sanitizeTitle,
  titleFromFileName,
} from "./fileNames";

describe("noms de fichiers", () => {
  it("nettoie les caractères interdits et les espaces", () => {
    expect(sanitizeTitle("  Mon/Film: été ?  ")).toBe("Mon Film été");
    expect(sanitizeTitle("L'été à Paris")).toBe("L'été à Paris");
    expect(sanitizeTitle(" . . . ")).toBe("Audio");
    expect(sanitizeTitle("")).toBe("Audio");
  });

  it("retire une extension audio ou vidéo connue", () => {
    expect(titleFromFileName("Ma chanson.MP3")).toBe("Ma chanson");
    expect(titleFromFileName("Concert.mp4")).toBe("Concert");
    expect(titleFromFileName("archive.tar.gz")).toBe("archive.tar.gz");
    expect(titleFromFileName(".mp3")).toBe("Audio");
  });

  it("borne la longueur sans produire de caractères de contrôle", () => {
    const result = sanitizeTitle("a".repeat(150) + "\n\t" + "b".repeat(20));
    expect(result).toHaveLength(100);
    expect(result).not.toMatch(/[\u0000-\u001f\u007f]/);
  });

  it("construit le nom de sortie et reconnaît les médias", () => {
    expect(buildOutputFileName("Mon: titre")).toBe("Mon titre.mp3");
    expect(isSupportedMediaFile({ name: "clip.mp4", type: "video/mp4" })).toBe(true);
    expect(isSupportedMediaFile({ name: "voix.wav", type: "" })).toBe(true);
    expect(isSupportedMediaFile({ name: "image.png", type: "image/png" })).toBe(false);
    expect(isSupportedMediaFile({ name: "notes.txt", type: "text/plain" })).toBe(false);
  });
});

