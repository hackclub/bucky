import { S3Client } from "bun";

const usage =
  'Usage: POST a multipart form to this endpoint with a file in the "file" form field.\n';

export async function POST(req) {
  let form;
  try {
    form = await req.formData();
  } catch {}

  const file = form?.get("file");
  if (!(file instanceof File)) {
    return new Response('File not found in "file" form field.\n', { status: 422 });
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const hash = new Bun.CryptoHasher("sha256").update(bytes).digest("hex");
  const key = `${hash}/${file.name}`;
  const bucket = process.env.AWS_BUCKET;
  const region = process.env.S3_REGION;

  try {
    await new S3Client({
      accessKeyId: process.env.AWS_ID,
      secretAccessKey: process.env.AWS_SECRET,
      bucket,
      region,
    }).write(key, bytes, file.type ? { type: file.type } : undefined);
  } catch (err) {
    return new Response(`Unexpected internal error when storing file. ${err.message ?? err}\n`, {
      status: 500,
    });
  }

  const path = key.split("/").map(encodeURIComponent).join("/");
  return new Response(`https://${bucket}.s3.${region}.amazonaws.com/${path}`);
}

export function GET() {
  return new Response(usage, { status: 400 });
}
