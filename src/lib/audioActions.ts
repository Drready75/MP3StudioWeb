export function triggerDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.rel = "noopener";
  anchor.style.display = "none";
  document.body.appendChild(anchor);
  anchor.click();
  // Certains navigateurs (et les pilotes de test) lisent encore le blob après
  // le clic : on garde le lien et son URL assez longtemps pour finir le transfert.
  window.setTimeout(() => {
    anchor.remove();
    URL.revokeObjectURL(url);
  }, 60_000);
}

export function supportsFileShare(): boolean {
  try {
    if (
      typeof navigator === "undefined" ||
      typeof navigator.share !== "function" ||
      typeof navigator.canShare !== "function"
    ) {
      return false;
    }
    return navigator.canShare({
      files: [new File(["mp3"], "test.mp3", { type: "audio/mpeg" })],
    });
  } catch {
    return false;
  }
}

export type ShareOutcome = "shared" | "cancelled" | "unsupported" | "failed";

export async function shareAudioBlob(
  blob: Blob,
  fileName: string,
  title: string,
): Promise<ShareOutcome> {
  if (!supportsFileShare()) return "unsupported";
  try {
    await navigator.share({
      files: [new File([blob], fileName, { type: "audio/mpeg" })],
      title,
      text: "MP3 créé avec MP3 Studio",
    });
    return "shared";
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") return "cancelled";
    return "failed";
  }
}
