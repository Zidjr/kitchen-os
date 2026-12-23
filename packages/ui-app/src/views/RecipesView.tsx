import { useMemo, useState, type FormEvent } from "react";
import { Flame, Plus, Search, SlidersHorizontal, Trash2, X } from "lucide-react";
import {
  computeRecipeMacros,
  formatPriceRange,
  isRecipeCompatible,
  type Ingredient,
  type Recipe,
  type RecipeCategory,
  type UserProfile,
} from "food-core";
import type { KitchenStore } from "storage-local";
import {
  Button,
  CategoryTabs,
  FilterPill,
  HeroDisplay,
  ModalSheet,
  RecipePhoto,
} from "../components/Primitives.js";
import { categoryLabel } from "../i18n.js";
import styles from "./views.module.css";

type TabFilter = RecipeCategory | "all" | "custom";
type QuickTag = "gear_ok" | "quick" | "no_cook" | "batch";
type SortMode = "default" | "protein" | "time";

function normalizeSearch(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[\u064B-\u065F\u0640]/g, "")
    .trim();
}

function filterRecipesList(
  recipes: readonly Recipe[],
  cat: TabFilter,
  tags: ReadonlySet<QuickTag>,
  query: string,
  sortMode: SortMode,
  profile: UserProfile,
  ingredientsMap: ReadonlyMap<string, Ingredient>,
  priceOverrides: Readonly<Record<string, number>>,
): readonly Recipe[] {
  const q = normalizeSearch(query);
  const out = recipes.filter((r) => {
    if (cat === "custom" && !r.is_custom) return false;
    if (cat !== "all" && cat !== "custom" && r.category !== cat) return false;

    if (tags.has("gear_ok") && !isRecipeCompatible(r, profile.owned_gear, profile.dislikes)) {
      return false;
    }
    if (tags.has("quick") && r.prep_min + r.cook_min > 15) return false;
    if (tags.has("no_cook") && !r.gear.includes("no_cook")) return false;
    if (tags.has("batch") && r.batch_yield_servings < 2) return false;

    if (q.length > 0) {
      const hay = normalizeSearch(
        `${r.name_ar} ${r.name_en} ${r.subtitle_ar ?? ""} ${r.subtitle_en ?? ""}`,
      );
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (sortMode === "time") {
    return [...out].sort((a, b) => a.prep_min + a.cook_min - (b.prep_min + b.cook_min));
  }
  if (sortMode === "protein") {
    return [...out].sort((a, b) => {
      const pa = computeRecipeMacros(a, ingredientsMap, 1, priceOverrides, profile.price_mode);
      const pb = computeRecipeMacros(b, ingredientsMap, 1, priceOverrides, profile.price_mode);
      return pb.protein_g - pa.protein_g;
    });
  }
  return out;
}

export function RecipesView({
  recipes,
  profile,
  ingredientsMap,
  priceOverrides,
  store,
  onOpenRecipe,
  onOpenBuilder,
  onDeleteCustomRecipe,
}: {
  readonly recipes: readonly Recipe[];
  readonly profile: UserProfile;
  readonly ingredientsMap: ReadonlyMap<string, Ingredient>;
  readonly priceOverrides: Readonly<Record<string, number>>;
  readonly store: KitchenStore;
  readonly onOpenRecipe: (recipe: Recipe, servings: number, startCookMode?: boolean) => void;
  readonly onOpenBuilder: () => void;
  readonly onDeleteCustomRecipe: (recipeId: string) => void;
}) {
  const [activeCat, setActiveCat] = useState<TabFilter>("all");
  const [query, setQuery] = useState("");
  const [activeTags, setActiveTags] = useState<ReadonlySet<QuickTag>>(() => new Set());
  const [sortMode, setSortMode] = useState<SortMode>("default");

  // Bottom-sheet filter draft state (for mobile thumb-friendly filtering)
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [draftCat, setDraftCat] = useState<TabFilter>("all");
  const [draftTags, setDraftTags] = useState<ReadonlySet<QuickTag>>(() => new Set());
  const [draftSort, setDraftSort] = useState<SortMode>("default");

  const lang = profile.language;
  const isAr = lang === "ar";

  const toggleTag = (tag: QuickTag) => {
    setActiveTags((prev) => {
      const next = new Set(prev);
      if (next.has(tag)) next.delete(tag);
      else next.add(tag);
      return next;
    });
  };

  const toggleDraftTag = (tag: QuickTag) => {
    setDraftTags((prev) => {
      const next = new Set(prev);
      if (next.has(tag)) next.delete(tag);
      else next.add(tag);
      return next;
    });
  };

  const openFilterSheet = () => {
    setDraftCat(activeCat);
    setDraftTags(new Set(activeTags));
    setDraftSort(sortMode);
    setFilterSheetOpen(true);
  };

  const applyFilterSheet = () => {
    setActiveCat(draftCat);
    setActiveTags(new Set(draftTags));
    setSortMode(draftSort);
    setFilterSheetOpen(false);
  };

  const clearDraftFilters = () => {
    setDraftCat("all");
    setDraftTags(new Set());
    setDraftSort("default");
  };

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (typeof document !== "undefined" && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  };

  const categoryTabs = useMemo(() => {
    const counts: Record<TabFilter, number> = {
      all: recipes.length,
      breakfast: 0,
      main: 0,
      snack: 0,
      sweet: 0,
      custom: 0,
    };
    for (const r of recipes) {
      counts[r.category] += 1;
      if (r.is_custom) counts.custom += 1;
    }
    const order: readonly TabFilter[] = ["all", "breakfast", "main", "snack", "sweet", "custom"];
    return order.map((id) => ({
      id,
      label: categoryLabel(id, lang),
      count: counts[id],
    }));
  }, [recipes, lang]);

  const filtered = useMemo(
    () =>
      filterRecipesList(
        recipes,
        activeCat,
        activeTags,
        query,
        sortMode,
        profile,
        ingredientsMap,
        priceOverrides,
      ),
    [recipes, activeCat, activeTags, query, sortMode, profile, ingredientsMap, priceOverrides],
  );

  const draftPreviewCount = useMemo(
    () =>
      filterRecipesList(
        recipes,
        draftCat,
        draftTags,
        query,
        draftSort,
        profile,
        ingredientsMap,
        priceOverrides,
      ).length,
    [recipes, draftCat, draftTags, query, draftSort, profile, ingredientsMap, priceOverrides],
  );

  const quickTagOptions: readonly {
    readonly id: QuickTag;
    readonly ar: string;
    readonly en: string;
  }[] = [
    { id: "gear_ok", ar: "بمعداتي", en: "My Gear" },
    { id: "quick", ar: "≤ ١٥ دقيقة", en: "≤ 15 min" },
    { id: "no_cook", ar: "بدون طبخ", en: "No Cook" },
    { id: "batch", ar: "تحضير مسبق", en: "Batch Friendly" },
  ];

  const activeFilterCount =
    (activeCat !== "all" ? 1 : 0) + activeTags.size + (sortMode !== "default" ? 1 : 0);

  const hasActiveChips = activeFilterCount > 0 || query.trim().length > 0;

  return (
    <main className={styles.page} data-testid="recipes-view">
      <HeroDisplay
        eyebrow={isAr ? "منيو أطباق عالية البروتين" : "Signature High-Protein Menu"}
        title={isAr ? "المنيو والوصفات" : "Menu & Recipes"}
        aside={`${recipes.length} ${isAr ? "طبق جاهز" : "dishes"}`}
        subtitle={
          isAr
            ? "استعرض كل الأطباق بالماكروز الدقيقة ووقت التحضير — أو أضف طبقك الخاص للمنيو."
            : "Browse every dish with live macros and prep time — or add your own custom recipe to the menu."
        }
        leftImage="/recipes/meal_bf_skillet_oat_egg_flatcake.webp"
        rightImage="/recipes/meal_quraish_cocoa_protein_mousse.webp"
        actions={
          <Button
            variant="primary"
            size="lg"
            onClick={onOpenBuilder}
            data-testid="open-recipe-builder-btn"
          >
            <Plus size={16} aria-hidden="true" />
            <span>{isAr ? "أضف طبقك الخاص" : "Add Custom Dish"}</span>
          </Button>
        }
      />

      {/* Desktop Inline Tabs + Search + Filter Pills (>= 768px intact) */}
      <div className={styles.desktopOnly}>
        <CategoryTabs items={categoryTabs} activeId={activeCat} onSelect={setActiveCat} />

        <div className={styles.toolbar}>
          <form className={styles.searchForm} onSubmit={handleSearchSubmit}>
            <div className={styles.searchInputWrap}>
              <Search size={16} className={styles.searchIcon} aria-hidden="true" />
              <input
                type="search"
                inputMode="search"
                enterKeyHint="search"
                className={styles.searchInput}
                style={{ paddingInlineStart: 36 }}
                placeholder={
                  isAr ? "ابحث عن فراخ، تونة، قريش، شوفان..." : "Search chicken, tuna, oats..."
                }
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                data-testid="recipe-search-input"
              />
            </div>
            <Button type="submit" variant="ghost" size="sm" aria-label={isAr ? "بحث" : "Search"}>
              <Search size={15} aria-hidden="true" />
              <span>{isAr ? "بحث" : "Search"}</span>
            </Button>
          </form>

          <div className={styles.rowWrap}>
            {quickTagOptions.map((t) => (
              <FilterPill key={t.id} active={activeTags.has(t.id)} onClick={() => toggleTag(t.id)}>
                {isAr ? t.ar : t.en}
              </FilterPill>
            ))}
          </div>
        </div>
      </div>

      {/* Mobile Sticky Search + Filter Sheet Trigger (< 768px) */}
      <div className={styles.mobileStickyBar}>
        <form className={styles.searchForm} onSubmit={handleSearchSubmit}>
          <div className={styles.searchInputWrap}>
            <Search size={16} className={styles.searchIcon} aria-hidden="true" />
            <input
              type="search"
              inputMode="search"
              enterKeyHint="search"
              className={styles.searchInput}
              style={{ paddingInlineStart: 36 }}
              placeholder={isAr ? "ابحث عن طبق..." : "Search menu..."}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              data-testid="mobile-recipe-search-input"
            />
          </div>
          <Button
            type="submit"
            variant="primary"
            size="sm"
            aria-label={isAr ? "تنفيذ البحث" : "Submit Search"}
            data-testid="mobile-search-submit-btn"
          >
            <Search size={16} aria-hidden="true" />
          </Button>
        </form>

        <Button
          variant={activeFilterCount > 0 ? "accent" : "ghost"}
          size="sm"
          onClick={openFilterSheet}
          data-testid="recipes-filter-btn"
        >
          <SlidersHorizontal size={16} aria-hidden="true" />
          <span>{isAr ? "تصفية" : "Filter"}</span>
          {activeFilterCount > 0 ? (
            <span className={`${styles.filterCountBadge} numeric`}>{activeFilterCount}</span>
          ) : null}
        </Button>
      </div>

      {/* Active Removable Filter Chips Strip */}
      {hasActiveChips ? (
        <div className={styles.activeChipStrip} data-testid="active-filter-chips">
          {activeCat !== "all" ? (
            <button type="button" className={styles.activeChip} onClick={() => setActiveCat("all")}>
              <span>{categoryLabel(activeCat, lang)}</span>
              <X size={14} aria-hidden="true" />
            </button>
          ) : null}
          {Array.from(activeTags).map((tag) => {
            const meta = quickTagOptions.find((t) => t.id === tag);
            return (
              <button
                key={tag}
                type="button"
                className={styles.activeChip}
                onClick={() => toggleTag(tag)}
              >
                <span>{meta ? (isAr ? meta.ar : meta.en) : tag}</span>
                <X size={14} aria-hidden="true" />
              </button>
            );
          })}
          {sortMode !== "default" ? (
            <button
              type="button"
              className={styles.activeChip}
              onClick={() => setSortMode("default")}
            >
              <span>
                {sortMode === "protein"
                  ? isAr
                    ? "الأعلى بروتين"
                    : "Most Protein"
                  : isAr
                    ? "الأسرع تحضيراً"
                    : "Fastest Prep"}
              </span>
              <X size={14} aria-hidden="true" />
            </button>
          ) : null}
          {query.trim().length > 0 ? (
            <button type="button" className={styles.activeChip} onClick={() => setQuery("")}>
              <span>“{query.trim()}”</span>
              <X size={14} aria-hidden="true" />
            </button>
          ) : null}
        </div>
      ) : null}

      {filtered.length === 0 ? (
        <div className={styles.aisleCard}>
          <p className={styles.mutedText}>
            {isAr
              ? "مفيش أطباق مطابقة للفلتر ده. جرّب تمسح البحث أو تضيف طبقك بنفسك!"
              : "No dishes match your current filter. Clear filters or add your own dish."}
          </p>
        </div>
      ) : (
        <section className={styles.recipeGrid}>
          {filtered.map((recipe, idx) => {
            const hidePrices = profile.price_mode === "hidden";
            const macros = computeRecipeMacros(
              recipe,
              ingredientsMap,
              1,
              priceOverrides,
              profile.price_mode,
            );
            const totalMin = recipe.prep_min + recipe.cook_min;

            return (
              <article
                key={recipe.id}
                className={styles.recipeCard}
                data-testid={`recipe-card-${recipe.id}`}
              >
                <div
                  className={styles.recipeCardImgWrap}
                  onClick={() => onOpenRecipe(recipe, 1, false)}
                >
                  <RecipePhoto
                    src={recipe.image_path}
                    blobKey={recipe.photo_blob_key}
                    store={store}
                    priority={idx < 4}
                    alt={isAr ? recipe.name_ar : recipe.name_en}
                    className={styles.recipeCardImg}
                  />
                  <span className={`${styles.recipeTimeBadge} numeric`}>
                    {totalMin} {isAr ? "د" : "min"}
                  </span>
                </div>

                <div className={styles.recipeCardBody}>
                  <button
                    type="button"
                    className={styles.recipeCardTitleBtn}
                    onClick={() => onOpenRecipe(recipe, 1, false)}
                  >
                    <h3 className={styles.recipeCardTitle}>
                      {isAr ? recipe.name_ar : recipe.name_en}
                    </h3>
                  </button>

                  <div className={styles.statChips}>
                    <span className={`${styles.statChip} ${styles.statChipStrong} numeric`}>
                      {Math.round(macros.protein_g)}g P
                    </span>
                    <span className={`${styles.macroInline} numeric`}>{macros.kcal} kcal</span>
                    {!hidePrices ? (
                      <span className={`${styles.statChip} numeric`}>
                        {formatPriceRange(
                          macros.cost_low_egp,
                          macros.cost_high_egp,
                          profile.currency,
                          lang,
                        )}
                      </span>
                    ) : null}
                  </div>

                  <div className={styles.recipeCardActions}>
                    <Button
                      variant="primary"
                      size="sm"
                      fullWidth
                      onClick={() => onOpenRecipe(recipe, 1, true)}
                    >
                      <Flame size={13} aria-hidden="true" />
                      <span>{isAr ? "اطبخ" : "Cook"}</span>
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className={styles.desktopOnlyInlineBtn}
                      onClick={() => onOpenRecipe(recipe, 1, false)}
                    >
                      {isAr ? "التفاصيل" : "Details"}
                    </Button>
                  </div>

                  {recipe.is_custom ? (
                    <Button
                      variant="blush"
                      size="sm"
                      fullWidth
                      onClick={() => onDeleteCustomRecipe(recipe.id)}
                    >
                      <Trash2 size={13} />
                      <span>{isAr ? "حذف الطبق" : "Delete"}</span>
                    </Button>
                  ) : null}
                </div>
              </article>
            );
          })}
        </section>
      )}

      {/* Mobile Filter Bottom Sheet */}
      <ModalSheet
        open={filterSheetOpen}
        title={isAr ? "تصفية المنيو" : "Filter Menu"}
        onClose={() => setFilterSheetOpen(false)}
        footer={
          <>
            <Button
              variant="ghost"
              size="lg"
              onClick={clearDraftFilters}
              data-testid="filter-clear-btn"
            >
              {isAr ? "مسح الكل" : "Clear"}
            </Button>
            <Button
              variant="primary"
              size="lg"
              fullWidth
              onClick={applyFilterSheet}
              data-testid="filter-show-results-btn"
            >
              {isAr ? `عرض النتائج (${draftPreviewCount})` : `Show Results (${draftPreviewCount})`}
            </Button>
          </>
        }
      >
        <div>
          <p className={styles.mutedText} style={{ marginBottom: 8 }}>
            {isAr ? "التصنيف" : "Category"}
          </p>
          <div className={styles.rowWrap}>
            {categoryTabs.map((cat) => (
              <FilterPill
                key={cat.id}
                active={draftCat === cat.id}
                onClick={() => setDraftCat(cat.id)}
                data-testid={`filter-cat-${cat.id}`}
              >
                {cat.label} ({cat.count})
              </FilterPill>
            ))}
          </div>
        </div>

        <div>
          <p className={styles.mutedText} style={{ marginBottom: 8 }}>
            {isAr ? "خصائص سريعة" : "Quick Filters"}
          </p>
          <div className={styles.rowWrap}>
            {quickTagOptions.map((t) => (
              <FilterPill
                key={t.id}
                active={draftTags.has(t.id)}
                onClick={() => toggleDraftTag(t.id)}
                data-testid={`filter-tag-${t.id}`}
              >
                {isAr ? t.ar : t.en}
              </FilterPill>
            ))}
          </div>
        </div>

        <div>
          <p className={styles.mutedText} style={{ marginBottom: 8 }}>
            {isAr ? "ترتيب حسب" : "Sort by"}
          </p>
          <div className={styles.rowWrap}>
            <FilterPill active={draftSort === "default"} onClick={() => setDraftSort("default")}>
              {isAr ? "الافتراضي" : "Default"}
            </FilterPill>
            <FilterPill active={draftSort === "protein"} onClick={() => setDraftSort("protein")}>
              {isAr ? "الأعلى بروتين" : "Highest Protein"}
            </FilterPill>
            <FilterPill active={draftSort === "time"} onClick={() => setDraftSort("time")}>
              {isAr ? "الأسرع تحضيراً" : "Fastest Prep"}
            </FilterPill>
          </div>
        </div>
      </ModalSheet>
    </main>
  );
}
