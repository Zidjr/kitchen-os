import { useState } from "react";
import { ChevronDown, SlidersHorizontal, Sparkles } from "lucide-react";
import {
  calculateRecommendedTargets,
  getGoalPresetTargets,
  type ActivityLevel,
  type GearTag,
  type GoalType,
  type Language,
  type MealPack,
  type UserProfile,
} from "food-core";
import { CURATED_MEAL_PACKS } from "storage-local";
import { Button, FilterPill, HeroDisplay, resolveAssetUrl } from "../components/Primitives.js";
import { gearLabel, goalLabel } from "../i18n.js";
import { NumericStepper } from "./NumericStepper.js";
import styles from "./views.module.css";

const ALL_GEAR: readonly GearTag[] = [
  "stovetop",
  "air_fryer",
  "oven",
  "microwave",
  "blender",
  "no_cook",
];

export function OnboardingView({
  initialProfile,
  onComplete,
  onToggleLang,
}: {
  readonly initialProfile: UserProfile;
  readonly onComplete: (profile: UserProfile, selectedPack?: MealPack) => void;
  readonly onToggleLang: () => void;
}) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [goal, setGoal] = useState<GoalType>(initialProfile.goal);
  const [calories, setCalories] = useState(initialProfile.calories_target);
  const [protein, setProtein] = useState(initialProfile.protein_target_g);
  const [carbs, setCarbs] = useState(initialProfile.carbs_target_g);
  const [fat, setFat] = useState(initialProfile.fat_target_g);
  const [mealsPerDay, setMealsPerDay] = useState<2 | 3 | 4 | 5>(initialProfile.meals_per_day);
  const [includeSweet, setIncludeSweet] = useState(initialProfile.include_sweet_slot);
  const [ownedGear, setOwnedGear] = useState<readonly GearTag[]>(initialProfile.owned_gear);
  const [showCalc, setShowCalc] = useState(false);
  const [showCustomMacros, setShowCustomMacros] = useState(initialProfile.goal === "custom");

  // Quick optional TDEE biometrics
  const [sex, setSex] = useState<"male" | "female">("male");
  const [age, setAge] = useState(25);
  const [weightKg, setWeightKg] = useState(78);
  const [heightCm, setHeightCm] = useState(176);
  const [activity, setActivity] = useState<ActivityLevel>("moderate");

  const lang: Language = initialProfile.language;
  const isAr = lang === "ar";

  const handleSelectGoal = (nextGoal: GoalType) => {
    setGoal(nextGoal);
    if (nextGoal === "custom") {
      setShowCustomMacros(true);
    } else {
      const preset = getGoalPresetTargets(nextGoal);
      setCalories(preset.calories);
      setProtein(preset.protein_g);
      setCarbs(preset.carbs_g);
      setFat(preset.fat_g);
    }
  };

  const handleRunTdee = () => {
    const calcGoal = goal === "custom" ? "maintain" : goal;
    const res = calculateRecommendedTargets({
      sex,
      age,
      weight_kg: weightKg,
      height_cm: heightCm,
      activity,
      goal: calcGoal,
    });
    setCalories(res.calories);
    setProtein(res.protein_g);
    setCarbs(res.carbs_g);
    setFat(res.fat_g);
    setShowCalc(false);
  };

  const toggleGear = (tag: GearTag) => {
    setOwnedGear((prev) => (prev.includes(tag) ? prev.filter((g) => g !== tag) : [...prev, tag]));
  };

  const finishWithPack = (pack?: MealPack) => {
    const finalProfile: UserProfile = {
      ...initialProfile,
      goal,
      calories_target: Math.max(1100, calories),
      protein_target_g: Math.max(60, protein),
      carbs_target_g: Math.max(40, carbs),
      fat_target_g: Math.max(25, fat),
      meals_per_day: mealsPerDay,
      include_sweet_slot: includeSweet,
      owned_gear: ownedGear.length > 0 ? ownedGear : ["no_cook"],
      onboarded: true,
    };
    onComplete(finalProfile, pack);
  };

  return (
    <div className={styles.onboardingWrap} data-testid="onboarding-view">
      <div className={styles.onboardingInner}>
        <div className={styles.onboardingTopBar}>
          <span className={styles.sectionEyebrow}>
            {isAr ? `الخطوة ${step} من 3` : `Step ${step} of 3`}
          </span>
          <div className={styles.rowWrap}>
            <Button variant="ghost" size="sm" onClick={onToggleLang}>
              {isAr ? "EN" : "عربي"}
            </Button>
            <Button
              variant="accent"
              size="sm"
              onClick={() => finishWithPack(CURATED_MEAL_PACKS[0])}
              data-testid="onboarding-skip-btn"
            >
              <Sparkles size={14} aria-hidden="true" />
              <span>{isAr ? "استعرض المنيو فوراً" : "Instant Menu Demo"}</span>
            </Button>
          </div>
        </div>

        <HeroDisplay
          eyebrow={isAr ? "مطبخ OS · إعداد سريع في ٣٠ ثانية" : "Kitchen OS · 30-Second Setup"}
          title={isAr ? "منيو وجباتك الصحية" : "Your Daily Meal Menu"}
          aside={isAr ? "تخصيص ذكي وسريع" : "Tailored in seconds"}
          subtitle={
            isAr
              ? "اختار هدفك وهنجهّزلك جدول وجبات أسبوعي كامل بالماكروز وقائمة المشتريات — أو اضغط فوق لتجربة المنيو فوراً."
              : "Pick a goal for a personalized weekly menu & grocery list — or tap Instant Menu Demo above to explore right away."
          }
          leftImage="/recipes/meal_baneh_adas_warm_bowl.webp"
          rightImage="/recipes/meal_quraish_espresso_tiramisu.webp"
        />

        <div className={styles.onboardingCard}>
          {step === 1 ? (
            <>
              <div className={styles.rowBetween}>
                <h2 className={styles.sectionTitle}>
                  {isAr ? "١. اختار هدفك اليومي" : "1. Choose Your Goal"}
                </h2>
                <Button variant="ghost" size="sm" onClick={() => setShowCalc((v) => !v)}>
                  {showCalc
                    ? isAr
                      ? "إخفاء الحاسبة"
                      : "Hide Calculator"
                    : isAr
                      ? "احسب بالوزن والطول"
                      : "Calculate by Weight"}
                </Button>
              </div>

              <div className={styles.goalGrid}>
                {(["cut", "lean_bulk", "maintain", "custom"] as const).map((g) => (
                  <button
                    key={g}
                    type="button"
                    data-testid={`goal-opt-${g}`}
                    className={`${styles.goalOption} ${goal === g ? styles.goalOptionActive : ""}`}
                    onClick={() => handleSelectGoal(g)}
                  >
                    <strong>{goalLabel(g, lang)}</strong>
                    <span className={styles.mutedText}>
                      {g === "cut"
                        ? isAr
                          ? "بروتين عالي وسعرات أقل لحرق الدهون"
                          : "High protein, gentle calorie deficit"
                        : g === "lean_bulk"
                          ? isAr
                            ? "سعرات وكارب أعلى لبناء العضل"
                            : "Clean surplus for lean muscle"
                          : g === "maintain"
                            ? isAr
                              ? "وجبات متوازنة لطاقة اليوم"
                              : "Balanced daily nutrition"
                            : isAr
                              ? "أدخل أرقامك الخاصة يدوياً"
                              : "Enter custom nutrition targets"}
                    </span>
                  </button>
                ))}
              </div>

              {/* Clean scannable macro summary instead of overwhelming form fields */}
              <div className={styles.macroSummaryBar}>
                <div className={styles.statChips}>
                  <span className={`${styles.statChip} ${styles.statChipStrong} numeric`}>
                    {protein}g {isAr ? "بروتين" : "Protein"}
                  </span>
                  <span className={`${styles.statChip} numeric`}>{calories} kcal</span>
                  <span className={`${styles.statChip} numeric`}>
                    {carbs}g {isAr ? "كارب" : "C"}
                  </span>
                  <span className={`${styles.statChip} numeric`}>
                    {fat}g {isAr ? "دهون" : "F"}
                  </span>
                </div>
                <Button variant="ghost" size="sm" onClick={() => setShowCustomMacros((v) => !v)}>
                  <SlidersHorizontal size={14} aria-hidden="true" />
                  <span>
                    {showCustomMacros
                      ? isAr
                        ? "إخفاء الأرقام"
                        : "Hide Numbers"
                      : isAr
                        ? "تعديل الأرقام"
                        : "Adjust Numbers"}
                  </span>
                </Button>
              </div>

              {showCalc ? (
                <div className={styles.fieldGrid}>
                  <label className={styles.fieldLabel}>
                    {isAr ? "النوع" : "Sex"}
                    <select
                      className={styles.fieldSelect}
                      value={sex}
                      onChange={(e) => setSex(e.target.value as "male" | "female")}
                    >
                      <option value="male">{isAr ? "ذكر" : "Male"}</option>
                      <option value="female">{isAr ? "أنثى" : "Female"}</option>
                    </select>
                  </label>
                  <div className={styles.fieldLabel}>
                    <span>{isAr ? "الوزن (كجم)" : "Weight (kg)"}</span>
                    <NumericStepper
                      value={weightKg}
                      onChange={setWeightKg}
                      min={35}
                      max={220}
                      ariaLabel={isAr ? "الوزن بالكيلو" : "Weight kg"}
                    />
                  </div>
                  <div className={styles.fieldLabel}>
                    <span>{isAr ? "الطول (سم)" : "Height (cm)"}</span>
                    <NumericStepper
                      value={heightCm}
                      onChange={setHeightCm}
                      min={120}
                      max={230}
                      ariaLabel={isAr ? "الطول بالسنتيمتر" : "Height cm"}
                    />
                  </div>
                  <div className={styles.fieldLabel}>
                    <span>{isAr ? "العمر" : "Age"}</span>
                    <NumericStepper
                      value={age}
                      onChange={setAge}
                      min={14}
                      max={95}
                      ariaLabel={isAr ? "العمر" : "Age"}
                    />
                  </div>
                  <label className={styles.fieldLabel}>
                    {isAr ? "نشاطك الأسبوعي" : "Weekly Activity"}
                    <select
                      className={styles.fieldSelect}
                      value={activity}
                      onChange={(e) => setActivity(e.target.value as ActivityLevel)}
                    >
                      <option value="sedentary">{isAr ? "مكتبي بدون تمرين" : "Sedentary"}</option>
                      <option value="light">{isAr ? "١–٣ أيام تمرين" : "1-3 workouts/wk"}</option>
                      <option value="moderate">
                        {isAr ? "٣–٥ أيام تمرين" : "3-5 workouts/wk"}
                      </option>
                      <option value="active">
                        {isAr ? "٦ أيام نشاط عالي" : "6 days/wk active"}
                      </option>
                      <option value="athlete">{isAr ? "تمرين مكثف يومياً" : "Athlete"}</option>
                    </select>
                  </label>
                  <div style={{ display: "flex", alignItems: "flex-end" }}>
                    <Button variant="primary" size="lg" fullWidth onClick={handleRunTdee}>
                      {isAr ? "تطبيق الحساب" : "Apply Targets"}
                    </Button>
                  </div>
                </div>
              ) : null}

              {showCustomMacros ? (
                <div className={styles.fieldGrid}>
                  <div className={styles.fieldLabel}>
                    <span>{isAr ? "السعرات اليومية (kcal)" : "Daily Calories (kcal)"}</span>
                    <NumericStepper
                      value={calories}
                      onChange={setCalories}
                      step={50}
                      min={1100}
                      max={6000}
                      ariaLabel={isAr ? "السعرات اليومية" : "Daily Calories"}
                    />
                  </div>
                  <div className={styles.fieldLabel}>
                    <span>{isAr ? "البروتين اليومي (جم)" : "Daily Protein (g)"}</span>
                    <NumericStepper
                      value={protein}
                      onChange={setProtein}
                      step={5}
                      min={60}
                      max={400}
                      ariaLabel={isAr ? "البروتين اليومي" : "Daily Protein"}
                    />
                  </div>
                  <div className={styles.fieldLabel}>
                    <span>{isAr ? "الكاربوهيدرات (جم)" : "Daily Carbs (g)"}</span>
                    <NumericStepper
                      value={carbs}
                      onChange={setCarbs}
                      step={5}
                      min={40}
                      max={700}
                      ariaLabel={isAr ? "الكاربوهيدرات" : "Daily Carbs"}
                    />
                  </div>
                  <div className={styles.fieldLabel}>
                    <span>{isAr ? "الدهون (جم)" : "Daily Fat (g)"}</span>
                    <NumericStepper
                      value={fat}
                      onChange={setFat}
                      step={5}
                      min={25}
                      max={200}
                      ariaLabel={isAr ? "الدهون" : "Daily Fat"}
                    />
                  </div>
                </div>
              ) : null}

              <Button
                variant="primary"
                size="lg"
                fullWidth
                showCaret
                lang={lang}
                onClick={() => setStep(2)}
                data-testid="onboarding-next-1"
              >
                {isAr ? "التالي: عدد الوجبات والمطبخ" : "Next: Meals & Kitchen"}
              </Button>
            </>
          ) : step === 2 ? (
            <>
              <h2 className={styles.sectionTitle}>
                {isAr ? "٢. وجباتك ومعدات المطبخ" : "2. Daily Meals & Kitchen Gear"}
              </h2>

              <div>
                <p className={styles.mutedText} style={{ marginBottom: 8 }}>
                  {isAr ? "عدد الوجبات اليومية:" : "Meals per day:"}
                </p>
                <div className={styles.rowWrap}>
                  {([2, 3, 4, 5] as const).map((count) => (
                    <FilterPill
                      key={count}
                      active={mealsPerDay === count}
                      onClick={() => setMealsPerDay(count)}
                    >
                      {isAr ? `${count} وجبات` : `${count} Meals`}
                    </FilterPill>
                  ))}
                  <FilterPill active={includeSweet} onClick={() => setIncludeSweet((v) => !v)}>
                    {isAr ? "+ تحلية بروتين يومية" : "+ Protein Sweet"}
                  </FilterPill>
                </div>
              </div>

              <div>
                <p className={styles.mutedText} style={{ marginBottom: 8 }}>
                  {isAr ? "المعدات المتاحة عندك:" : "What's in your kitchen?"}
                </p>
                <div className={styles.rowWrap}>
                  {ALL_GEAR.map((tag) => (
                    <FilterPill
                      key={tag}
                      active={ownedGear.includes(tag)}
                      onClick={() => toggleGear(tag)}
                    >
                      {gearLabel(tag, lang)}
                    </FilterPill>
                  ))}
                </div>
              </div>

              <div className={styles.rowBetween}>
                <Button variant="ghost" onClick={() => setStep(1)}>
                  {isAr ? "رجوع" : "Back"}
                </Button>
                <Button
                  variant="primary"
                  size="lg"
                  showCaret
                  lang={lang}
                  onClick={() => setStep(3)}
                  data-testid="onboarding-next-2"
                >
                  {isAr ? "التالي: اختار باقة الأسبوع" : "Next: Pick Your Menu Box"}
                </Button>
              </div>
            </>
          ) : (
            <>
              <div className={styles.rowBetween}>
                <h2 className={styles.sectionTitle}>
                  {isAr ? "٣. اختار باقة أسبوع جاهزة" : "3. Pick a Curated Weekly Menu"}
                </h2>
                <Button variant="ghost" size="sm" onClick={() => setStep(2)}>
                  {isAr ? "رجوع" : "Back"}
                </Button>
              </div>

              <div className={styles.packGrid}>
                {CURATED_MEAL_PACKS.map((pack, idx) => (
                  <div key={pack.id} className={styles.packCard}>
                    <img
                      src={resolveAssetUrl(pack.hero_image)}
                      alt={isAr ? pack.name_ar : pack.name_en}
                      fetchPriority={idx < 2 ? "high" : undefined}
                      decoding="sync"
                      className={styles.packImg}
                    />
                    <div className={styles.packContent}>
                      <div>
                        <span className={styles.packBadge}>
                          {isAr ? pack.badge_ar : pack.badge_en}
                        </span>
                        <h3 className={styles.packTitle} style={{ marginTop: 8 }}>
                          {isAr ? pack.name_ar : pack.name_en}
                        </h3>
                        <p className={styles.packTagline}>
                          {isAr ? pack.tagline_ar : pack.tagline_en}
                        </p>
                        <details className={styles.mobileDisclosure} style={{ marginTop: 8 }}>
                          <summary className={styles.mobileDisclosureSummary}>
                            <span>{isAr ? "مميزات الباقة" : "Box highlights"}</span>
                            <ChevronDown size={15} aria-hidden="true" />
                          </summary>
                          <ul className={styles.packBullets} style={{ paddingBottom: 8 }}>
                            {(isAr ? pack.highlights_ar : pack.highlights_en).map((h) => (
                              <li key={h}>{h}</li>
                            ))}
                          </ul>
                        </details>
                      </div>
                      <Button
                        variant="primary"
                        size="lg"
                        fullWidth
                        onClick={() => finishWithPack(pack)}
                        data-testid={`pick-pack-${pack.id}`}
                      >
                        {isAr ? "ابدأ بالباقة دي" : "Start This Menu"}
                      </Button>
                    </div>
                  </div>
                ))}
              </div>

              <Button
                variant="ghost"
                size="lg"
                fullWidth
                onClick={() => finishWithPack(undefined)}
                data-testid="onboarding-autobuild-btn"
              >
                {isAr ? "أو ابنيلي جدول تلقائي على مقاسي" : "Or Auto-Build My Custom Week"}
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
