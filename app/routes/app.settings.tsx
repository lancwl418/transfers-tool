import type { ActionFunctionArgs, LoaderFunctionArgs } from "@remix-run/node";
import { json } from "@remix-run/node";
import { useActionData, useLoaderData, useSubmit, useNavigation } from "@remix-run/react";
import {
  Page,
  Layout,
  Card,
  FormLayout,
  TextField,
  Button,
  Banner,
  BlockStack,
  InlineStack,
  Text,
  Checkbox,
  DataTable,
  Divider,
  InlineGrid,
  Box,
} from "@shopify/polaris";
import { useState, useCallback, useMemo } from "react";
import { authenticate } from "../shopify.server";
import prisma from "../db.server";
import { DEFAULT_CONFIG, calcSqIn, getFinalUnitPrice, getActiveTier } from "../lib/pricing";
import type { PricingConfig } from "../lib/pricing";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const shop = session.shop;

  const settings = await prisma.shopSettings.findUnique({ where: { shop } });

  return json({
    settings: settings
      ? {
          ratePerSqIn: settings.ratePerSqIn,
          qtyTiersEnabled: settings.qtyTiersEnabled,
          qtyTiers: settings.qtyTiers as any[],
          sheetWidthIn: settings.sheetWidthIn,
          maxHeightIn: settings.maxHeightIn,
          dpi: settings.dpi,
          gapIn: settings.gapIn,
        }
      : {
          ratePerSqIn: DEFAULT_CONFIG.ratePerSqIn,
          qtyTiersEnabled: DEFAULT_CONFIG.qtyTiersEnabled,
          qtyTiers: DEFAULT_CONFIG.qtyTiers.map((t) => ({
            ...t,
            max: t.max === Infinity ? null : t.max,
          })),
          sheetWidthIn: 22,
          maxHeightIn: 60,
          dpi: 300,
          gapIn: 0.2,
        },
  });
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const shop = session.shop;

  const formData = await request.formData();
  const data = JSON.parse(formData.get("settings") as string);

  if (data.qtyTiersEnabled && data.qtyTiers) {
    const tiers = data.qtyTiers as { min: number; max: number | null; discount: number }[];
    for (let i = 0; i < tiers.length; i++) {
      if (tiers[i].min < 1) {
        return json({ error: "Min quantity must be at least 1" }, { status: 400 });
      }
      if (tiers[i].discount < 0 || tiers[i].discount > 1) {
        return json({ error: "Discount must be between 0% and 100%" }, { status: 400 });
      }
      if (i > 0 && tiers[i].min !== (tiers[i - 1].max ?? 0) + 1) {
        return json({ error: "Tier ranges must be contiguous with no gaps or overlaps" }, { status: 400 });
      }
    }
  }

  await prisma.shopSettings.upsert({
    where: { shop },
    create: {
      shop,
      ratePerSqIn: data.ratePerSqIn,
      qtyTiersEnabled: data.qtyTiersEnabled,
      qtyTiers: data.qtyTiers,
      sheetWidthIn: data.sheetWidthIn,
      maxHeightIn: data.maxHeightIn,
      dpi: data.dpi,
      gapIn: data.gapIn,
    },
    update: {
      ratePerSqIn: data.ratePerSqIn,
      qtyTiersEnabled: data.qtyTiersEnabled,
      qtyTiers: data.qtyTiers,
      sheetWidthIn: data.sheetWidthIn,
      maxHeightIn: data.maxHeightIn,
      dpi: data.dpi,
      gapIn: data.gapIn,
    },
  });

  return json({ success: true });
};

