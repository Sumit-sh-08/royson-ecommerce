// Size-chart data for the product-page drawer. Production measurements
// come from the product's Shopify metafield `custom.size_chart` (JSON:
// { "unit": "cm" | "in", "sizes": ["46","48"], "measurements":
//   [{ "name": "Chest width", "values": [55, 57] }] }) when present —
// merchandisers can update it in Shopify Admin without code changes.
// When a product has no metafield, a category default chart is generated
// from the numeric size (anchored to ROYSON's published size guide:
// size 38 → chest 38", waist 32"). Defaults are editable here in one place.
import type { Product } from "@/types/commerce";

export type ChartMeasurement = { key: string; name: string; values: number[] };
export type SizeChart = {
  sizes: string[]; // display labels, e.g. "46", "46L"
  groups: "shirts" | "suits" | "trousers" | "waistcoats";
  title: string; // e.g. "Shirt measurements"
  measurements: ChartMeasurement[];
};

export function groupForCategory(category: string): SizeChart["groups"] {
  const c = category.toLowerCase();
  if (c.includes("shirt")) return "shirts";
  if (c === "pants" || c === "chinos" || c.includes("trouser")) return "trousers";
  if (c.includes("waistcoat") || c.includes("vest")) return "waistcoats";
  return "suits"; // suits, blazers, coats-outerwear, occasion collections
}

const TITLES: Record<SizeChart["groups"], string> = {
  shirts: "Shirt measurements",
  suits: "Suit measurements",
  trousers: "Trouser measurements",
  waistcoats: "Waistcoat measurements",
};

const r1 = (n: number) => Math.round(n * 10) / 10;

/** Default category chart values (cm), generated per numeric size. */
function defaultValues(
  group: SizeChart["groups"],
  nums: number[],
): ChartMeasurement[] {
  if (group === "shirts") {
    return [
      { key: "collar", name: "Collar around", values: nums.map((n) => r1(n + 0.5)) },
      { key: "chest", name: "Chest width", values: nums.map((n) => r1(49.5 + (n - 35) * 1.5)) },
      { key: "shoulder", name: "Shoulder width", values: nums.map((n) => n + 8) },
      { key: "waist", name: "Waist width", values: nums.map((n) => r1(43 + (n - 35) * 1.5)) },
      { key: "back", name: "Back length", values: nums.map((n) => 76 + (n - 35)) },
      { key: "sleeve", name: "Sleeve length", values: nums.map((n) => r1(64 + (n - 35) * 0.5)) },
    ];
  }
  if (group === "trousers") {
    return [
      { key: "waist", name: "Waist", values: nums.map((n) => r1(n * 2.54)) },
      { key: "hip", name: "Hip", values: nums.map((n) => r1(n * 2.54 + 16 + Math.max(0, n - 30) * 1.2)) },
      { key: "thigh", name: "Thigh", values: nums.map((n) => r1(54 + (n - 30) * 1.3)) },
      { key: "inseam", name: "Inseam", values: nums.map(() => 74) },
      { key: "rise", name: "Front rise", values: nums.map((n) => r1(24 + (n - 30) * 0.35)) },
      { key: "opening", name: "Leg opening", values: nums.map(() => 19) },
    ];
  }
  if (group === "waistcoats") {
    const chest = nums.map((n) => r1(52 + (n - 38) * 1.27));
    return [
      { key: "chest", name: "Chest width", values: chest },
      { key: "waist", name: "Waist width", values: chest.map((v) => r1(v - 6)) },
      { key: "shoulder", name: "Shoulder width", values: nums.map((n) => 46 + (n - 38)) },
      { key: "front", name: "Front length", values: nums.map((n) => r1(58 + (n - 38) * 0.5)) },
      { key: "back", name: "Back length", values: nums.map((n) => r1(62 + (n - 38) * 0.5)) },
    ];
  }
  // suits / blazers / coats: anchored to the published guide
  // (size 38 = chest 38", waist 32") expressed as garment cm widths.
  const chest = nums.map((n) => r1(52 + (n - 38) * 1.27));
  return [
    { key: "chest", name: "Chest width", values: chest },
    { key: "shoulder", name: "Shoulder width", values: nums.map((n) => 46 + (n - 38)) },
    { key: "jacketWaist", name: "Jacket waist", values: chest.map((v, i) => r1(v - 5 + Math.max(0, nums[i] - 42) * 0.3)) },
    { key: "jacketLength", name: "Jacket length", values: nums.map((n) => r1(68 + (n - 38) * 0.8)) },
    { key: "sleeve", name: "Sleeve length", values: nums.map((n) => r1(60 + (n - 38) * 0.5)) },
    { key: "upperArm", name: "Upper arm width", values: nums.map((n) => r1(30 + (n - 38) * 0.6)) },
  ];
}

