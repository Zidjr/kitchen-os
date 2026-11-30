import type { GuideLocale, MentalModelItem } from "../../state/guideBrochureContent.js";
import styles from "./GuideDiagrams.module.css";

export function MentalModelDiagram({
  id,
  locale,
}: {
  readonly id: MentalModelItem["id"];
  readonly locale: GuideLocale;
}) {
  const isAr = locale === "ar";

  if (id === "capability_gating") {
    return (
      <div className={styles.diagramWrap} aria-hidden="true">
        <svg className={styles.diagramSvg} viewBox="0 0 360 120">
          <rect x="6" y="16" width="96" height="88" rx="8" className={styles.boxFill} />
          <text x="54" y="42" textAnchor="middle" className={styles.svgTitle}>
            {isAr ? "أدواتك" : "Your Gear"}
          </text>
          <text x="54" y="64" textAnchor="middle" className={styles.svgSub}>
            {isAr ? "شعلة + طاسة" : "Hotplate + Pan"}
          </text>
          <text x="54" y="84" textAnchor="middle" className={styles.svgSub}>
            {isAr ? "كبة + مضرب" : "Chopper + Mixer"}
          </text>

          <path d="M104 60 H130" className={styles.connectorLine} />

          <rect x="132" y="28" width="88" height="64" rx="8" className={styles.boxAccentTerracotta} />
          <text x="176" y="56" textAnchor="middle" className={styles.svgTitle}>
            {isAr ? "فلتر القدرات" : "Capability"}
          </text>
          <text x="176" y="76" textAnchor="middle" className={styles.svgSub}>
            {isAr ? "تطابق فوري" : "Matcher"}
          </text>

          <path d="M222 60 L244 26 M222 60 H244 M222 60 L244 94" className={styles.connectorLine} />

          <rect x="246" y="10" width="108" height="28" rx="6" className={styles.boxAccentSage} />
          <text x="300" y="28" textAnchor="middle" className={styles.svgTitle}>
            {isAr ? "جاهزة للطبخ" : "Unlocked"}
          </text>

          <rect x="246" y="46" width="108" height="28" rx="6" className={styles.boxAccentHoney} />
          <text x="300" y="64" textAnchor="middle" className={styles.svgTitle}>
            {isAr ? "بديل الطاسة" : "Pan Workaround"}
          </text>

          <rect x="246" y="82" width="108" height="28" rx="6" className={styles.boxDashed} />
          <text x="300" y="100" textAnchor="middle" className={styles.svgSub}>
            {isAr ? "مقفولة (فرن)" : "Locked (Oven)"}
          </text>
        </svg>
      </div>
    );
  }

  if (id === "anti_boredom") {
    return (
      <div className={styles.diagramWrap} aria-hidden="true">
        <svg className={styles.diagramSvg} viewBox="0 0 360 120">
          <rect x="8" y="14" width="164" height="44" rx="8" className={styles.boxAccentSage} />
          <text x="90" y="34" textAnchor="middle" className={styles.svgTitle}>
            {isAr ? "الموجة أ · الأيام 1–3" : "Wave A · Days 1–3"}
          </text>
          <text x="90" y="50" textAnchor="middle" className={styles.svgSub}>
            {isAr ? "فراخ مشوية + فول + زبادي" : "Chicken + Foul + Yogurt"}
          </text>

          <rect x="188" y="14" width="164" height="44" rx="8" className={styles.boxAccentHoney} />
          <text x="270" y="34" textAnchor="middle" className={styles.svgTitle}>
            {isAr ? "الموجة ب · الأيام 4–7" : "Wave B · Days 4–7"}
          </text>
          <text x="270" y="50" textAnchor="middle" className={styles.svgSub}>
            {isAr ? "عدس + بيض + صوص طحينة" : "Lentils + Eggs + Tahini"}
          </text>

          <path d="M90 60 V76 H270 V60" className={styles.connectorLine} />

          <rect x="38" y="78" width="284" height="32" rx="8" className={styles.boxFill} />
          <text x="180" y="98" textAnchor="middle" className={styles.svgTitle}>
            {isAr
              ? "ذاكرة 14 يوم: تنويع البروتين والصوص والقوام تلقائياً"
              : "14-Day Cooldown: Auto-Rotates Protein, Sauce & Texture"}
          </text>
        </svg>
      </div>
    );
  }

  return (
    <div className={styles.diagramWrap} aria-hidden="true">
      <svg className={styles.diagramSvg} viewBox="0 0 360 120">
        <rect x="8" y="24" width="102" height="72" rx="8" className={styles.boxAccentSage} />
        <text x="59" y="54" textAnchor="middle" className={styles.svgTitle}>
          {isAr ? "متصفحك" : "IndexedDB"}
        </text>
        <text x="59" y="74" textAnchor="middle" className={styles.svgSub}>
          {isAr ? "الخطط والصور" : "Plans & Photos"}
        </text>

        <path d="M112 60 H134" className={styles.connectorLine} />

        <rect x="136" y="24" width="96" height="72" rx="8" className={styles.boxFill} />
        <text x="184" y="54" textAnchor="middle" className={styles.svgTitle}>
          {isAr ? "أوفلاين كامل" : "Offline PWA"}
        </text>
        <text x="184" y="74" textAnchor="middle" className={styles.svgSub}>
          {isAr ? "42 صورة طبق" : "42 Dish Photos"}
        </text>

        <path d="M234 60 H256" className={styles.connectorLine} />

        <rect x="258" y="24" width="94" height="72" rx="8" className={styles.boxAccentTerracotta} />
        <text x="305" y="54" textAnchor="middle" className={styles.svgTitle}>
          {isAr ? "نسخة JSON" : "JSON Backup"}
        </text>
        <text x="305" y="74" textAnchor="middle" className={styles.svgSub}>
          {isAr ? "تصدير واستعادة" : "Export / Restore"}
        </text>
      </svg>
    </div>
  );
}

/**
 * Deterministic 21x21 Version-1 geometric QR-style matrix for clean print reference.
 * Uses pure currentColor squares so dark/light and print modes stay razor-sharp.
 */
const QR_MATRIX: readonly string[] = [
  "111111101011001111111",
  "100000100100101000001",
  "101110101110001011101",
  "101110100011001011101",
  "101110101001101011101",
  "100000100110001000001",
  "111111101010101111111",
  "000000001100100000000",
  "101101110011011010110",
  "010010001100100101001",
  "110110110110110110101",
  "001001001001001001010",
  "101101110101101101101",
  "000000001010010001010",
  "111111100110101011001",
  "100000101001010100110",
  "101110101101101110101",
  "101110100010010001011",
  "101110101101101011100",
  "100000100100010100010",
  "111111101011011011011",
];

export function BrochureQrCode({ label }: { readonly label: string }) {
  return (
    <span className={styles.qrFrame} role="img" aria-label={label}>
      <svg className={styles.qrSvg} viewBox="0 0 21 21" shapeRendering="crispEdges">
        {QR_MATRIX.map((row, y) =>
          row.split("").map((cell, x) =>
            cell === "1" ? (
              <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill="currentColor" />
            ) : null,
          ),
        )}
      </svg>
    </span>
  );
}
