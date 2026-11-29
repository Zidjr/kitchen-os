import type { Capability, EquipmentItem } from "food-core";

export const PRIMARY_PAN_EQUIPMENT_ID = "deep_nonstick_pan";
export const PAN_SPECS_STORAGE_KEY = "kitchen-os:pan-specs";

export type PanGeometry = "deep_lid" | "deep_open" | "flat_open";
export type PanMaterial = "granite" | "nonstick" | "stainless" | "cast_iron" | "carbon_steel";
export type PanDiameterCm = 20 | 26 | 30;

export interface PanSpecifications {
  readonly geometry: PanGeometry;
  readonly material: PanMaterial;
  readonly diameterCm: PanDiameterCm;
}

export const DEFAULT_PAN_SPECIFICATIONS: PanSpecifications = {
  geometry: "deep_lid",
  material: "granite",
  diameterCm: 26,
};

export interface PanOptionMeta<T extends string | number> {
  readonly value: T;
  readonly labelEn: string;
  readonly labelAr: string;
}

export const PAN_GEOMETRY_OPTIONS: readonly PanOptionMeta<PanGeometry>[] = [
  { value: "deep_lid", labelEn: "Deep with Lid", labelAr: "غويطة بغطاء" },
  { value: "deep_open", labelEn: "Deep Open", labelAr: "غويطة بدون غطاء" },
  { value: "flat_open", labelEn: "Flat / Tawa / Crepe", labelAr: "مسطّحة / تيفال كريب" },
];

export const PAN_MATERIAL_OPTIONS: readonly PanOptionMeta<PanMaterial>[] = [
  { value: "granite", labelEn: "Granite", labelAr: "جرانيت" },
  { value: "nonstick", labelEn: "Nonstick", labelAr: "تيفال مانع للالتصاق" },
  { value: "stainless", labelEn: "Stainless Steel", labelAr: "ستانلس ستيل" },
  { value: "cast_iron", labelEn: "Cast Iron", labelAr: "حديد زهر" },
  { value: "carbon_steel", labelEn: "Carbon Steel", labelAr: "فولاذ كربوني" },
];

export const PAN_DIAMETER_OPTIONS: readonly PanOptionMeta<PanDiameterCm>[] = [
  { value: 20, labelEn: "Small (20 cm)", labelAr: "صغيرة (20 سم)" },
  { value: 26, labelEn: "Medium (24–26 cm)", labelAr: "متوسطة (24–26 سم)" },
  { value: 30, labelEn: "Large (28–30+ cm)", labelAr: "كبيرة (28–30+ سم)" },
];

/**
 * Pure capability derivation from user's configured pan geometry.
 * - deep_lid supports both DEEP_PAN simmering and COVERED_SKILLET steam-cooking.
 * - deep_open supports DEEP_PAN only (no fitted lid for COVERED_SKILLET).
 * - flat_open cannot safely simmer deep batches or trap steam without a deep vessel/lid.
 */
export function derivePanCapabilities(specs: PanSpecifications): readonly Capability[] {
  switch (specs.geometry) {
    case "deep_lid":
      return ["DEEP_PAN", "COVERED_SKILLET"];
    case "deep_open":
      return ["DEEP_PAN"];
    case "flat_open":
      return [];
  }
}

export function formatPanSpecSummary(specs: PanSpecifications, locale: "en" | "ar"): string {
  const isAr = locale === "ar";
  const geo = PAN_GEOMETRY_OPTIONS.find((opt) => opt.value === specs.geometry);
  const mat = PAN_MATERIAL_OPTIONS.find((opt) => opt.value === specs.material);
  const size =
    specs.diameterCm === 20
      ? isAr
        ? "20 سم"
        : "20 cm"
      : specs.diameterCm === 30
        ? isAr
          ? "28–30+ سم"
          : "28–30+ cm"
        : isAr
          ? "24–26 سم"
          : "24–26 cm";
  const geoLabel = geo ? (isAr ? geo.labelAr : geo.labelEn) : "";
  const matLabel = mat ? (isAr ? mat.labelAr : mat.labelEn) : "";
  return `${geoLabel} · ${matLabel} · ${size}`;
}

