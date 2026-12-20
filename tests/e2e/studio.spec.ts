import { expect, test } from "@playwright/test";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { parseFile } from "music-metadata";
import { makeWavBuffer, writeFixture } from "./fixtures";

async function expectMp3(
  filePath: string,
  expected: { title: string; durationMin: number; durationMax: number; bitrate: number },
): Promise<void> {
  const metadata = await parseFile(filePath);
  expect(metadata.format.codec?.toLowerCase()).toMatch(/mp3|mpeg 1 layer 3/);
  expect(metadata.format.sampleRate).toBe(44_100);
  expect(metadata.format.numberOfChannels).toBe(2);
  expect(metadata.format.bitrate).toBeGreaterThan(expected.bitrate * 0.94);
  expect(metadata.format.bitrate).toBeLessThan(expected.bitrate * 1.1);
  expect(metadata.format.duration).toBeGreaterThan(expected.durationMin);
  expect(metadata.format.duration).toBeLessThan(expected.durationMax);
  expect(metadata.common.title).toBe(expected.title);
}

test("convertit un WAV local en vrai MP3, le télécharge et le conserve après rechargement", async ({
  page,
}, testInfo) => {
  const wav = makeWavBuffer();
  const wavPath = testInfo.outputPath("tone.wav");
  writeFixture(wavPath, wav);

  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Votre audio");
  await page.locator('[data-testid="media-input"]').setInputFiles(wavPath);

  const card = page.locator('[data-testid="job-card"]').first();
  await expect(card).toHaveAttribute("data-status", "done", { timeout: 90_000 });
  await expect(card).toContainText("Terminé");
  await expect(card).toContainText("MP3 · 192 kb/s");

  const [download] = await Promise.all([
    page.waitForEvent("download"),
    card.getByRole("button", { name: "Télécharger" }).click(),
  ]);
  expect(download.suggestedFilename()).toBe("tone.mp3");
  const downloadPath = await download.path();
  expect(downloadPath).toBeTruthy();
  if (!downloadPath) throw new Error("Téléchargement sans chemin local.");
  await expectMp3(downloadPath, {
    title: "tone",
    durationMin: 1.1,
    durationMax: 1.4,
    bitrate: 192_000,
  });

  await page.reload();
  await expect(page.locator('[data-testid="job-card"][data-status="done"]')).toHaveCount(1, {
    timeout: 20_000,
  });
  await expect(page.locator('[data-testid="job-card"]')).toContainText("tone");
});

test("télécharge une URL HTTPS directe compatible CORS puis l'encode", async ({ page }) => {
  const wav = makeWavBuffer({ frequency: 660, durationSec: 1.0 });
  await page.route("https://media.example.test/tons/ton-url.wav", async (route) => {
    await route.fulfill({
      status: 200,
      headers: {
        "access-control-allow-origin": "*",
        "access-control-expose-headers": "Content-Disposition, Content-Length",
        "content-type": "audio/wav",
        "content-length": String(wav.length),
        "content-disposition": 'inline; filename="ton-url.wav"',
      },
      body: wav,
    });
  });

  await page.goto("/");
  await page.getByRole("tab", { name: "Lien direct" }).click();
  const input = page.getByLabel("URL HTTPS du média");
  await input.fill("https://media.example.test/tons/ton-url.wav");
  expect(await page.getByTestId("url-submit").isEnabled()).toBe(true);
  await page.getByTestId("url-submit").click();
  await expect(input).toHaveValue("");

  const card = page.locator('[data-testid="job-card"]').first();
  await expect(card).toHaveAttribute("data-status", "done", { timeout: 90_000 });
  await expect(card).toContainText("ton-url");
  await expect(card).toContainText("MP3 · 192 kb/s");

  const [download] = await Promise.all([
    page.waitForEvent("download"),
    card.getByRole("button", { name: "Télécharger" }).click(),
  ]);
  const path = await download.path();
  if (!path) throw new Error("Téléchargement sans chemin local.");
  await expectMp3(path, {
    title: "ton-url",
    durationMin: 0.9,
    durationMax: 1.2,
    bitrate: 192_000,
  });
  expect(download.suggestedFilename()).toBe("ton-url.mp3");
});

