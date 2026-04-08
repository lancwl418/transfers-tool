import type { LoaderFunctionArgs } from "@remix-run/node";
import { json, redirect } from "@remix-run/node";
import { getSignedDownloadUrl } from "../lib/r2.server";
import prisma from "../db.server";

export const loader = async ({ params }: LoaderFunctionArgs) => {
  const { token } = params;
  if (!token) {
    return json({ error: "Missing token" }, { status: 400 });
  }

  const file = await prisma.uploadedFile.findUnique({ where: { token } });
  if (!file) {
    return json({ error: "File not found" }, { status: 404 });
  }

  const url = await getSignedDownloadUrl(file.r2Key, 3600);
  return redirect(url);
};
