import { useEffect, useMemo, useState } from "react";
import {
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
import { Button, Card, Icon } from "../components/index.js";
import { normalizeArabicSearch } from "../design/formatNumber.js";
import {
  ensureRetentionWorkspaceReady,
  getStoragePortKey,
  type ReadyRetentionWorkspace,
} from "../state/todayBatchModel.js";
import { persistRecipeMediaUpdate } from "../storage/workspaceStorage.js";
import { AddRecipeModal } from "./AddRecipeModal.js";
import { DishCard } from "./media/DishCard.js";
import {
  buildComponentDetailTarget,
  buildMealDetailTarget,
  RecipeDetailDrawer,
  type RecipeDetailTarget,
} from "./RecipeDetailDrawer.js";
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
  readonly detailTarget: RecipeDetailTarget;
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
  const [reloadNonce, setReloadNonce] = useState(0);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<CodexFilter>("all");
  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(null);
  const [sheetDensity, setSheetDensity] = useState<"guided" | "pro">("guided");
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [mediaOverrides, setMediaOverrides] = useState<Readonly<Record<string, RecipeMedia>>>({});
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isAr = locale === "ar";

  const handleRecipePhotoUnlocked = (recipeId: string, nextMedia: RecipeMedia) => {
    setMediaOverrides((prev) => ({ ...prev, [recipeId]: nextMedia }));
    const current = readyState;
    if (!current) return;
    void persistRecipeMediaUpdate({
      port: storagePort,
      snapshot: current.snapshot,
      recipeId,
      nextMedia,
    }).then((res) => {
      if (!res.ok) return;
      const nextSnap = res.value;
      setReadyState((prev) =>
        prev
          ? {
              ...prev,
              snapshot: nextSnap,
              activePlan: nextSnap.activePlan ?? prev.activePlan,
            }
          : prev,
      );
    });
  };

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
  }, [storagePort, reloadNonce]);

  const entries = useMemo<readonly CodexEntry[]>(() => {
    if (!readyState) return [];
    const { snapshot, masteryMap } = readyState;
    const loadoutRes = deriveLoadout(snapshot.profile.owned_equipment_ids, snapshot.equipment);
    const userCaps = new Set<Capability>(loadoutRes.ok ? loadoutRes.value.capabilities : []);
    const compMap = new Map(snapshot.components.map((c) => [c.id, c]));
    const ingMap = new Map(snapshot.ingredients.map((i) => [i.id, i]));

    const mealEntries: CodexEntry[] = snapshot.meals.map((meal) => {
      const playRes = evaluateMealPlayability(meal, compMap, userCaps);
      const status: PlayabilityStatus = playRes.ok ? playRes.value.status : "LOCKED";
      const masteryLevel: MasteryLevel = (masteryMap[meal.id]?.level ??
        masteryMap[meal.component_ids[0] ?? ""]?.level ??
        1) as MasteryLevel;

      const detailTarget = buildMealDetailTarget({
        meal,
        componentsById: compMap,
        ingredientsById: ingMap,
        currency: snapshot.profile.currency,
        mediaOverride: mediaOverrides[meal.id],
      });

      return {
        id: meal.id,
        kind: "meal",
        titleEn: detailTarget.titleEn,
        titleAr: detailTarget.titleAr,
        prepMin: detailTarget.prepMin,
        proteinG: detailTarget.proteinG,
        fatG: detailTarget.fatG,
        costEgp: detailTarget.costEgp,
        slot: meal.slot,
        status,
        requiredCaps: meal.required_caps ?? [],
        masteryLevel,
        media: detailTarget.media,
        detailTarget,
      };
    });

    const compEntries: CodexEntry[] = snapshot.components.map((comp) => {
      const playRes = evaluateComponentPlayability(comp, userCaps);
      const status: PlayabilityStatus = playRes.ok ? playRes.value.status : "LOCKED";
      const masteryLevel: MasteryLevel = (masteryMap[comp.id]?.level ?? 1) as MasteryLevel;
      const detailTarget = buildComponentDetailTarget({
        component: comp,
        ingredientsById: ingMap,
        mediaOverride: mediaOverrides[comp.id],
      });

      return {
        id: comp.id,
        kind: "component",
        titleEn: detailTarget.titleEn,
        titleAr: detailTarget.titleAr,
        prepMin: detailTarget.prepMin,
        proteinG: detailTarget.proteinG,
        fatG: detailTarget.fatG,
        costEgp: detailTarget.costEgp,
        role: comp.role,
        status,
        requiredCaps: comp.required_caps,
        masteryLevel,
        media: detailTarget.media,
        detailTarget,
      };
    });

    const hasRealPhoto = (entry: CodexEntry): boolean =>
      entry.media?.image_source !== undefined &&
      entry.media.image_source !== "blueprint" &&
      Boolean(entry.media.image_path || entry.media.blob_key);

    return [
      ...mealEntries.filter(hasRealPhoto),
      ...mealEntries.filter((e) => !hasRealPhoto(e)),
      ...compEntries.filter(hasRealPhoto),
      ...compEntries.filter((e) => !hasRealPhoto(e)),
    ];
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
          <Card
            surface="warning"
            padding="md"
            title={isAr ? "تعذر تحميل الوصفات" : "Could Not Load Recipes"}
          >
            <p>{errorMsg}</p>
          </Card>
        ) : (
          <Card
            surface="inset"
            padding="md"
            title={isAr ? "جاري تحميل الوصفات" : "Loading Recipes"}
          >
            <p>
              {isAr
                ? "بنشوف الوصفات المناسبة لمعدات مطبخك..."
                : "Checking which recipes match your kitchen gear..."}
            </p>
          </Card>
        )}
      </main>
    );
  }

  const filterOptions: readonly {
    readonly id: CodexFilter;
    readonly en: string;
    readonly ar: string;
  }[] = [
    { id: "all", en: "All", ar: "الكل" },
    { id: "playable", en: "Ready with Your Gear", ar: "متاح بمعداتك" },
    { id: "workaround", en: "Stovetop Workaround", ar: "بطريقة بديلة" },
    { id: "locked", en: "Locked", ar: "مقفول" },
    { id: "batch_bases", en: "Prep Ahead", ar: "تحضير مسبق" },
    { id: "desserts", en: "Sweet Treats", ar: "حلويات" },
  ];

  return (
    <main className={styles.viewRoot} data-testid="recipe-codex-view">
      <div className={styles.controlsBar}>
        <div className={styles.searchActionRow}>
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
                isAr
                  ? "ابحث في الوصفات أو التحضير المسبق..."
                  : "Search recipes or prep-ahead bases..."
              }
              aria-label={isAr ? "بحث في الوصفات" : "Search recipes"}
            />
          </div>

          <Button
            variant="primary"
            size="md"
            data-testid="codex-add-recipe-button"
            onClick={() => setAddModalOpen(true)}
          >
            <Icon name="plus" size="sm" rtl="never" />
            <span>{isAr ? "إضافة وصفة" : "Add Recipe"}</span>
          </Button>
        </div>

        <div
          className={styles.filterRail}
          role="tablist"
          aria-label={isAr ? "تصفية الوصفات" : "Filter recipes"}
        >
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
            ? "مفيش وصفات مطابقة للبحث أو التصنيف ده."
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
              onPhotoUnlocked={(nextMedia) => handleRecipePhotoUnlocked(entry.id, nextMedia)}
              onOpenDetails={() => {
                setSheetDensity(entry.masteryLevel >= 3 ? "pro" : "guided");
                setSelectedEntryId(entry.id);
              }}
              onUnlockGear={onNavigateGear}
            />
          ))}
        </div>
      )}

      <RecipeDetailDrawer
        recipe={selectedEntry?.detailTarget ?? null}
        storagePort={storagePort}
        locale={locale}
        currency={readyState.snapshot.profile.currency}
        initialDensity={sheetDensity}
        testIdPrefix="codex-sheet"
        dialogTestId="codex-recipe-sheet"
        onClose={() => setSelectedEntryId(null)}
        onStartCook={onNavigateBatch}
        onPhotoUnlocked={handleRecipePhotoUnlocked}
      />

      <AddRecipeModal
        open={addModalOpen}
        storagePort={storagePort}
        ingredients={readyState.snapshot.ingredients}
        locale={locale}
        onSaved={() => {
          setAddModalOpen(false);
          setReloadNonce((n) => n + 1);
        }}
        onClose={() => setAddModalOpen(false)}
      />
    </main>
  );
}
