import type { ActionFunctionArgs } from "@remix-run/node";
import {
  json,
  unstable_parseMultipartFormData,
  unstable_createMemoryUploadHandler,
} from "@remix-run/node";
import sharp from "sharp";
import { v4 as uuid } from "uuid";
import { uploadToR2 } from "../lib/r2.server";
import prisma from "../db.server";

const MAX_FILE_SIZE = 50 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);
const EXT_MAP: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};

export const action = async ({ request }: ActionFunctionArgs) => {
  if (request.method !== "POST") {
    return json({ error: "Method not allowed" }, { status: 405 });
  }

  const shop = new URL(request.url).searchParams.get("shop");
  if (!shop) {
    return json({ error: "Missing shop parameter" }, { status: 400 });
  }

  const uploadHandler = unstable_createMemoryUploadHandler({
    maxPartSize: MAX_FILE_SIZE,
  });

  let formData: FormData;
  try {
    formData = await unstable_parseMultipartFormData(request, uploadHandler);
  } catch {
    return json({ error: "File too large (max 50MB)" }, { status: 413 });
  }

  const file = formData.get("file") as File | null;
  if (!file || !(file instanceof File)) {
    return json({ error: "No file provided" }, { status: 400 });
  }

  if (!ALLOWED_TYPES.has(file.type)) {
    return json({ error: "Invalid file type. Allowed: PNG, JPG, WEBP" }, { status: 400 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const metadata = await sharp(buffer).metadata();
  const widthPx = metadata.width ?? 0;
  const heightPx = metadata.height ?? 0;

  if (widthPx === 0 || heightPx === 0) {
    return json({ error: "Could not read image dimensions" }, { status: 400 });
  }

  const token = uuid();
  const ext = EXT_MAP[file.type] || "png";
  const r2Key = `original/${shop}/${token}.${ext}`;

  await uploadToR2(r2Key, buffer, file.type);

  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + 30);

  await prisma.uploadedFile.create({
    data: { token, shop, r2Key, originalName: file.name, widthPx, heightPx, expiresAt },
  });

  const aspectRatio = Math.round((widthPx / heightPx) * 10000) / 10000;

  return json({ token, widthPx, heightPx, aspectRatio, originalName: file.name });
};
