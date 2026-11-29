import { useEffect, useMemo, useState } from "react";
import {
  calculateMealEconomics,
  deriveLoadout,
  evaluateComponentPlayability,
  evaluateMealPlayability,
  type AssemblyMeal,
  type BatchComponent,
  type Capability,
  type MasteryLevel,
  type PlayabilityStatus,
  type RecipeMedia,
} from "food-core";
import type { StoragePort } from "storage-local";
import { Button, Card, Icon, MetricPill } from "../components/index.js";
import { normalizeArabicSearch } from "../design/formatNumber.js";
import { NumericStat } from "../design/NumericStat.js";
import {
  ensureRetentionWorkspaceReady,
  getStoragePortKey,
  type ReadyRetentionWorkspace,
} from "../state/todayBatchModel.js";
import { DishCard } from "./media/DishCard.js";
import { RecipePlateMedia } from "./media/RecipePlateMedia.js";
import styles from "./RecipeCodexView.module.css";

export type CodexFilter = "all" | "playable" | "workaround" | "locked" | "batch_bases" | "desserts";

export interface CodexEntry {
  readonly id: string;
  readonly kind: "meal" | "component";
  readonly titleEn: string;
  readonly titleAr: string;
  readonly prepMin: number;
  readonly proteinG: number;
  readonly fatG: number;
  readonly costEgp: number;
  readonly slot?: AssemblyMeal["slot"];
  readonly role?: BatchComponent["role"];
  readonly status: PlayabilityStatus;
  readonly requiredCaps: readonly Capability[];
  readonly masteryLevel: MasteryLevel;
  readonly media?: RecipeMedia;
  readonly ingredientLines: readonly {
    readonly id: string;
    readonly nameEn: string;
    readonly nameAr: string;
    readonly grams: number;
  }[];
  readonly guidedStepsEn: readonly string[];
  readonly guidedStepsAr: readonly string[];
}

export interface RecipeCodexViewProps {
  readonly storagePort: StoragePort;
  readonly locale: "en" | "ar";
  readonly onNavigateGear?: () => void;
  readonly onNavigateBatch?: () => void;
}

export function RecipeCodexView({
  storagePort,
  locale,
  onNavigateGear,
  onNavigateBatch,
}: RecipeCodexViewProps) {
  return (
    <RecipeCodexSession
      key={getStoragePortKey(storagePort)}
      storagePort={storagePort}
      locale={locale}
      onNavigateGear={onNavigateGear}
      onNavigateBatch={onNavigateBatch}
    />
  );
}

