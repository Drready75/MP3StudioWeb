import { afterEach, describe, expect, it, vi } from "vitest";
import { CORS_MESSAGE, fetchMediaFromUrl } from "./fetchMedia";

function responseWithUrl(body: BodyInit | null, init: ResponseInit, url: string): Response {
  const response = new Response(body, init);
  Object.defineProperty(response, "url", { value: url });
  return response;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("fetchMediaFromUrl", () => {
  it("convertit un échec de fetch en message CORS compréhensible", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    await expect(fetchMediaFromUrl("https://media.example.org/tone.mp3")).rejects.toThrow(
      CORS_MESSAGE,
    );
  });

  it("refuse une page HTML", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        responseWithUrl("<!doctype html><p>page</p>", {
          status: 200,
          headers: { "content-type": "text/html; charset=utf-8" },
        }, "https://media.example.org/page"),
      ),
    );
    await expect(fetchMediaFromUrl("https://media.example.org/page")).rejects.toThrow(/text\/html/);
  });

  it("refuse une redirection finale vers un service bloqué", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        responseWithUrl("flux", {
          status: 200,
          headers: { "content-type": "audio/mpeg" },
        }, "https://www.youtube.com/watch?v=abc"),
      ),
    );
    await expect(fetchMediaFromUrl("https://media.example.org/redirect")).rejects.toThrow(
      /adresse refusée/,
    );
  });

  it("refuse un fichier annoncé au-delà de 512 Mo", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        responseWithUrl(new Uint8Array([1, 2, 3]), {
          status: 200,
          headers: { "content-type": "audio/mpeg", "content-length": String(600 * 1024 * 1024) },
        }, "https://media.example.org/gros.mp3"),
      ),
    );
    await expect(fetchMediaFromUrl("https://media.example.org/gros.mp3")).rejects.toThrow(/512 Mo/);
  });

  it("retourne un File nommé et signale la progression", async () => {
    const onProgress = vi.fn();
    const fetchMock = vi.fn().mockResolvedValue(
      responseWithUrl(new Uint8Array([10, 20, 30, 40]), {
        status: 200,
        headers: { "content-type": "audio/wav", "content-length": "4" },
      }, "https://media.example.org/tons/essai%20final.wav"),
    );
    vi.stubGlobal("fetch", fetchMock);

    const file = await fetchMediaFromUrl("https://media.example.org/tons/essai%20final.wav", {
      onProgress,
    });

    expect(file).toBeInstanceOf(File);
    expect(file.name).toBe("essai final.wav");
    expect(file.type).toBe("audio/wav");
    expect(file.size).toBe(4);
    expect(new Uint8Array(await file.arrayBuffer())).toEqual(new Uint8Array([10, 20, 30, 40]));
    expect(onProgress).toHaveBeenLastCalledWith(1);
    expect(fetchMock).toHaveBeenCalledWith(
      "https://media.example.org/tons/essai%20final.wav",
      expect.objectContaining({ credentials: "omit", redirect: "follow" }),
    );
  });
});

