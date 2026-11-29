import type {
  AssemblyMeal,
  BatchComponent,
  Ingredient,
  RecipeMedia,
  SavedWeeklyPlanRecord,
} from "food-core";
import type { StoragePort } from "./port.js";

export interface BuiltInCatalogOverlay {
  readonly ingredients: readonly Ingredient[];
  readonly components: readonly BatchComponent[];
  readonly meals: readonly AssemblyMeal[];
}

const COOKBOOK_OVERLAY_INGREDIENTS: readonly Ingredient[] = [
  {
    aisle: "MEAT_POULTRY_FISH",
    currency: "EGP",
    fat_100g: 2.6,
    id: "ing_chicken_breast_baneh",
    kcal_100g: 120,
    name: "Boneless Chicken Breast (Baneh)",
    name_ar: "صدور دجاج مخلية (بانية)",
    protein_100g: 22.5,
    region_price_per_kg: 215,
    shelf_type: "PERISHABLE",
    std_pack_g: 500,
    tolerance_g: 10,
  },
  {
    aisle: "PANTRY_DRY_GOODS",
    currency: "EGP",
    fat_100g: 13.7,
    id: "ing_cocoa_powder",
    kcal_100g: 228,
    name: "Unsweetened Cocoa Powder",
    name_ar: "كاكاو خام غير محلى",
    protein_100g: 19.6,
    region_price_per_kg: 300,
    shelf_type: "STABLE",
    std_pack_g: 200,
    tolerance_g: 10,
  },
  {
    aisle: "DAIRY_AND_EGGS",
    currency: "EGP",
    fat_100g: 9.5,
    id: "ing_eggs_carton",
    kcal_100g: 143,
    name: "Eggs (30-Egg Carton)",
    name_ar: "بيض (طبق ٣٠ بيضة)",
    protein_100g: 12.6,
    region_price_per_kg: 88.34,
    shelf_type: "PERISHABLE",
    std_pack_g: 1500,
    tolerance_g: 10,
  },
  {
    aisle: "PANTRY_DRY_GOODS",
    currency: "EGP",
    fat_100g: 1.5,
    id: "ing_foul_dry",
    kcal_100g: 341,
    name: "Dry Fava Beans (Foul)",
    name_ar: "فول تدميس جاف",
    protein_100g: 26.1,
    region_price_per_kg: 63,
    shelf_type: "STABLE",
    std_pack_g: 500,
    tolerance_g: 10,
  },
  {
    aisle: "DAIRY_AND_EGGS",
    currency: "EGP",
    fat_100g: 2,
    id: "ing_greek_yogurt",
    kcal_100g: 75,
    name: "Branded Greek Yogurt (170g cup)",
    name_ar: "زبادي يوناني علبة ١٧٠ جم",
    protein_100g: 9,
    region_price_per_kg: 200,
    shelf_type: "PERISHABLE",
    std_pack_g: 170,
    tolerance_g: 10,
  },
  {
    aisle: "PANTRY_DRY_GOODS",
    currency: "EGP",
    fat_100g: 1.1,
    id: "ing_lentils_dry",
    kcal_100g: 352,
    name: "Dry Red Lentils (Adas)",
    name_ar: "عدس أصفر جاف",
    protein_100g: 24.6,
    region_price_per_kg: 68,
    shelf_type: "STABLE",
    std_pack_g: 500,
    tolerance_g: 10,
  },
  {
    aisle: "DAIRY_AND_EGGS",
    currency: "EGP",
    fat_100g: 1.5,
    id: "ing_quraish_loose",
    kcal_100g: 98,
    name: "Loose Quraish Cheese",
    name_ar: "جبنة قريش سايبة",
    protein_100g: 17,
    region_price_per_kg: 85,
    shelf_type: "PERISHABLE",
    std_pack_g: 250,
    tolerance_g: 10,
  },
  {
    aisle: "DAIRY_AND_EGGS",
    currency: "EGP",
    fat_100g: 1.5,
    id: "ing_quraish_tub",
    kcal_100g: 98,
    name: "Packaged Quraish Cheese (250g tub)",
    name_ar: "جبنة قريش علبة ٢٥٠ جم",
    protein_100g: 17,
    region_price_per_kg: 130,
    shelf_type: "PERISHABLE",
    std_pack_g: 250,
    tolerance_g: 10,
  },
  {
    aisle: "PANTRY_DRY_GOODS",
    currency: "EGP",
    fat_100g: 2.8,
    id: "ing_rice_cakes",
    kcal_100g: 387,
    name: "Puffed Rice Cakes (Unsalted)",
    name_ar: "كيك أرز مقرمش سادة",
    protein_100g: 8,
    region_price_per_kg: 185,
    shelf_type: "STABLE",
    std_pack_g: 130,
    tolerance_g: 10,
  },
  {
    aisle: "PANTRY_DRY_GOODS",
    currency: "EGP",
    fat_100g: 6.5,
    id: "ing_rolled_oats",
    kcal_100g: 379,
    name: "Rolled Oats",
    name_ar: "شوفان كامل",
    protein_100g: 13.5,
    region_price_per_kg: 90,
    shelf_type: "STABLE",
    std_pack_g: 500,
    tolerance_g: 10,
  },
  {
    aisle: "DAIRY_AND_EGGS",
    currency: "EGP",
    fat_100g: 0.2,
    id: "ing_skim_milk",
    kcal_100g: 35,
    name: "Skim / Low-Fat Milk",
    name_ar: "حليب خالي الدسم",
    protein_100g: 3.4,
    region_price_per_kg: 45,
    shelf_type: "PERISHABLE",
    std_pack_g: 1000,
    tolerance_g: 10,
  },
  {
    aisle: "SPICES_AND_OILS",
    currency: "EGP",
    fat_100g: 53,
    id: "ing_tahini",
    kcal_100g: 595,
    name: "Pure Sesame Tahini",
    name_ar: "طحينة سمسم صافية",
    protein_100g: 17,
    region_price_per_kg: 220,
    shelf_type: "STABLE",
    std_pack_g: 250,
    tolerance_g: 10,
  },
  {
    aisle: "PRODUCE",
    currency: "EGP",
    fat_100g: 0.2,
    id: "ing_tomato_fresh",
    kcal_100g: 18,
    name: "Fresh Roma Tomatoes",
    name_ar: "طماطم طازجة",
    protein_100g: 0.9,
    region_price_per_kg: 18,
    shelf_type: "PERISHABLE",
    std_pack_g: 500,
    tolerance_g: 10,
  },
  {
    aisle: "PANTRY_DRY_GOODS",
    currency: "EGP",
    fat_100g: 1,
    id: "ing_tuna_shredded",
    kcal_100g: 100,
    name: "Value Shredded Canned Tuna (140g)",
    name_ar: "تونة مفتتة علبة ١٤٠ جم",
    protein_100g: 21,
    region_price_per_kg: 150,
    shelf_type: "STABLE",
    std_pack_g: 140,
    tolerance_g: 10,
  },
  {
    aisle: "PRODUCE",
    currency: "EGP",
    fat_100g: 0.4,
    id: "ing_fresh_spinach",
    kcal_100g: 23,
    name: "Fresh Spinach (Sabanekh)",
    name_ar: "سبانخ طازجة",
    protein_100g: 2.9,
    region_price_per_kg: 30,
    shelf_type: "PERISHABLE",
    std_pack_g: 500,
    tolerance_g: 10,
  },
  {
    aisle: "PRODUCE",
    currency: "EGP",
    fat_100g: 0.3,
    id: "ing_fresh_strawberries",
    kcal_100g: 32,
    name: "Fresh Egyptian Strawberries",
    name_ar: "فراولة مصرية طازجة",
    protein_100g: 0.7,
    region_price_per_kg: 55,
    shelf_type: "PERISHABLE",
    std_pack_g: 250,
    tolerance_g: 10,
  },
  {
    aisle: "PRODUCE",
    currency: "EGP",
    fat_100g: 0.1,
    id: "ing_orange_fresh",
    kcal_100g: 47,
    name: "Fresh Baladi Orange (Juice & Zest)",
    name_ar: "برتقال بلدي طازج (عصير وبشر)",
    protein_100g: 0.9,
    region_price_per_kg: 22,
    shelf_type: "PERISHABLE",
    std_pack_g: 500,
    tolerance_g: 10,
  },
  {
    aisle: "PANTRY_DRY_GOODS",
    currency: "EGP",
    fat_100g: 0.6,
    id: "ing_white_rice_dry",
    kcal_100g: 360,
    name: "Dry Egyptian White Rice",
    name_ar: "أرز مصري أبيض جاف",
    protein_100g: 7,
    region_price_per_kg: 35,
    shelf_type: "STABLE",
    std_pack_g: 1000,
    tolerance_g: 10,
  },
];