export default function Settings() {
  const { settings } = useLoaderData<typeof loader>();
  const actionData = useActionData<typeof action>();
  const submit = useSubmit();
  const navigation = useNavigation();
  const saving = navigation.state === "submitting";

  const [ratePerSqIn, setRatePerSqIn] = useState(String(settings.ratePerSqIn));
  const [qtyTiersEnabled, setQtyTiersEnabled] = useState(settings.qtyTiersEnabled);
  const [qtyTiers, setQtyTiers] = useState<{ min: number; max: number | null; discount: number }[]>(
    settings.qtyTiers,
  );
  const [sheetWidthIn, setSheetWidthIn] = useState(String(settings.sheetWidthIn));
  const [maxHeightIn, setMaxHeightIn] = useState(String(settings.maxHeightIn));
  const [dpi, setDpi] = useState(String(settings.dpi));
  const [gapIn, setGapIn] = useState(String(settings.gapIn));

  const [previewWidth, setPreviewWidth] = useState("5");
  const [previewHeight, setPreviewHeight] = useState("7");
  const [previewQty, setPreviewQty] = useState("1");

  const previewCalc = useMemo(() => {
    const w = parseFloat(previewWidth) || 0;
    const h = parseFloat(previewHeight) || 0;
    const q = parseInt(previewQty) || 1;
    const rate = parseFloat(ratePerSqIn) || 0;

    const sqIn = calcSqIn(w, h);
    const config: PricingConfig = {
      ratePerSqIn: rate,
      qtyTiersEnabled,
      qtyTiers: qtyTiers.map((t) => ({
        ...t,
        max: t.max === null ? Infinity : t.max,
      })),
    };

    const basePrice = Math.round(sqIn * rate * 100) / 100;
    const finalPrice = getFinalUnitPrice(sqIn, q, config);
    const tier = qtyTiersEnabled ? getActiveTier(q, config.qtyTiers) : null;
    const discountPct = tier ? Math.round(tier.discount * 100) : 0;
    const lineTotal = Math.round(finalPrice * q * 100) / 100;

    return { sqIn, basePrice, finalPrice, discountPct, lineTotal };
  }, [previewWidth, previewHeight, previewQty, ratePerSqIn, qtyTiersEnabled, qtyTiers]);

  const handleSave = useCallback(() => {
    const data = {
      ratePerSqIn: parseFloat(ratePerSqIn) || 0.02,
      qtyTiersEnabled,
      qtyTiers,
      sheetWidthIn: parseFloat(sheetWidthIn) || 22,
      maxHeightIn: parseFloat(maxHeightIn) || 60,
      dpi: parseInt(dpi) || 300,
      gapIn: parseFloat(gapIn) || 0.2,
    };
    const formData = new FormData();
    formData.set("settings", JSON.stringify(data));
    submit(formData, { method: "post" });
  }, [ratePerSqIn, qtyTiersEnabled, qtyTiers, sheetWidthIn, maxHeightIn, dpi, gapIn, submit]);

  const updateTier = useCallback(
    (index: number, field: string, value: string) => {
      setQtyTiers((prev) => {
        const next = [...prev];
        next[index] = {
          ...next[index],
          [field]: field === "discount" ? parseFloat(value) / 100 : (value === "" ? null : parseInt(value)),
        };
        return next;
      });
    },
    [],
  );

  const addTier = useCallback(() => {
    setQtyTiers((prev) => {
      const lastMax = prev.length > 0 ? (prev[prev.length - 1].max ?? 999) : 0;
      return [...prev, { min: lastMax + 1, max: null, discount: 0 }];
    });
  }, []);

  const removeTier = useCallback((index: number) => {
    setQtyTiers((prev) => prev.filter((_, i) => i !== index));
  }, []);

  return (
    <Page title="DTF Transfer Settings">
      <BlockStack gap="500">
        {actionData && "success" in actionData && (
          <Banner tone="success" onDismiss={() => {}}>
            Settings saved successfully.
          </Banner>
        )}
        {actionData && "error" in actionData && (
          <Banner tone="critical">
            {(actionData as any).error}
          </Banner>
        )}

        <Layout>
          <Layout.Section>
            <Card>
              <BlockStack gap="400">
                <Text variant="headingMd" as="h2">
                  Pricing
                </Text>
                <TextField
                  label="Price per square inch ($)"
                  type="number"
                  value={ratePerSqIn}
                  onChange={setRatePerSqIn}
                  autoComplete="off"
                  helpText={`A 5"x7" design = 35 sq in = $${(35 * (parseFloat(ratePerSqIn) || 0)).toFixed(2)}/piece`}
                  step={0.001}
                  min={0}
                />

                <Divider />

                <Checkbox
                  label="Enable quantity discounts"
                  checked={qtyTiersEnabled}
                  onChange={setQtyTiersEnabled}
                />

                {qtyTiersEnabled && (
                  <BlockStack gap="300">
                    <DataTable
                      columnContentTypes={["numeric", "numeric", "numeric", "text"]}
                      headings={["Min Qty", "Max Qty", "Discount %", ""]}
                      rows={qtyTiers.map((tier, i) => [
                        <TextField
                          label=""
                          labelHidden
                          type="number"
                          value={String(tier.min)}
                          onChange={(v) => updateTier(i, "min", v)}
                          autoComplete="off"
                          min={1}
                        />,
                        i === qtyTiers.length - 1 ? (
                          <Text as="span" tone="subdued">and above</Text>
                        ) : (
                          <TextField
                            label=""
                            labelHidden
                            type="number"
                            value={tier.max !== null ? String(tier.max) : ""}
                            onChange={(v) => updateTier(i, "max", v)}
                            autoComplete="off"
                          />
                        ),
                        <TextField
                          label=""
                          labelHidden
                          type="number"
                          value={String(Math.round(tier.discount * 100))}
                          onChange={(v) => updateTier(i, "discount", v)}
                          autoComplete="off"
                          suffix="%"
                          min={0}
                          max={100}
                        />,
                        <Button
                          variant="plain"
                          tone="critical"
                          onClick={() => removeTier(i)}
                        >
                          Remove
                        </Button>,
                      ])}
                    />
                    <Button onClick={addTier}>Add tier</Button>
                  </BlockStack>
                )}
              </BlockStack>
            </Card>
          </Layout.Section>

          <Layout.Section variant="oneThird">
            <Card>
              <BlockStack gap="400">
                <Text variant="headingMd" as="h2">
                  Live Preview
                </Text>
                <InlineGrid columns={2} gap="200">
                  <TextField
                    label="Width (in)"
                    type="number"
                    value={previewWidth}
                    onChange={setPreviewWidth}
                    autoComplete="off"
                  />
                  <TextField
                    label="Height (in)"
                    type="number"
                    value={previewHeight}
                    onChange={setPreviewHeight}
                    autoComplete="off"
                  />
                </InlineGrid>
                <TextField
                  label="Quantity"
                  type="number"
                  value={previewQty}
                  onChange={setPreviewQty}
                  autoComplete="off"
                  min={1}
                />
                <Divider />
                <BlockStack gap="200">
                  <InlineStack align="space-between">
                    <Text as="span">Sq inches:</Text>
                    <Text as="span" fontWeight="semibold">{previewCalc.sqIn}</Text>
                  </InlineStack>
                  <InlineStack align="space-between">
                    <Text as="span">Base price:</Text>
                    <Text as="span">${previewCalc.basePrice.toFixed(2)}</Text>
                  </InlineStack>
                  {qtyTiersEnabled && previewCalc.discountPct > 0 && (
                    <InlineStack align="space-between">
                      <Text as="span">Discount:</Text>
                      <Text as="span" tone="success">-{previewCalc.discountPct}%</Text>
                    </InlineStack>
                  )}
                  <InlineStack align="space-between">
                    <Text as="span">Unit price:</Text>
                    <Text as="span" fontWeight="semibold">${previewCalc.finalPrice.toFixed(2)}</Text>
                  </InlineStack>
                  <Divider />
                  <InlineStack align="space-between">
                    <Text as="span" fontWeight="bold">Line total:</Text>
                    <Text as="span" fontWeight="bold">${previewCalc.lineTotal.toFixed(2)}</Text>
                  </InlineStack>
                </BlockStack>
              </BlockStack>
            </Card>
          </Layout.Section>
        </Layout>

        <Layout>
          <Layout.Section>
            <Card>
              <BlockStack gap="400">
                <Text variant="headingMd" as="h2">
                  Gang Sheet Configuration
                </Text>
                <FormLayout>
                  <FormLayout.Group>
                    <TextField
                      label="Sheet width (inches)"
                      type="number"
                      value={sheetWidthIn}
                      onChange={setSheetWidthIn}
                      autoComplete="off"
                    />
                    <TextField
                      label="Max sheet height (inches)"
                      type="number"
                      value={maxHeightIn}
                      onChange={setMaxHeightIn}
                      autoComplete="off"
                    />
                  </FormLayout.Group>
                  <FormLayout.Group>
                    <TextField
                      label="DPI"
                      type="number"
                      value={dpi}
                      onChange={setDpi}
                      autoComplete="off"
                      helpText="150 or 300"
                    />
                    <TextField
                      label="Gap between items (inches)"
                      type="number"
                      value={gapIn}
                      onChange={setGapIn}
                      autoComplete="off"
                      step={0.1}
                    />
                  </FormLayout.Group>
                </FormLayout>
              </BlockStack>
            </Card>
          </Layout.Section>
        </Layout>

        <Box paddingBlockEnd="800">
          <InlineStack align="end">
            <Button variant="primary" onClick={handleSave} loading={saving}>
              Save settings
            </Button>
          </InlineStack>
        </Box>
      </BlockStack>
    </Page>
  );
}
