import { useState } from "react";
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
import { Button, FilterPill, HeroDisplay } from "../components/Primitives.js";
import { gearLabel, goalLabel } from "../i18n.js";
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

  // Quick optional TDEE biometrics for gym-goers
  const [sex, setSex] = useState<"male" | "female">("male");
  const [age, setAge] = useState(25);
  const [weightKg, setWeightKg] = useState(78);
  const [heightCm, setHeightCm] = useState(176);
  const [activity, setActivity] = useState<ActivityLevel>("moderate");

  const lang: Language = initialProfile.language;
  const isAr = lang === "ar";

  const handleSelectGoal = (nextGoal: GoalType) => {
    setGoal(nextGoal);
    if (nextGoal !== "custom") {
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
      <div className={styles.rowBetween} style={{ width: "100%", maxWidth: 780 }}>
        <span className={styles.sectionEyebrow}>
          {isAr ? `الخطوة ${step} من 3` : `STEP ${step} OF 3`}
        </span>
        <div className={styles.rowWrap}>
          <Button variant="ghost" size="sm" onClick={onToggleLang}>
            {isAr ? "EN" : "عربي"}
          </Button>
          <Button
            variant="blush"
            size="sm"
            onClick={() => finishWithPack(CURATED_MEAL_PACKS[0])}
            data-testid="onboarding-skip-btn"
          >
            {isAr ? "تخطي وابدأ فوراً" : "SKIP & START"}
          </Button>
        </div>
      </div>

      <HeroDisplay
        eyebrow={isAr ? "مطبخ OS · إعداد في ٣٠ ثانية" : "KITCHEN OS · 30-SECOND SETUP"}
        title={isAr ? "ظبّط أكلك" : "FUEL YOUR WEEK"}
        aside={isAr ? "(بدون تعقيد)" : "(ZERO GUESSWORK)"}
        leftImage="/recipes/meal_baneh_adas_warm_bowl.webp"
        rightImage="/recipes/meal_quraish_espresso_tiramisu.webp"
      />

      <div className={styles.onboardingCard}>
        {step === 1 ? (
          <>
            <div className={styles.rowBetween}>
              <h2 className={styles.sectionTitle}>
                {isAr ? "١. هدفك وأرقامك اليومية" : "1. YOUR GOAL & DAILY TARGETS"}
              </h2>
              <Button variant="ghost" size="sm" onClick={() => setShowCalc((v) => !v)}>
                {showCalc
                  ? isAr
                    ? "إخفاء الحاسبة"
                    : "HIDE CALCULATOR"
                  : isAr
                    ? "احسب سعراتي بالوزن والطول"
                    : "CALCULATE BY WEIGHT"}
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
                        ? "بروتين عالي · سعرات أقل لحرق الدهون"
                        : "High protein · calorie deficit"
                      : g === "lean_bulk"
                        ? isAr
                          ? "سعرات وكارب أعلى لبناء العضل"
                          : "Clean surplus for muscle gain"
                        : g === "maintain"
                          ? isAr
                            ? "توازن يومي مريح وسهل"
                            : "Balanced daily fuel"
                          : isAr
                            ? "ادخل أرقام الكوتش أو التغذية مباشرة"
                            : "Enter exact coach/nutritionist numbers"}
                  </span>
                </button>
              ))}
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
                <label className={styles.fieldLabel}>
                  {isAr ? "الوزن (كجم)" : "Weight (kg)"}
                  <input
                    className={styles.fieldInput}
                    type="number"
                    value={weightKg}
                    onChange={(e) => setWeightKg(Number(e.target.value) || 70)}
                  />
                </label>
                <label className={styles.fieldLabel}>
                  {isAr ? "الطول (سم)" : "Height (cm)"}
                  <input
                    className={styles.fieldInput}
                    type="number"
                    value={heightCm}
                    onChange={(e) => setHeightCm(Number(e.target.value) || 175)}
                  />
                </label>
                <label className={styles.fieldLabel}>
                  {isAr ? "العمر" : "Age"}
                  <input
                    className={styles.fieldInput}
                    type="number"
                    value={age}
                    onChange={(e) => setAge(Number(e.target.value) || 25)}
                  />
                </label>
                <label className={styles.fieldLabel}>
                  {isAr ? "نشاطك / الجيم" : "Activity / Gym"}
                  <select
                    className={styles.fieldSelect}
                    value={activity}
                    onChange={(e) => setActivity(e.target.value as ActivityLevel)}
                  >
                    <option value="sedentary">{isAr ? "مكتبي بدون تمرين" : "Sedentary"}</option>
                    <option value="light">{isAr ? "١–٣ أيام جيم" : "1-3 gym days/wk"}</option>
                    <option value="moderate">{isAr ? "٣–٥ أيام جيم" : "3-5 gym days/wk"}</option>
                    <option value="active">
                      {isAr ? "٦ أيام جيم / نشاط عالي" : "6 days/wk active"}
                    </option>
                    <option value="athlete">{isAr ? "تمرين مكثف يومياً" : "Athlete"}</option>
                  </select>
                </label>
                <div style={{ display: "flex", alignItems: "flex-end" }}>
                  <Button variant="primary" fullWidth onClick={handleRunTdee}>
                    {isAr ? "احسب الماكروز" : "APPLY TARGETS"}
                  </Button>
                </div>
              </div>
            ) : null}

            <div className={styles.fieldGrid}>
              <label className={styles.fieldLabel}>
                {isAr ? "السعرات اليومية (kcal)" : "Daily Calories (kcal)"}
                <input
                  className={styles.fieldInput}
                  type="number"
                  value={calories}
                  onChange={(e) => setCalories(Number(e.target.value) || 1800)}
                />
              </label>
              <label className={styles.fieldLabel}>
                {isAr ? "البروتين اليومي (جم)" : "Daily Protein (g)"}
                <input
                  className={styles.fieldInput}
                  type="number"
                  value={protein}
                  onChange={(e) => setProtein(Number(e.target.value) || 140)}
                />
              </label>
              <label className={styles.fieldLabel}>
                {isAr ? "الكاربوهيدرات (جم)" : "Daily Carbs (g)"}
                <input
                  className={styles.fieldInput}
                  type="number"
                  value={carbs}
                  onChange={(e) => setCarbs(Number(e.target.value) || 180)}
                />
              </label>
              <label className={styles.fieldLabel}>
                {isAr ? "الدهون (جم)" : "Daily Fat (g)"}
                <input
                  className={styles.fieldInput}
                  type="number"
                  value={fat}
                  onChange={(e) => setFat(Number(e.target.value) || 55)}
                />
              </label>
            </div>

            <Button
              variant="primary"
              size="lg"
              fullWidth
              showCaret
              lang={lang}
              onClick={() => setStep(2)}
              data-testid="onboarding-next-1"
            >
              {isAr ? "التالي: مطبخك ووجباتك" : "NEXT: MEALS & KITCHEN"}
            </Button>
          </>
        ) : step === 2 ? (
          <>
            <h2 className={styles.sectionTitle}>
              {isAr
                ? "٢. كام وجبة في اليوم وإيه المتاح في مطبخك؟"
                : "2. DAILY MEALS & KITCHEN GEAR"}
            </h2>

            <div>
              <p className={styles.mutedText} style={{ marginBottom: 8 }}>
                {isAr ? "عدد الوجبات الأساسية:" : "Meals per day:"}
              </p>
              <div className={styles.rowWrap}>
                {([2, 3, 4, 5] as const).map((count) => (
                  <FilterPill
                    key={count}
                    active={mealsPerDay === count}
                    onClick={() => setMealsPerDay(count)}
                  >
                    {isAr ? `${count} وجبات` : `${count} MEALS`}
                  </FilterPill>
                ))}
                <FilterPill active={includeSweet} onClick={() => setIncludeSweet((v) => !v)}>
                  {isAr ? "+ تحلية بروتين يومية" : "+ PROTEIN SWEET"}
                </FilterPill>
              </div>
            </div>

            <div>
              <p className={styles.mutedText} style={{ marginBottom: 8 }}>
                {isAr
                  ? "الأجهزة الموجودة عندك (تقدر تغيّرها في أي وقت):"
                  : "What's in your kitchen?"}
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
                {isAr ? "رجوع" : "BACK"}
              </Button>
              <Button
                variant="primary"
                size="lg"
                showCaret
                lang={lang}
                onClick={() => setStep(3)}
                data-testid="onboarding-next-2"
              >
                {isAr ? "التالي: اختار باقة الأسبوع" : "NEXT: PICK YOUR WEEK"}
              </Button>
            </div>
          </>
        ) : (
          <>
            <div className={styles.rowBetween}>
              <h2 className={styles.sectionTitle}>
                {isAr
                  ? "٣. اختار باقة جاهزة أو ابني أسبوعك تلقائي"
                  : "3. PICK A ZERO-WASTE PACK OR AUTO-BUILD"}
              </h2>
              <Button variant="ghost" size="sm" onClick={() => setStep(2)}>
                {isAr ? "رجوع" : "BACK"}
              </Button>
            </div>

            <div className={styles.packGrid}>
              {CURATED_MEAL_PACKS.map((pack) => (
                <div key={pack.id} className={styles.packCard}>
                  <img
                    src={pack.hero_image}
                    alt={isAr ? pack.name_ar : pack.name_en}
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
                    </div>
                    <Button
                      variant="primary"
                      size="sm"
                      fullWidth
                      onClick={() => finishWithPack(pack)}
                      data-testid={`pick-pack-${pack.id}`}
                    >
                      {isAr ? "ابدأ بالباقة دي" : "START THIS PACK"}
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
              {isAr ? "أو ابنيلي خطة تلقائية على مقاسي" : "OR AUTO-BUILD MY CUSTOM WEEK"}
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
