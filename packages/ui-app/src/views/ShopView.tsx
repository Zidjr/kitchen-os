import { useMemo, useState } from "react";
import { Check, Flame, RotateCcw, Upload } from "lucide-react";
import {
  buildGrocerySummary,
  formatMoney,
  formatPriceRange,
  parseExternalPriceList,
  type Aisle,
  type Ingredient,
  type PriceMode,
  type Recipe,
  type ShoppingItem,
  type UserProfile,
  type WeeklyPlan,
} from "food-core";
import { Button, FilterPill, HeroDisplay, ModalSheet } from "../components/Primitives.js";
import { aisleLabel, dayName } from "../i18n.js";
import styles from "./views.module.css";

type ShopTab = "to_buy" | "have_it" | "pantry" | "prep";

export function ShopView({
  plan,
  profile,
  recipesMap,
  ingredients,
  ingredientsMap,
  checkedIds,
  priceOverrides,
  onToggleChecked,
  onUpdatePrice,
  onMergePriceOverrides,
  onResetPrices,
  onChangePriceMode,
  onOpenRecipe,
}: {
  readonly plan: WeeklyPlan;
  readonly profile: UserProfile;
  readonly recipesMap: ReadonlyMap<string, Recipe>;
  readonly ingredients: readonly Ingredient[];
  readonly ingredientsMap: ReadonlyMap<string, Ingredient>;
  readonly checkedIds: ReadonlySet<string>;
  readonly priceOverrides: Readonly<Record<string, number>>;
  readonly onToggleChecked: (ingredientId: string) => void;
  readonly onUpdatePrice: (ingredientId: string, unitPriceEgp: number) => void;
  readonly onMergePriceOverrides: (next: Readonly<Record<string, number>>) => void;
  readonly onResetPrices: () => void;
  readonly onChangePriceMode: (mode: PriceMode) => void;
  readonly onOpenRecipe: (recipe: Recipe, servings: number, startCookMode?: boolean) => void;
}) {
  const [tab, setTab] = useState<ShopTab>("to_buy");
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState("");
  const [importStatus, setImportStatus] = useState<string | null>(null);

  const lang = profile.language;
  const isAr = lang === "ar";
  const hidePrices = profile.price_mode === "hidden";

  const summary = useMemo(
    () =>
      buildGrocerySummary({
        plan,
        recipesMap,
        ingredientsMap,
        checkedIds,
        priceOverrides,
        priceMode: profile.price_mode,
      }),
    [plan, recipesMap, ingredientsMap, checkedIds, priceOverrides, profile.price_mode],
  );

  const visibleItems = useMemo(() => {
    if (tab === "to_buy") return summary.items.filter((i) => !i.checked);
    if (tab === "have_it") return summary.items.filter((i) => i.checked);
    if (tab === "pantry") return summary.pantry_items;
    return [];
  }, [summary.items, summary.pantry_items, tab]);

  const groupedByAisle = useMemo(() => {
    const map = new Map<Aisle, ShoppingItem[]>();
    for (const item of visibleItems) {
      const list = map.get(item.aisle) ?? [];
      list.push(item);
      map.set(item.aisle, list);
    }
    return Array.from(map.entries());
  }, [visibleItems]);

  const hasPriceOverrides = Object.keys(priceOverrides).length > 0;
  const remainingCount = summary.item_count - summary.checked_count;

  const handleApplyImport = () => {
    const res = parseExternalPriceList(importText, ingredients);
    if (res.count === 0) {
      setImportStatus(
        isAr
          ? 'لم يتم التعرف على أصناف. استخدم صيغة: eggs,155 أو JSON مثل {"eggs": 155}'
          : 'No matching items found. Try CSV lines like `eggs,155` or JSON `{"eggs": 155}`.',
      );
      return;
    }
    onMergePriceOverrides(res.matched);
    if (profile.price_mode === "hidden") {
      onChangePriceMode("local_market");
    }
    setImportStatus(
      isAr
        ? `تم تحديث أسعار ${res.count} صنف من القائمة المستوردة ✓`
        : `Updated ${res.count} item prices from your sheet ✓`,
    );
    setImportText("");
  };

  const handleFileUpload = async (file: File | undefined) => {
    if (!file) return;
    const text = await file.text();
    setImportText(text);
  };

  const heroAside = hidePrices
    ? `(${remainingCount} ${isAr ? "أصناف باقية" : "ITEMS LEFT"})`
    : `(${formatPriceRange(summary.to_buy_low_egp, summary.to_buy_high_egp, profile.currency, lang)})`;

  const heroSubtitle = hidePrices
    ? isAr
      ? `${remainingCount} صنف أسبوعي طازج · بوحدات السوق الفعلية (بيض بالطبق، تونة بالعلبة، لبن باللتر)`
      : `${remainingCount} weekly essentials in real market units (eggs by carton, tuna by can, milk by liter)`
    : isAr
      ? `نطاق تقديري لأن الأسعار بتتغير من محل للتاني · عدّل أي سعر بوحدته أو استورد قائمة أسعار محلك`
      : `Estimated range — prices vary across Egypt stores. Edit any unit price or import your store price sheet.`;

  return (
    <main className={styles.page} data-testid="shop-view">
      <HeroDisplay
        eyebrow={
          hidePrices
            ? isAr
              ? "بوحدات السوق الحقيقية · بدون أسعار"
              : "REAL MARKET UNITS · PRICES HIDDEN"
            : profile.price_mode === "supermarket"
              ? isAr
                ? "أسعار تقديرية · سوبرماركت / طلبات مارت"
                : "ESTIMATED · SUPERMARKET / TALABAT MART"
              : isAr
                ? "أسعار تقديرية · السوق المحلي المصري"
                : "ESTIMATED · LOCAL EGYPT MARKET"
        }
        title={isAr ? "المشتريات" : "GROCERY RUN"}
        aside={heroAside}
        subtitle={heroSubtitle}
        leftImage="/recipes/comp_baneh_pan_sear_neutral.webp"
        rightImage="/recipes/comp_steamed_rice_batch.webp"
        actions={
          <div
            className={styles.rowWrap}
            data-testid="shop-price-controls"
            style={{ justifyContent: "center" }}
          >
            <FilterPill
              active={profile.price_mode === "local_market"}
              onClick={() => onChangePriceMode("local_market")}
              data-testid="price-mode-local"
            >
              {isAr ? "السوق المحلي (~)" : "LOCAL MARKET (~)"}
            </FilterPill>
            <FilterPill
              active={profile.price_mode === "supermarket"}
              onClick={() => onChangePriceMode("supermarket")}
              data-testid="price-mode-supermarket"
            >
              {isAr ? "سوبرماركت / طلبات (~)" : "SUPERMARKET / TALABAT (~)"}
            </FilterPill>
            <FilterPill
              active={profile.price_mode === "hidden"}
              onClick={() => onChangePriceMode("hidden")}
              data-testid="price-mode-hidden"
            >
              {isAr ? "إخفاء الأسعار" : "HIDE PRICES"}
            </FilterPill>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setImportStatus(null);
                setImportOpen(true);
              }}
              data-testid="open-price-import-btn"
            >
              <Upload size={14} />
              <span>{isAr ? "استيراد أسعار JSON/CSV" : "IMPORT PRICES"}</span>
            </Button>
          </div>
        }
      />

      <div className={styles.toolbar}>
        <div className={styles.rowWrap}>
          <FilterPill
            active={tab === "to_buy"}
            onClick={() => setTab("to_buy")}
            data-testid="shop-tab-to-buy"
          >
            {isAr ? `المشتريات الأسبوعية (${remainingCount})` : `WEEKLY BUY (${remainingCount})`}
          </FilterPill>
          <FilterPill
            active={tab === "have_it"}
            onClick={() => setTab("have_it")}
            data-testid="shop-tab-have-it"
          >
            {isAr
              ? `عندي في البيت (${summary.checked_count})`
              : `ALREADY HAVE (${summary.checked_count})`}
          </FilterPill>
          <FilterPill
            active={tab === "pantry"}
            onClick={() => setTab("pantry")}
            data-testid="shop-tab-pantry"
          >
            {isAr
              ? `خزين البيت (${summary.pantry_items.length})`
              : `PANTRY STAPLES (${summary.pantry_items.length})`}
          </FilterPill>
          <FilterPill
            active={tab === "prep"}
            onClick={() => setTab("prep")}
            data-testid="shop-tab-prep"
          >
            {isAr
              ? `خطة التحضير والعلب (${summary.prep_tasks.length})`
              : `BULK PREP (${summary.prep_tasks.length})`}
          </FilterPill>
        </div>

        {hasPriceOverrides && !hidePrices ? (
          <Button variant="ghost" size="sm" onClick={onResetPrices}>
            <RotateCcw size={14} />
            <span>{isAr ? "رجّع الأسعار التقديرية" : "RESET CUSTOM PRICES"}</span>
          </Button>
        ) : null}
      </div>

      {tab === "pantry" ? (
        <div className={styles.noticeBanner}>
          <span>
            {isAr
              ? "دي أساسيات بتقعد أسابيع في البيت (زيت زيتون، طحينة، كاكاو، واي بروتين) — مفصولة عن فاتورة الأسبوع عشان متضخمش الحساب على الفاضي."
              : "Multi-week staples (olive oil, tahini, cocoa, whey tub) are separated from your weekly checkout so 1 tbsp doesn't inflate your weekly bill."}
          </span>
        </div>
      ) : null}

      {tab === "prep" ? (
        <section className={styles.mealList}>
          {summary.prep_tasks.length === 0 ? (
            <p className={styles.mutedText}>
              {isAr
                ? "مفيش وجبات متكررة الأسبوع ده. استخدم زر 'كررها ٣ أيام' في الخطة عشان توفر وقت الطبخ."
                : "No repeated batch meals yet. Use 'Stamp 3 Days' in Plan to cook once and pack multiple containers."}
            </p>
          ) : (
            summary.prep_tasks.map((task) => {
              const recipe = recipesMap.get(task.recipe_id);
              return (
                <article key={task.recipe_id} className={styles.aisleCard}>
                  <div className={styles.aisleHeader}>
                    <div>
                      <span className={styles.slotTag}>
                        {isAr
                          ? `${task.containers_count} علب`
                          : `${task.containers_count} CONTAINERS`}
                      </span>
                      <h3 className={styles.aisleName} style={{ marginTop: 6 }}>
                        {isAr ? task.name_ar : task.name_en}
                      </h3>
                    </div>
                    <span className={`${styles.statChip} numeric`}>
                      {task.total_time_min} {isAr ? "د" : "min"}
                    </span>
                  </div>

                  <p className={styles.mutedText}>
                    {isAr ? "أيام الأكل: " : "Days: "}
                    {task.day_indices.map((d) => dayName(d, lang)).join(" · ")}
                  </p>

                  <div className={styles.statChips}>
                    {task.ingredients_summary.map((ing) => (
                      <span key={ing.ingredient_id} className={styles.statChip}>
                        {isAr ? ing.name_ar : ing.name_en}:{" "}
                        <strong>{isAr ? ing.human_qty_ar : ing.human_qty_en}</strong>
                      </span>
                    ))}
                  </div>

                  {recipe ? (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => onOpenRecipe(recipe, task.total_servings, true)}
                    >
                      <Flame size={14} />
                      <span>
                        {isAr
                          ? `ابدأ تحضير الكمية (${task.total_servings}×)`
                          : `COOK BULK BATCH (${task.total_servings}×)`}
                      </span>
                    </Button>
                  ) : null}
                </article>
              );
            })
          )}
        </section>
      ) : groupedByAisle.length === 0 ? (
        <div className={styles.aisleCard}>
          <p className={styles.mutedText}>
            {tab === "to_buy"
              ? isAr
                ? "خلصت كل المشتريات! كل الأصناف متعلم عليها في البيت."
                : "All items checked off — you're stocked up!"
              : isAr
                ? "مفيش أصناف هنا حالياً."
                : "No items in this section yet."}
          </p>
        </div>
      ) : (
        <section className={styles.aisleGrid}>
          {groupedByAisle.map(([aisle, items]) => (
            <div key={aisle} className={styles.aisleCard}>
              <div className={styles.aisleHeader}>
                <h2 className={styles.aisleName}>{aisleLabel(aisle, lang)}</h2>
                <span className={`${styles.statChip} numeric`}>{items.length}</span>
              </div>

              {items.map((item) => (
                <div key={item.ingredient_id} className={styles.shopRow}>
                  <button
                    type="button"
                    className={styles.shopCheckBtn}
                    onClick={() => onToggleChecked(item.ingredient_id)}
                    data-testid={`shop-item-${item.ingredient_id}`}
                  >
                    <span
                      className={`${styles.checkSquare} ${item.checked ? styles.checkSquareChecked : ""}`}
                    >
                      {item.checked ? <Check size={14} /> : null}
                    </span>
                    <div>
                      <div className={item.checked ? styles.shopNameChecked : ""}>
                        <strong>{isAr ? item.name_ar : item.name_en}</strong>
                      </div>
                      <div className={styles.mutedText} style={{ fontSize: 13 }}>
                        <strong>{isAr ? item.buy_display_ar : item.buy_display_en}</strong>
                        {!hidePrices ? (
                          <>
                            {" · "}
                            <span className="numeric">
                              {item.has_user_price
                                ? `${formatMoney(item.total_cost_egp, profile.currency, lang)} ✓`
                                : formatPriceRange(
                                    item.total_cost_low_egp,
                                    item.total_cost_high_egp,
                                    profile.currency,
                                    lang,
                                  )}
                            </span>
                          </>
                        ) : null}
                      </div>
                    </div>
                  </button>

                  {!hidePrices ? (
                    <label
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "flex-end",
                        gap: 2,
                        fontSize: 11,
                      }}
                    >
                      <span className={styles.mutedText}>
                        {isAr ? `سعر ${item.price_unit_ar}` : `/${item.price_unit_en}`}
                      </span>
                      <input
                        type="number"
                        inputMode="decimal"
                        min={1}
                        className={`${styles.priceInput} numeric`}
                        value={item.has_user_price ? item.unit_price_egp : ""}
                        placeholder={`${item.unit_price_low_egp}-${item.unit_price_high_egp}`}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          if (Number.isFinite(val) && val > 0) {
                            onUpdatePrice(item.ingredient_id, val);
                          }
                        }}
                        aria-label={`${isAr ? item.name_ar : item.name_en} price per ${item.price_unit_en}`}
                      />
                    </label>
                  ) : null}
                </div>
              ))}
            </div>
          ))}
        </section>
      )}

      {/* External Price Sheet Importer (Talabat Mart / Carrefour Egypt / Custom JSON or CSV) */}
      <ModalSheet
        open={importOpen}
        title={
          isAr ? "استيراد قائمة أسعار محلك (JSON / CSV)" : "IMPORT STORE PRICE SHEET (JSON / CSV)"
        }
        onClose={() => setImportOpen(false)}
      >
        <p className={styles.mutedText}>
          {isAr
            ? "الأسعار في مصر بتتغير باستمرار ومفيش API رسمي مفتوح لطلبات أو كارفور. لو عندك ملف أسعار JSON أو CSV (من طلبات مارت، كارفور، أو أسعار محلك)، الزقه هنا أو ارفع الملف وهيتطبق فوراً بوحدات كل صنف (طبق البيض، علبة التونة، كيلو الفراخ...)."
            : "Egypt prices vary across stores and apps like Talabat Mart / Carrefour don't offer open APIs. Paste or upload any JSON/CSV price sheet to override unit prices instantly."}
        </p>

        <div className={styles.rowWrap}>
          <label style={{ cursor: "pointer" }}>
            <input
              type="file"
              accept=".json,.csv,.txt,application/json,text/csv"
              style={{ display: "none" }}
              onChange={(e) => void handleFileUpload(e.target.files?.[0])}
            />
            <span
              className={styles.statChip}
              style={{ padding: "8px 12px", display: "inline-flex", gap: 6 }}
            >
              <Upload size={14} />
              <span>{isAr ? "اختر ملف JSON / CSV" : "CHOOSE JSON / CSV FILE"}</span>
            </span>
          </label>
          <Button
            variant="blush"
            size="sm"
            onClick={() =>
              setImportText(
                "eggs,155\nchicken_breast,245\ntuna_canned,45\nskim_milk,52\nwhite_rice,30\nquraish,110",
              )
            }
          >
            {isAr ? "جرّب مثال جاهز" : "LOAD SAMPLE CSV"}
          </Button>
        </div>

        <textarea
          rows={6}
          className={styles.fieldInput}
          placeholder={
            'eggs,155\nchicken_breast,245\ntuna_canned,45\n# أو JSON مثل: {"eggs": 155, "صدور فراخ مخلية": 245}'
          }
          value={importText}
          onChange={(e) => setImportText(e.target.value)}
          data-testid="price-import-textarea"
        />

        {importStatus ? <p className={styles.mutedText}>{importStatus}</p> : null}

        <div className={styles.rowBetween}>
          <Button variant="ghost" onClick={() => setImportOpen(false)}>
            {isAr ? "إغلاق" : "CLOSE"}
          </Button>
          <Button
            variant="primary"
            onClick={handleApplyImport}
            data-testid="price-import-apply-btn"
          >
            {isAr ? "تطبيق الأسعار" : "APPLY PRICES"}
          </Button>
        </div>
      </ModalSheet>
    </main>
  );
}