const COOKBOOK_OVERLAY_COMPONENTS: readonly BatchComponent[] = [
  {
    accelerator_caps: ["PRESSURE_COOK"],
    active_prep_min: 5,
    dish_count: 1,
    freezer_safe: true,
    fridge_life_days: 4,
    id: "comp_adas_simmer_base",
    ingredient_usages: [
      {
        grams_per_serving: 65,
        ingredient_id: "ing_lentils_dry",
      },
      {
        grams_per_serving: 40,
        ingredient_id: "ing_tomato_fresh",
      },
    ],
    instructions: [
      {
        doneness_cue_ar: "مية الغسيل صافية ومفيهاش تعكير نشا.",
        doneness_cue_en: "Rinse water looks mostly clear instead of cloudy.",
        duration_sec: 90,
        heat_level: "NO_HEAT",
        inline_ingredients: [
          {
            grams: 65,
            household_ar: "حوالي تلت كوب عدس جاف",
            household_en: "~⅓ cup dry lentils",
            ingredient_id: "ing_lentils_dry",
            name_ar: "عدس أصفر جاف",
            name_en: "Dry Yellow Lentils (Adas)",
          },
        ],
        step_number: 1,
        text_ar:
          "اغسل العدس الأصفر ٣ مرات بمية ساقعة لحد ما المية تصفى عشان ما يفورش في الطاسة الجرانيت.",
        text_en:
          "Rinse the dry yellow lentils 3 times in cold water to remove excess starch so they simmer clean without foaming over in the Deep Granite Pan.",
        title_ar: "اغسل العدس الأصفر كويس",
        title_en: "Rinse lentils until water runs clear",
        tool_used: "deep_nonstick_pan",
      },
      {
        doneness_cue_ar: "العدس طري وقوامه كريمي متماسك لما تقلّبه بالمعلقة.",
        doneness_cue_en:
          "Lentils turn soft and creamy-thick; stir with a wooden spoon until silky.",
        duration_sec: 1080,
        heat_level: "COVERED_LOW",
        step_number: 2,
        text_ar:
          "حط العدس مع ضعفين ونص مية ونص معلقة كمون وكركم في الطاسة الجرانيت. اغليه على نار متوسطة عالية وبعدين غطّيه على نار هادية ١٦ لـ ١٨ دقيقة مع تقليبة واحدة في النص.",
        text_en:
          "Add lentils, 2.5× water, ½ tsp cumin, and turmeric to the Deep Granite Pan. Bring to a boil on Medium-High, then drop to Covered Low for 16–18 min, stirring once halfway.",
        title_ar: "سلق هادي بغطاء على الشعلة الكهربا",
        title_en: "Covered simmer on Electric Hotplate",
        tool_used: "single_hotplate",
      },
    ],
    media: {
      blueprint_vessel: "pot",
      image_path: "/recipes/comp_adas_simmer_base.webp",
      image_source: "web_og",
      source_ref: "https://twojadebowls.com/recipes/egyptian-lemony-red-lentil-soup/",
    },
    name: "Simmered Golden Lentil Base (Adas)",
    name_ar: "عدس أصفر مطبوخ سادة",
    passive_cook_min: 18,
    primary_protein: "LENTILS",
    required_caps: ["BOIL_SIMMER", "DEEP_PAN"],
    role: "GRAIN",
    source_ref: "Egypt Nov-2026 Staples · Golden Adas Base",
    workarounds: [],
  },
  {
    accelerator_caps: [],
    active_prep_min: 3,
    dish_count: 1,
    freezer_safe: false,
    fridge_life_days: 5,
    id: "comp_tahini_quraish_sauce",
    ingredient_usages: [
      {
        grams_per_serving: 75,
        ingredient_id: "ing_quraish_tub",
      },
      {
        grams_per_serving: 6,
        ingredient_id: "ing_tahini",
      },
    ],
    instructions: [
      {
        doneness_cue_ar: "كل المكونات في الكبة وجاهزة للضرب.",
        doneness_cue_en: "All ingredients sit below the chopper blade line.",
        duration_sec: 60,
        heat_level: "NO_HEAT",
        inline_ingredients: [
          {
            grams: 60,
            household_ar: "حوالي ٤ معالق كبار",
            household_en: "~4 tbsp crumbled",
            ingredient_id: "ing_quraish_tub",
            name_ar: "جبنة قريش",
            name_en: "Quraish Cheese",
          },
          {
            grams: 10,
            household_ar: "حوالي معلقتين صغيرين",
            household_en: "~2 tsp",
            ingredient_id: "ing_tahini",
            name_ar: "طحينة سمسم خام",
            name_en: "Pure Sesame Tahini",
          },
        ],
        step_number: 1,
        text_ar:
          "فتّت الجبنة القريش في الكبة، وضيف عليها الطحينة الخام، وعصير نص ليمونة، ونص معلقة كمون، ورشة ملح، ومعلقتين مية ساقعة.",
        text_en:
          "Crumble the Quraish cheese into the Food Chopper bowl, add the sesame tahini, juice of ½ lemon, ½ tsp cumin, a pinch of salt, and 2 tbsp cold water.",
        title_ar: "حط الجبنة القريش والطحينة في الكبة",
        title_en: "Load Quraish & Tahini into the Food Chopper",
        tool_used: "electric_chopper",
      },
      {
        doneness_cue_ar: "صوص ناعم بيلمع ومفيهوش أي حبيبات قريش.",
        doneness_cue_en: "Glossy, velvety sauce with zero Quraish curds.",
        duration_sec: 60,
        heat_level: "NO_HEAT",
        step_number: 2,
        text_ar:
          "شغّل الكبة ٤٥ لـ ٦٠ ثانية ونزّل الجوانب مرة في النص، وزوّد نقطة مية لو تقيلة، لحد ما تبقى كريمة ناعمة تماماً بدون أي تكتلات. احفظها في برطمان في التلاجة ٥ أيام.",
        text_en:
          "Run the Food Chopper for 45–60 seconds, scraping down the sides once and adding 1 tsp water if needed, until completely lump-free. Store in a jar in the Fridge up to 5 days.",
        title_ar: "اضربها لحد ما تبقى ناعمة وحريري",
        title_en: "Whip silky-smooth & chill",
        tool_used: "electric_chopper",
      },
    ],
    media: {
      blueprint_vessel: "jar",
      image_path: "/recipes/comp_tahini_quraish_sauce.webp",
      image_source: "web_og",
      source_ref: "https://www.recipetineats.com/tahini-sauce/",
    },
    name: "Whipped Quraish Tahini Sauce",
    name_ar: "صلصة قريش بالطحينة والليمون",
    passive_cook_min: 0,
    primary_protein: "DAIRY",
    required_caps: ["CHOP_MINCE", "PUREE_SOFT"],
    role: "SAUCE",
    source_ref: "Kitchen OS Prep Lab · High-Protein Whipped Sauces",
    workarounds: [],
  },
  {
    accelerator_caps: [],
    active_prep_min: 8,
    dish_count: 1,
    freezer_safe: true,
    fridge_life_days: 3,
    id: "comp_cacciatore_chicken_skillet",
    ingredient_usages: [
      {
        grams_per_serving: 140,
        ingredient_id: "ing_chicken_breast_baneh",
      },
      {
        grams_per_serving: 160,
        ingredient_id: "ing_tomato_fresh",
      },
    ],
    instructions: [
      {
        doneness_cue_ar: "مكعبات الطماطم والثوم متقطعة ومخلوطة بالتساوي.",
        doneness_cue_en: "Garlic and Roma tomatoes pulsed into a coarse crushed sauce base.",
        duration_sec: 90,
        heat_level: "NO_HEAT",
        inline_ingredients: [
          {
            grams: 160,
            household_ar: "طماطميتين وسط",
            household_en: "~2 medium Roma tomatoes",
            ingredient_id: "ing_tomato_fresh",
            name_ar: "طماطم طازجة",
            name_en: "Fresh Roma Tomatoes",
          },
        ],
        step_number: 1,
        text_ar:
          "افرم فصين ثوم مع الطماطم والملح والفلفل والزعتر في الكبة ضربتين خفاف عشان الصوص يفضل فيه قوام.",
        text_en:
          "Pulse garlic cloves, tomatoes, dried thyme, salt, and black pepper in the Food Chopper for 6–8 seconds until coarsely crushed.",
        title_ar: "جهّز صوص الطماطم بالثوم في الكبة",
        title_en: "Pulse tomato-garlic braising base in Food Chopper",
        tool_used: "electric_chopper",
      },
      {
        doneness_cue_ar: "الفراخ مستوية والصوص متسبك وتقيل على كل قطعة.",
        doneness_cue_en:
          "Chicken reaches 74°C inside and crushed tomato sauce coats like a glossy ragù.",
        duration_sec: 1200,
        heat_level: "COVERED_LOW",
        inline_ingredients: [
          {
            grams: 140,
            household_ar: "صدر فرخة مقطع مكعبات",
            household_en: "~1 medium chicken breast, cubed",
            ingredient_id: "ing_chicken_breast_baneh",
            name_ar: "صدور فراخ بانيه",
            name_en: "Chicken Breast (Baneh)",
          },
        ],
        step_number: 2,
        text_ar:
          "شوّح مكعبات صدور الفراخ في الطاسة الجرانيت على نار متوسطة عالية ٤ دقايق، وبعدين زوّد صوص الطماطم ونص كوباية مية وغطّي الطاسة على نار هادية ١٥ دقيقة، وبعدها اكشف الغطا ٤ دقايق يتسبك.",
        text_en:
          "Sear cubed chicken breast in the Deep Granite Pan on Medium-High heat for 4 min. Pour in crushed tomato base plus 80ml water, cover with Lid on Low for 15 min, then uncover on Medium 4 min to thicken.",
        title_ar: "شوّح وسبّك الفراخ كاتشاتوري بالغطاء",
        title_en: "Sear and covered-simmer Cacciatore skillet",
        tool_used: "deep_nonstick_pan",
      },
      {
        doneness_cue_ar: "متقسمة في علب محكمة وباردة وجاهزة للتلاجة.",
        doneness_cue_en:
          "Portioned into clean Fridge containers once steam subsides (up to 3 days).",
        duration_sec: 120,
        heat_level: "NO_HEAT",
        step_number: 3,
        text_ar: "سيبها تهدى ١٠ دقايق وبعدين قسّمها في علب في التلاجة (صالحة ٣ أيام).",
        text_en: "Cool 10 min before sealing batches in the Fridge (holds 3 days cleanly).",
        title_ar: "برّد واحفظ في التلاجة ٣ أيام",
        title_en: "Cool & store batches in Fridge",
        tool_used: "fridge_freezer",
      },
    ],
    media: {
      blueprint_vessel: "pan_lid",
      image_path: "/recipes/meal_dn_cacciatore_chicken_lentil_bowl.webp",
      image_source: "cookbook",
      source_ref: "The Anabolic Cookbook 2.0.pdf p.105-106",
    },
    name: "Skillet Chicken Cacciatore Tomato Braise",
    name_ar: "مكعبات فراخ كاتشاتوري بصوص الطماطم في الطاسة",
    passive_cook_min: 20,
    primary_protein: "CHICKEN",
    required_caps: ["SEAR_SAUTE", "DEEP_PAN", "COVERED_SKILLET"],
    role: "PROTEIN",
    source_ref: "The Anabolic Cookbook 2.0.pdf p.105-106",
    workarounds: [],
  },
  {
    accelerator_caps: [],
    active_prep_min: 8,
    dish_count: 1,
    freezer_safe: true,
    fridge_life_days: 3,
    id: "comp_citrus_orange_chicken_skillet",
    ingredient_usages: [
      {
        grams_per_serving: 155,
        ingredient_id: "ing_chicken_breast_baneh",
      },
      {
        grams_per_serving: 50,
        ingredient_id: "ing_orange_fresh",
      },
    ],
    instructions: [
      {
        doneness_cue_ar: "مكعبات الفراخ متقلبة في تتبيلة عصير البرتقال والثوم.",
        doneness_cue_en:
          "Chicken cubes coated cleanly in zesty orange, garlic, and dark soy reduction.",
        duration_sec: 90,
        heat_level: "NO_HEAT",
        inline_ingredients: [
          {
            grams: 50,
            household_ar: "عصير وبشر نص برتقالة بلدي",
            household_en: "juice & zest of ½ Baladi orange",
            ingredient_id: "ing_orange_fresh",
            name_ar: "برتقال بلدي طازج",
            name_en: "Fresh Baladi Orange",
          },
        ],
        step_number: 1,
        text_ar:
          "افرم فصين ثوم وبشر برتقالة مع رشة فلفل وخل ومعلقة صويا صوص في الكبة، واعصر نص البرتقالة وقلّب التتبيلة مع مكعبات الفراخ.",
        text_en:
          "Pulse garlic, orange zest, soy sauce splash, vinegar, and black pepper in the Food Chopper; whisk in fresh orange juice and toss with cubed chicken breast.",
        title_ar: "جهّز تتبيلة البرتقال والثوم في الكبة",
        title_en: "Pulse citrus-garlic glaze in Food Chopper",
        tool_used: "electric_chopper",
      },
      {
        doneness_cue_ar: "الفراخ واخدة لون دهبي خفيف ومتغلفة بصوص برتقال لامع.",
        doneness_cue_en:
          "Bite-size chicken golden at edges and glazed in reduced orange-garlic syrup.",
        duration_sec: 720,
        heat_level: "MED_HIGH",
        inline_ingredients: [
          {
            grams: 155,
            household_ar: "صدر فرخة مقطع مكعبات",
            household_en: "~1 chicken breast, diced",
            ingredient_id: "ing_chicken_breast_baneh",
            name_ar: "صدور فراخ بانيه",
            name_en: "Chicken Breast (Baneh)",
          },
        ],
        step_number: 2,
        text_ar:
          "شوّح الفراخ في الطاسة الجرانيت على الشعلة الكهربا نار متوسطة عالية ٤ دقايق لكل ناحية، وبعدين نزّل باقي صوص البرتقال مع رشة سمسم وسيبه يغلي دقيقتين لحد ما يلمع.",
        text_en:
          "Sear chicken pieces in the Deep Granite Pan on Electric Hotplate over Medium-High for 4 min per side until golden, then pour in remaining orange glaze and bubble 2–3 min until glossy and thick.",
        title_ar: "شوّح ولمّع بالبرتقال في الطاسة الجرانيت",
        title_en: "Pan-sear & reduce orange glaze on Hotplate",
        tool_used: "deep_nonstick_pan",
      },
    ],
    media: {
      blueprint_vessel: "skillet",
      image_path: "/recipes/meal_ln_citrus_orange_chicken_bowl.webp",
      image_source: "cookbook",
      source_ref: "FIT FOODIE.pdf p.20",
    },
    name: "Stovetop Citrus Orange Chicken Batch",
    name_ar: "مكعبات فراخ بالبرتقال والسمسم في الطاسة",
    passive_cook_min: 12,
    primary_protein: "CHICKEN",
    required_caps: ["SEAR_SAUTE", "DEEP_PAN", "COVERED_SKILLET"],
    role: "PROTEIN",
    source_ref: "FIT FOODIE.pdf p.20 · Skillet No-Oven Adaptation",
    workarounds: [],
  },
  {
    accelerator_caps: [],
    active_prep_min: 4,
    dish_count: 1,
    freezer_safe: true,
    fridge_life_days: 4,
    id: "comp_steamed_rice_batch",
    ingredient_usages: [
      {
        grams_per_serving: 55,
        ingredient_id: "ing_white_rice_dry",
      },
    ],
    instructions: [
      {
        doneness_cue_ar: "حبايات الأرز مفلفلة ومستوية تماماً.",
        doneness_cue_en: "Fluffy steamed rice grains with zero sticking and all water absorbed.",
        duration_sec: 960,
        heat_level: "COVERED_LOW",
        inline_ingredients: [
          {
            grams: 55,
            household_ar: "حوالي ربع كوب أرز مصري",
            household_en: "~¼ cup dry Egyptian rice",
            ingredient_id: "ing_white_rice_dry",
            name_ar: "أرز مصري أبيض جاف",
            name_en: "Dry Egyptian White Rice",
          },
        ],
        step_number: 1,
        text_ar:
          "اغسل الأرز وصفّيه، حطه في الطاسة الجرانيت الغويطة مع كوباية مية سخنة ورشة ملح. أول ما يغلي غطّيه على نار هادية جداً ١٤ دقيقة.",
        text_en:
          "Rinse rice thoroughly, combine with 1.5× water and a pinch of salt in the Deep Granite Pan. Bring to boil on Electric Hotplate, then cover tightly with Lid on Low for 14 min.",
        title_ar: "سوي الأرز المفلفل بالغطاء على نار هادية",
        title_en: "Covered low steam Egyptian rice batch",
        tool_used: "single_hotplate",
      },
      {
        doneness_cue_ar: "الأرز متقسم في علب التلاجة وجاهز للتسخين في دقايق.",
        doneness_cue_en:
          "Steamed rice fluffed with a fork and cooled before sealing batches in Fridge (holds 4 days).",
        duration_sec: 120,
        heat_level: "NO_HEAT",
        step_number: 2,
        text_ar:
          "سيب الغطا مقفول ٥ دقايق بعد ما تطفي، فلفله بالشوكة وبرّده قبل الحفظ في علب التلاجة لحد ٤ أيام.",
        text_en:
          "Rest covered 5 min off heat, fluff with a fork, cool completely, and store in airtight Fridge containers up to 4 days.",
        title_ar: "هدّي وفلفل الأرز للحفظ ٤ أيام",
        title_en: "Rest, fluff & chill batch in Fridge",
        tool_used: "fridge_freezer",
      },
    ],
    media: {
      blueprint_vessel: "pot",
      image_path: "/recipes/comp_steamed_rice_batch.webp",
      image_source: "web_og",
      source_ref: "https://downshiftology.com/recipes/how-to-cook-rice/",
    },
    name: "Steamed Egyptian White Rice Batch",
    name_ar: "أرز مصري أبيض مفلفل",
    passive_cook_min: 14,
    primary_protein: "GRAINS",
    required_caps: ["BOIL_SIMMER", "DEEP_PAN", "COVERED_SKILLET"],
    role: "GRAIN",
    source_ref: "Egypt Nov-2026 Staples · Covered Pan Rice",
    workarounds: [],
  },
];

