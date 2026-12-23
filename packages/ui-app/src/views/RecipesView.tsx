import { useMemo, useState } from "react";
import { Flame, Plus, Search, Trash2 } from "lucide-react";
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
  RecipePhoto,
} from "../components/Primitives.js";
import { categoryLabel } from "../i18n.js";
import styles from "./views.module.css";

type TabFilter = RecipeCategory | "all" | "custom";
type QuickTag = "gear_ok" | "quick" | "no_cook" | "batch";

function normalizeSearch(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[\u064B-\u065F\u0640]/g, "")
    .trim();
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

  const filtered = useMemo(() => {
    const q = normalizeSearch(query);
    return recipes.filter((r) => {
      if (activeCat === "custom" && !r.is_custom) return false;
      if (activeCat !== "all" && activeCat !== "custom" && r.category !== activeCat) return false;

      if (
        activeTags.has("gear_ok") &&
        !isRecipeCompatible(r, profile.owned_gear, profile.dislikes)
      ) {
        return false;
      }
      if (activeTags.has("quick") && r.prep_min + r.cook_min > 15) return false;
      if (activeTags.has("no_cook") && !r.gear.includes("no_cook")) return false;
      if (activeTags.has("batch") && r.batch_yield_servings < 2) return false;

      if (q.length > 0) {
        const hay = normalizeSearch(
          `${r.name_ar} ${r.name_en} ${r.subtitle_ar ?? ""} ${r.subtitle_en ?? ""}`,
        );
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [recipes, activeCat, activeTags, query, profile.owned_gear, profile.dislikes]);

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
            size="sm"
            onClick={onOpenBuilder}
            data-testid="open-recipe-builder-btn"
          >
            <Plus size={16} aria-hidden="true" />
            <span>{isAr ? "أضف طبقك الخاص" : "Add Custom Dish"}</span>
          </Button>
        }
      />

      <CategoryTabs items={categoryTabs} activeId={activeCat} onSelect={setActiveCat} />

      <div className={styles.toolbar}>
        <div style={{ position: "relative", flex: 1, maxWidth: 360 }}>
          <Search
            size={16}
            style={{
              position: "absolute",
              top: "50%",
              transform: "translateY(-50%)",
              insetInlineStart: 12,
              opacity: 0.65,
              pointerEvents: "none",
            }}
            aria-hidden="true"
          />
          <input
            type="search"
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

        <div className={styles.rowWrap}>
          <FilterPill active={activeTags.has("gear_ok")} onClick={() => toggleTag("gear_ok")}>
            {isAr ? "بمعداتي" : "My Gear"}
          </FilterPill>
          <FilterPill active={activeTags.has("quick")} onClick={() => toggleTag("quick")}>
            {isAr ? "≤ ١٥ دقيقة" : "≤ 15 min"}
          </FilterPill>
          <FilterPill active={activeTags.has("no_cook")} onClick={() => toggleTag("no_cook")}>
            {isAr ? "بدون طبخ" : "No Cook"}
          </FilterPill>
          <FilterPill active={activeTags.has("batch")} onClick={() => toggleTag("batch")}>
            {isAr ? "تحضير مسبق" : "Batch Friendly"}
          </FilterPill>
        </div>
      </div>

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
          {filtered.map((recipe) => {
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
                    alt={isAr ? recipe.name_ar : recipe.name_en}
                    className={styles.recipeCardImg}
                  />
                  <span className={`${styles.recipeTimeBadge} numeric`}>
                    {totalMin} {isAr ? "د" : "min"}
                  </span>
                </div>

                <div className={styles.recipeCardBody}>
                  <h3 className={styles.recipeCardTitle}>
                    {isAr ? recipe.name_ar : recipe.name_en}
                  </h3>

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
                      onClick={() => onOpenRecipe(recipe, 1, true)}
                    >
                      <Flame size={13} />
                      <span>{isAr ? "اطبخ" : "Cook"}</span>
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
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
    </main>
  );
}
