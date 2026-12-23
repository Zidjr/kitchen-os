import { useEffect, useMemo, useState } from "react";
import {
  applyFiveMinRescue,
  applySwap,
  generateWeeklyPlan,
  rankSwapCandidates,
  stampBatchRecipe,
  type MealPack,
  type Recipe,
  type UserProfile,
  type WeeklyPlan,
  type WorkspaceBackupV2,
} from "food-core";
import {
  BUILT_IN_RECIPES,
  CURATED_MEAL_PACKS,
  DEFAULT_PROFILE_V2,
  DexieKitchenStore,
  EGYPT_INGREDIENTS,
  type KitchenStore,
} from "storage-local";
import { InteractiveTutorial } from "./components/InteractiveTutorial.js";
import { TopNav, type NavTab } from "./components/Primitives.js";
import { OnboardingView } from "./views/OnboardingView.js";
import { PlanView } from "./views/PlanView.js";
import { RecipeBuilderModal } from "./views/RecipeBuilderModal.js";
import { RecipeDetailModal } from "./views/RecipeDetailModal.js";
import { RecipesView } from "./views/RecipesView.js";
import { SettingsModal } from "./views/SettingsModal.js";
import { ShopView } from "./views/ShopView.js";
import { SwapModal } from "./views/SwapModal.js";
import { TodayView } from "./views/TodayView.js";

const defaultStore = new DexieKitchenStore();

export interface AppProps {
  readonly store?: KitchenStore;
  readonly initialTab?: NavTab;
}

