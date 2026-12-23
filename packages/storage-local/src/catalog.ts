import type { MealPack, Recipe, UserProfile } from "food-core";
export { EGYPT_INGREDIENTS } from "./ingredients.js";

export const DEFAULT_PROFILE_V2: UserProfile = {
  goal: "cut",
  calories_target: 1950,
  protein_target_g: 155,
  carbs_target_g: 190,
  fat_target_g: 55,
  weekly_budget_egp: 1000,
  currency: "EGP",
  price_mode: "local_market",
  meals_per_day: 3,
  include_sweet_slot: true,
  owned_gear: ["stovetop", "blender", "no_cook"],
  dislikes: [],
  language: "ar",
  onboarded: false,
  tutorial_seen: false,
};

/**
 * 24 practical, gym-ready bilingual recipes mapped to bundled 4:3 WebP dish photography.
 */
export const BUILT_IN_RECIPES: readonly Recipe[] = [
  // ==================== BREAKFAST (6) ====================
  {
    id: "rec_oat_egg_pancake",
    name_ar: "بانكيك الشوفان والبيض بالقرفة",
    name_en: "Cinnamon Oat & Egg Protein Flatcake",
    subtitle_ar: "فطار سخن مشبع في ٨ دقايق بطاسة واحدة",
    subtitle_en: "Warm high-protein skillet pancake in 8 min",
    category: "breakfast",
    gear: ["stovetop"],
    prep_min: 3,
    cook_min: 5,
    batch_yield_servings: 1,
    fridge_days: 2,
    image_path: "/recipes/meal_bf_skillet_oat_egg_flatcake.webp",
    tags: ["high_protein", "quick", "budget"],
    ingredients: [
      { ingredient_id: "eggs", grams: 120, note_ar: "٢ بيضة كبار", note_en: "2 large eggs" },
      { ingredient_id: "oats", grams: 50, note_ar: "نص كوب شوفان", note_en: "½ cup oats" },
      {
        ingredient_id: "greek_yogurt",
        grams: 85,
        note_ar: "نص علبة للتقديم",
        note_en: "½ cup topping",
      },
      { ingredient_id: "skim_milk", grams: 60, note_ar: "ربع كوب لبن", note_en: "¼ cup milk" },
    ],
    steps: [
      {
        text_ar:
          "اضرب البيض والشوفان واللبن مع رشة قرفة وفانيليا في الخلاط أو بالشوكة لحد ما يبقى خليط ناعم.",
        text_en: "Blend or whisk eggs, oats, skim milk, cinnamon, and vanilla until smooth.",
        timer_sec: 45,
      },
      {
        text_ar:
          "سخّن طاسة غير لاصقة على نار هادية بمسحة زيت، صب الخليط وغطّيه دقيقتين لحد ما يثبت واقلبه دقيقتين كمان.",
        text_en:
          "Pour into a lightly oiled non-stick pan over low heat, cover 2 min, flip, and cook 2 more min.",
        timer_sec: 240,
      },
      {
        text_ar: "قدّمه سخن وفوقه الزبادي اليوناني الساقع ورشة قرفة.",
        text_en: "Serve hot topped with cold Greek yogurt and extra cinnamon.",
      },
    ],
  },
  {
    id: "rec_spinach_quraish_omelette",
    name_ar: "أومليت السبانخ والجبنة القريش",
    name_en: "Spinach & Quraish Power Omelette",
    subtitle_ar: "٣٨ جم بروتين صافي وقليل الكارب",
    subtitle_en: "Lean high-protein skillet omelette for cutting",
    category: "breakfast",
    gear: ["stovetop"],
    prep_min: 4,
    cook_min: 6,
    batch_yield_servings: 1,
    fridge_days: 1,
    image_path: "/recipes/meal_bf_spinach_quraish_omelette.webp",
    tags: ["high_protein", "low_carb", "quick", "budget"],
    ingredients: [
      { ingredient_id: "eggs", grams: 150, note_ar: "٣ بيضات", note_en: "3 eggs" },
      { ingredient_id: "quraish", grams: 100, note_ar: "جبنة قريش مفتتة", note_en: "crumbled" },
      {
        ingredient_id: "spinach",
        grams: 80,
        note_ar: "حفنة سبانخ طازجة",
        note_en: "fresh handful",
      },
      { ingredient_id: "tomatoes", grams: 80, note_ar: "طماطماية مقطعة", note_en: "1 small diced" },
    ],
    steps: [
      {
        text_ar: "شوّح السبانخ والطماطم في طاسة سخنة دقيقتين لحد ما السبانخ تدبل.",
        text_en:
          "Sauté spinach and diced tomato in a hot non-stick skillet for 2 min until wilted.",
        timer_sec: 120,
      },
      {
        text_ar: "اضرب البيض مع ملح وفلفل وكمون وصبه فوق السبانخ، ووزّع الجبنة القريش على الوش.",
        text_en: "Pour whisked seasoned eggs over the spinach and scatter crumbled Quraish on top.",
      },
      {
        text_ar: "غطّي الطاسة على نار هادية ٣–٤ دقايق لحد ما البيض يستوي وتقفلها نصين.",
        text_en: "Cover on low heat for 3–4 min until set, then fold and serve.",
        timer_sec: 210,
      },
    ],
  },
  {
    id: "rec_foul_eggs_plate",
    name_ar: "فول مدمس بالبيض والقريش",
    name_en: "Egyptian Foul, Eggs & Quraish Plate",
    subtitle_ar: "أقوى فطار مصري اقتصادي للجيم",
    subtitle_en: "High-protein Egyptian classic on a tight budget",
    category: "breakfast",
    gear: ["stovetop"],
    prep_min: 4,
    cook_min: 8,
    batch_yield_servings: 2,
    fridge_days: 3,
    image_path: "/recipes/meal_bf_quraish_foul_cumin_plate.webp",
    tags: ["high_protein", "budget", "batch"],
    ingredients: [
      {
        ingredient_id: "foul_dry",
        grams: 75,
        note_ar: "فول مدمس مطبوخ",
        note_en: "cooked equivalent",
      },
      { ingredient_id: "eggs", grams: 100, note_ar: "٢ بيضة مسلوقة", note_en: "2 boiled eggs" },
      { ingredient_id: "quraish", grams: 100 },
      { ingredient_id: "tomatoes", grams: 80 },
      { ingredient_id: "tahini", grams: 10, note_ar: "معلقة طحينة", note_en: "1 tsp tahini" },
    ],
    steps: [
      {
        text_ar: "سخّن الفول المدمس مع كمون وعصير ليمون وملح ومعلقة الطحينة على نار هادية.",
        text_en: "Warm the foul with cumin, lemon juice, salt, and tahini over low heat.",
        timer_sec: 180,
      },
      {
        text_ar: "قطّع البيض المسلوق والطماطم وقدّمهم جنب الفول والجبنة القريش.",
        text_en: "Plate alongside sliced boiled eggs, diced tomatoes, and Quraish cheese.",
      },
    ],
  },
  {
    id: "rec_quraish_egg_rice_cakes",
    name_ar: "رايس كيك بالبيض المسلوق والقريش",
    name_en: "5-Min Egg & Quraish Rice Cakes",
    subtitle_ar: "فطار مقرمش سريع بدون طبخ",
    subtitle_en: "Zero-stove crunchy protein breakfast",
    category: "breakfast",
    gear: ["no_cook"],
    prep_min: 5,
    cook_min: 0,
    batch_yield_servings: 1,
    fridge_days: 1,
    image_path: "/recipes/meal_bf_quraish_egg_rice_cakes.webp",
    tags: ["high_protein", "no_cook", "quick", "budget"],
    ingredients: [
      { ingredient_id: "quraish", grams: 150 },
      {
        ingredient_id: "eggs",
        grams: 100,
        note_ar: "٢ بيضة مسلوقة جاهزة",
        note_en: "2 pre-boiled eggs",
      },
      { ingredient_id: "rice_cakes", grams: 35, note_ar: "٤ رايس كيك", note_en: "4 rice cakes" },
      { ingredient_id: "cucumber", grams: 80 },
    ],
    steps: [
      {
        text_ar: "اهرس الجبنة القريش مع رشة زعتر وفلفل أسود وافردها على الرايس كيك.",
        text_en: "Mash Quraish with za'atar and black pepper and spread onto the rice cakes.",
      },
      {
        text_ar: "رص شرايح البيض المسلوق والخيار على الوش وقدّم فوراً.",
        text_en: "Top with sliced boiled eggs and crisp cucumber.",
      },
    ],
  },
  {
    id: "rec_overnight_whey_oats",
    name_ar: "شوفان بالواي بروتين والموز (بدون طبخ)",
    name_en: "Whey Banana Overnight Oats",
    subtitle_ar: "جهّزه في دقيقتين بالليل وخده معاك الصبح",
    subtitle_en: "2-min grab-and-go gym breakfast",
    category: "breakfast",
    gear: ["no_cook"],
    prep_min: 3,
    cook_min: 0,
    batch_yield_servings: 3,
    fridge_days: 3,
    image_path: "/recipes/meal_quraish_cinnamon_oat_parfait.webp",
    tags: ["high_protein", "no_cook", "quick", "batch"],
    ingredients: [
      { ingredient_id: "oats", grams: 65 },
      { ingredient_id: "whey_protein", grams: 30, note_ar: "١ سكوب واي", note_en: "1 scoop whey" },
      { ingredient_id: "skim_milk", grams: 180 },
      { ingredient_id: "banana", grams: 90, note_ar: "موزة وسط", note_en: "1 medium banana" },
    ],
    steps: [
      {
        text_ar: "قلّب الشوفان مع الواي بروتين واللبن كويس في برطمان أو علبة محكمة.",
        text_en: "Stir oats, whey protein, and skim milk thoroughly in a sealed jar.",
      },
      {
        text_ar: "سيبها في التلاجة طول الليل (أو ٣٠ دقيقة) وزود شرايح الموز قبل الأكل.",
        text_en: "Chill overnight (or 30 min) and top with sliced banana before eating.",
      },
    ],
  },
  {
    id: "rec_shakshuka_protein",
    name_ar: "شكشوكة طماطم وبيض بالعيش البلدي",
    name_en: "High-Protein Skillet Shakshuka",
    subtitle_ar: "طاسة شكشوكة غنية بالبروتين والصلصة الطازة",
    subtitle_en: "Spiced tomato & egg skillet with whole wheat wrap",
    category: "breakfast",
    gear: ["stovetop"],
    prep_min: 5,
    cook_min: 10,
    batch_yield_servings: 1,
    fridge_days: 1,
    image_path: "/recipes/meal_dn_foul_egg_shakshuka_pan.webp",
    tags: ["high_protein", "budget"],
    ingredients: [
      { ingredient_id: "eggs", grams: 150, note_ar: "٣ بيضات", note_en: "3 eggs" },
      { ingredient_id: "tomatoes", grams: 180 },
      { ingredient_id: "bell_pepper", grams: 70 },
      { ingredient_id: "quraish", grams: 75 },
      { ingredient_id: "tortilla_wrap", grams: 60 },
    ],
    steps: [
      {
        text_ar: "شوّح الفلفل والطماطم المقطعة مع كمون وبابريكا وثوم ٥ دقايق لحد ما تتسبك.",
        text_en: "Simmer diced peppers and tomatoes with cumin, paprika, and garlic for 5 min.",
        timer_sec: 300,
      },
      {
        text_ar: "اكسر البيض في الصوص ووزّع القريش، غطّي الطاسة ٤ دقايق وقدّم مع العيش.",
        text_en: "Crack eggs into the sauce, dot with Quraish, cover 4 min, and serve with bread.",
        timer_sec: 240,
      },
    ],
  },

  // ==================== MAIN MEALS (12) ====================
  {
    id: "rec_chicken_rice_bowl",
    name_ar: "صدور فراخ مشوية مع أرز مصري وصوص زبادي",
    name_en: "Classic Seared Chicken & Rice Bowl",
    subtitle_ar: "الوجبة الأساسية لتحضير ٤ علب جيم في ٢٠ دقيقة",
    subtitle_en: "The flagship gym meal-prep bowl — batch 4 containers fast",
    category: "main",
    gear: ["stovetop"],
    prep_min: 6,
    cook_min: 15,
    batch_yield_servings: 4,
    fridge_days: 3,
    image_path: "/recipes/meal_baneh_yogurt_garlic_skillet.webp",
    tags: ["high_protein", "batch", "budget"],
    ingredients: [
      { ingredient_id: "chicken_breast", grams: 180 },
      { ingredient_id: "white_rice", grams: 80 },
      {
        ingredient_id: "greek_yogurt",
        grams: 60,
        note_ar: "لصوص الثوم والكمون",
        note_en: "garlic yogurt sauce",
      },
      { ingredient_id: "cucumber", grams: 70 },
      { ingredient_id: "olive_oil", grams: 5 },
    ],
    steps: [
      {
        text_ar:
          "تبّل صدور الفراخ بالملح والفلفل والبابريكا والكمون، وسوي الأرز بغطاء على نار هادية ١٤ دقيقة.",
        text_en:
          "Season chicken with salt, pepper, paprika, and cumin; steam rice covered for 14 min.",
        timer_sec: 840,
      },
      {
        text_ar:
          "شوّح الفراخ في طاسة سخنة بمسحة زيت زيتون ٤ دقايق على كل ناحية وبعدين غطّيها دقيقتين تفضل طرية.",
        text_en:
          "Sear chicken 4 min per side in a hot skillet, then cover 2 min on low so it stays juicy.",
        timer_sec: 600,
      },
      {
        text_ar: "قلّب الزبادي اليوناني مع ثوم بودرة وليمون، وقسّم الوجبة في العلب مع الخيار.",
        text_en:
          "Mix Greek yogurt with garlic and lemon, then portion into containers with cucumber.",
      },
    ],
  },
  {
    id: "rec_citrus_orange_chicken",
    name_ar: "فراخ بالبرتقال والسمسم مع أرز أبيض",
    name_en: "Stovetop Citrus Orange Chicken Bowl",
    subtitle_ar: "طعم مطاعم آسيوي بسعرات محسوبة وبدون قلي",
    subtitle_en: "Sweet-zesty glazed chicken breast with zero deep frying",
    category: "main",
    gear: ["stovetop"],
    prep_min: 7,
    cook_min: 14,
    batch_yield_servings: 4,
    fridge_days: 3,
    image_path: "/recipes/meal_ln_citrus_orange_chicken_bowl.webp",
    tags: ["high_protein", "batch"],
    ingredients: [
      { ingredient_id: "chicken_breast", grams: 175 },
      { ingredient_id: "white_rice", grams: 75 },
      {
        ingredient_id: "orange",
        grams: 80,
        note_ar: "عصير وبشر نص برتقالة",
        note_en: "juice & zest",
      },
      { ingredient_id: "honey", grams: 8, note_ar: "معلقة صغيرة", note_en: "1 tsp glaze" },
    ],
    steps: [
      {
        text_ar: "قطّع الفراخ مكعبات وقلّبها مع عصير البرتقال ورشة صويا صوص وثوم وفلفل أسود.",
        text_en:
          "Dice chicken breast and toss with orange juice, zest, garlic, soy splash, and pepper.",
      },
      {
        text_ar:
          "شوّح المكعبات على نار عالية ٧ دقايق لحد ما تاخد لون دهبي، وبعدين زوّد باقي الصوص والعسل يتسبك دقيقتين.",
        text_en:
          "Sear cubes on med-high 7 min until golden, then pour in remaining glaze + honey and bubble 2 min.",
        timer_sec: 540,
      },
      {
        text_ar: "قدّمها فوق الأرز الأبيض المفلفل.",
        text_en: "Serve glossy orange chicken over steamed white rice.",
      },
    ],
  },
  {
    id: "rec_chicken_cacciatore_lentil",
    name_ar: "فراخ بصوص الطماطم الإيطالي وعدس أصفر",
    name_en: "Skillet Chicken Cacciatore & Lentils",
    subtitle_ar: "وجبة بروتين مضاعف ومشبعة جداً للتنشيف",
    subtitle_en: "Double-protein braised chicken & golden lentil bowl",
    category: "main",
    gear: ["stovetop"],
    prep_min: 8,
    cook_min: 18,
    batch_yield_servings: 4,
    fridge_days: 3,
    image_path: "/recipes/meal_dn_cacciatore_chicken_lentil_bowl.webp",
    tags: ["high_protein", "batch", "budget"],
    ingredients: [
      { ingredient_id: "chicken_breast", grams: 155 },
      { ingredient_id: "lentils_dry", grams: 65 },
      { ingredient_id: "tomatoes", grams: 150 },
      { ingredient_id: "bell_pepper", grams: 60 },
    ],
    steps: [
      {
        text_ar: "اسلق العدس المغسول مع كمون وكركم ١٥ دقيقة لحد ما يبقى كريمي.",
        text_en: "Simmer rinsed lentils with cumin and turmeric for 15 min until tender.",
        timer_sec: 900,
      },
      {
        text_ar:
          "شوّح مكعبات الفراخ ٤ دقايق، زوّد الطماطم المفرومة والفلفل والزعتر وغطّيها ١٠ دقايق تتسبك.",
        text_en:
          "Sear chicken 4 min, add crushed tomatoes, pepper, and thyme, and simmer covered 10 min.",
        timer_sec: 840,
      },
      {
        text_ar: "اجمع الفراخ بالصوص فوق العدس الدافي.",
        text_en: "Spoon tomato-braised chicken directly over warm lentils.",
      },
    ],
  },
  {
    id: "rec_garlic_chicken_lentils",
    name_ar: "فراخ مشوية بالكمون وعدس وصوص قريش بالطحينة",
    name_en: "Spiced Chicken, Lentils & Tahini Quraish",
    subtitle_ar: "أعلى بروتين بأقل تكلفة للوجبة",
    subtitle_en: "55g+ protein bowl with whipped Quraish tahini sauce",
    category: "main",
    gear: ["stovetop", "blender"],
    prep_min: 6,
    cook_min: 16,
    batch_yield_servings: 4,
    fridge_days: 3,
    image_path: "/recipes/meal_baneh_adas_warm_bowl.webp",
    tags: ["high_protein", "batch", "budget"],
    ingredients: [
      { ingredient_id: "chicken_breast", grams: 160 },
      { ingredient_id: "lentils_dry", grams: 65 },
      { ingredient_id: "quraish", grams: 60 },
      { ingredient_id: "tahini", grams: 8 },
    ],
    steps: [
      {
        text_ar:
          "اضرب القريش مع الطحينة وليمون وكمون ومعلقتين مية في الكبة/الخلاط عشان يبقى صوص كريمي.",
        text_en:
          "Blend Quraish, tahini, lemon, cumin, and 2 tbsp water into a silky high-protein sauce.",
        timer_sec: 60,
      },
      {
        text_ar: "سوي العدس وشوّح الفراخ في الطاسة، وقدّمهم سوا وعليهم الصوص.",
        text_en:
          "Serve seared chicken over warm simmered lentils drizzled with tahini Quraish sauce.",
        timer_sec: 900,
      },
    ],
  },
  {
    id: "rec_beef_pasta_power",
    name_ar: "مكرونة باللحمة المفرومة وصلصة الطماطم",
    name_en: "Lean Ground Beef & Tomato Pasta",
    subtitle_ar: "وجبة ضخامة ممتازة قبل أو بعد التمرين",
    subtitle_en: "Classic macro-friendly bolognese built for lean bulking",
    category: "main",
    gear: ["stovetop"],
    prep_min: 5,
    cook_min: 18,
    batch_yield_servings: 4,
    fridge_days: 4,
    image_path: "/recipes/meal_baneh_foul_smoky_bowl.webp",
    tags: ["high_protein", "batch", "bulk"],
    ingredients: [
      { ingredient_id: "lean_beef", grams: 160 },
      { ingredient_id: "pasta", grams: 90 },
      { ingredient_id: "tomatoes", grams: 160 },
      { ingredient_id: "olive_oil", grams: 5 },
    ],
    steps: [
      {
        text_ar: "اسلق المكرونة في مية مغلية بملح ٩ دقايق وصفّيها.",
        text_en: "Boil pasta in salted water for 9 min until al dente, then drain.",
        timer_sec: 540,
      },
      {
        text_ar:
          "عصّج اللحمة المفرومة مع ثوم وفلفل أسود وبهارات ٦ دقايق، زوّد عصير الطماطم وسيبها تتسبك ٦ دقايق.",
        text_en:
          "Brown lean beef with garlic and spices 6 min, add crushed tomatoes, and simmer 6 min.",
        timer_sec: 720,
      },
      {
        text_ar: "قلّب المكرونة مع الصوص وقسّمها في علب التحضير.",
        text_en: "Toss pasta in the meat sauce and divide into meal prep containers.",
      },
    ],
  },
  {
    id: "rec_beef_potato_skillet",
    name_ar: "لحمة مفرومة بالبطاطس والفلفل في طاسة واحدة",
    name_en: "One-Pan Spiced Beef & Potato Skillet",
    subtitle_ar: "طاسة واحدة بس ومشبعة جداً",
    subtitle_en: "Single-pan hearty beef & golden diced potatoes",
    category: "main",
    gear: ["stovetop"],
    prep_min: 8,
    cook_min: 18,
    batch_yield_servings: 3,
    fridge_days: 3,
    image_path: "/recipes/meal_dn_spicy_baneh_rice_cakes.webp",
    tags: ["high_protein", "batch"],
    ingredients: [
      { ingredient_id: "lean_beef", grams: 160 },
      { ingredient_id: "potatoes", grams: 240 },
      { ingredient_id: "bell_pepper", grams: 80 },
      { ingredient_id: "olive_oil", grams: 6 },
    ],
    steps: [
      {
        text_ar:
          "قطّع البطاطس مكعبات صغيرة وشوّحها في الطاسة بغطاء مع شوية مية وبابريكا ١٠ دقايق لحد ما تستوي وتتحمر.",
        text_en:
          "Dice potatoes small and pan-cook covered with a splash of water and paprika for 10 min until tender.",
        timer_sec: 600,
      },
      {
        text_ar:
          "نزّل اللحمة المفرومة والفلفل المتقطع مع كمون وفلفل أسود وقلّب ٨ دقايق لحد ما تاخد لون.",
        text_en: "Add lean beef, diced peppers, and spices; sear 8 min until browned.",
        timer_sec: 480,
      },
    ],
  },
  {
    id: "rec_tuna_quraish_crunch",
    name_ar: "تونة بالجبنة القريش ورايس كيك (٥ دقايق)",
    name_en: "5-Min Tuna & Quraish Crunch Bowl",
    subtitle_ar: "وجبة طوارئ بدون طبخ فيها ٥٢ جم بروتين",
    subtitle_en: "Zero-cook emergency protein powerhouse (50g+ protein)",
    category: "main",
    gear: ["no_cook"],
    prep_min: 4,
    cook_min: 0,
    batch_yield_servings: 1,
    fridge_days: 1,
    image_path: "/recipes/meal_tuna_quraish_crunch_lunch.webp",
    tags: ["high_protein", "no_cook", "quick", "budget"],
    ingredients: [
      {
        ingredient_id: "tuna_canned",
        grams: 140,
        note_ar: "علبة تونة متصفية",
        note_en: "1 drained can",
      },
      { ingredient_id: "quraish", grams: 140 },
      { ingredient_id: "rice_cakes", grams: 35 },
      { ingredient_id: "cucumber", grams: 80 },
    ],
    steps: [
      {
        text_ar: "صفّي التونة كويس وقلّبها مع الجبنة القريش وعصير ليمونة وكمون وفلفل أسود.",
        text_en:
          "Drain tuna thoroughly and mix with Quraish, fresh lemon juice, cumin, and black pepper.",
      },
      {
        text_ar: "قدّمها مع الخيار المتقطع والرايس كيك المقرمش.",
        text_en: "Serve with sliced cucumber and crunchy rice cakes.",
      },
    ],
  },
  {
    id: "rec_tuna_lentil_lemon",
    name_ar: "سلطة تونة بالعدس الأصفر والليمون",
    name_en: "Lemony Tuna & Warm Lentil Bowl",
    subtitle_ar: "بروتين عالي وألياف بتشبع لساعات",
    subtitle_en: "High-protein, high-fiber Mediterranean bowl",
    category: "main",
    gear: ["stovetop"],
    prep_min: 4,
    cook_min: 14,
    batch_yield_servings: 2,
    fridge_days: 2,
    image_path: "/recipes/meal_tuna_lentil_dukkah_bowl.webp",
    tags: ["high_protein", "budget", "batch"],
    ingredients: [
      { ingredient_id: "tuna_canned", grams: 140 },
      { ingredient_id: "lentils_dry", grams: 65 },
      { ingredient_id: "greek_yogurt", grams: 60 },
      { ingredient_id: "tomatoes", grams: 90 },
    ],
    steps: [
      {
        text_ar: "اسلق العدس ١٤ دقيقة مع كمون وملح (أو استخدم عدس جاهز من التلاجة).",
        text_en: "Simmer lentils 14 min with cumin and salt (or warm pre-cooked lentils).",
        timer_sec: 840,
      },
      {
        text_ar: "ضيف التونة المتصفية والطماطم والزبادي اليوناني وعصير ليمون وقلّب.",
        text_en: "Top with drained tuna, diced tomatoes, Greek yogurt, and lemon juice.",
      },
    ],
  },
  {
    id: "rec_tuna_foul_tahini",
    name_ar: "تونة بالفول الدافي وصوص الطحينة",
    name_en: "Tuna, Warm Foul & Tahini Power Plate",
    subtitle_ar: "أوفر وجبة غنية بالبروتين في ٥ دقايق",
    subtitle_en: "Ultra-budget high-protein plate ready in 5 min",
    category: "main",
    gear: ["no_cook"],
    prep_min: 5,
    cook_min: 0,
    batch_yield_servings: 1,
    fridge_days: 2,
    image_path: "/recipes/meal_tuna_foul_protein_salad.webp",
    tags: ["high_protein", "no_cook", "quick", "budget"],
    ingredients: [
      { ingredient_id: "tuna_canned", grams: 140 },
      { ingredient_id: "foul_dry", grams: 70 },
      { ingredient_id: "tahini", grams: 10 },
      { ingredient_id: "tomatoes", grams: 100 },
    ],
    steps: [
      {
        text_ar: "تبّل الفول بالكمون والليمون والطحينة ورصّه في الطبق.",
        text_en: "Season cooked foul with cumin, lemon, and tahini in a wide bowl.",
      },
      {
        text_ar: "حط التونة المتصفية والطماطم المقطعة على الوش وقدمها فوراً.",
        text_en: "Top with drained shredded tuna and fresh diced tomatoes.",
      },
    ],
  },
  {
    id: "rec_chicken_tortilla_wrap",
    name_ar: "راب فراخ مشوية بصوص الزبادي والثوم",
    name_en: "Crispy High-Protein Chicken Wrap",
    subtitle_ar: "ساندوتش سريع ومقرمش في ١٠ دقايق",
    subtitle_en: "Toasted skillet wrap ready in 10 min",
    category: "main",
    gear: ["stovetop"],
    prep_min: 4,
    cook_min: 8,
    batch_yield_servings: 2,
    fridge_days: 2,
    image_path: "/recipes/meal_dn_citrus_garlic_baneh_skillet.webp",
    tags: ["high_protein", "quick"],
    ingredients: [
      { ingredient_id: "chicken_breast", grams: 170 },
      {
        ingredient_id: "tortilla_wrap",
        grams: 80,
        note_ar: "رغيف تورتيلا كبير",
        note_en: "1 large wrap",
      },
      { ingredient_id: "greek_yogurt", grams: 65 },
      { ingredient_id: "cucumber", grams: 60 },
      { ingredient_id: "tomatoes", grams: 60 },
    ],
    steps: [
      {
        text_ar: "شوّح شرائح الفراخ المتبلة بالبابريكا والثوم ٦ دقايق في الطاسة.",
        text_en: "Sear spiced chicken strips in a hot skillet for 6 min.",
        timer_sec: 360,
      },
      {
        text_ar:
          "ادهن التورتيلا بصوص الزبادي اليوناني، رص الفراخ والخضار ولفها وحمّصها دقيقة في نفس الطاسة.",
        text_en:
          "Spread garlic Greek yogurt on wrap, layer chicken & veg, roll tight, and toast 1 min per side.",
        timer_sec: 120,
      },
    ],
  },
  {
    id: "rec_airfryer_chicken_sweet_potato",
    name_ar: "فراخ مقرمشة وبطاطا حلوة في الإير فراير",
    name_en: "Air-Fryer Crispy Chicken & Sweet Potato",
    subtitle_ar: "ارميهم في الإير فراير وانساهم ١٨ دقيقة",
    subtitle_en: "Hands-off crispy meal prep in one basket",
    category: "main",
    gear: ["air_fryer"],
    prep_min: 5,
    cook_min: 18,
    batch_yield_servings: 3,
    fridge_days: 3,
    image_path: "/recipes/comp_baneh_citrus_skillet.webp",
    tags: ["high_protein", "batch"],
    ingredients: [
      { ingredient_id: "chicken_breast", grams: 185 },
      { ingredient_id: "sweet_potato", grams: 240 },
      { ingredient_id: "olive_oil", grams: 6 },
      { ingredient_id: "greek_yogurt", grams: 60 },
    ],
    steps: [
      {
        text_ar:
          "قطّع الفراخ والبطاطا الحلوة مكعبات وقلّبهم مع زيت الزيتون والبابريكا والثوم البودرة.",
        text_en:
          "Cube chicken and sweet potato; toss with olive oil, paprika, garlic powder, and salt.",
      },
      {
        text_ar: "شغّل الإير فراير على ٢٠٠ درجة لمدة ١٨ دقيقة مع تقليبة في النص.",
        text_en: "Air fry at 200°C for 18 min, shaking the basket halfway.",
        timer_sec: 1080,
      },
    ],
  },
  {
    id: "rec_lentil_egg_bowl",
    name_ar: "عدس أصفر بالبيض المسلوق والطحينة",
    name_en: "Golden Lentils, Boiled Eggs & Tahini",
    subtitle_ar: "وجبة نباتية/بيض اقتصادية غنية بالبروتين",
    subtitle_en: "Budget-friendly vegetarian protein bowl",
    category: "main",
    gear: ["stovetop"],
    prep_min: 4,
    cook_min: 15,
    batch_yield_servings: 3,
    fridge_days: 4,
    image_path: "/recipes/meal_lentil_citrus_egg_lunch.webp",
    tags: ["high_protein", "budget", "batch"],
    ingredients: [
      { ingredient_id: "lentils_dry", grams: 80 },
      { ingredient_id: "eggs", grams: 150, note_ar: "٣ بيضات مسلوقة", note_en: "3 boiled eggs" },
      { ingredient_id: "tahini", grams: 10 },
      { ingredient_id: "tomatoes", grams: 90 },
    ],
    steps: [
      {
        text_ar: "اسلق العدس مع كمون وطماطم مقطعة ١٥ دقيقة.",
        text_en: "Simmer yellow lentils with cumin and tomatoes for 15 min.",
        timer_sec: 900,
      },
      {
        text_ar: "رص البيض المسلوق المقطع فوق العدس ورش الطحينة والليمون.",
        text_en: "Top warm lentils with halved boiled eggs, tahini drizzle, and lemon.",
      },
    ],
  },

  // ==================== SNACKS (3) ====================
  {
    id: "rec_eggs_quraish_quick",
    name_ar: "بيض مسلوق مع جبنة قريش بالطحينة",
    name_en: "5-Min Boiled Eggs & Quraish Plate",
    subtitle_ar: "سناك بروتين سريع بين الوجبات",
    subtitle_en: "Zero-effort savory protein snack",
    category: "snack",
    gear: ["no_cook"],
    prep_min: 3,
    cook_min: 0,
    batch_yield_servings: 1,
    fridge_days: 3,
    image_path: "/recipes/meal_eggs_quraish_tahini_plate.webp",
    tags: ["high_protein", "no_cook", "quick", "budget"],
    ingredients: [
      { ingredient_id: "eggs", grams: 100, note_ar: "٢ بيضة مسلوقة", note_en: "2 boiled eggs" },
      { ingredient_id: "quraish", grams: 120 },
      { ingredient_id: "tahini", grams: 8 },
    ],
    steps: [
      {
        text_ar: "رص البيض المسلوق مع الجبنة القريش ورشة زعتر ومعلقة طحينة صغيرة.",
        text_en: "Plate sliced boiled eggs with Quraish, za'atar, and a light tahini drizzle.",
      },
    ],
  },
  {
    id: "rec_tuna_rice_cakes",
    name_ar: "رايس كيك بالتونة المفتتة (بدون طبخ)",
    name_en: "Open-Face Tuna Rice Cakes",
    subtitle_ar: "٣٣ جم بروتين في ٣ دقايق بس",
    subtitle_en: "33g protein crunchy snack in 3 min",
    category: "snack",
    gear: ["no_cook"],
    prep_min: 3,
    cook_min: 0,
    batch_yield_servings: 1,
    fridge_days: 1,
    image_path: "/recipes/meal_ln_tuna_rice_cakes_open.webp",
    tags: ["high_protein", "no_cook", "quick", "budget"],
    ingredients: [
      { ingredient_id: "tuna_canned", grams: 140 },
      { ingredient_id: "rice_cakes", grams: 25, note_ar: "٣ رايس كيك", note_en: "3 rice cakes" },
      { ingredient_id: "greek_yogurt", grams: 45 },
    ],
    steps: [
      {
        text_ar: "قلّب التونة مع الزبادي اليوناني والليمون ووزّعها فوق الرايس كيك.",
        text_en: "Mix drained tuna with Greek yogurt and lemon, then pile onto rice cakes.",
      },
    ],
  },
  {
    id: "rec_whey_banana_shake",
    name_ar: "شيك واي بروتين بالموز وزبدة الفول السوداني",
    name_en: "Whey, Banana & Peanut Butter Shake",
    subtitle_ar: "أسرع شيك بعد التمرين أو للضخامة",
    subtitle_en: "Post-workout recovery shake in 60 seconds",
    category: "snack",
    gear: ["blender"],
    prep_min: 2,
    cook_min: 0,
    batch_yield_servings: 1,
    fridge_days: 1,
    image_path: "/recipes/comp_quraish_yogurt_whipped_base.webp",
    tags: ["high_protein", "quick", "bulk"],
    ingredients: [
      { ingredient_id: "whey_protein", grams: 30 },
      { ingredient_id: "banana", grams: 100 },
      { ingredient_id: "peanut_butter", grams: 15 },
      { ingredient_id: "skim_milk", grams: 250 },
    ],
    steps: [
      {
        text_ar: "اضرب كل المكونات مع شوية تلج في الخلاط ٣٠ ثانية واشرب فوراً.",
        text_en: "Blend all ingredients with ice for 30 sec until thick and frothy.",
        timer_sec: 30,
      },
    ],
  },

  // ==================== HIGH-PROTEIN SWEETS (3) ====================
  {
    id: "rec_quraish_tiramisu",
    name_ar: "تيراميسو القهوة بالجبنة القريش (بدون فرن)",
    name_en: "No-Bake Quraish Espresso Tiramisu",
    subtitle_ar: "٣٠ جم بروتين بطعم حلى حقيقي في ٤ دقايق",
    subtitle_en: "30g protein guilt-free dessert in 4 min",
    category: "sweet",
    gear: ["blender"],
    prep_min: 4,
    cook_min: 0,
    batch_yield_servings: 2,
    fridge_days: 3,
    image_path: "/recipes/meal_quraish_espresso_tiramisu.webp",
    tags: ["high_protein", "sweet", "no_cook", "quick"],
    ingredients: [
      { ingredient_id: "quraish", grams: 130 },
      { ingredient_id: "greek_yogurt", grams: 85 },
      {
        ingredient_id: "rice_cakes",
        grams: 18,
        note_ar: "٢ رايس كيك متغمسة في قهوة",
        note_en: "dipped in espresso",
      },
      { ingredient_id: "cocoa_powder", grams: 6 },
    ],
    steps: [
      {
        text_ar:
          "اضرب الجبنة القريش مع الزبادي اليوناني وسكر دايت وفانيليا لحد ما تبقى كريمة ناعمة تماماً.",
        text_en:
          "Whip Quraish, Greek yogurt, sweetener, and vanilla in blender until completely smooth.",
        timer_sec: 60,
      },
      {
        text_ar:
          "كسّر الرايس كيك وبلّها بنقطتين قهوة، واعمل طبقات مع الكريمة ورش الكاكاو الخام على الوش.",
        text_en:
          "Layer espresso-dipped rice cakes with the protein cream and dust with cocoa powder.",
      },
    ],
  },
  {
    id: "rec_cocoa_protein_mousse",
    name_ar: "موس شوكولاتة بروتين بالكاكاو",
    name_en: "Whipped Cocoa Protein Mousse",
    subtitle_ar: "كريمة شوكولاتة باردة قليلة السعرات",
    subtitle_en: "Rich cold chocolate mousse with 30g protein",
    category: "sweet",
    gear: ["blender"],
    prep_min: 3,
    cook_min: 0,
    batch_yield_servings: 2,
    fridge_days: 3,
    image_path: "/recipes/meal_quraish_cocoa_protein_mousse.webp",
    tags: ["high_protein", "sweet", "no_cook", "quick"],
    ingredients: [
      { ingredient_id: "quraish", grams: 140 },
      { ingredient_id: "greek_yogurt", grams: 85 },
      { ingredient_id: "cocoa_powder", grams: 12 },
      { ingredient_id: "honey", grams: 10 },
    ],
    steps: [
      {
        text_ar:
          "اضرب القريش والزبادي والكاكاو والعسل (أو سكر دايت) دقيقة كاملة لحد ما تبقى موس ناعم.",
        text_en: "Blend Quraish, Greek yogurt, cocoa powder, and honey for 60 sec until silky.",
        timer_sec: 60,
      },
      {
        text_ar: "قدّمها ساقعة من التلاجة.",
        text_en: "Chill 15 min or enjoy immediately.",
      },
    ],
  },
  {
    id: "rec_strawberry_quraish_cup",
    name_ar: "كوباية قريش وزبادي بالفراولة والشوفان",
    name_en: "Strawberry Quraish Protein Parfait",
    subtitle_ar: "تحلية خفيفة ومنعشة بعد العشا",
    subtitle_en: "Fresh berry & whipped protein cup",
    category: "sweet",
    gear: ["no_cook"],
    prep_min: 4,
    cook_min: 0,
    batch_yield_servings: 1,
    fridge_days: 2,
    image_path: "/recipes/meal_dessert_quraish_berry_dream.webp",
    tags: ["high_protein", "sweet", "no_cook", "quick"],
    ingredients: [
      { ingredient_id: "quraish", grams: 125 },
      { ingredient_id: "greek_yogurt", grams: 85 },
      { ingredient_id: "strawberries", grams: 100 },
      { ingredient_id: "oats", grams: 15 },
    ],
    steps: [
      {
        text_ar:
          "اهرس أو اضرب القريش والزبادي مع فانيليا، وضيف الفراولة المقطعة ورشة الشوفان على الوش.",
        text_en:
          "Whisk Quraish and Greek yogurt with vanilla, then top with sliced strawberries and oats.",
      },
    ],
  },
];

