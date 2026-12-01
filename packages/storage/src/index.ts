import { createRequire } from "node:module";
import { PassThrough } from "node:stream";
import { S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { PutObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";
import type { Archiver, ArchiverOptions } from "archiver";

export type StorageFile = { path: string; content: string };
const archiver = createRequire(import.meta.url)("archiver") as (format: "zip", options: ArchiverOptions) => Archiver;

export { getSignedUrl };

export function createObjectStorageClient() {
  const endpoint = process.env.AWS_ENDPOINT_URL_S3;
  const accessKeyId = process.env.AWS_ACCESS_KEY_ID;
  const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;
  const region = process.env.AWS_REGION;

  if (!endpoint || !accessKeyId || !secretAccessKey || !region) {
    throw new Error("Neon Object Storage credentials are missing. Run `npx neon@latest deploy` first.");
  }

  return new S3Client({
    endpoint,
    region,
    forcePathStyle: true,
    credentials: { accessKeyId, secretAccessKey },
  });
}

export async function createZipBuffer(files: StorageFile[]) {
  const archive = archiver("zip", { zlib: { level: 9 } });
  const chunks: Buffer[] = [];
  const output = new PassThrough();
  const completed = new Promise<Buffer>((resolve, reject) => {
    output.on("data", (chunk: Buffer) => chunks.push(chunk));
    output.on("error", reject);
    output.on("end", () => resolve(Buffer.concat(chunks)));
    archive.on("error", reject);
  });
  archive.pipe(output);
  for (const file of files) archive.append(file.content, { name: file.path });
  await archive.finalize();
  return completed;
}

export async function putExportArchive(key: string, body: Buffer) {
  const client = createObjectStorageClient();
  const bucket = process.env.S3_BUCKET ?? "codeport-exports";
  try {
    await client.send(new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: body,
      ContentType: "application/zip",
    }));
    return { bucket, key };
  } finally {
    client.destroy();
  }
}

export async function createExportDownloadUrl(bucket: string, key: string) {
  const client = createObjectStorageClient();
  try {
    return await getSignedUrl(client, new GetObjectCommand({ Bucket: bucket, Key: key }), { expiresIn: 300 });
  } finally {
    client.destroy();
  }
}