const COOKBOOK_OVERLAY_MEALS: readonly AssemblyMeal[] = [
  {
    accelerator_caps: [],
    assembly_min: 5,
    component_ids: [],
    dish_count: 2,
    finisher_usages: [
      {
        grams_per_serving: 100,
        ingredient_id: "ing_eggs_carton",
      },
      {
        grams_per_serving: 35,
        ingredient_id: "ing_rolled_oats",
      },
      {
        grams_per_serving: 85,
        ingredient_id: "ing_greek_yogurt",
      },
      {
        grams_per_serving: 60,
        ingredient_id: "ing_skim_milk",
      },
    ],
    flavor_profile: "CINNAMON_VANILLA_OAT_BREAKFAST",
    id: "meal_bf_skillet_oat_egg_flatcake",
    instructions: [
      {
        doneness_cue_ar: "خليط بانكيك سائل ناعم ومتجانس.",
        doneness_cue_en: "Pourable batter with oats evenly suspended.",
        duration_sec: 45,
        heat_level: "NO_HEAT",
        inline_ingredients: [
          {
            grams: 100,
            household_ar: "٢ بيضة",
            household_en: "2 large eggs",
            ingredient_id: "ing_eggs_carton",
            name_ar: "بيض",
            name_en: "Eggs",
          },
          {
            grams: 35,
            household_ar: "تلت كوب شوفان",
            household_en: "~⅓ cup oats",
            ingredient_id: "ing_rolled_oats",
            name_ar: "شوفان كامل",
            name_en: "Rolled Oats",
          },
          {
            grams: 60,
            household_ar: "ربع كوب لبن",
            household_en: "¼ cup milk",
            ingredient_id: "ing_skim_milk",
            name_ar: "لبن خالي الدسم",
            name_en: "Skim Milk",
          },
        ],
        step_number: 1,
        text_ar:
          "حط البيض والشوفان واللبن خالي الدسم والقرفة والفانيليا في الكبة (أو بمضرب البيض) ٣٠ ثانية لحد ما يبقى خليط بانكيك متجانس.",
        text_en:
          "Combine eggs, rolled oats, skim milk, cinnamon, and vanilla in the Food Chopper (or whip with the Hand Mixer) for 30 seconds until a smooth pancake batter forms.",
        title_ar: "اضرب خليط الشوفان والبيض في الكبة أو بمضرب البيض",
        title_en: "Blend oat-egg batter smooth in Food Chopper or Hand Mixer",
        tool_used: "electric_chopper",
      },
      {
        doneness_cue_ar: "بانكيك منفوش ولونه دهبي وبيرتد لما تضغط عليه خفيف.",
        doneness_cue_en: "Puffed golden-brown flatcake springs back when pressed lightly.",
        duration_sec: 240,
        heat_level: "COVERED_LOW",
        step_number: 2,
        text_ar:
          "امسح الطاسة الجرانيت بمسحة زيت خفيفة على الشعلة الكهربا الهادية، صب الخليط وغطّي الطاسة دقيقتين لحد ما الفقاقيع تثبت، اقلبه وغطّيه دقيقتين كمان.",
        text_en:
          "Lightly mist the Deep Granite Pan on Medium-Low Electric Hotplate heat. Pour the batter in, clamp the Lid on for 2 min until tiny bubbles set on top, flip once, and cover 2 more min.",
        title_ar: "سوّيه في الطاسة الجرانيت بالغطاء (بديل الميكروويف)",
        title_en: "Cook covered in Deep Granite Pan + Lid (Microwave replacement)",
        tool_used: "deep_nonstick_pan",
      },
      {
        doneness_cue_ar: "بانكيك سخن بالقرفة مع زبادي يوناني ساقع.",
        doneness_cue_en: "Warm cinnamon pancake melting slightly under cool yogurt.",
        duration_sec: 45,
        heat_level: "NO_HEAT",
        inline_ingredients: [
          {
            grams: 85,
            household_ar: "نص علبة زبادي يوناني",
            household_en: "½ cup",
            ingredient_id: "ing_greek_yogurt",
            name_ar: "زبادي يوناني",
            name_en: "Greek Yogurt",
          },
        ],
        step_number: 3,
        text_ar: "نزّله في الطبق وحط فوقه الزبادي اليوناني الساقع من التلاجة ورشة قرفة.",
        text_en:
          "Slide onto a plate and dollop cold Greek Yogurt straight from the Fridge on top with an extra pinch of cinnamon.",
        title_ar: "قدّمه سخن مع زبادي يوناني ساقع",
        title_en: "Top warm flatcake with cold Greek Yogurt",
        tool_used: "fridge_freezer",
      },
    ],
    media: {
      blueprint_vessel: "skillet",
      image_path: "/recipes/meal_bf_skillet_oat_egg_flatcake.webp",
      image_source: "cookbook",
      source_ref: "The Anabolic Cookbook 2.0.pdf p.36",
    },
    name: "Covered-Skillet Warm Oat & Cinnamon Protein Flatcake",
    name_ar: "بانكيك الشوفان والبيض بالقرفة في الطاسة بغطاء",
    no_chop_eligible: true,
    primary_protein: "EGGS",
    required_caps: ["MICROWAVE_REHEAT"],
    sensory_contrasts_count: 3,
    slot: "BREAKFAST",
    source_ref: "Kitchen OS Stovetop Guide · Covered-Pan Oat Flatcake (No Microwave)",
    temp_class: "WARM",
    texture_class: "FLUFFY_WARM_PAN",
    workarounds: [
      {
        alt_caps: ["SEAR_SAUTE", "COVERED_SKILLET"],
        method_note:
          "Whisk eggs, oats, and milk; cook covered on medium-low deep nonstick pan 2 min per side instead of microwaving.",
        method_note_ar:
          "اخلط البيض والشوفان والحليب واطهه في طاسة تيفال مغطاة دقيقتين لكل جانب بدلاً من الميكروويف.",
        replaces_cap: "MICROWAVE_REHEAT",
        time_delta_min: 2,
      },
    ],
  },
  {
    accelerator_caps: [],
    assembly_min: 4,
    component_ids: [],
    dish_count: 1,
    finisher_usages: [
      {
        grams_per_serving: 140,
        ingredient_id: "ing_tuna_shredded",
      },
      {
        grams_per_serving: 27,
        ingredient_id: "ing_rice_cakes",
      },
      {
        grams_per_serving: 70,
        ingredient_id: "ing_tomato_fresh",
      },
    ],
    flavor_profile: "DILL_LEMON_BRINE_LUNCH",
    id: "meal_ln_tuna_rice_cakes_open",
    instructions: [
      {
        doneness_cue_ar: "سلطة تونة كريمي متماسكة ومفيهاش مية زايدة.",
        doneness_cue_en: "Creamy, cohesive tuna salad with zero excess liquid.",
        duration_sec: 120,
        heat_level: "NO_HEAT",
        inline_ingredients: [
          {
            grams: 140,
            household_ar: "علبة تونة ١٤٠ جم",
            household_en: "1 drained can",
            ingredient_id: "ing_tuna_shredded",
            name_ar: "تونة مفتتة مصفاة",
            name_en: "Shredded Canned Tuna",
          },
          {
            grams: 70,
            household_ar: "٤ معالق كبار صوص",
            household_en: "~4 tbsp sauce",
            ingredient_id: "ing_quraish_tub",
            name_ar: "صوص القريش بالطحينة",
            name_en: "Whipped Quraish Tahini Sauce",
          },
        ],
        step_number: 1,
        text_ar:
          "صفّي علبة التونة ١٤٠ جم كويس جداً، وقلّبها في بولة مع صوص الجبنة القريش بالطحينة الساقع من التلاجة وعصرة ليمون وفلفل أسود — من غير نار.",
        text_en:
          "Drain the 140g shredded tuna well, then fold it in a bowl with cold Whipped Quraish & Tahini Lemon Sauce from the Fridge, a squeeze of lemon, and black pepper — zero stove needed.",
        title_ar: "صفّي التونة وقلّبها مع صوص القريش بالطحينة",
        title_en: "Drain tuna & toss with Whipped Quraish Tahini",
        tool_used: "fridge_freezer",
      },
      {
        doneness_cue_ar: "رايس كيك مقرمش متغطي بسلطة تونة باردة.",
        doneness_cue_en: "Crisp rice cakes topped high with chilled creamy tuna.",
        duration_sec: 60,
        heat_level: "NO_HEAT",
        inline_ingredients: [
          {
            grams: 18,
            household_ar: "٢ قطعة رايس كيك",
            household_en: "2 rice cakes",
            ingredient_id: "ing_rice_cakes",
            name_ar: "رايس كيك مقرمش",
            name_en: "Crispy Rice Cakes",
          },
        ],
        step_number: 2,
        text_ar: "افرد خليط التونة الكريمي على ٢ رايس كيك مقرمش قبل الأكل مباشرة عشان يفضل مقرمش.",
        text_en:
          "Spoon the creamy tuna mix over 2 Crispy Unsalted Rice Cakes right before serving so they stay loud and crunchy.",
        title_ar: "وزّعها على الرايس كيك المقرمش قبل الأكل فوراً",
        title_en: "Pile onto Crispy Rice Cakes right before eating",
        tool_used: "fridge_freezer",
      },
    ],
    media: {
      blueprint_vessel: "plate",
      image_path: "/recipes/meal_ln_tuna_rice_cakes_open.webp",
      image_source: "cookbook",
      source_ref: "The Anabolic Cookbook 2.0.pdf p.92",
    },
    name: "Open-Face Shredded Tuna & Whipped Quraish Rice Cakes",
    name_ar: "تونة مفتتة بصوص القريش على كيك أرز مقرمش",
    no_chop_eligible: true,
    primary_protein: "TUNA",
    required_caps: [],
    sauce_id: "comp_tahini_quraish_sauce",
    sensory_contrasts_count: 3,
    slot: "LUNCH",
    source_ref: "Kitchen OS Zero-Heat Rescue · 4-Min Crunchy Tuna",
    temp_class: "COLD",
    texture_class: "CRISP_FLAKY",
    workarounds: [],
  },
  {
    accelerator_caps: [],
    assembly_min: 4,
    component_ids: [],
    dish_count: 1,
    finisher_usages: [
      {
        grams_per_serving: 135,
        ingredient_id: "ing_quraish_tub",
      },
      {
        grams_per_serving: 60,
        ingredient_id: "ing_greek_yogurt",
      },
      {
        grams_per_serving: 40,
        ingredient_id: "ing_skim_milk",
      },
      {
        grams_per_serving: 8,
        ingredient_id: "ing_cocoa_powder",
      },
    ],
    flavor_profile: "DARK_COCOA_VANILLA_SILK",
    id: "meal_quraish_cocoa_protein_mousse",
    instructions: [
      {
        doneness_cue_ar: "كريمة شوكولاتة غامقة وناعمة من غير أي نقط بيضا.",
        doneness_cue_en: "Deep chocolate satin cream with zero white Quraish specks.",
        duration_sec: 60,
        heat_level: "NO_HEAT",
        inline_ingredients: [
          {
            grams: 135,
            household_ar: "نص علبة قريش",
            household_en: "~½ tub",
            ingredient_id: "ing_quraish_tub",
            name_ar: "جبنة قريش",
            name_en: "Quraish Cheese",
          },
          {
            grams: 40,
            household_ar: "٣ معالق كبار",
            household_en: "~3 tbsp",
            ingredient_id: "ing_skim_milk",
            name_ar: "لبن خالي الدسم",
            name_en: "Skim Milk",
          },
          {
            grams: 8,
            household_ar: "معلقة ونص كاكاو",
            household_en: "~1.5 tbsp",
            ingredient_id: "ing_cocoa_powder",
            name_ar: "كاكاو خام",
            name_en: "Unsweetened Cocoa Powder",
          },
        ],
        step_number: 1,
        text_ar:
          "حط الجبنة القريش واللبن خالي الدسم والكاكاو الخام والفانيليا وسكر دايت في الكبة، واضربهم ٦٠ ثانية متواصل لحد ما يبقى صوص شوكولاتة ناعم تماماً.",
        text_en:
          "Add Quraish cheese, skim milk, unsweetened cocoa powder, vanilla, and sweetener into the Food Chopper. Blend 60 seconds straight until completely dark, glossy, and curd-free.",
        title_ar: "نعّم القريش واللبن في الكبة",
        title_en: "Puree Quraish & milk silky in Food Chopper",
        tool_used: "electric_chopper",
      },
      {
        doneness_cue_ar: "موس شوكولاتة بارد متماسك ومنفوش.",
        doneness_cue_en: "Spoon stands upright slightly in chilled dark cocoa mousse.",
        duration_sec: 90,
        heat_level: "NO_HEAT",
        inline_ingredients: [
          {
            grams: 60,
            household_ar: "تلت علبة زبادي يوناني",
            household_en: "~⅓ cup",
            ingredient_id: "ing_greek_yogurt",
            name_ar: "زبادي يوناني",
            name_en: "Greek Yogurt",
          },
        ],
        step_number: 2,
        text_ar:
          "انقلها لبولة باردة مع الزبادي اليوناني واخفقهم بمضرب البيض على أعلى سرعة ٩٠ ثانية لحد ما ينفش زي الموس. صبّه في كوباية وبرّده ١٥ دقيقة في التلاجة.",
        text_en:
          "Scrape into a cold bowl, add Greek yogurt, and whip with the Hand Mixer on High for 90 seconds until doubled in airiness. Spoon into a cup and chill 15 min in the Fridge.",
        title_ar: "اخفق بمضرب البيض وبرّده ١٥ دقيقة في التلاجة",
        title_en: "Whip airy with Hand Mixer & chill 15 min in Fridge",
        tool_used: "hand_mixer",
      },
    ],
    media: {
      blueprint_vessel: "dessert_cup",
      image_path: "/recipes/meal_quraish_cocoa_protein_mousse.webp",
      image_source: "cookbook",
      source_ref: "The Anabolic Cookbook 2.0.pdf p.157",
    },
    name: "No-Bake Whipped Quraish & Dark Cocoa Protein Mousse",
    name_ar: "موس الكاكاو والقريش المخفوق عالي البروتين بدون فرن",
    no_chop_eligible: true,
    primary_protein: "DAIRY",
    required_caps: ["CHOP_MINCE", "WHIP_EMULSIFY", "REFRIGERATION"],
    sensory_contrasts_count: 3,
    slot: "DESSERT",
    source_ref: "Kitchen OS No-Bake Dessert Lab · Dark Cocoa Silk Mousse",
    temp_class: "COLD",
    texture_class: "WHIPPED_SILKY_COLD",
    workarounds: [],
  },
  {
    accelerator_caps: [],
    assembly_min: 8,
    component_ids: [],
    dish_count: 1,
    finisher_usages: [
      {
        grams_per_serving: 100,
        ingredient_id: "ing_eggs_carton",
      },
      {
        grams_per_serving: 120,
        ingredient_id: "ing_quraish_tub",
      },
      {
        grams_per_serving: 80,
        ingredient_id: "ing_fresh_spinach",
      },
      {
        grams_per_serving: 80,
        ingredient_id: "ing_tomato_fresh",
      },
    ],
    flavor_profile: "SAVORY_HERB_GARLIC",
    id: "meal_bf_spinach_quraish_omelette",
    instructions: [
      {
        doneness_cue_ar: "السبانخ دبلت والمية الزيادة اتبخرت.",
        doneness_cue_en: "Fresh spinach wilted down dry with diced Roma tomatoes tender.",
        duration_sec: 120,
        heat_level: "MED",
        inline_ingredients: [
          {
            grams: 80,
            household_ar: "حفنتين سبانخ طازجة",
            household_en: "~2 handfuls fresh spinach",
            ingredient_id: "ing_fresh_spinach",
            name_ar: "سبانخ طازجة",
            name_en: "Fresh Spinach",
          },
          {
            grams: 80,
            household_ar: "طماطماية وسط مقطعة",
            household_en: "~1 medium diced tomato",
            ingredient_id: "ing_tomato_fresh",
            name_ar: "طماطم طازجة",
            name_en: "Fresh Tomato",
          },
        ],
        step_number: 1,
        text_ar:
          "سخّن الطاسة الجرانيت على الشعلة الكهربا نار متوسطة ودبّل السبانخ والطماطم المقطعة مع معلقتين مية دقيقة واحدة لحد ما المية تنشف.",
        text_en:
          "Heat Deep Granite Pan on Electric Hotplate over Medium and wilt spinach plus diced tomatoes with 1 tbsp water for 90 sec until pan is dry.",
        title_ar: "دبّل السبانخ والطماطم في الطاسة",
        title_en: "Wilt spinach & tomatoes dry in Granite Pan",
        tool_used: "deep_nonstick_pan",
      },
      {
        doneness_cue_ar: "الأومليت متماسك وطري والجبنة القريش سايحة جواه.",
        doneness_cue_en:
          "Eggs set golden cleanly around folded whipped/crumbled Quraish and herbs.",
        duration_sec: 300,
        heat_level: "COVERED_LOW",
        inline_ingredients: [
          {
            grams: 100,
            household_ar: "٢ بيضة كبيرة",
            household_en: "2 whole eggs",
            ingredient_id: "ing_eggs_carton",
            name_ar: "بيض",
            name_en: "Eggs",
          },
          {
            grams: 120,
            household_ar: "نص علبة جبنة قريش",
            household_en: "~½ tub Quraish cheese",
            ingredient_id: "ing_quraish_tub",
            name_ar: "جبنة قريش",
            name_en: "Quraish Cheese",
          },
        ],
        step_number: 2,
        text_ar:
          "اخفق البيضتين مع رشة ملح وفلفل بمضرب البيض أو شوكة، صبّهم فوق الخضار في الطاسة، وزّع الجبنة القريش على نص الأومليت، غطّي الطاسة دقيقتين على نار هادية واطويه بالنص.",
        text_en:
          "Whip eggs briefly with Hand Mixer or fork, pour over greens, crumble Quraish cheese over half, cover with Lid on Low for 2–3 min until set, then fold and serve hot.",
        title_ar: "صب البيض والقريش وغطّي دقيقتين",
        title_en: "Pour whipped eggs, top with Quraish & fold covered",
        tool_used: "single_hotplate",
      },
    ],
    media: {
      blueprint_vessel: "skillet",
      image_path: "/recipes/meal_bf_spinach_quraish_omelette.webp",
      image_source: "cookbook",
      source_ref: "The Anabolic Cookbook 2.0.pdf p.24 & p.30",
    },
    name: "Spinach, Tomato & Crumbled Quraish Omelette",
    name_ar: "أومليت بالسبانخ والطماطم والجبنة القريش",
    no_chop_eligible: true,
    primary_protein: "EGGS",
    required_caps: ["SEAR_SAUTE", "DEEP_PAN", "COVERED_SKILLET"],
    sensory_contrasts_count: 3,
    slot: "BREAKFAST",
    source_ref: "The Anabolic Cookbook 2.0.pdf p.24 & p.30",
    temp_class: "HOT",
    texture_class: "TENDER_FLUFFY_WARM",
    workarounds: [],
  },
  {
    accelerator_caps: [],
    assembly_min: 4,
    component_ids: [],
    dish_count: 1,
    finisher_usages: [
      {
        grams_per_serving: 125,
        ingredient_id: "ing_quraish_tub",
      },
      {
        grams_per_serving: 75,
        ingredient_id: "ing_greek_yogurt",
      },
      {
        grams_per_serving: 25,
        ingredient_id: "ing_skim_milk",
      },
      {
        grams_per_serving: 70,
        ingredient_id: "ing_fresh_strawberries",
      },
    ],
    flavor_profile: "SWEET_BERRY_VANILLA",
    id: "meal_dessert_quraish_berry_dream",
    instructions: [
      {
        doneness_cue_ar: "كريمة بيضا ناعمة جداً بدون أي حبيبات قريش.",
        doneness_cue_en: "Glossy whipped dairy base completely free of Quraish curds.",
        duration_sec: 60,
        heat_level: "NO_HEAT",
        inline_ingredients: [
          {
            grams: 125,
            household_ar: "نص علبة جبنة قريش",
            household_en: "½ tub Quraish cheese",
            ingredient_id: "ing_quraish_tub",
            name_ar: "جبنة قريش",
            name_en: "Quraish Cheese",
          },
          {
            grams: 25,
            household_ar: "معلقتين كبار لبن خالي الدسم",
            household_en: "~2 tbsp skim milk",
            ingredient_id: "ing_skim_milk",
            name_ar: "لبن خالي الدسم",
            name_en: "Skim Milk",
          },
        ],
        step_number: 1,
        text_ar:
          "اضرب الجبنة القريش واللبن خالي الدسم والفانيليا وسكر دايت في الكبة ٦٠ ثانية لحد ما تنعم تماماً.",
        text_en:
          "Puree Quraish cheese, skim milk, vanilla, and zero-kcal sweetener in the Food Chopper for 60 sec until silky smooth.",
        title_ar: "نعّم القريش واللبن في الكبة",
        title_en: "Puree Quraish & skim milk in Food Chopper",
        tool_used: "electric_chopper",
      },
      {
        doneness_cue_ar: "كريمة فراولة باردة متماسكة ومنفوشة.",
        doneness_cue_en: "Fluffy berry protein mousse dusted with diced cold strawberries.",
        duration_sec: 90,
        heat_level: "NO_HEAT",
        inline_ingredients: [
          {
            grams: 75,
            household_ar: "حوالي نص كوباية زبادي يوناني",
            household_en: "~⅓ cup Greek yogurt",
            ingredient_id: "ing_greek_yogurt",
            name_ar: "زبادي يوناني",
            name_en: "Greek Yogurt",
          },
          {
            grams: 70,
            household_ar: "٤ حبات فراولة باردة",
            household_en: "~4 cold fresh strawberries",
            ingredient_id: "ing_fresh_strawberries",
            name_ar: "فراولة طازجة",
            name_en: "Fresh Strawberries",
          },
        ],
        step_number: 2,
        text_ar:
          "اقلب الكريمة مع الزبادي اليوناني واخفقهم بمضرب البيض ٦٠ ثانية، زوّد نص الفراولة المهروسة والباقي على الوش وبردها في التلاجة ١٠ دقايق.",
        text_en:
          "Fold in Greek yogurt and whip with Hand Mixer for 60 sec until airy; swirl half the chilled strawberries in and top with remaining slices after a 10 min Fridge chill.",
        title_ar: "اخفق بالزبادي والفراولة وبرّد في التلاجة",
        title_en: "Whip with Greek yogurt, top strawberries & chill",
        tool_used: "hand_mixer",
      },
    ],
    media: {
      blueprint_vessel: "dessert_cup",
      image_path: "/recipes/meal_dessert_quraish_berry_dream.webp",
      image_source: "cookbook",
      source_ref: "The Anabolic Cookbook 2.0.pdf p.170",
    },
    name: "No-Bake Whipped Quraish & Berry Protein Bowl",
    name_ar: "بولة بروتين الفراولة والقريش المخفوقة بدون فرن",
    no_chop_eligible: true,
    primary_protein: "DAIRY",
    required_caps: ["CHOP_MINCE", "WHIP_EMULSIFY", "REFRIGERATION"],
    sensory_contrasts_count: 3,
    slot: "DESSERT",
    source_ref: "The Anabolic Cookbook 2.0.pdf p.170 · No-Bake Quraish Adaptation",
    temp_class: "COLD",
    texture_class: "WHIPPED_CREAMY_FRUIT",
    workarounds: [],
  },
  {
    accelerator_caps: [],
    assembly_min: 6,
    component_ids: ["comp_cacciatore_chicken_skillet", "comp_adas_simmer_base"],
    dish_count: 1,
    finisher_usages: [
      {
        grams_per_serving: 40,
        ingredient_id: "ing_tomato_fresh",
      },
    ],
    flavor_profile: "TOMATO_HERB_SAVORY",
    id: "meal_dn_cacciatore_chicken_lentil_bowl",
    instructions: [
      {
        doneness_cue_ar: "العدس والفراخ والصوص سخنين وممتزجين كويس.",
        doneness_cue_en: "Golden Adas base steaming alongside thick ruby tomato-chicken braise.",
        duration_sec: 300,
        heat_level: "COVERED_LOW",
        inline_ingredients: [
          {
            grams: 40,
            household_ar: "شوية طماطم وبقدونس فريش للوش",
            household_en: "diced tomato & parsley garnish",
            ingredient_id: "ing_tomato_fresh",
            name_ar: "طماطم طازجة",
            name_en: "Fresh Tomato",
          },
        ],
        step_number: 1,
        text_ar:
          "سخّن دفعة العدس المطهو مع مكعبات فراخ الكاتشاتوري في الطاسة الجرانيت الغويطة مع معلقتين مية وتغطية بالغطا ٥ دقايق على الشعلة الكهربا.",
        text_en:
          "Warm portioned Simmered Adas Base and Skillet Chicken Cacciatore side-by-side in the Deep Granite Pan with 2 tbsp water, covered on Electric Hotplate Low for 5 min.",
        title_ar: "سخّن الفراخ الكاتشاتوري مع العدس في الطاسة",
        title_en: "Covered pan-reheat Cacciatore chicken & warm Adas",
        tool_used: "deep_nonstick_pan",
      },
      {
        doneness_cue_ar: "طبق غويط سخن ومتزين بطماطم فريش مقطعة للون والطعم.",
        doneness_cue_en: "Served steaming over creamy Adas with crisp diced Roma tomatoes on top.",
        duration_sec: 60,
        heat_level: "NO_HEAT",
        step_number: 2,
        text_ar:
          "اغرف العدس الدافي في طبق عميق وفوقه مكعبات فراخ الكاتشاتوري بالصوص، ورش الطماطم الطازجة على الوش.",
        text_en:
          "Spoon hot Adas into a deep bowl, ladle tomato-braised chicken Cacciatore over top, and scatter crisp fresh diced Roma tomatoes.",
        title_ar: "اغرف وزين بالطماطم الطازجة",
        title_en: "Bowl up & garnish with crisp tomato",
        tool_used: "fridge_freezer",
      },
    ],
    media: {
      blueprint_vessel: "bowl",
      image_path: "/recipes/meal_dn_cacciatore_chicken_lentil_bowl.webp",
      image_source: "cookbook",
      source_ref: "The Anabolic Cookbook 2.0.pdf p.105-106",
    },
    name: "Skillet Chicken Cacciatore & Warm Adas Bowl",
    name_ar: "طاجن فراخ كاتشاتوري في الطاسة مع عدس دافي",
    no_chop_eligible: true,
    primary_protein: "CHICKEN",
    required_caps: ["SEAR_SAUTE", "BOIL_SIMMER", "DEEP_PAN", "COVERED_SKILLET"],
    sensory_contrasts_count: 3,
    slot: "DINNER",
    source_ref: "The Anabolic Cookbook 2.0.pdf p.105-106 · Stovetop Batch Bowl",
    temp_class: "HOT",
    texture_class: "SAUCY_CREAMY_WARM",
    workarounds: [],
  },
  {
    accelerator_caps: [],
    assembly_min: 5,
    component_ids: ["comp_citrus_orange_chicken_skillet", "comp_steamed_rice_batch"],
    dish_count: 1,
    finisher_usages: [
      {
        grams_per_serving: 20,
        ingredient_id: "ing_orange_fresh",
      },
    ],
    flavor_profile: "CITRUS_SAVORY_UMAMI",
    id: "meal_ln_citrus_orange_chicken_bowl",
    instructions: [
      {
        doneness_cue_ar: "الفراخ سخنة والصوص بيلمع فوق الأرز المفلفل.",
        doneness_cue_en: "Fluffy steamed rice topped with piping hot citrus-glazed chicken bites.",
        duration_sec: 240,
        heat_level: "COVERED_LOW",
        inline_ingredients: [
          {
            grams: 20,
            household_ar: "رشة بشر برتقال وبصل أخضر",
            household_en: "fresh orange zest & green onion",
            ingredient_id: "ing_orange_fresh",
            name_ar: "برتقال بلدي طازج",
            name_en: "Fresh Baladi Orange",
          },
        ],
        step_number: 1,
        text_ar:
          "سخّن الأرز الأبيض المفلفل مع فراخ البرتقال في الطاسة الجرانيت الغويطة بالغطاء على نار هادية ٤ دقايق مع معلقة مية.",
        text_en:
          "Steam-reheat portioned Steamed White Rice alongside Orange Chicken in the Deep Granite Pan with Lid on Low for 4 min with 1 tbsp water.",
        title_ar: "سخّن الأرز مع فراخ البرتقال بالغطاء",
        title_en: "Covered pan-steam orange chicken & rice",
        tool_used: "deep_nonstick_pan",
      },
      {
        doneness_cue_ar: "الأرز وفراخ البرتقال متزينة ببشر برتقال فريش وسمسم محمص.",
        doneness_cue_en:
          "Glossy orange chicken fanned over fluffy rice with crisp sesame and fragrant orange zest.",
        duration_sec: 60,
        heat_level: "NO_HEAT",
        step_number: 2,
        text_ar:
          "اغرف الأرز المفلفل وفوقه فراخ البرتقال بالصوص اللامع، ورش بشر برتقال طازج مع رشة سمسم خفيفة.",
        text_en:
          "Plate steamed rice, top with glossy hot citrus orange chicken, and finish with freshly grated Baladi orange zest and toasted sesame.",
        title_ar: "قدّم مع بشر البرتقال الطازج والسمسم",
        title_en: "Plate hot & finish with orange zest",
        tool_used: "single_hotplate",
      },
    ],
    media: {
      blueprint_vessel: "plate",
      image_path: "/recipes/meal_ln_citrus_orange_chicken_bowl.webp",
      image_source: "cookbook",
      source_ref: "FIT FOODIE.pdf p.20",
    },
    name: "Stovetop Citrus Orange Chicken & Steamed Rice Bowl",
    name_ar: "طبق فراخ بالبرتقال والسمسم مع أرز مفلفل",
    no_chop_eligible: true,
    primary_protein: "CHICKEN",
    required_caps: ["SEAR_SAUTE", "BOIL_SIMMER", "DEEP_PAN", "COVERED_SKILLET"],
    sensory_contrasts_count: 3,
    slot: "LUNCH",
    source_ref: "FIT FOODIE.pdf p.20 · Stovetop Egypt Adaptation",
    temp_class: "HOT",
    texture_class: "GLAZED_FLUFFY_HOT",
    workarounds: [],
  },
];

