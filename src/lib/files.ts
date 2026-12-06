import { ApiError } from "@/lib/api";

export const MAX_FILE_BYTES = 2 * 1024 * 1024; // 2 MB (stored in the database)
export const ALLOWED_FILE_TYPES = ["application/pdf", "image/jpeg", "image/png"];

export const DOCUMENT_CATEGORIES = [
  "ID_PROOF",
  "BANK_PROOF",
  "OFFER_LETTER",
  "CONTRACT",
  "CERTIFICATE",
  "APPRAISAL",
  "OTHER",
] as const;

export async function readUpload(file: unknown) {
  if (!(file instanceof File) || file.size === 0) {
    throw new ApiError("Please choose a file.", 400);
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new ApiError("File is too large (maximum 2 MB).", 400);
  }
  if (!ALLOWED_FILE_TYPES.includes(file.type)) {
    throw new ApiError("Only PDF, JPG or PNG files are allowed.", 400);
  }
  return {
    fileName: file.name.replace(/[^\w.\- ]/g, "_").slice(0, 120) || "file",
    mimeType: file.type,
    size: file.size,
    data: new Uint8Array(await file.arrayBuffer()),
  };
}