test("refuse les services de streaming et explique les erreurs de lien", async ({ page }) => {
  await page.route("https://media.example.test/page", async (route) => {
    await route.fulfill({
      status: 200,
      headers: { "access-control-allow-origin": "*", "content-type": "text/html; charset=utf-8" },
      body: "<!doctype html><title>Une page</title><p>Pas un média</p>",
    });
  });

  await page.goto("/");
  await page.getByRole("tab", { name: "Lien direct" }).click();
  const input = page.getByLabel("URL HTTPS du média");
  const submit = page.getByTestId("url-submit");

  await input.fill("https://www.youtube.com/watch?v=abc123");
  await expect(page.locator("#media-url-hint")).toContainText("YouTube n'autorise pas l'extraction");
  await expect(submit).toBeDisabled();

  await input.fill("https://open.spotify.com/track/abc");
  await expect(page.locator("#media-url-hint")).toContainText("Spotify est protégé par DRM");
  await expect(submit).toBeDisabled();

  await input.fill("https://soundcloud.com/artiste/titre");
  await expect(page.locator("#media-url-hint")).toContainText("pages et flux SoundCloud");
  await expect(submit).toBeDisabled();

  await input.fill("https://media.example.test/page");
  await expect(submit).toBeEnabled();
  await submit.click();
  await expect(page.getByRole("alert")).toContainText("text/html");
  await expect(input).toHaveValue("https://media.example.test/page");
});

test("annule une tâche en attente sans bloquer la suivante", async ({ page }, testInfo) => {
  const firstPath = testInfo.outputPath("premier.wav");
  const secondPath = testInfo.outputPath("second.wav");
  writeFixture(firstPath, makeWavBuffer({ durationSec: 20.0, frequency: 440 }));
  writeFixture(secondPath, makeWavBuffer({ durationSec: 0.7, frequency: 550 }));

  await page.goto("/");
  await page.locator('[data-testid="media-input"]').setInputFiles([firstPath, secondPath]);

  const secondCard = page.locator('[data-testid="job-card"]', { hasText: "second" });
  await expect(secondCard).toHaveCount(1, { timeout: 30_000 });
  await secondCard.getByRole("button", { name: "Annuler" }).click();
  await expect(secondCard).toHaveCount(0, { timeout: 10_000 });

  const done = page.locator('[data-testid="job-card"][data-status="done"]');
  await expect(done).toHaveCount(1, { timeout: 90_000 });
  await expect(done).toContainText("premier");
  await expect(page.locator('[data-testid="job-card"]')).toHaveCount(1);
});

test("annule une conversion en cours puis convertit à nouveau", async ({ page }, testInfo) => {
  const longPath = testInfo.outputPath("longue.wav");
  const shortPath = testInfo.outputPath("courte.wav");
  writeFixture(longPath, makeWavBuffer({ durationSec: 240, frequency: 330 }));
  writeFixture(shortPath, makeWavBuffer({ durationSec: 0.5, frequency: 620 }));

  await page.goto("/");
  await page.locator('[data-testid="media-input"]').setInputFiles(longPath);
  const longCard = page.locator('[data-testid="job-card"]', { hasText: "longue" });
  await expect(longCard).toHaveAttribute("data-status", "running", { timeout: 30_000 });
  await longCard.getByRole("button", { name: "Annuler" }).click();
  await expect(longCard).toHaveAttribute("data-status", "cancelled", { timeout: 20_000 });
  await expect(longCard).toContainText("Annulé");

  await page.locator('[data-testid="media-input"]').setInputFiles(shortPath);
  const shortCard = page.locator('[data-testid="job-card"]', { hasText: "courte" });
  await expect(shortCard).toHaveAttribute("data-status", "done", { timeout: 90_000 });
  await expect(shortCard).toContainText("MP3 · 192 kb/s");
});

test("passe en 320 kb/s", async ({ page }, testInfo) => {
  const wavPath = testInfo.outputPath("qualite.wav");
  writeFixture(wavPath, makeWavBuffer({ durationSec: 0.8 }));

  await page.goto("/");
  await page.getByRole("button", { name: /^320/ }).click();
  await expect(page.locator(".bitrate-current")).toHaveText("320 kb/s");
  await page.locator('[data-testid="media-input"]').setInputFiles(wavPath);

  const card = page.locator('[data-testid="job-card"]').first();
  await expect(card).toHaveAttribute("data-status", "done", { timeout: 90_000 });
  await expect(card).toContainText("MP3 · 320 kb/s");

  const [download] = await Promise.all([
    page.waitForEvent("download"),
    card.getByRole("button", { name: "Télécharger" }).click(),
  ]);
  const path = await download.path();
  if (!path) throw new Error("Téléchargement sans chemin local.");
  await expectMp3(path, {
    title: "qualite",
    durationMin: 0.7,
    durationMax: 1.0,
    bitrate: 320_000,
  });
});

