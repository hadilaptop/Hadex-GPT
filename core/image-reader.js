import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const TARGET_BASE64_CHARS = 600_000;
const MAX_BASE64_CHARS = 1_000_000;
const MAX_IMAGE_DIMENSION = 2048;
const RESIZE_STEPS = [2048, 1792, 1600, 1440, 1280, 1152, 1024, 896, 768, 640];
const QUALITY_STEPS = [86, 80, 74, 68, 62, 56, 50, 44];

const IMAGE_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".webp"]);

const MIME_BY_FORMAT = {
  png: "image/png",
  jpeg: "image/jpeg",
  webp: "image/webp"
};

function base64Length(byteLength) {
  return 4 * Math.ceil(byteLength / 3);
}

/**
 * Read and return one validated image as MCP image content.
 * Optimization is performed in memory; the original file is never changed.
 * The returned Base64 is kept at or below MAX_BASE64_CHARS.
 */
export async function readImage(filePath) {
  if (typeof filePath !== "string" || !filePath.trim()) {
    throw new Error("A valid image path is required.");
  }

  const ext = path.extname(filePath).toLowerCase();

  if (!IMAGE_EXTENSIONS.has(ext)) {
    throw new Error("Unsupported image extension. Supported formats: PNG, JPG, JPEG, WebP.");
  }

  const originalBuffer = await fs.readFile(filePath);

  if (!Buffer.isBuffer(originalBuffer) || originalBuffer.length === 0) {
    throw new Error("The image file is empty or could not be read.");
  }

  let metadata;
  try {
    metadata = await sharp(originalBuffer).metadata();
  } catch (error) {
    throw new Error("The selected image could not be decoded: " + error.message);
  }

  const actualMimeType = MIME_BY_FORMAT[metadata.format];
  if (!actualMimeType || !metadata.width || !metadata.height) {
    throw new Error("The file extension indicates an image, but its actual image format is unsupported or invalid.");
  }

  // Small Base64 payloads are passed through byte-for-byte, retaining their real MIME type.
  const originalBase64Chars = base64Length(originalBuffer.length);
  if (originalBase64Chars <= TARGET_BASE64_CHARS) {
    return {
      content: [{
        type: "image",
        data: originalBuffer.toString("base64"),
        mimeType: actualMimeType
      }]
    };
  }

  const outputFormat = metadata.format === "jpeg" ? "jpeg" : "webp";
  const outputMimeType = outputFormat === "jpeg" ? "image/jpeg" : "image/webp";
  const maxDimension = Math.min(MAX_IMAGE_DIMENSION, Math.max(metadata.width, metadata.height));
  const dimensions = [...new Set([
    ...RESIZE_STEPS.filter((size) => size < maxDimension),
    maxDimension
  ])].sort((a, b) => b - a);

  let bestUnderHardLimit = null;

  try {
    for (const longestEdge of dimensions) {
      for (const quality of QUALITY_STEPS) {
        let pipeline = sharp(originalBuffer)
          .rotate()
          .resize({
            width: longestEdge,
            height: longestEdge,
            fit: "inside",
            withoutEnlargement: true
          });

        if (outputFormat === "jpeg") {
          pipeline = pipeline.jpeg({ quality, mozjpeg: true, progressive: true });
        } else {
          pipeline = pipeline.webp({ quality, effort: 5 });
        }

        const candidate = await pipeline.toBuffer();
        const candidateBase64Chars = base64Length(candidate.length);

        if (candidateBase64Chars <= TARGET_BASE64_CHARS) {
          return {
            content: [{
              type: "image",
              data: candidate.toString("base64"),
              mimeType: outputMimeType
            }]
          };
        }

        if (
          candidateBase64Chars <= MAX_BASE64_CHARS &&
          (!bestUnderHardLimit || candidate.length < bestUnderHardLimit.buffer.length)
        ) {
          bestUnderHardLimit = {
            buffer: candidate,
            base64Chars: candidateBase64Chars,
            quality,
            longestEdge
          };
        }
      }
    }
  } catch (error) {
    throw new Error("Image optimization failed: " + error.message);
  }

  if (bestUnderHardLimit) {
    return {
      content: [{
        type: "image",
        data: bestUnderHardLimit.buffer.toString("base64"),
        mimeType: outputMimeType
      }]
    };
  }

  throw new Error(
    "The image could not be reduced below the 1,000,000-character Base64 limit. " +
    "The original image was not modified; reduce its dimensions or choose a smaller image."
  );
}

export default readImage;