function RecipeCodexSession({
  storagePort,
  locale,
  onNavigateGear,
  onNavigateBatch,
}: RecipeCodexViewProps) {
  const [readyState, setReadyState] = useState<ReadyRetentionWorkspace | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<CodexFilter>("all");
  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(null);
  const [sheetDensity, setSheetDensity] = useState<"guided" | "pro">("guided");
  const [mediaOverrides, setMediaOverrides] = useState<Readonly<Record<string, RecipeMedia>>>({});
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isAr = locale === "ar";

  useEffect(() => {
    let cancelled = false;
    void ensureRetentionWorkspaceReady(storagePort)
      .then((res) => {
        if (cancelled) return;
        if (!res.ok) {
          setErrorMsg(`${res.error.code}: ${res.error.message}`);
          return;
        }
        setReadyState(res.value);
        setErrorMsg(null);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setErrorMsg(error instanceof Error ? error.message : String(error));
      });
    return () => {
      cancelled = true;
    };
  }, [storagePort]);

  useEffect(() => {
    if (!selectedEntryId) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSelectedEntryId(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedEntryId]);

  const entries = useMemo<readonly CodexEntry[]>(() => {
    if (!readyState) return [];
    const { snapshot, masteryMap } = readyState;
    const loadoutRes = deriveLoadout(snapshot.profile.owned_equipment_ids, snapshot.equipment);
    const userCaps = new Set<Capability>(loadoutRes.ok ? loadoutRes.value.capabilities : []);
    const compMap = new Map(snapshot.components.map((c) => [c.id, c]));
    const ingMap = new Map(snapshot.ingredients.map((i) => [i.id, i]));

    const mealEntries: CodexEntry[] = snapshot.meals.map((meal) => {
      const playRes = evaluateMealPlayability(meal, compMap, userCaps);
      const econRes = calculateMealEconomics(
        meal,
        compMap,
        ingMap,
        snapshot.profile.currency,
      );
      const status: PlayabilityStatus = playRes.ok ? playRes.value.status : "LOCKED";
      const masteryLevel: MasteryLevel = (masteryMap[meal.id]?.level ??
        masteryMap[meal.component_ids[0] ?? ""]?.level ??
        1) as MasteryLevel;

      const allUsages = [
        ...(meal.finisher_usages ?? []),
        ...meal.component_ids.flatMap((cid) => compMap.get(cid)?.ingredient_usages ?? []),
      ];
      const ingredientLines = allUsages.map((u) => {
        const ing = ingMap.get(u.ingredient_id);
        return {
          id: u.ingredient_id,
          nameEn: ing?.name ?? u.ingredient_id,
          nameAr: ing?.name_ar ?? ing?.name ?? u.ingredient_id,
          grams: u.grams_per_serving,
        };
      });

      const compNamesEn = meal.component_ids.map((cid) => compMap.get(cid)?.name ?? cid).join(" + ");
      const compNamesAr = meal.component_ids
        .map((cid) => compMap.get(cid)?.name_ar ?? compMap.get(cid)?.name ?? cid)
        .join(" + ");

      return {
        id: meal.id,
        kind: "meal",
        titleEn: meal.name ?? meal.id,
        titleAr: meal.name_ar ?? meal.name ?? meal.id,
        prepMin: meal.assembly_min,
        proteinG: econRes.ok ? Math.round(econRes.value.protein_g * 10) / 10 : 0,
        fatG: econRes.ok ? Math.round(econRes.value.fat_g * 10) / 10 : 0,
        costEgp: econRes.ok ? Math.round(econRes.value.consumed_cost * 10) / 10 : 0,
        slot: meal.slot,
        status,
        requiredCaps: meal.required_caps ?? [],
        masteryLevel,
        media: mediaOverrides[meal.id] ?? meal.media,
        ingredientLines,
        guidedStepsEn: [
          `Gather prepped batch bases: ${compNamesEn}.`,
          `Heat or assemble in ${meal.assembly_min} min using at most ${meal.dish_count} dish(es).`,
          `Finish with ${meal.flavor_profile.replace(/_/g, " ").toLowerCase()} seasoning and serve.`,
        ],
        guidedStepsAr: [
          `جهّز المكونات المحضرة مسبقاً: ${compNamesAr}.`,
          `سخّن أو جمّع الطبق خلال ${meal.assembly_min} د باستخدام ${meal.dish_count} وعاء على الأكثر.`,
          `أضف اللمسة النهائية وقدّم الطبق ساخناً أو بارداً حسب الوصفة.`,
        ],
      };
    });

    const compEntries: CodexEntry[] = snapshot.components.map((comp) => {
      const playRes = evaluateComponentPlayability(comp, userCaps);
      const status: PlayabilityStatus = playRes.ok ? playRes.value.status : "LOCKED";
      const masteryLevel: MasteryLevel = (masteryMap[comp.id]?.level ?? 1) as MasteryLevel;
      let proteinG = 0;
      let fatG = 0;
      let costEgp = 0;
      const ingredientLines = (comp.ingredient_usages ?? []).map((u) => {
        const ing = ingMap.get(u.ingredient_id);
        if (ing) {
          proteinG += (ing.protein_100g * u.grams_per_serving) / 100;
          fatG += (ing.fat_100g * u.grams_per_serving) / 100;
          costEgp += (ing.region_price_per_kg * u.grams_per_serving) / 1000;
        }
        return {
          id: u.ingredient_id,
          nameEn: ing?.name ?? u.ingredient_id,
          nameAr: ing?.name_ar ?? ing?.name ?? u.ingredient_id,
          grams: u.grams_per_serving,
        };
      });

      return {
        id: comp.id,
        kind: "component",
        titleEn: comp.name ?? comp.id,
        titleAr: comp.name_ar ?? comp.name ?? comp.id,
        prepMin: comp.active_prep_min + comp.passive_cook_min,
        proteinG: Math.round(proteinG * 10) / 10,
        fatG: Math.round(fatG * 10) / 10,
        costEgp: Math.round(costEgp * 10) / 10,
        role: comp.role,
        status,
        requiredCaps: comp.required_caps,
        masteryLevel,
        media: mediaOverrides[comp.id] ?? comp.media,
        ingredientLines,
        guidedStepsEn: [
          `Active prep (${comp.active_prep_min} min): weigh and season base ingredients.`,
          `Passive cook (${comp.passive_cook_min} min): simmer or rest on single heat lane.`,
          `Store cooled batch in fridge for up to ${comp.fridge_life_days} days.`,
        ],
        guidedStepsAr: [
          `تحضير نشط (${comp.active_prep_min} د): وزّن وتبّل المكونات الأساسية.`,
          `تسوية هادئة (${comp.passive_cook_min} د): اتركه ينضج على شعلة واحدة.`,
          `احفظ الكمية بعد التبريد في الثلاجة حتى ${comp.fridge_life_days} أيام.`,
        ],
      };
    });

    return [...mealEntries, ...compEntries];
  }, [readyState, mediaOverrides]);

  const filteredEntries = useMemo(() => {
    const normQuery = normalizeArabicSearch(searchQuery);
    return entries.filter((entry) => {
      if (activeFilter === "playable" && entry.status === "LOCKED") return false;
      if (activeFilter === "workaround" && entry.status !== "WORKAROUND_UNLOCKED") return false;
      if (activeFilter === "locked" && entry.status !== "LOCKED") return false;
      if (activeFilter === "batch_bases" && entry.kind !== "component") return false;
      if (activeFilter === "desserts" && entry.slot !== "DESSERT") return false;

      if (normQuery.length > 0) {
        const hayEn = normalizeArabicSearch(entry.titleEn);
        const hayAr = normalizeArabicSearch(entry.titleAr);
        return hayEn.includes(normQuery) || hayAr.includes(normQuery);
      }
      return true;
    });
  }, [entries, activeFilter, searchQuery]);

  const selectedEntry = useMemo(
    () => entries.find((e) => e.id === selectedEntryId) ?? null,
    [entries, selectedEntryId],
  );

  if (!readyState) {
    return (
      <main className={styles.viewRoot} data-testid="recipe-codex-view">
        {errorMsg ? (
          <Card surface="warning" padding="md" title={isAr ? "خطأ تحميل" : "Codex Load Error"}>
            <p>{errorMsg}</p>
          </Card>
        ) : (
          <Card surface="inset" padding="md" title={isAr ? "جارٍ تحميل دليل الوصفات" : "Loading Recipe Codex"}>
            <p>{isAr ? "يتم فحص توافق الوصفات مع أدواتك..." : "Evaluating recipes against your kitchen hardware..."}</p>
          </Card>
        )}
      </main>
    );
  }

  const filterOptions: readonly { readonly id: CodexFilter; readonly en: string; readonly ar: string }[] = [
    { id: "all", en: "All", ar: "الكل" },
    { id: "playable", en: "Playable", ar: "متاحة الآن" },
    { id: "workaround", en: "Workaround", ar: "بديل الطاسة" },
    { id: "locked", en: "Locked", ar: "مغلقة" },
    { id: "batch_bases", en: "Batch Bases", ar: "مكونات مسبقة" },
    { id: "desserts", en: "Desserts", ar: "تحلية بروتين" },
  ];

  return (
    <main className={styles.viewRoot} data-testid="recipe-codex-view">
      <div className={styles.controlsBar}>
        <div className={styles.searchWrap}>
          <span className={styles.searchIcon} aria-hidden="true">
            <Icon name="search" size="sm" rtl="never" />
          </span>
          <input
            type="search"
            className={styles.searchInput}
            data-testid="codex-search-input"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              isAr ? "ابحث في الوصفات (يدعم البحث العربي)..." : "Search recipes or batch bases..."
            }
            aria-label={isAr ? "بحث في دليل الوصفات" : "Search Recipe Codex"}
          />
        </div>

        <div className={styles.filterRail} role="tablist" aria-label={isAr ? "تصفية الوصفات" : "Filter recipes"}>
          {filterOptions.map((chip) => {
            const active = activeFilter === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`codex-filter-${chip.id}`}
                className={
                  active ? `${styles.filterChip} ${styles.filterChipActive}` : styles.filterChip
                }
                onClick={() => setActiveFilter(chip.id)}
              >
                {isAr ? chip.ar : chip.en}
              </button>
            );
          })}
        </div>
      </div>

      {filteredEntries.length === 0 ? (
        <div className={styles.emptyState} data-testid="codex-empty-state">
          {isAr
            ? "لا توجد وصفات مطابقة لهذا الفلتر أو البحث."
            : "No recipes match this search or filter."}
        </div>
      ) : (
        <div className={styles.codexGrid} data-testid="codex-grid">
          {filteredEntries.map((entry) => (
            <DishCard
              key={entry.id}
              recipeId={entry.id}
              title={isAr ? entry.titleAr : entry.titleEn}
              prepMin={entry.prepMin}
              proteinG={entry.proteinG}
              fatG={entry.fatG}
              costEgp={entry.costEgp}
              currency={readyState.snapshot.profile.currency}
              masteryLevel={entry.masteryLevel}
              playabilityStatus={entry.status}
              requiredCaps={entry.requiredCaps}
              slot={entry.slot}
              role={entry.role}
              media={entry.media}
              storage={storagePort}
              lang={locale}
              onOpenDetails={() => {
                setSheetDensity(entry.masteryLevel >= 3 ? "pro" : "guided");
                setSelectedEntryId(entry.id);
              }}
              onUnlockGear={onNavigateGear}
            />
          ))}
        </div>
      )}

      {selectedEntry ? (
        <div
          className={styles.sheetBackdrop}
          data-testid="codex-sheet-backdrop"
          onClick={() => setSelectedEntryId(null)}
        >
          <div
            className={styles.sheetPanel}
            role="dialog"
            aria-modal="true"
            aria-labelledby="codex-sheet-title"
            data-testid="codex-recipe-sheet"
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.sheetHeader}>
              <h2 id="codex-sheet-title" className={styles.sheetTitle} dir="auto">
                {isAr ? selectedEntry.titleAr : selectedEntry.titleEn}
              </h2>
              <Button
                variant="quiet"
                size="md"
                data-testid="codex-sheet-close"
                onClick={() => setSelectedEntryId(null)}
              >
                <Icon name="x" size="sm" rtl="never" />
              </Button>
            </div>

            <RecipePlateMedia
              recipeId={selectedEntry.id}
              title={isAr ? selectedEntry.titleAr : selectedEntry.titleEn}
              media={selectedEntry.media}
              storage={storagePort}
              lang={locale}
              slot={selectedEntry.slot}
              role={selectedEntry.role}
              requiredCaps={selectedEntry.requiredCaps}
              showCaptureControls={true}
              onPhotoUnlocked={(nextMedia) =>
                setMediaOverrides((prev) => ({ ...prev, [selectedEntry.id]: nextMedia }))
              }
            />

            <div className={styles.modeTabs}>
              <Button
                variant={sheetDensity === "guided" ? "primary" : "secondary"}
                size="md"
                data-testid="codex-sheet-guided-tab"
                onClick={() => setSheetDensity("guided")}
              >
                {isAr ? "وضع موجّه (Guided)" : "Guided Steps"}
              </Button>
              <Button
                variant={sheetDensity === "pro" ? "primary" : "secondary"}
                size="md"
                data-testid="codex-sheet-pro-tab"
                onClick={() => setSheetDensity("pro")}
              >
                {isAr ? "بطاقة محترف (Pro)" : "Pro Ticket"}
              </Button>
            </div>

            {sheetDensity === "guided" ? (
              <ol className={styles.stepList} data-testid="codex-sheet-guided-list">
                {(isAr ? selectedEntry.guidedStepsAr : selectedEntry.guidedStepsEn).map((step) => (
                  <li key={step} dir="auto">
                    {step}
                  </li>
                ))}
              </ol>
            ) : (
              <div className={styles.proTicket} data-testid="codex-sheet-pro-ticket">
                <MetricPill
                  label={isAr ? "الزمن الكلي" : "Total Time"}
                  value={String(selectedEntry.prepMin)}
                  unit={isAr ? "د" : "min"}
                  tone="sage"
                  compact
                />
                {selectedEntry.ingredientLines.map((line) => (
                  <div key={line.id} className={styles.proTicketRow}>
                    <span dir="auto">{isAr ? line.nameAr : line.nameEn}</span>
                    <NumericStat value={line.grams} unit={isAr ? "جم" : "g"} lang={locale} />
                  </div>
                ))}
              </div>
            )}

            <div className={styles.sheetActions}>
              {onNavigateBatch ? (
                <Button
                  variant="primary"
                  size="lg"
                  fullWidth
                  data-testid="codex-start-cook-button"
                  onClick={() => {
                    setSelectedEntryId(null);
                    onNavigateBatch();
                  }}
                >
                  {isAr ? "ابدأ التجهيز الآن" : "Start Cooking"}
                </Button>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </main>
  );
}