export function App({ store = defaultStore, initialTab = "today" }: AppProps = {}) {
  const [loaded, setLoaded] = useState(false);
  const [activeTab, setActiveTab] = useState<NavTab>(initialTab);
  const [selectedDay, setSelectedDay] = useState(0);
  const [profile, setProfile] = useState<UserProfile>(DEFAULT_PROFILE_V2);
  const [customRecipes, setCustomRecipes] = useState<readonly Recipe[]>([]);
  const [photoOverrides, setPhotoOverrides] = useState<Readonly<Record<string, string>>>({});
  const [priceOverrides, setPriceOverrides] = useState<Readonly<Record<string, number>>>({});
  const [checkedIds, setCheckedIds] = useState<readonly string[]>([]);
  const [plan, setPlan] = useState<WeeklyPlan | null>(null);
  const [shuffleSeed, setShuffleSeed] = useState(101);
  const [notice, setNotice] = useState<string | null>(null);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [builderOpen, setBuilderOpen] = useState(false);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [tutorialRunId, setTutorialRunId] = useState(0);
  const [swapTarget, setSwapTarget] = useState<{ dayIndex: number; slotId: string } | null>(null);
  const [detailState, setDetailState] = useState<{
    recipe: Recipe;
    servings: number;
    cookMode: boolean;
  } | null>(null);

  const allRecipes = useMemo<readonly Recipe[]>(
    () =>
      [...BUILT_IN_RECIPES, ...customRecipes].map((r) =>
        photoOverrides[r.id] ? { ...r, photo_blob_key: photoOverrides[r.id] } : r,
      ),
    [customRecipes, photoOverrides],
  );

  const recipesMap = useMemo(() => new Map(allRecipes.map((r) => [r.id, r])), [allRecipes]);
  const ingredientsMap = useMemo(() => new Map(EGYPT_INGREDIENTS.map((i) => [i.id, i])), []);
  const checkedSet = useMemo(() => new Set(checkedIds), [checkedIds]);

  // Initial load from unified IndexedDB store
  useEffect(() => {
    let active = true;
    void store.loadState().then(async (state) => {
      if (!active) return;
      setProfile(state.profile);
      setCustomRecipes(state.customRecipes);
      setPriceOverrides(state.priceOverrides);
      setCheckedIds(state.checkedIngredientIds);

      if (state.activePlan) {
        setPlan(state.activePlan);
      } else if (state.profile.onboarded) {
        const fresh = generateWeeklyPlan({
          profile: state.profile,
          recipes: [...BUILT_IN_RECIPES, ...state.customRecipes],
          ingredients: EGYPT_INGREDIENTS,
          pack: CURATED_MEAL_PACKS[0],
          seed: 42,
        });
        setPlan(fresh);
        await store.saveActivePlan(fresh);
      }
      if (state.profile.onboarded && !state.profile.tutorial_seen) {
        setTutorialOpen(true);
      }
      setLoaded(true);
    });
    return () => {
      active = false;
    };
  }, [store]);

  // Sync HTML lang & dir (Arabic RTL default, English LTR toggle)
  useEffect(() => {
    document.documentElement.lang = profile.language;
    document.documentElement.dir = profile.language === "ar" ? "rtl" : "ltr";
  }, [profile.language]);

  // Reset scroll to top on tab switch so every section opens cleanly from its header
  useEffect(() => {
    if (typeof window !== "undefined" && typeof window.scrollTo === "function") {
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  }, [activeTab]);

  const persistProfile = (next: UserProfile) => {
    setProfile(next);
    void store.saveProfile(next);
  };

  const persistPlan = (next: WeeklyPlan) => {
    setPlan(next);
    void store.saveActivePlan(next);
  };

  const handleToggleLang = () => {
    const nextLang = profile.language === "ar" ? "en" : "ar";
    persistProfile({ ...profile, language: nextLang });
  };

  const handleCompleteOnboarding = (nextProfile: UserProfile, selectedPack?: MealPack) => {
    const freshPlan = generateWeeklyPlan({
      profile: nextProfile,
      recipes: allRecipes,
      ingredients: EGYPT_INGREDIENTS,
      pack: selectedPack,
      seed: 42,
    });
    persistProfile(nextProfile);
    persistPlan(freshPlan);
    setActiveTab("today");
    setSelectedDay(0);
    if (!nextProfile.tutorial_seen) {
      setTutorialRunId((n) => n + 1);
      setTutorialOpen(true);
    }
  };

  const handleExitTutorial = () => {
    setTutorialOpen(false);
    if (!profile.tutorial_seen) {
      persistProfile({ ...profile, tutorial_seen: true });
    }
  };

  const handleReplayTutorial = () => {
    setSettingsOpen(false);
    setDetailState(null);
    setSwapTarget(null);
    setBuilderOpen(false);
    setActiveTab("today");
    setSelectedDay(0);
    setTutorialRunId((n) => n + 1);
    setTutorialOpen(true);
  };

  const openSettingsSheet = () => {
    setSwapTarget(null);
    setDetailState(null);
    setBuilderOpen(false);
    setSettingsOpen(true);
  };

  const openBuilderSheet = () => {
    setSettingsOpen(false);
    setSwapTarget(null);
    setDetailState(null);
    setBuilderOpen(true);
  };

  const openSwapSheet = (dayIndex: number, slotId: string) => {
    setSettingsOpen(false);
    setDetailState(null);
    setBuilderOpen(false);
    setSwapTarget({ dayIndex, slotId });
  };

  const openDetailSheet = (recipe: Recipe, servings: number, cookMode = false) => {
    setSettingsOpen(false);
    setSwapTarget(null);
    setBuilderOpen(false);
    setDetailState({ recipe, servings, cookMode });
  };

  const handleSaveSettings = (nextProfile: UserProfile, rebuildPlan: boolean) => {
    persistProfile(nextProfile);
    if (rebuildPlan) {
      const nextPlan = generateWeeklyPlan({
        profile: nextProfile,
        recipes: allRecipes,
        ingredients: EGYPT_INGREDIENTS,
        existingPlan: plan,
        seed: shuffleSeed,
      });
      persistPlan(nextPlan);
      setNotice(
        nextProfile.language === "ar"
          ? "تم تحديث أهدافك وضبط حصص الأسبوع تلقائياً."
          : "Targets updated and weekly portions rescaled.",
      );
    }
  };

  const handleToggleEaten = (dayIndex: number, slotId: string) => {
    if (!plan) return;
    const next: WeeklyPlan = {
      ...plan,
      days: plan.days.map((d) =>
        d.day_index !== dayIndex
          ? d
          : {
              ...d,
              slots: d.slots.map((s) => (s.id === slotId ? { ...s, eaten: !s.eaten } : s)),
            },
      ),
    };
    persistPlan(next);
  };

  const handleChangeServings = (dayIndex: number, slotId: string, delta: number) => {
    if (!plan) return;
    const next: WeeklyPlan = {
      ...plan,
      days: plan.days.map((d) =>
        d.day_index !== dayIndex
          ? d
          : {
              ...d,
              slots: d.slots.map((s) =>
                s.id === slotId
                  ? {
                      ...s,
                      servings: Math.max(
                        0.5,
                        Math.min(3, Math.round((s.servings + delta) * 4) / 4),
                      ),
                    }
                  : s,
              ),
            },
      ),
    };
    persistPlan(next);
  };

  const handleFiveMinRescue = (dayIndex: number, slotId: string) => {
    if (!plan) return;
    const res = applyFiveMinRescue(plan, dayIndex, slotId, profile, allRecipes, EGYPT_INGREDIENTS);
    if (res.rescueRecipe) {
      persistPlan(res.plan);
      setNotice(
        profile.language === "ar"
          ? `تم التبديل لوجبة سريعة: ${res.rescueRecipe.name_ar}`
          : `Swapped to 5-min rescue: ${res.rescueRecipe.name_en}`,
      );
    }
  };

  const handleLoadPack = (pack: MealPack) => {
    const next = generateWeeklyPlan({
      profile,
      recipes: allRecipes,
      ingredients: EGYPT_INGREDIENTS,
      pack,
      seed: shuffleSeed,
    });
    persistPlan(next);
    setNotice(
      profile.language === "ar" ? `تم تفعيل ${pack.name_ar} بنجاح!` : `Loaded ${pack.name_en}!`,
    );
  };

  const handleShuffleUnlocked = () => {
    const nextSeed = shuffleSeed + 17;
    setShuffleSeed(nextSeed);
    const next = generateWeeklyPlan({
      profile,
      recipes: allRecipes,
      ingredients: EGYPT_INGREDIENTS,
      existingPlan: plan,
      seed: nextSeed,
    });
    persistPlan(next);
  };

  const handleUnlockAll = () => {
    if (!plan) return;
    persistPlan({
      ...plan,
      days: plan.days.map((d) => ({
        ...d,
        slots: d.slots.map((s) => ({ ...s, locked: false })),
      })),
    });
  };

  const handleToggleLock = (dayIndex: number, slotId: string) => {
    if (!plan) return;
    persistPlan({
      ...plan,
      days: plan.days.map((d) =>
        d.day_index !== dayIndex
          ? d
          : {
              ...d,
              slots: d.slots.map((s) => (s.id === slotId ? { ...s, locked: !s.locked } : s)),
            },
      ),
    });
  };

  const handleBatchStamp = (dayIndex: number, slotId: string, countDays: number) => {
    if (!plan) return;
    const targets: number[] = [];
    for (let i = 0; i < countDays; i += 1) {
      const idx = dayIndex + i;
      if (idx < 7) targets.push(idx);
    }
    const next = stampBatchRecipe(plan, dayIndex, slotId, targets);
    persistPlan(next);
    setNotice(
      profile.language === "ar"
        ? `تم تكرار الوجبة على ${targets.length} أيام كعلب تحضير مسبق!`
        : `Stamped meal across ${targets.length} batch-prep days!`,
    );
  };

  const handleToggleChecked = (ingredientId: string) => {
    const next = checkedSet.has(ingredientId)
      ? checkedIds.filter((id) => id !== ingredientId)
      : [...checkedIds, ingredientId];
    setCheckedIds(next);
    void store.saveCheckedIngredients(next);
  };

  const handleUpdatePrice = (ingredientId: string, pricePerUnit: number) => {
    const next = { ...priceOverrides, [ingredientId]: pricePerUnit };
    setPriceOverrides(next);
    void store.savePriceOverrides(next);
  };

  const handleMergePriceOverrides = (incoming: Readonly<Record<string, number>>) => {
    const next = { ...priceOverrides, ...incoming };
    setPriceOverrides(next);
    void store.savePriceOverrides(next);
  };

  const handleResetPrices = () => {
    setPriceOverrides({});
    void store.savePriceOverrides({});
  };

  const handleSaveCustomRecipe = (recipe: Recipe) => {
    setCustomRecipes((prev) => [...prev.filter((r) => r.id !== recipe.id), recipe]);
    void store.saveCustomRecipe(recipe);
  };

  const handleDeleteCustomRecipe = (recipeId: string) => {
    setCustomRecipes((prev) => prev.filter((r) => r.id !== recipeId));
    void store.deleteCustomRecipe(recipeId);
  };

  const handleImportBackup = async (backup: WorkspaceBackupV2) => {
    const restored = await store.importBackup(backup);
    setProfile(restored.profile);
    setCustomRecipes(restored.customRecipes);
    setPriceOverrides(restored.priceOverrides);
    setCheckedIds(restored.checkedIngredientIds);
    setPlan(restored.activePlan);
  };

  const swapCandidates = useMemo(() => {
    if (!swapTarget || !plan) return [];
    return rankSwapCandidates({
      plan,
      dayIndex: swapTarget.dayIndex,
      slotId: swapTarget.slotId,
      profile,
      recipes: allRecipes,
      ingredients: EGYPT_INGREDIENTS,
      priceOverrides,
    });
  }, [swapTarget, plan, profile, allRecipes, priceOverrides]);

  if (!loaded) {
    return null;
  }

  if (!profile.onboarded || !plan) {
    return (
      <OnboardingView
        initialProfile={profile}
        onComplete={handleCompleteOnboarding}
        onToggleLang={handleToggleLang}
      />
    );
  }

  return (
    <>
      <TopNav
        activeTab={activeTab}
        lang={profile.language}
        onSelectTab={setActiveTab}
        onToggleLang={handleToggleLang}
        onOpenSettings={openSettingsSheet}
      />

      {activeTab === "today" ? (
        <TodayView
          plan={plan}
          selectedDay={selectedDay}
          profile={profile}
          recipesMap={recipesMap}
          ingredientsMap={ingredientsMap}
          priceOverrides={priceOverrides}
          store={store}
          notice={notice}
          onDismissNotice={() => setNotice(null)}
          onSelectDay={setSelectedDay}
          onToggleEaten={handleToggleEaten}
          onChangeServings={handleChangeServings}
          onOpenSwap={openSwapSheet}
          onOpenRecipe={openDetailSheet}
          onFiveMinRescue={handleFiveMinRescue}
        />
      ) : activeTab === "plan" ? (
        <PlanView
          plan={plan}
          profile={profile}
          recipesMap={recipesMap}
          ingredientsMap={ingredientsMap}
          priceOverrides={priceOverrides}
          store={store}
          onLoadPack={handleLoadPack}
          onShuffleUnlocked={handleShuffleUnlocked}
          onUnlockAll={handleUnlockAll}
          onToggleLock={handleToggleLock}
          onOpenSwap={openSwapSheet}
          onBatchStamp={handleBatchStamp}
          onOpenRecipe={openDetailSheet}
        />
      ) : activeTab === "shop" ? (
        <ShopView
          plan={plan}
          profile={profile}
          recipesMap={recipesMap}
          ingredients={EGYPT_INGREDIENTS}
          ingredientsMap={ingredientsMap}
          checkedIds={checkedSet}
          priceOverrides={priceOverrides}
          onToggleChecked={handleToggleChecked}
          onUpdatePrice={handleUpdatePrice}
          onMergePriceOverrides={handleMergePriceOverrides}
          onResetPrices={handleResetPrices}
          onChangePriceMode={(price_mode) => persistProfile({ ...profile, price_mode })}
          onOpenRecipe={openDetailSheet}
        />
      ) : (
        <RecipesView
          recipes={allRecipes}
          profile={profile}
          ingredientsMap={ingredientsMap}
          priceOverrides={priceOverrides}
          store={store}
          onOpenRecipe={openDetailSheet}
          onOpenBuilder={openBuilderSheet}
          onDeleteCustomRecipe={handleDeleteCustomRecipe}
        />
      )}

      <SwapModal
        open={swapTarget !== null}
        candidates={swapCandidates}
        profile={profile}
        store={store}
        onSelect={(recipeId, servings) => {
          if (!swapTarget) return;
          persistPlan(applySwap(plan, swapTarget.dayIndex, swapTarget.slotId, recipeId, servings));
          setSwapTarget(null);
        }}
        onClose={() => setSwapTarget(null)}
      />

      <RecipeDetailModal
        key={
          detailState
            ? `detail-${detailState.recipe.id}-${detailState.servings}-${detailState.cookMode ? "cook" : "view"}`
            : "detail-closed"
        }
        recipe={detailState?.recipe ?? null}
        initialServings={detailState?.servings ?? 1}
        initialCookMode={detailState?.cookMode ?? false}
        profile={profile}
        ingredientsMap={ingredientsMap}
        priceOverrides={priceOverrides}
        store={store}
        onPhotoSaved={(recipeId, blobKey) => {
          setPhotoOverrides((prev) => ({ ...prev, [recipeId]: blobKey }));
          setDetailState((prev) =>
            prev && prev.recipe.id === recipeId
              ? { ...prev, recipe: { ...prev.recipe, photo_blob_key: blobKey } }
              : prev,
          );
        }}
        onClose={() => setDetailState(null)}
      />

      <RecipeBuilderModal
        open={builderOpen}
        profile={profile}
        ingredients={EGYPT_INGREDIENTS}
        priceOverrides={priceOverrides}
        onSave={handleSaveCustomRecipe}
        onClose={() => setBuilderOpen(false)}
      />

      <SettingsModal
        key={
          settingsOpen ? `settings-${profile.goal}-${profile.calories_target}` : "settings-closed"
        }
        open={settingsOpen}
        profile={profile}
        onSave={handleSaveSettings}
        onExportBackup={() => store.exportBackup()}
        onImportBackup={handleImportBackup}
        onRerunOnboarding={() => persistProfile({ ...profile, onboarded: false })}
        onReplayTutorial={handleReplayTutorial}
        onClose={() => setSettingsOpen(false)}
      />

      <InteractiveTutorial
        key={tutorialRunId}
        active={tutorialOpen}
        lang={profile.language}
        onExit={handleExitTutorial}
      />
    </>
  );
}
