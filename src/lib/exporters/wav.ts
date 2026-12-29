import JSZip from 'jszip';
import {
  ExporterParams,
  ExportResult,
  ExportResultFile,
  ExportStatus,
  Group,
  GroupAudioClip,
  ProjectRawData,
  Scene,
} from '../../types/types';
import { GROUPS } from '../constants';
import { pcmToWavBlob } from '../pcmToWav';
import { AbortError } from '../utils';
import { extractPcmFromWav, getQuarterNotesPerBar } from './utils';

const CHANNELS = 2;
const BIT_DEPTH = 24;
const BYTES_PER_SAMPLE = BIT_DEPTH / 8;
const BYTES_PER_FRAME = CHANNELS * BYTES_PER_SAMPLE;
const MAX_VALUE = 0x7fffff;

function readSample(data: Uint8Array, offset: number) {
  return ((data[offset] << 8) | (data[offset + 1] << 16) | (data[offset + 2] << 24)) >> 8;
}

function mixInto(target: Uint8Array, source: Uint8Array, start: number) {
  const length = Math.min(source.length, target.length - start);
  for (let offset = 0; offset < length; offset += BYTES_PER_SAMPLE) {
    const position = start + offset;
    const sum = readSample(target, position) + readSample(source, offset);
    const value = Math.max(-MAX_VALUE - 1, Math.min(MAX_VALUE, sum));
    target[position] = value & 0xff;
    target[position + 1] = (value >> 8) & 0xff;
    target[position + 2] = (value >> 16) & 0xff;
  }
}

function getSceneBeats(scene: Scene, clips: GroupAudioClip[], data: ProjectRawData) {
  const recorded = clips.find((clip) => clip.scene === scene.name);
  if (recorded) {
    return recorded.beats;
  }
  const { numerator, denominator } = data.scenesSettings.timeSignature;
  const bars = Math.max(...scene.patterns.map((pattern) => pattern.bars), 1);
  return bars * getQuarterNotesPerBar(numerator, denominator);
}

async function buildStem(
  clips: GroupAudioClip[],
  sceneFrames: Map<string, number>,
  totalFrames: number,
) {
  const stem = new Uint8Array(totalFrames * BYTES_PER_FRAME);
  for (const clip of clips) {
    const pcm = extractPcmFromWav(new Uint8Array(await clip.data.arrayBuffer()));
    mixInto(stem, pcm, (sceneFrames.get(clip.scene) ?? 0) * BYTES_PER_FRAME);
  }
  return pcmToWavBlob(stem, clips[0].sampleRate, BIT_DEPTH, CHANNELS);
}

async function createZip(name: string, files: { name: string; data: Blob }[]) {
  const zip = new JSZip();
  for (const file of files) {
    zip.file(file.name, file.data);
  }
  const blob = await zip.generateAsync({ type: 'blob', compression: 'STORE' });
  return {
    name,
    url: URL.createObjectURL(blob),
    type: 'archive',
    size: blob.size,
  } satisfies ExportResultFile;
}

async function exportWav(
  projectId: string,
  data: ProjectRawData,
  progressCallback: ({ progress, status }: ExportStatus) => void,
  exporterParams: ExporterParams,
  abortSignal: AbortSignal,
): Promise<ExportResult> {
  const clips = exporterParams.groupAudio ?? [];
  if (clips.length === 0) {
    throw new Error('There is no recorded audio to export.');
  }

  const { sampleRate } = clips[0];
  const secondsPerBeat = 60 / data.settings.bpm;
  const sceneFrames = new Map<string, number>();
  let beats = 0;
  for (const scene of data.scenes) {
    sceneFrames.set(scene.name, Math.round(beats * secondsPerBeat * sampleRate));
    beats += getSceneBeats(scene, clips, data);
  }
  const totalFrames = clips.reduce(
    (total, clip) => Math.max(total, (sceneFrames.get(clip.scene) ?? 0) + clip.frames),
    Math.round(beats * secondsPerBeat * sampleRate),
  );

  const projectName = exporterParams.projectName || `project${projectId}`;
  const bpm = `${Number(data.settings.bpm.toFixed(2))}bpm`;
  const groups: Group[] = GROUPS.map(({ id }) => id).filter((group) =>
    clips.some((clip) => clip.group === group),
  );
  const stems: { name: string; data: Blob }[] = [];

  for (const [index, group] of groups.entries()) {
    if (abortSignal.aborted) {
      throw new AbortError();
    }
    const name = `${projectName} ${bpm} ${group.toUpperCase()}.wav`;
    progressCallback({ progress: (index / groups.length) * 60, status: `Building ${name}` });
    stems.push({
      name,
      data: await buildStem(
        clips.filter((clip) => clip.group === group),
        sceneFrames,
        totalFrames,
      ),
    });
  }

  progressCallback({ progress: 60, status: 'Packing stems...' });
  const files = [await createZip(`${projectName}_stems.zip`, stems)];

  if (abortSignal.aborted) {
    throw new AbortError();
  }
  if (new Set(clips.map((clip) => clip.scene)).size > 1) {
    progressCallback({ progress: 80, status: 'Packing scenes...' });
    files.push(
      await createZip(
        `${projectName}_scenes.zip`,
        clips.map((clip) => ({ name: `${bpm} ${clip.fileName}`, data: clip.data })),
      ),
    );
  }

  progressCallback({ progress: 100, status: 'Done' });
  return { files };
}

export default exportWav;
