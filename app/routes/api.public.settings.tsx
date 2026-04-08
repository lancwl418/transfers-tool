import type { LoaderFunctionArgs } from "@remix-run/node";
import { json } from "@remix-run/node";
import prisma from "../db.server";
import { DEFAULT_CONFIG } from "../lib/pricing";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const shop = new URL(request.url).searchParams.get("shop");
  if (!shop) {
    return json({ error: "Missing shop parameter" }, { status: 400 });
  }

  const settings = await prisma.shopSettings.findUnique({ where: { shop } });

  const config = settings
    ? {
        ratePerSqIn: settings.ratePerSqIn,
        qtyTiersEnabled: settings.qtyTiersEnabled,
        qtyTiers: settings.qtyTiers,
      }
    : {
        ratePerSqIn: DEFAULT_CONFIG.ratePerSqIn,
        qtyTiersEnabled: DEFAULT_CONFIG.qtyTiersEnabled,
        qtyTiers: DEFAULT_CONFIG.qtyTiers.map((t) => ({
          ...t,
          max: t.max === Infinity ? null : t.max,
        })),
      };

  return json(config, {
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "public, max-age=60",
    },
  });
};