const SEED_ONLY_COOKBOOK_MEDIA: Readonly<Record<string, RecipeMedia>> = {
  comp_baneh_pan_sear_neutral: {
    image_source: "web_og",
    image_path: "/recipes/comp_baneh_pan_sear_neutral.webp",
    source_ref: "https://downshiftology.com/recipes/chicken-dijon/",
    blueprint_vessel: "skillet",
  },
  comp_adas_simmer_base: {
    image_source: "web_og",
    image_path: "/recipes/comp_adas_simmer_base.webp",
    source_ref: "https://twojadebowls.com/recipes/egyptian-lemony-red-lentil-soup/",
    blueprint_vessel: "pot",
  },
  comp_foul_batch_pot: {
    image_source: "web_og",
    image_path: "/recipes/comp_foul_batch_pot.webp",
    source_ref: "https://www.blendwithspices.com/ful-medames-egyptian-fava-beans/",
    blueprint_vessel: "pot",
  },
  comp_tahini_quraish_sauce: {
    image_source: "web_og",
    image_path: "/recipes/comp_tahini_quraish_sauce.webp",
    source_ref: "https://www.recipetineats.com/tahini-sauce/",
    blueprint_vessel: "jar",
  },
  comp_quraish_yogurt_whipped_base: {
    image_source: "web_og",
    image_path: "/recipes/comp_quraish_yogurt_whipped_base.webp",
    source_ref: "https://www.servingdumplings.com/recipe/whipped-cottage-cheese-dip/",
    blueprint_vessel: "dessert_cup",
  },
  comp_boiled_eggs_batch: {
    image_source: "web_og",
    image_path: "/recipes/comp_boiled_eggs_batch.webp",
    source_ref: "https://downshiftology.com/recipes/perfect-soft-boiled-hard-boiled-eggs/",
    blueprint_vessel: "pot",
  },
  comp_spiced_yogurt_garlic_sauce: {
    image_source: "web_og",
    image_path: "/recipes/comp_spiced_yogurt_garlic_sauce.webp",
    source_ref: "https://www.recipetineats.com/tzatziki/",
    blueprint_vessel: "jar",
  },
  meal_baneh_adas_warm_bowl: {
    image_source: "web_og",
    image_path: "/recipes/meal_baneh_adas_warm_bowl.webp",
    source_ref: "https://www.eatforwellness.com.au/high-protein-mediterranean-chicken-lentil-bowl/",
    blueprint_vessel: "bowl",
  },
  meal_baneh_yogurt_garlic_skillet: {
    image_source: "web_og",
    image_path: "/recipes/meal_baneh_yogurt_garlic_skillet.webp",
    source_ref: "https://www.recipetineats.com/chicken-breast-recipe/",
    blueprint_vessel: "skillet",
  },
  meal_foul_egg_shakshuka_pan: {
    image_source: "web_og",
    image_path: "/recipes/meal_foul_egg_shakshuka_pan.webp",
    source_ref: "https://downshiftology.com/recipes/shakshuka/",
    blueprint_vessel: "skillet",
  },
  meal_adas_quraish_power_bowl: {
    image_source: "web_og",
    image_path: "/recipes/meal_adas_quraish_power_bowl.webp",
    source_ref: "https://colorfulrecipes.com/shorbet-adas-mediterranean-red-lentil-soup/",
    blueprint_vessel: "bowl",
  },
  meal_tuna_foul_protein_salad: {
    image_source: "web_og",
    image_path: "/recipes/meal_tuna_foul_protein_salad.webp",
    source_ref: "https://www.oliveandmango.com/tuna-white-bean-salad-italian-style/",
    blueprint_vessel: "plate",
  },
  meal_eggs_quraish_tahini_plate: {
    image_source: "web_og",
    image_path: "/recipes/meal_eggs_quraish_tahini_plate.webp",
    source_ref: "https://eggs.ca/recipes/egg-and-cottage-cheese-breakfast-bowl/",
    blueprint_vessel: "plate",
  },
  meal_tuna_lentil_dukkah_bowl: {
    image_source: "web_og",
    image_path: "/recipes/meal_tuna_lentil_dukkah_bowl.webp",
    source_ref: "https://www.erinparekh.com/recipes/lemony-tuna-lentil-salad",
    blueprint_vessel: "bowl",
  },
  meal_baneh_foul_smoky_bowl: {
    image_source: "web_og",
    image_path: "/recipes/meal_baneh_foul_smoky_bowl.webp",
    source_ref: "https://downshiftology.com/recipes/baked-chicken-breasts/",
    blueprint_vessel: "bowl",
  },
  meal_foul_tahini_protein_plate: {
    image_source: "web_og",
    image_path: "/recipes/meal_foul_tahini_protein_plate.webp",
    source_ref: "https://homeisakitchen.com/2020/04/26/egyptian-ful-medames/",
    blueprint_vessel: "plate",
  },
  meal_lentil_citrus_egg_lunch: {
    image_source: "web_og",
    image_path: "/recipes/meal_lentil_citrus_egg_lunch.webp",
    source_ref:
      "https://www.ranchogordo.com/blogs/recipes/emily-nunns-salmon-and-lentil-salad-with-soft-boiled-eggs-and-herbs",
    blueprint_vessel: "bowl",
  },
  meal_tuna_quraish_crunch_lunch: {
    image_source: "web_og",
    image_path: "/recipes/meal_tuna_quraish_crunch_lunch.webp",
    source_ref: "https://www.ketofocus.com/recipes/tuna-and-cottage-cheese-bowl/",
    blueprint_vessel: "plate",
  },
  meal_baneh_garlic_lentil_lunch: {
    image_source: "web_og",
    image_path: "/recipes/meal_baneh_garlic_lentil_lunch.webp",
    source_ref: "https://www.lentils.org/foodservice/foodservice-recipes/mediterranean-bowl/",
    blueprint_vessel: "bowl",
  },
  meal_quraish_espresso_tiramisu: {
    image_source: "web_og",
    image_path: "/recipes/meal_quraish_espresso_tiramisu.webp",
    source_ref: "https://wholesomelymorgan.com/cottage-cheese-tiramisu/",
    blueprint_vessel: "dessert_cup",
  },
  meal_quraish_vanilla_oat_parfait: {
    image_source: "web_og",
    image_path: "/recipes/meal_quraish_vanilla_oat_parfait.webp",
    source_ref: "https://www.wellplated.com/greek-yogurt-parfait/",
    blueprint_vessel: "dessert_cup",
  },
};