export function describePanCapabilityImpact(
  specs: PanSpecifications,
  locale: "en" | "ar",
): { readonly tone: "sage" | "amber"; readonly text: string } {
  const isAr = locale === "ar";
  const batchHint =
    specs.diameterCm === 20
      ? isAr
        ? "مقاس ٢٠ سم مثالي لوجبة فردية؛ اقسم التحضير المسبق على دفعتين."
        : "20 cm fits single servings cleanly; split 4+ serving prep batches into 2 rounds."
      : specs.diameterCm === 30
        ? isAr
          ? "مقاس ٢٨–٣٠ سم يغطي تحضير أسبوعي كامل في دفعة واحدة بدون زحمة."
          : "28–30+ cm handles full multi-serving prep batches in one round with crisp searing."
        : isAr
          ? "مقاس ٢٤–٢٦ سم متوازن للتحضير المسبق اليومي."
          : "24–26 cm is balanced for daily cooking and standard prep batches.";

  if (specs.geometry === "deep_lid") {
    return {
      tone: "sage",
      text: isAr
        ? `مفعّل: طهي عميق + طهي مغطى بالبخار (بديل الميكروويف والفرن). ${batchHint}`
        : `Supports Deep Simmering & Covered Skillet steaming (microwave/oven workaround). ${batchHint}`,
    };
  }

  if (specs.geometry === "deep_open") {
    return {
      tone: "amber",
      text: isAr
        ? `مفعّل: الطهي العميق فقط — وصفات البخار المغطى تحتاج غطاء أو طبق معدني مقلوب. ${batchHint}`
        : `Deep Pan active only — covered-skillet steam recipes are locked until you add a lid (or makeshift heatproof plate cover). ${batchHint}`,
    };
  }

  return {
    tone: "amber",
    text: isAr
      ? `الطاسة المسطّحة ممتازة للشوي السريع والبيض، لكن وصفات التسبيك العميق والطهي المغطى تتقفل تلقائياً لحماية الخطة. ${batchHint}`
      : `Flat pans excel at quick searing & eggs, while deep-simmer and covered-skillet recipes lock automatically so uncookable dishes stay out of your plan. ${batchHint}`,
  };
}

/**
 * Returns a catalog copy with the primary pan's capabilities and user-facing label derived from panSpecs.
 */
export function applyPanSpecsToCatalog(
  catalog: readonly EquipmentItem[],
  specs: PanSpecifications,
): readonly EquipmentItem[] {
  const derivedCaps = derivePanCapabilities(specs);
  return catalog.map((item) => {
    if (item.id !== PRIMARY_PAN_EQUIPMENT_ID) {
      return item;
    }
    return {
      ...item,
      name: "Skillet & Pan",
      name_ar: "طاسة طهي",
      capabilities: [...derivedCaps],
    };
  });
}

function isPanGeometry(value: unknown): value is PanGeometry {
  return value === "deep_lid" || value === "deep_open" || value === "flat_open";
}

function isPanMaterial(value: unknown): value is PanMaterial {
  return (
    value === "granite" ||
    value === "nonstick" ||
    value === "stainless" ||
    value === "cast_iron" ||
    value === "carbon_steel"
  );
}

function isPanDiameterCm(value: unknown): value is PanDiameterCm {
  return value === 20 || value === 26 || value === 30;
}

export function readPanSpecs(): PanSpecifications {
  if (typeof window === "undefined") {
    return DEFAULT_PAN_SPECIFICATIONS;
  }
  try {
    const raw = window.localStorage.getItem(PAN_SPECS_STORAGE_KEY);
    if (!raw) return DEFAULT_PAN_SPECIFICATIONS;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return DEFAULT_PAN_SPECIFICATIONS;
    const candidate = parsed as Record<string, unknown>;
    return {
      geometry: isPanGeometry(candidate.geometry)
        ? candidate.geometry
        : DEFAULT_PAN_SPECIFICATIONS.geometry,
      material: isPanMaterial(candidate.material)
        ? candidate.material
        : DEFAULT_PAN_SPECIFICATIONS.material,
      diameterCm: isPanDiameterCm(candidate.diameterCm)
        ? candidate.diameterCm
        : DEFAULT_PAN_SPECIFICATIONS.diameterCm,
    };
  } catch {
    return DEFAULT_PAN_SPECIFICATIONS;
  }
}

export function writePanSpecs(specs: PanSpecifications): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PAN_SPECS_STORAGE_KEY, JSON.stringify(specs));
  } catch {
    // Ignore restricted localStorage environments.
  }
}
