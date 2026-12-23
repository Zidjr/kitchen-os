import { formatMoney, type SwapCandidate, type UserProfile } from "food-core";
import type { KitchenStore } from "storage-local";
import { Button, ModalSheet, RecipePhoto } from "../components/Primitives.js";
import { formatServings } from "../i18n.js";
import styles from "./views.module.css";

export function SwapModal({
  open,
  candidates,
  profile,
  store,
  onSelect,
  onClose,
}: {
  readonly open: boolean;
  readonly candidates: readonly SwapCandidate[];
  readonly profile: UserProfile;
  readonly store: KitchenStore;
  readonly onSelect: (recipeId: string, servings: number) => void;
  readonly onClose: () => void;
}) {
  const lang = profile.language;
  const isAr = lang === "ar";
  const hidePrices = profile.price_mode === "hidden";

  return (
    <ModalSheet
      open={open}
      wide
      title={isAr ? "اختر بديل مناسب للوجبة" : "SWAP MEAL"}
      onClose={onClose}
    >
      {candidates.length === 0 ? (
        <p className={styles.mutedText}>
          {isAr
            ? "مفيش بدائل تانية حالياً بالمعدات المختارة. تقدر تضيف معدات أو وصفات جديدة."
            : "No other compatible recipes for your current gear filter. Add more gear or build a custom recipe."}
        </p>
      ) : (
        <div className={styles.mealList}>
          {candidates.map((c) => {
            const deltaSign = c.marginal_cost_egp > 0 ? "+" : "";
            return (
              <article key={c.recipe.id} className={styles.mealCard}>
                <div className={styles.mealCardTop}>
                  <RecipePhoto
                    src={c.recipe.image_path}
                    blobKey={c.recipe.photo_blob_key}
                    store={store}
                    alt={isAr ? c.recipe.name_ar : c.recipe.name_en}
                    className={styles.mealThumb}
                  />
                  <div className={styles.mealBody}>
                    <div className={styles.rowWrap}>
                      {c.shares_ingredients ? (
                        <span className={styles.slotTag}>
                          {isAr ? "مكونات مشتركة · بدون هدر" : "SHARED GROCERIES"}
                        </span>
                      ) : null}
                      {c.is_quick ? (
                        <span className={styles.batchTag}>{isAr ? "سريعة ≤ ١٠د" : "≤ 10 MIN"}</span>
                      ) : null}
                    </div>

                    <strong>{isAr ? c.recipe.name_ar : c.recipe.name_en}</strong>

                    <div className={styles.statChips}>
                      <span className={`${styles.statChip} ${styles.statChipStrong} numeric`}>
                        {formatServings(c.suggested_servings, lang)}
                      </span>
                      <span className={`${styles.statChip} numeric`}>
                        {Math.round(c.macros.protein_g)}g P
                      </span>
                      <span className={`${styles.statChip} numeric`}>{c.macros.kcal} kcal</span>
                      {!hidePrices ? (
                        <span className={`${styles.statChip} numeric`}>
                          {deltaSign}
                          {formatMoney(c.marginal_cost_egp, profile.currency, lang)}
                        </span>
                      ) : null}
                    </div>
                  </div>
                </div>
                <div className={styles.swapFooter}>
                  <Button
                    variant="primary"
                    size="lg"
                    fullWidth
                    onClick={() => onSelect(c.recipe.id, c.suggested_servings)}
                    data-testid={`apply-swap-${c.recipe.id}`}
                  >
                    {isAr ? "اعتماد البديل ده" : "USE THIS MEAL"}
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </ModalSheet>
  );
}
