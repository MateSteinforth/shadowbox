import { deleteFromWorkspace, findWorkspaceUsage, uploadToWorkspace } from '../workspace/sounds';
import { isWorkspaceOpen } from '../workspace/storage';
import { deleteSamples, findSampleUsage, SampleUpload, uploadSamples } from './soundWriter';

export function storeSamples(uploads: SampleUpload[], onProgress: (status: string) => void) {
  return isWorkspaceOpen() ? uploadToWorkspace(uploads) : uploadSamples(uploads, onProgress);
}

export function removeSamples(slots: number[], onProgress: (status: string) => void) {
  return isWorkspaceOpen() ? deleteFromWorkspace(slots) : deleteSamples(slots, onProgress);
}

export function findUsage() {
  return isWorkspaceOpen() ? findWorkspaceUsage() : findSampleUsage();
}
