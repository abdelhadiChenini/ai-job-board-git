import { createHash, createHmac } from "crypto";

const MAX_AUDIO_BYTES = 4 * 1024 * 1024;
const ALLOWED_AUDIO_TYPES = new Set(["audio/webm", "audio/webm;codecs=opus", "audio/ogg"]);

export function isR2Configured(): boolean {
  return Boolean(
    process.env.R2_ACCOUNT_ID &&
      process.env.R2_ACCESS_KEY_ID &&
      process.env.R2_SECRET_ACCESS_KEY &&
      process.env.R2_BUCKET &&
      process.env.R2_PUBLIC_URL,
  );
}

function hmac(key: Buffer | string, data: string): Buffer {
  return createHmac("sha256", key).update(data, "utf8").digest();
}

function sha256(data: string | Buffer): string {
  return createHash("sha256").update(data).digest("hex");
}

function formatAmzDate(date: Date): { dateStamp: string; amzDate: string } {
  const iso = date.toISOString().replace(/[:-]|\.\d{3}/g, "");
  return { dateStamp: iso.slice(0, 8), amzDate: iso };
}

export type R2UploadResult = { url: string; key: string };

export async function uploadAudioToR2(
  buffer: Buffer,
  contentType: string,
  filename = "sample.webm",
): Promise<R2UploadResult> {
  if (!isR2Configured()) {
    throw new Error("Audio storage is not configured.");
  }
  if (buffer.length === 0 || buffer.length > MAX_AUDIO_BYTES) {
    throw new Error("Audio clip must be under 4MB.");
  }
  if (!ALLOWED_AUDIO_TYPES.has(contentType.toLowerCase())) {
    throw new Error("Audio must be WebM/Opus or Ogg.");
  }

  const accountId = process.env.R2_ACCOUNT_ID as string;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID as string;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY as string;
  const bucket = process.env.R2_BUCKET as string;
  const publicUrl = (process.env.R2_PUBLIC_URL as string).replace(/\/+$/, "");

  const host = `${accountId}.r2.cloudflarestorage.com`;
  const safeName = filename.replace(/[^A-Za-z0-9._-]/g, "-").slice(0, 80) || "sample.webm";
  const key = `assessment-audio/${Date.now()}-${Math.random().toString(36).slice(2, 10)}-${safeName}`;
  const region = "auto";
  const service = "s3";
  const now = new Date();
  const { dateStamp, amzDate } = formatAmzDate(now);
  const payloadHash = sha256(buffer);

  const canonicalRequest = [
    "PUT",
    `/${bucket}/${key}`,
    "",
    `content-type:${contentType}`,
    `host:${host}`,
    `x-amz-content-sha256:${payloadHash}`,
    `x-amz-date:${amzDate}`,
    "",
    "content-type;host;x-amz-content-sha256;x-amz-date",
    payloadHash,
  ].join("\n");

  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    credentialScope,
    sha256(canonicalRequest),
  ].join("\n");

  const signingKey = hmac(
    hmac(hmac(hmac(`AWS4${secretAccessKey}`, dateStamp), region), service),
    "aws4_request",
  );
  const signature = hmac(signingKey, stringToSign).toString("hex");
  const authorization = `AWS4-HMAC-SHA256 Credential=${accessKeyId}/${credentialScope}, SignedHeaders=content-type;host;x-amz-content-sha256;x-amz-date, Signature=${signature}`;

  const response = await fetch(`https://${host}/${bucket}/${key}`, {
    method: "PUT",
    headers: {
      "Content-Type": contentType,
      Authorization: authorization,
      "X-Amz-Content-Sha256": payloadHash,
      "X-Amz-Date": amzDate,
    },
    body: new Uint8Array(buffer),
  });

  if (!response.ok) {
    throw new Error(`R2 upload failed with status ${response.status}`);
  }

  return { url: `${publicUrl}/${key}`, key };
}
