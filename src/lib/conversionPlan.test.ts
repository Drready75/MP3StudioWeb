import { describe, expect, it } from "vitest";
import { ALLOWED_BITRATES, buildFfmpegArgs, type Bitrate } from "./conversionPlan";

describe("buildFfmpegArgs", () => {
  it("produit une commande libmp3lame complète", () => {
    const args = buildFfmpegArgs("input.bin", "output.mp3", 192, "Mon titre");
    expect(args[args.indexOf("-i") + 1]).toBe("input.bin");
    expect(args[args.indexOf("-c:a") + 1]).toBe("libmp3lame");
    expect(args[args.indexOf("-b:a") + 1]).toBe("192k");
    expect(args[args.indexOf("-ar") + 1]).toBe("44100");
    expect(args[args.indexOf("-ac") + 1]).toBe("2");
    expect(args[args.indexOf("-id3v2_version") + 1]).toBe("3");
    expect(args[args.indexOf("-f") + 1]).toBe("mp3");
    expect(args).toContain("-vn");
    expect(args).toContain("title=Mon titre");
    expect(args.at(-1)).toBe("output.mp3");
  });

  it("accepte tous les débits autorisés", () => {
    for (const bitrate of ALLOWED_BITRATES) {
      const args = buildFfmpegArgs("in.mp4", "out.mp3", bitrate, "Titre");
      expect(args[args.indexOf("-b:a") + 1]).toBe(`${bitrate}k`);
    }
  });

  it("refuse un débit non autorisé", () => {
    expect(() => buildFfmpegArgs("in.mp4", "out.mp3", 1411 as Bitrate, "Titre")).toThrow(
      /Débit MP3 non pris en charge/,
    );
  });

  it("neutralise les caractères dangereux du titre sans shell", () => {
    const args = buildFfmpegArgs("in.mp4", "out.mp3", 128, "Titre\n; rm -rf /\u0000");
    const metadata = args.find((arg) => arg.startsWith("title="));
    expect(metadata).toBeDefined();
    expect(metadata).not.toContain("\n");
    expect(metadata).not.toContain("\u0000");
    expect(args).not.toContain(";");
    expect(args).not.toContain("rm");
    expect(args).not.toContain("-rf");
  });
});

