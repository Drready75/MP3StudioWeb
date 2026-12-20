import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

export interface WavOptions {
  durationSec?: number;
  sampleRate?: number;
  frequency?: number;
  channels?: number;
  amplitude?: number;
}

/** Génère un WAV PCM 16 bits en mémoire, sans dépendre d'un binaire FFmpeg. */
export function makeWavBuffer(options: WavOptions = {}): Buffer {
  const {
    durationSec = 1.2,
    sampleRate = 44_100,
    frequency = 440,
    channels = 2,
    amplitude = 0.3,
  } = options;
  const frames = Math.max(1, Math.floor(durationSec * sampleRate));
  const dataSize = frames * channels * 2;
  const buffer = Buffer.alloc(44 + dataSize);

  buffer.write("RIFF", 0, "ascii");
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write("WAVE", 8, "ascii");
  buffer.write("fmt ", 12, "ascii");
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(channels, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * channels * 2, 28);
  buffer.writeUInt16LE(channels * 2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write("data", 36, "ascii");
  buffer.writeUInt32LE(dataSize, 40);

  let offset = 44;
  const gain = Math.max(0, Math.min(1, amplitude)) * 32_767;
  for (let frame = 0; frame < frames; frame += 1) {
    const sample = Math.round(Math.sin((2 * Math.PI * frequency * frame) / sampleRate) * gain);
    for (let channel = 0; channel < channels; channel += 1) {
      buffer.writeInt16LE(sample, offset);
      offset += 2;
    }
  }
  return buffer;
}

export function writeFixture(path: string, data: Buffer): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, data);
}

