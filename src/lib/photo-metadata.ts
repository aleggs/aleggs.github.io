import { readFile } from "node:fs/promises";
import exifr from "exifr";

type Tags = Record<string, unknown>;

export interface PhotoMetadata {
  location?: string;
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

export function formatPhotoMetadata(tags: Tags = {}): PhotoMetadata {
  const aperture = positiveNumber(tags.FNumber);
  const equivalentFocalLength = positiveNumber(tags.FocalLengthIn35mmFormat);
  const physicalFocalLength = positiveNumber(tags.FocalLength);
  // Read the capture year literally: EXIF dates often have no time zone.
  const captureDate = text(tags.DateTimeOriginal) ?? text(tags.CreateDate);
  const year = captureDate?.match(/^(\d{4})[:-]/)?.[1];
  const place = [text(tags.City), text(tags.State), text(tags.Country)]
    .filter(Boolean).join(", ");
  const lat = tags.latitude;
  const lon = tags.longitude;
  const hasGps = typeof lat === "number" && Number.isFinite(lat) && Math.abs(lat) <= 90
    && typeof lon === "number" && Number.isFinite(lon) && Math.abs(lon) <= 180;
  const location = place || (hasGps
    ? `${Math.abs(lat).toFixed(2)}° ${lat < 0 ? "S" : "N"}, ${Math.abs(lon).toFixed(2)}° ${lon < 0 ? "W" : "E"}`
    : undefined);

  return {
    location,
    aperture: aperture ? `f/${Number(aperture.toFixed(1))}` : undefined,
    focalLength: equivalentFocalLength
      ? `${Number(equivalentFocalLength.toFixed(1))} mm`
      : physicalFocalLength
        ? `${Number(physicalFocalLength.toFixed(1))} mm actual`
        : undefined,
    year,
  };
}

export async function readPhotoMetadata(filePath: string): Promise<PhotoMetadata> {
  try {
    // Parse source photos during the build, before image optimization strips EXIF.
    const tags = await exifr.parse(await readFile(filePath), {
      tiff: true,
      iptc: true,
      xmp: true,
      reviveValues: false,
    });
    return formatPhotoMetadata(tags ?? {});
  } catch (error) {
    console.warn(`Could not read photo metadata: ${filePath}`, error);
    return {};
  }
}