function parseMetafieldChart(
  raw: string | undefined,
  group: SizeChart["groups"],
  fallbackSizes: string[],
): SizeChart | null {
  if (!raw) return null;
  try {
    const data = JSON.parse(raw) as {
      unit?: string;
      sizes?: unknown;
      measurements?: unknown;
    };
    if (!Array.isArray(data.sizes) || !Array.isArray(data.measurements)) return null;
    const sizes = data.sizes.map(String);
    if (sizes.length === 0 || sizes.length !== fallbackSizes.length) return null;
    const toCm = data.unit === "in" ? 2.54 : 1;
    const measurements: ChartMeasurement[] = [];
    for (const m of data.measurements as { name?: unknown; values?: unknown }[]) {
      if (typeof m?.name !== "string" || !Array.isArray(m.values)) return null;
      if (m.values.length !== sizes.length) return null;
      const values = m.values.map((v) => {
        const n = Number(v);
        return Number.isFinite(n) ? r1(n * toCm) : NaN;
      });
      if (values.some((v) => Number.isNaN(v))) return null;
      measurements.push({
        key: m.name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
        name: m.name,
        values,
      });
    }
    if (measurements.length === 0) return null;
    return { sizes: fallbackSizes, groups: group, title: TITLES[group], measurements };
  } catch {
    return null;
  }
}

/** Unique variant size labels in order, e.g. ["46","48",…,"46L"]. */
export function uniqueSizes(product: Product): string[] {
  const seen: string[] = [];
  for (const v of product.variants) if (!seen.includes(v.size)) seen.push(v.size);
  return seen;
}

export function parseSizeNum(label: string): number | null {
  const n = parseInt(label.replace(/[^0-9]/g, ""), 10);
  return Number.isFinite(n) ? n : null;
}

/** Category default chart for an explicit size list (size-guide page). */
export function defaultChart(group: SizeChart["groups"], sizes: string[]): SizeChart {
  return {
    sizes,
    groups: group,
    title: TITLES[group],
    measurements: defaultValues(group, sizes.map((s) => parseSizeNum(s) ?? 0)),
  };
}

export function chartForProduct(product: Product): SizeChart {
  const group = groupForCategory(product.category);
  const sizes = uniqueSizes(product);
  const fromMeta = parseMetafieldChart(product.sizeChart, group, sizes);
  if (fromMeta) return fromMeta;
  const nums = sizes.map((s) => parseSizeNum(s) ?? 0);
  return { sizes, groups: group, title: TITLES[group], measurements: defaultValues(group, nums) };
}

/** International label for a numeric size, by category group. */
export function intlFor(sizeLabel: string, group: SizeChart["groups"]): string {
  const n = parseSizeNum(sizeLabel);
  if (n === null) return "";
  if (group === "shirts") {
    if (n <= 36) return "XS";
    if (n <= 38) return "S";
    if (n <= 40) return "M";
    if (n <= 42) return "L";
    if (n <= 44) return "XL";
    return "XXL";
  }
  if (group === "trousers") {
    if (n <= 30) return "XS";
    if (n <= 32) return "S";
    if (n <= 34) return "M";
    if (n <= 36) return "L";
    return "XL";
  }
  if (n <= 44) return "XS";
  if (n <= 46) return "S";
  if (n <= 48) return "M";
  if (n <= 50) return "L";
  if (n <= 52) return "XL";
  return "XXL";
}

