import { readFile } from "node:fs/promises";
import exifr from "exifr";

type Tags = Record<string, unknown>;

export interface PhotoMetadata {
  captureKey?: string;
  deviceModel?: string;
  lens?: string;
  aperture?: string;
  focalLength?: string;
  year?: string;
}

function positiveNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? value
    : undefined;
}

function text(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function formatLens(tags: Tags, deviceModel?: string): string | undefined {
  if (deviceModel?.startsWith("iPhone")) return undefined;
  const recordedLens = text(tags.LensModel) ?? text(tags.Lens);
  if (!recordedLens) return undefined;

  const sigmaLens = recordedLens.match(/^(\d+-\d+mm) F\d+(?:\.\d+)? DC DN \| Contemporary \d{3}$/);
  if (sigmaLens) return `Sigma ${sigmaLens[1].replace("-", "–")}`;
  return recordedLens;
}

export function formatPhotoMetadata(tags: Tags = {}): PhotoMetadata {
  const recordedModel = text(tags.Model);
  const deviceModel = recordedModel === "ILCE-6700" ? "a6700" : recordedModel;
  const lens = formatLens(tags, recordedModel);
  const aperture = positiveNumber(tags.FNumber);
  const equivalentFocalLength = positiveNumber(tags.FocalLengthIn35mmFormat);
  const physicalFocalLength = positiveNumber(tags.FocalLength);
  // Read the capture year literally: EXIF dates often have no time zone.
  const captureDate = text(tags.DateTimeOriginal) ?? text(tags.CreateDate);
  const captureKey = captureDate?.match(/^(\d{4})[:-](\d{2})[:-](\d{2})[ T](\d{2}):(\d{2}):(\d{2})/)?.slice(1).join("");
  const year = captureDate?.match(/^(\d{4})[:-]/)?.[1];
  return {
    captureKey,
    deviceModel,
    lens,
    aperture: aperture ? `f/${Number(aperture.toFixed(1))}` : undefined,
    focalLength: equivalentFocalLength
      ? `${Number(equivalentFocalLength.toFixed(1))}mm`
      : physicalFocalLength
        ? `${Number(physicalFocalLength.toFixed(1))}mm actual`
        : undefined,
    year,
  };
}

export async function readPhotoMetadata(filePath: string): Promise<PhotoMetadata> {
  try {
    // Parse source photos during the build, before image optimization strips EXIF.
    const tags = await exifr.parse(await readFile(filePath), {
      tiff: true,
      exif: true,
      xmp: true,
      reviveValues: false,
    });
    return formatPhotoMetadata(tags ?? {});
  } catch (error) {
    console.warn(`Could not read photo metadata: ${filePath}`, error);
    return {};
  }
}
