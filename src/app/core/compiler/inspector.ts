import { readUint16, readUint32 } from "./binary";
import type { DeviceDefinition } from "../../device-definition";
import { t } from "../../i18n";

export const FACE_HEADER_SIZE = 0x58;
export const THEME_NAME_SIZE = 0x48;
export const FACE_RECORD_SIZE = FACE_HEADER_SIZE + THEME_NAME_SIZE;
export const ELEMENT_TYPE_COUNT = 10;
export const DESCRIPTOR_SIZE = 0x10;

export interface InspectedDescriptor {
  id: number;
  flags: number;
  type: number;
  offset: number;
  length: number;
}

export interface InspectedElementTable {
  type: number;
  count: number;
  offset: number;
  descriptors: InspectedDescriptor[];
}

export interface InspectedFace {
  offset: number;
  name: string;
  backgroundColor: number;
  aod: boolean;
  previewOffset: number;
  tables: InspectedElementTable[];
}

export interface InspectedWatchfaceBin {
  id: string;
  name: string;
  faceCount: number;
  colorCount: number;
  recolorCount: number;
  previewOffset: number;
  faces: InspectedFace[];
}

function ensureRange(bytes: Uint8Array, offset: number, length: number, label: string): void {
  if (!Number.isInteger(offset) || !Number.isInteger(length) || offset < 0 || length < 0 || offset + length > bytes.length) {
    throw new Error(t("error.binRange", { label, offset: offset.toString(16), length: length.toString(16) }));
  }
}

function readZeroTerminatedUtf8(bytes: Uint8Array, offset: number, length: number): string {
  ensureRange(bytes, offset, length, t("error.binLabelUtf8"));
  const field = bytes.subarray(offset, offset + length);
  const end = field.indexOf(0);
  return new TextDecoder().decode(end < 0 ? field : field.subarray(0, end));
}

export function inspectWatchfaceBin(bytes: Uint8Array, device: DeviceDefinition): InspectedWatchfaceBin {
  const globalHeaderSize = device.binary.header.size;
  ensureRange(bytes, 0, globalHeaderSize, t("error.binLabelGlobalHeader"));
  if (bytes[0] !== 0x5a || bytes[1] !== 0xa5 || bytes[2] !== 0x34 || bytes[3] !== 0x12) {
    throw new Error(t("error.binMagic"));
  }

  const colorCount = readUint32(bytes, 0x18) || bytes[0x1d];
  const recolorCount = bytes[0x1d];
  const colorTableLength = colorCount * 4;
  ensureRange(bytes, globalHeaderSize, colorTableLength, t("error.binLabelColorTable"));
  const faceCount = bytes[0x1c];
  const faceStart = globalHeaderSize + colorTableLength;
  const facesEnd = faceStart + faceCount * FACE_RECORD_SIZE;
  ensureRange(bytes, faceStart, faceCount * FACE_RECORD_SIZE, t("error.binLabelFaceRecords"));

  const faces: InspectedFace[] = [];
  const tableRanges: Array<{ start: number; end: number; label: string }> = [];
  const resourceRanges: Array<{ start: number; end: number; label: string }> = [];
  for (let faceIndex = 0; faceIndex < faceCount; faceIndex += 1) {
    const faceOffset = faceStart + faceIndex * FACE_RECORD_SIZE;
    const tables: InspectedElementTable[] = [];
    for (let type = 0; type < ELEMENT_TYPE_COUNT; type += 1) {
      const count = readUint32(bytes, faceOffset + 8 + type * 8);
      const offset = readUint32(bytes, faceOffset + 12 + type * 8);
      if (count === 0) {
        if (offset !== 0 && (offset < facesEnd || offset > bytes.length)) {
          throw new Error(t("error.binEmptyTableOffset", { face: faceIndex, type }));
        }
        tables.push({ type, count, offset, descriptors: [] });
        continue;
      }
      ensureRange(bytes, offset, count * DESCRIPTOR_SIZE, t("error.binFaceDescriptorTable", { face: faceIndex, type }));
      if (offset < facesEnd) throw new Error(t("error.binDescriptorCoversFaces", { face: faceIndex, type }));
      tableRanges.push({ start: offset, end: offset + count * DESCRIPTOR_SIZE, label: t("error.binFaceDescriptorTable", { face: faceIndex, type }) });
      const descriptors: InspectedDescriptor[] = [];
      for (let descriptorIndex = 0; descriptorIndex < count; descriptorIndex += 1) {
        const descriptorOffset = offset + descriptorIndex * DESCRIPTOR_SIZE;
        const dataOffset = readUint32(bytes, descriptorOffset + 8);
        const dataLength = readUint32(bytes, descriptorOffset + 12);
        ensureRange(bytes, dataOffset, dataLength, t("error.binFaceResource", { face: faceIndex, type, index: descriptorIndex }));
        if (bytes[descriptorOffset + 3] !== type) throw new Error(t("error.binDescriptorType", { face: faceIndex, type }));
        resourceRanges.push({ start: dataOffset, end: dataOffset + dataLength, label: t("error.binFaceResource", { face: faceIndex, type, index: descriptorIndex }) });
        descriptors.push({
          id: readUint16(bytes, descriptorOffset),
          flags: bytes[descriptorOffset + 2],
          type: bytes[descriptorOffset + 3],
          offset: dataOffset,
          length: dataLength,
        });
      }
      tables.push({ type, count, offset, descriptors });
    }
    faces.push({
      offset: faceOffset,
      name: readZeroTerminatedUtf8(bytes, faceOffset + FACE_HEADER_SIZE, THEME_NAME_SIZE),
      backgroundColor: readUint32(bytes, faceOffset),
      aod: readUint32(bytes, faceOffset + FACE_RECORD_SIZE - 4) === 1,
      previewOffset: readUint32(bytes, faceOffset + 4),
      tables,
    });
  }

  for (let index = 0; index < tableRanges.length; index += 1) {
    const current = tableRanges[index]!;
    for (const other of tableRanges.slice(index + 1)) {
      if (current.start < other.end && other.start < current.end) throw new Error(t("error.binOverlap", { first: current.label, second: other.label }));
    }
    for (const resource of resourceRanges) {
      if (current.start < resource.end && resource.start < current.end) throw new Error(t("error.binOverlap", { first: current.label, second: resource.label }));
    }
  }
  for (let index = 0; index < resourceRanges.length; index += 1) {
    const current = resourceRanges[index]!;
    for (const other of resourceRanges.slice(index + 1)) {
      const overlaps = current.start < other.end && other.start < current.end;
      const identical = current.start === other.start && current.end === other.end;
      if (overlaps && !identical) throw new Error(t("error.binPartialOverlap", { first: current.label, second: other.label }));
    }
  }

  const validatePreview = (offset: number, label: string): void => {
    if (offset === 0) return;
    ensureRange(bytes, offset, 12, t("error.binPreviewResourceHeader", { label }));
    ensureRange(bytes, offset, 12 + readUint32(bytes, offset + 8), label);
  };
  const previewOffset = readUint32(bytes, 0x20);
  validatePreview(previewOffset, t("error.binGlobalPreview"));
  faces.forEach((face, index) => validatePreview(face.previewOffset, t("error.binFacePreview", { index })));

  return {
    id: readZeroTerminatedUtf8(bytes, 0x28, 0x40),
    name: readZeroTerminatedUtf8(bytes, 0x68, 0x40),
    faceCount,
    colorCount,
    recolorCount,
    previewOffset,
    faces,
  };
}