/** UK/US label shown on conversion cards (shirt neck inches / chest drop). */
export function ukUsFor(sizeLabel: string, group: SizeChart["groups"]): string {
  const n = parseSizeNum(sizeLabel);
  if (n === null) return "";
  if (group === "shirts") {
    const inches = n / 2.54;
    const halves = [13, 13.5, 14, 14.5, 15, 15.5, 16, 16.5, 17, 17.5, 18];
    const nearest = halves.reduce((a, b) => (Math.abs(b - inches) < Math.abs(a - inches) ? b : a));
    return nearest % 1 === 0 ? `${nearest}` : `${Math.floor(nearest)}½`;
  }
  return `${Math.max(34, n - 10)}`;
}

export const MEASUREMENT_INFO: Record<string, { text: string; diagram: string }> = {
  collar: {
    text: "Measure around the base of the neck where the collar sits, keeping two fingers of room.",
    diagram: "M6 20 Q20 30 34 20 M6 20 L6 12 M34 20 L34 12",
  },
  chest: {
    text: "Measure around the fullest part of the chest, under the arms, keeping the tape level.",
    diagram: "M6 16 L34 16 M10 12 L10 20 M30 12 L30 20",
  },
  shoulder: {
    text: "Measure straight across the back from one shoulder tip to the other.",
    diagram: "M4 14 L36 14 M8 10 L8 18 M32 10 L32 18",
  },
  waist: {
    text: "Measure around the natural waistline, at the height where the trousers sit.",
    diagram: "M6 16 L34 16 M17 10 L17 22",
  },
  jacketWaist: {
    text: "Measure around the jacket at its waist seam, keeping the tape level with the body.",
    diagram: "M6 16 L34 16 M17 10 L17 22",
  },
  back: {
    text: "Measure down the centre back from the base of the collar to the hem.",
    diagram: "M20 6 L20 30 M16 10 L20 6 L24 10 M16 26 L20 30 L24 26",
  },
  jacketLength: {
    text: "Measure down the centre back from the base of the collar to the bottom of the jacket.",
    diagram: "M20 6 L20 30 M16 10 L20 6 L24 10 M16 26 L20 30 L24 26",
  },
  front: {
    text: "Measure down the front from the top of the shoulder to the point of the hem.",
    diagram: "M20 6 L20 30 M16 10 L20 6 L24 10",
  },
  sleeve: {
    text: "Measure from the shoulder tip down the outside of the arm to the wrist bone.",
    diagram: "M8 8 L28 24 M8 8 L4 16 M28 24 L33 19",
  },
  upperArm: {
    text: "Measure around the fullest part of the upper arm, just below the shoulder.",
    diagram: "M8 22 Q20 10 32 22 M8 22 L8 28 M32 22 L32 28",
  },
  hip: {
    text: "Measure around the fullest part of the hip, keeping the tape level.",
    diagram: "M6 16 L34 16 M17 10 L17 22",
  },
  thigh: {
    text: "Measure around the thigh at its fullest point, below the crotch.",
    diagram: "M10 8 C4 18 4 26 10 32 M30 8 C36 18 36 26 30 32",
  },
  inseam: {
    text: "Measure from the crotch seam down the inside of the leg to the ankle.",
    diagram: "M20 6 L14 30 M20 6 L26 30",
  },
  rise: {
    text: "Measure from the centre front waistband down to the crotch seam.",
    diagram: "M16 8 L16 28 M16 8 L24 8",
  },
  opening: {
    text: "Measure straight across the bottom of the trouser leg, edge to edge.",
    diagram: "M8 26 L32 26 M8 22 L8 30 M32 22 L32 30",
  },
};

export function measurementInfo(key: string, name: string): { text: string; diagram: string } {
  return (
    MEASUREMENT_INFO[key] ?? {
      text: `Measure the ${name.toLowerCase()} following the garment's natural line, keeping the tape level and not pulled tight.`,
      diagram: "M6 16 L34 16 M17 10 L17 22",
    }
  );
}