/**
 * Returns built-in verified cookbook recipes and ingredient dependencies merged into
 * live browser workspaces without altering createDefaultWorkspaceSeed() unit oracles.
 */
export function getBuiltInCatalogOverlay(): BuiltInCatalogOverlay {
  return {
    ingredients: structuredClone([...COOKBOOK_OVERLAY_INGREDIENTS]),
    components: structuredClone([...COOKBOOK_OVERLAY_COMPONENTS]),
    meals: structuredClone([...COOKBOOK_OVERLAY_MEALS]),
  };
}

function hasStaleBlueprintPath(media: RecipeMedia | undefined): boolean {
  return media?.image_source === "blueprint" && typeof media.image_path === "string";
}

function resolveUpdatedCookbookMedia(
  stored: RecipeMedia | undefined,
  catalogMedia: RecipeMedia | undefined,
): RecipeMedia | null {
  if (stored?.image_source === "user_photo" && stored.blob_key) {
    return null;
  }
  if (catalogMedia && catalogMedia.image_source !== "blueprint" && catalogMedia.image_path) {
    if (
      stored?.image_source === catalogMedia.image_source &&
      stored.image_path === catalogMedia.image_path &&
      stored.source_ref === catalogMedia.source_ref
    ) {
      return null;
    }
    return {
      ...catalogMedia,
      ...(stored?.blueprint_vessel ? { blueprint_vessel: stored.blueprint_vessel } : {}),
    };
  }
  if (hasStaleBlueprintPath(stored)) {
    return {
      image_source: "blueprint",
      ...(stored?.blueprint_vessel ? { blueprint_vessel: stored.blueprint_vessel } : {}),
      ...(stored?.source_ref ? { source_ref: stored.source_ref } : {}),
    };
  }
  return null;
}