/**
 * Curated zero-waste weekly Meal Packs (inspired by Sorted Sidekick).
 * Shared ingredients across 4-5 recipes eliminate fridge waste and slash grocery cost.
 */
export const CURATED_MEAL_PACKS: readonly MealPack[] = [
  {
    id: "pack_budget_shred",
    name_ar: "باقة التنشيف الاقتصادي",
    name_en: "BUDGET SHRED PACK",
    tagline_ar: "١٥٥+ جم بروتين يومياً · أقل هدر · ميزانية مصرية مظبوطة",
    tagline_en: "155g+ daily protein · zero wasted produce · Egypt budget friendly",
    badge_ar: "الأكثر طلباً · تنشيف",
    badge_en: "POPULAR · CUT",
    target_goal: "cut",
    required_gear: ["stovetop", "no_cook"],
    hero_image: "/recipes/meal_baneh_adas_warm_bowl.webp",
    recipe_ids: [
      "rec_spinach_quraish_omelette",
      "rec_oat_egg_pancake",
      "rec_chicken_rice_bowl",
      "rec_chicken_cacciatore_lentil",
      "rec_tuna_quraish_crunch",
      "rec_lentil_egg_bowl",
      "rec_eggs_quraish_quick",
      "rec_strawberry_quraish_cup",
    ],
    highlights_ar: ["تحضير مرتين في الأسبوع بس", "كل الخضار والجبن مشترك بين الوجبات", "بدون فرن"],
    highlights_en: ["Cook twice, eat 7 days", "100% shared fresh groceries", "Stovetop & no-cook"],
  },
  {
    id: "pack_lean_bulk",
    name_ar: "باقة الضخامة والعضل",
    name_en: "LEAN BULK POWER PACK",
    tagline_ar: "سعرات نظيفة وكارب عالي للتمرين · فراخ ولحمة وأرز ومكرونة",
    tagline_en: "Clean surplus calories · chicken, beef, rice, pasta & shakes",
    badge_ar: "ضخامة صافية",
    badge_en: "LEAN BULK",
    target_goal: "lean_bulk",
    required_gear: ["stovetop", "blender"],
    hero_image: "/recipes/meal_ln_citrus_orange_chicken_bowl.webp",
    recipe_ids: [
      "rec_overnight_whey_oats",
      "rec_shakshuka_protein",
      "rec_chicken_rice_bowl",
      "rec_citrus_orange_chicken",
      "rec_beef_pasta_power",
      "rec_beef_potato_skillet",
      "rec_whey_banana_shake",
      "rec_quraish_tiramisu",
    ],
    highlights_ar: ["١٧٥+ جم بروتين يومياً", "وجبات علب جاهزة للجيم والشغل", "شيك بعد التمرين"],
    highlights_en: ["175g+ daily protein", "Container-friendly bulk bases", "Post-workout shake"],
  },
  {
    id: "pack_busy_15min",
    name_ar: "باقة المشغولين (١٥ دقيقة)",
    name_en: "15-MIN BUSY WEEK PACK",
    tagline_ar: "أسرع وجبات صحية للشغل والجامعة بدون وقفة طويلة في المطبخ",
    tagline_en: "Fastest high-protein meals & 5-min no-cook plates",
    badge_ar: "سريع جداً",
    badge_en: "FAST PREP",
    target_goal: "maintain",
    required_gear: ["stovetop", "no_cook"],
    hero_image: "/recipes/meal_tuna_quraish_crunch_lunch.webp",
    recipe_ids: [
      "rec_quraish_egg_rice_cakes",
      "rec_overnight_whey_oats",
      "rec_chicken_tortilla_wrap",
      "rec_tuna_quraish_crunch",
      "rec_tuna_foul_tahini",
      "rec_chicken_rice_bowl",
      "rec_tuna_rice_cakes",
      "rec_strawberry_quraish_cup",
    ],
    highlights_ar: ["أغلب الوجبات في ٥–١٠ دقايق", "مناسبة لأيام الشغل والجامعة", "مواعين قليلة"],
    highlights_en: ["Most meals under 10 min", "Built for busy work/uni weeks", "Minimal cleanup"],
  },
  {
    id: "pack_no_oven_studio",
    name_ar: "باقة المطبخ الصغير (شعلة واحدة)",
    name_en: "STUDIO STOVETOP PACK",
    tagline_ar: "مصممة للسكن الطلابي والمغتربين — طاسة واحدة وبدون فرن",
    tagline_en: "Built for dorms & studio kitchens — zero oven or microwave",
    badge_ar: "بدون فرن",
    badge_en: "NO OVEN",
    target_goal: "cut",
    required_gear: ["stovetop", "no_cook"],
    hero_image: "/recipes/meal_dn_cacciatore_chicken_lentil_bowl.webp",
    recipe_ids: [
      "rec_foul_eggs_plate",
      "rec_oat_egg_pancake",
      "rec_garlic_chicken_lentils",
      "rec_tuna_lentil_lemon",
      "rec_tuna_foul_tahini",
      "rec_chicken_cacciatore_lentil",
      "rec_eggs_quraish_quick",
      "rec_cocoa_protein_mousse",
    ],
    highlights_ar: ["١٠٠٪ طاسة واحدة أو بدون طبخ", "أوفر سلة بروتين في مصر", "صلاحية تلاجة آمنة"],
    highlights_en: [
      "100% one-pan or no-cook",
      "Lowest cost-per-protein basket",
      "Safe fridge life",
    ],
  },
];