test("supprime un MP3 de l'historique local", async ({ page }, testInfo) => {
  const wavPath = testInfo.outputPath("a-supprimer.wav");
  writeFixture(wavPath, makeWavBuffer({ durationSec: 0.5 }));

  await page.goto("/");
  await page.locator('[data-testid="media-input"]').setInputFiles(wavPath);
  const card = page.locator('[data-testid="job-card"]').first();
  await expect(card).toHaveAttribute("data-status", "done", { timeout: 90_000 });
  await card.getByRole("button", { name: /Supprimer .* de l'historique/ }).click();
  await expect(page.locator('[data-testid="job-card"]')).toHaveCount(0, { timeout: 10_000 });
  await expect(page.getByRole("heading", { name: "Aucune conversion pour l'instant" })).toBeVisible();

  await page.reload();
  await expect(page.locator('[data-testid="job-card"]')).toHaveCount(0, { timeout: 10_000 });
  await expect(page.getByRole("heading", { name: "Aucune conversion pour l'instant" })).toBeVisible();
});

test("bascule en thème sombre et mémorise le choix", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Passer au thème sombre" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.getByRole("button", { name: "Passer au thème clair" })).toBeVisible();
});

test("fonctionne hors ligne après la première conversion (PWA)", async ({ page, context }, testInfo) => {
  const firstPath = testInfo.outputPath("en-ligne.wav");
  const offlinePath = testInfo.outputPath("hors-ligne.wav");
  writeFixture(firstPath, makeWavBuffer({ durationSec: 0.7, frequency: 440 }));
  writeFixture(offlinePath, makeWavBuffer({ durationSec: 0.6, frequency: 520 }));

  await page.goto("/");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  if (!(await page.evaluate(() => Boolean(navigator.serviceWorker.controller)))) {
    await page.reload();
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
      await new Promise<void>((resolve) => {
        if (navigator.serviceWorker.controller) {
          resolve();
          return;
        }
        navigator.serviceWorker.addEventListener("controllerchange", () => resolve(), { once: true });
        window.setTimeout(resolve, 4000);
      });
    });
  }

  await page.locator('[data-testid="media-input"]').setInputFiles(firstPath);
  await expect(page.locator('[data-testid="job-card"][data-status="done"]')).toHaveCount(1, {
    timeout: 90_000,
  });
  await page.waitForFunction(async () => {
    const cache = await caches.open("mp3studio-ffmpeg-core-v1");
    const keys = await cache.keys();
    return keys.some((request) => request.url.endsWith("ffmpeg-core.wasm"));
  });

  await context.setOffline(true);
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Votre audio");
  await expect(page.locator('[data-testid="job-card"][data-status="done"]')).toContainText("en-ligne");

  await page.locator('[data-testid="media-input"]').setInputFiles(offlinePath);
  const cards = page.locator('[data-testid="job-card"][data-status="done"]');
  await expect(cards).toHaveCount(2, { timeout: 90_000 });
  await expect(page.locator('[data-testid="job-card"]', { hasText: "hors-ligne" })).toContainText(
    "Terminé",
  );
});

test("reste utilisable sur un écran mobile sans débordement horizontal", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Votre audio");
  await expect(page.getByRole("button", { name: "Choisir un fichier" })).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
});

test("convertit une vidéo MP4 locale lorsqu'une fixture est fournie", async ({ page }, testInfo) => {
  const fixture = process.env.E2E_MP4_FIXTURE;
  test.skip(!fixture || !existsSync(fixture), "E2E_MP4_FIXTURE non définie");
  if (!fixture) return;

  const sourceName = fixture.split(/[\\/]/).pop() ?? "video.mp4";
  const sourcePath = testInfo.outputPath(sourceName);
  mkdirSync(dirname(sourcePath), { recursive: true });
  writeFileSync(sourcePath, readFileSync(fixture));

  await page.goto("/");
  await page.locator('[data-testid="media-input"]').setInputFiles(sourcePath);
  const card = page.locator('[data-testid="job-card"]').first();
  await expect(card).toHaveAttribute("data-status", "done", { timeout: 120_000 });
  await expect(card).toContainText("MP3 · 192 kb/s");

  const [download] = await Promise.all([
    page.waitForEvent("download"),
    card.getByRole("button", { name: "Télécharger" }).click(),
  ]);
  const path = await download.path();
  if (!path) throw new Error("Téléchargement sans chemin local.");
  const metadata = await parseFile(path);
  expect(metadata.format.codec?.toLowerCase()).toMatch(/mp3|mpeg 1 layer 3/);
  expect(metadata.format.sampleRate).toBe(44_100);
  expect(metadata.format.numberOfChannels).toBe(2);
  expect(metadata.format.bitrate).toBeGreaterThan(180_000);
  expect(metadata.format.duration).toBeGreaterThan(3.8);
  expect(metadata.format.duration).toBeLessThan(4.3);
});