/**
 * Links scheduled plan entries dynamically to the canonical meal records in `mealsById`
 * so updates to meal photos, titles, or steps reflect immediately with zero redundancy.
 */
export function linkWeeklyPlanToCatalogMeals(
  record: SavedWeeklyPlanRecord,
  mealsById: ReadonlyMap<string, AssemblyMeal>,
): { readonly record: SavedWeeklyPlanRecord; readonly changed: boolean } {
  let changed = false;
  let relinkedReference = false;
  const linkedEntries = record.plan.entries.map((entry) => {
    const catalogMeal = mealsById.get(entry.meal.id);
    if (!catalogMeal || catalogMeal === entry.meal) {
      return entry;
    }
    relinkedReference = true;
    if (!changed && JSON.stringify(catalogMeal) !== JSON.stringify(entry.meal)) {
      changed = true;
    }
    return {
      ...entry,
      meal: catalogMeal,
    };
  });

  if (!relinkedReference) {
    return { record, changed: false };
  }

  return {
    record: {
      ...record,
      plan: {
        ...record.plan,
        entries: linkedEntries,
      },
    },
    changed,
  };
}

/**
 * Reconciles newly added cookbook recipes, verified `.webp` media paths, and active plan
 * entries into existing or fresh browser workspaces while preserving user-captured photos.
 */
export async function syncBuiltInCookbookCatalog(port: StoragePort): Promise<void> {
  const overlay = getBuiltInCatalogOverlay();
  const [ingRes, compRes, mealRes, activePlanRes] = await Promise.all([
    port.listIngredients(),
    port.listComponents(),
    port.listMeals(),
    port.getActivePlan(),
  ]);
  if (!ingRes.ok || !compRes.ok || !mealRes.ok) {
    return;
  }

  const existingIngIds = new Set(ingRes.value.map((i) => i.id));
  const missingIngs = overlay.ingredients.filter((i) => !existingIngIds.has(i.id));
  if (missingIngs.length > 0) {
    await port.upsertIngredients(missingIngs);
  }

  const overlayCompById = new Map(overlay.components.map((c) => [c.id, c]));
  const compUpserts: BatchComponent[] = [];
  for (const stored of compRes.value) {
    const targetMedia =
      overlayCompById.get(stored.id)?.media ?? SEED_ONLY_COOKBOOK_MEDIA[stored.id];
    const nextMedia = resolveUpdatedCookbookMedia(stored.media, targetMedia);
    if (nextMedia !== null) {
      compUpserts.push({ ...stored, media: nextMedia });
    }
  }
  const existingCompIds = new Set(compRes.value.map((c) => c.id));
  for (const comp of overlay.components) {
    if (!existingCompIds.has(comp.id)) {
      compUpserts.push(comp);
    }
  }
  if (compUpserts.length > 0) {
    await port.upsertComponents(compUpserts);
  }

  const overlayMealById = new Map(overlay.meals.map((m) => [m.id, m]));
  const mealUpserts: AssemblyMeal[] = [];
  for (const stored of mealRes.value) {
    const targetMedia =
      overlayMealById.get(stored.id)?.media ?? SEED_ONLY_COOKBOOK_MEDIA[stored.id];
    const nextMedia = resolveUpdatedCookbookMedia(stored.media, targetMedia);
    if (nextMedia !== null) {
      mealUpserts.push({ ...stored, media: nextMedia });
    }
  }
  const existingMealIds = new Set(mealRes.value.map((m) => m.id));
  for (const meal of overlay.meals) {
    if (!existingMealIds.has(meal.id)) {
      mealUpserts.push(meal);
    }
  }
  if (mealUpserts.length > 0) {
    await port.upsertMeals(mealUpserts);
  }

  if (activePlanRes.ok && activePlanRes.value !== null) {
    const syncedMealsById = new Map(mealRes.value.map((m) => [m.id, m]));
    for (const meal of mealUpserts) {
      syncedMealsById.set(meal.id, meal);
    }
    const linked = linkWeeklyPlanToCatalogMeals(activePlanRes.value, syncedMealsById);
    if (linked.changed) {
      await port.saveWeeklyPlan(linked.record);
    }
  }
}
