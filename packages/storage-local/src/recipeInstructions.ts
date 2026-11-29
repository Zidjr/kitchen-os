import type { RecipeInstructionStep } from "food-core";

export interface RecipeInstructionEntry {
  readonly source_ref: string;
  readonly instructions: readonly RecipeInstructionStep[];
}

/**
 * Complete, tool-explicit EN + Egyptian AR instructions for every starter BatchComponent,
 * AssemblyMeal, and No-Bake Dessert (tailored to Electric Hotplate, Deep Granite Pan + Lid,
 * Food Chopper, Hand Mixer, and Fridge — zero oven or microwave required).
 */
export const STARTER_RECIPE_INSTRUCTIONS: Readonly<Record<string, RecipeInstructionEntry>> = {
  /* ===================== BATCH COMPONENTS (8) ===================== */
  comp_baneh_pan_sear_neutral: {
    source_ref: "Kitchen OS Stovetop Guide · Covered-Pan Baneh",
    instructions: [
      {
        step_number: 1,
        title_en: "Pat dry & season chicken cutlets",
        title_ar: "نشّف وتبّل صدور البانية",
        text_en:
          "Pat the chicken breast cutlets dry with paper towels, then coat evenly with salt, black pepper, paprika, and ½ tsp garlic powder so they sear golden instead of steaming.",
        text_ar:
          "نشّف صدور الفراخ البانية كويس بمنديل مطبخ، وتبّلها بالملح والفلفل الأسود والبابريكا ونص معلقة صغيرة ثوم بودر عشان تاخد لون دهبي حلو من غير ما تنزّل مية.",
        tool_used: "deep_nonstick_pan",
        heat_level: "NO_HEAT",
        duration_sec: 120,
        inline_ingredients: [
          {
            ingredient_id: "ing_chicken_breast_baneh",
            name_en: "Chicken Breast (Baneh)",
            name_ar: "صدور فراخ بانيه",
            grams: 160,
            household_en: "~1 medium breast cutlet",
            household_ar: "حوالي صدر فراخ متوسط",
          },
        ],
        doneness_cue_en: "Surface looks dry and evenly dusted with spices.",
        doneness_cue_ar: "السطح ناشف والتتبيلة متوزعة بالتساوي على القطع.",
      },
      {
        step_number: 2,
        title_en: "Hard sear on the Electric Hotplate",
        title_ar: "تشويح سريع على الشعلة الكهربا",
        text_en:
          "Preheat the Deep Granite Pan on the Electric Hotplate over Medium-High heat for 2 min with a light brush of oil. Lay cutlets flat in one layer and sear 3 min per side without crowding.",
        text_ar:
          "سخّن الطاسة الجرانيت الغويطة على الشعلة الكهربا على نار متوسطة عالية دقيقتين بمسحة زيت خفيفة. رصّ الفراخ في طبقة واحدة وشوّحها ٣ دقايق على كل وش من غير ما تكدّسها.",
        tool_used: "single_hotplate",
        heat_level: "MED_HIGH",
        duration_sec: 360,
        doneness_cue_en: "Golden-brown crust on both sides; edges turn opaque white.",
        doneness_cue_ar: "لون دهبي مشوّح من الوشين والأطراف لونها أبيض مستوي.",
      },
      {
        step_number: 3,
        title_en: "Covered-pan steam finish (Oven replacement)",
        title_ar: "التسوية على البخار بالغطاء (بديل الفرن)",
        text_en:
          "Drop the Electric Hotplate to Low, splash 2 tbsp water into the Deep Granite Pan, and clamp the Lid tight for 4 min. Let rest 3 min before slicing and chilling in the Fridge.",
        text_ar:
          "وطّي الشعلة الكهربا على أهدى درجة، زوّد معلقتين كبار مية في الطاسة الجرانيت واقفل الغطاء كويس لمدة ٤ دقايق. سيبها ترتاح ٣ دقايق قبل التقطيع والحفظ في التلاجة.",
        tool_used: "deep_nonstick_pan",
        heat_level: "COVERED_LOW",
        duration_sec: 240,
        doneness_cue_en: "Center is juicy white with clear juices and zero pink.",
        doneness_cue_ar: "القلب أبيض وطري والعصارة صافية من غير أي لون وردي.",
      },
    ],
  },

  comp_baneh_citrus_skillet: {
    source_ref: "Kitchen OS Stovetop Guide · Citrus Skillet Baneh",
    instructions: [
      {
        step_number: 1,
        title_en: "Mince garlic & lemon zest in Food Chopper",
        title_ar: "افرم الثوم وبشر الليمون في الكبة",
        text_en:
          "Pulse 3 garlic cloves, lemon juice, cumin, and salt in the Food Chopper for 10 seconds, then rub over the chicken cutlets.",
        text_ar:
          "اضرب ٣ فصوص ثوم مع عصير ليمون وكمون وملح في الكبة ١٠ ثواني، وقلّب صدور الفراخ في التتبيلة.",
        tool_used: "electric_chopper",
        heat_level: "NO_HEAT",
        duration_sec: 90,
        inline_ingredients: [
          {
            ingredient_id: "ing_chicken_breast_baneh",
            name_en: "Chicken Breast (Baneh)",
            name_ar: "صدور فراخ بانيه",
            grams: 155,
            household_en: "~1 medium cutlet",
            household_ar: "حوالي قطعة بانيه متوسطة",
          },
        ],
        doneness_cue_en: "Aromatic garlic-citrus paste coats every strip evenly.",
        doneness_cue_ar: "التتبيلة بالثوم والليمون مغطية كل قطعة بالكامل.",
      },
      {
        step_number: 2,
        title_en: "Sear & glaze in Deep Granite Pan + Lid",
        title_ar: "شوح وسوّي بالغطاء في الطاسة الجرانيت",
        text_en:
          "Sear on the Electric Hotplate over Medium heat 3 min per side, then cover with the Lid on Low for 4 min until the citrus juices form a light glaze.",
        text_ar:
          "شوّحها على الشعلة الكهربا على نار متوسطة ٣ دقايق لكل وش، وبعدين غطّي الطاسة على نار هادية ٤ دقايق لحد ما الصوص يلمع على الفراخ.",
        tool_used: "deep_nonstick_pan",
        heat_level: "COVERED_LOW",
        duration_sec: 600,
        doneness_cue_en: "Tender cutlets coated in glossy lemon-garlic pan glaze.",
        doneness_cue_ar: "قطع طرية ومتغلفة بصوص ليمون وثوم خفيف.",
      },
    ],
  },

  comp_adas_simmer_base: {
    source_ref: "Egypt Nov-2026 Staples · Golden Adas Base",
    instructions: [
      {
        step_number: 1,
        title_en: "Rinse lentils until water runs clear",
        title_ar: "اغسل العدس الأصفر كويس",
        text_en:
          "Rinse the dry yellow lentils 3 times in cold water to remove excess starch so they simmer clean without foaming over in the Deep Granite Pan.",
        text_ar:
          "اغسل العدس الأصفر ٣ مرات بمية ساقعة لحد ما المية تصفى عشان ما يفورش في الطاسة الجرانيت.",
        tool_used: "deep_nonstick_pan",
        heat_level: "NO_HEAT",
        duration_sec: 90,
        inline_ingredients: [
          {
            ingredient_id: "ing_lentils_dry",
            name_en: "Dry Yellow Lentils (Adas)",
            name_ar: "عدس أصفر جاف",
            grams: 65,
            household_en: "~⅓ cup dry lentils",
            household_ar: "حوالي تلت كوب عدس جاف",
          },
        ],
        doneness_cue_en: "Rinse water looks mostly clear instead of cloudy.",
        doneness_cue_ar: "مية الغسيل صافية ومفيهاش تعكير نشا.",
      },
      {
        step_number: 2,
        title_en: "Covered simmer on Electric Hotplate",
        title_ar: "سلق هادي بغطاء على الشعلة الكهربا",
        text_en:
          "Add lentils, 2.5× water, ½ tsp cumin, and turmeric to the Deep Granite Pan. Bring to a boil on Medium-High, then drop to Covered Low for 16–18 min, stirring once halfway.",
        text_ar:
          "حط العدس مع ضعفين ونص مية ونص معلقة كمون وكركم في الطاسة الجرانيت. اغليه على نار متوسطة عالية وبعدين غطّيه على نار هادية ١٦ لـ ١٨ دقيقة مع تقليبة واحدة في النص.",
        tool_used: "single_hotplate",
        heat_level: "COVERED_LOW",
        duration_sec: 1080,
        doneness_cue_en: "Lentils turn soft and creamy-thick; stir with a wooden spoon until silky.",
        doneness_cue_ar: "العدس طري وقوامه كريمي متماسك لما تقلّبه بالمعلقة.",
      },
      {
        step_number: 3,
        title_en: "Cool & portion into Fridge containers",
        title_ar: "برّد وقسّم في علب التلاجة",
        text_en:
          "Let steam off for 10 min, then seal into meal portions in the Fridge (stays fresh 4 days and revives in 3 min with a splash of water).",
        text_ar:
          "سيبه يهدى ١٠ دقايق وبعدين قسّمه في علب محكمة في التلاجة (بيقعد ٤ أيام طازة وبيتسخّن في ٣ دقايق مع معلقتين مية).",
        tool_used: "fridge_freezer",
        heat_level: "NO_HEAT",
        doneness_cue_en: "Cooled to warm room temp before sealing the lid.",
        doneness_cue_ar: "دافي خفيف ومفيش بخار سخن قبل ما تقفل العلبة.",
      },
    ],
  },

  comp_foul_batch_pot: {
    source_ref: "Egypt Nov-2026 Staples · Home-Simmered Foul",
    instructions: [
      {
        step_number: 1,
        title_en: "Soak & rinse dry fava beans",
        title_ar: "انقع واغسل فول التدميس",
        text_en:
          "Soak dry foul overnight in plenty of cold water, then drain and rinse cleanly before loading the Deep Granite Pan.",
        text_ar:
          "انقع الفول الجاف ليلة كاملة في مية كتير، وبعدين صفّيه واغسله كويس قبل ما تحطه في الطاسة الجرانيت الغويطة.",
        tool_used: "deep_nonstick_pan",
        heat_level: "NO_HEAT",
        duration_sec: 120,
        inline_ingredients: [
          {
            ingredient_id: "ing_foul_dry",
            name_en: "Dry Fava Beans (Foul)",
            name_ar: "فول تدميس جاف",
            grams: 85,
            household_en: "~½ cup dry beans",
            household_ar: "حوالي نص كوب فول جاف",
          },
        ],
        doneness_cue_en: "Beans are plump and skins look smooth.",
        doneness_cue_ar: "حبات الفول منفوشة وقشرتها طرية.",
      },
      {
        step_number: 2,
        title_en: "Slow covered simmer on Electric Hotplate",
        title_ar: "تدميس هادي بغطاء على الشعلة الكهربا",
        text_en:
          "Cover beans by 3 cm of hot water in the Deep Granite Pan with ½ tsp cumin and a halved tomato. Bring to a boil, clamp the Lid on, and simmer on lowest heat until buttery-soft.",
        text_ar:
          "غطّي الفول بمية سخنة بزيادة ٣ سم في الطاسة الجرانيت مع نص معلقة كمون وطماطماية مقسومة نصين. أول ما يغلي وطّي الشعلة على أهدى درجة وغطّيه لحد ما يطرى تماماً.",
        tool_used: "single_hotplate",
        heat_level: "COVERED_LOW",
        duration_sec: 1500,
        doneness_cue_en: "A single bean squishes easily between thumb and forefinger.",
        doneness_cue_ar: "حبة الفول بتتهرس بسهولة بين صوابعك.",
      },
      {
        step_number: 3,
        title_en: "Lightly pulse half in Food Chopper (optional)",
        title_ar: "نص ضربة سريعة في الكبة للقوام الكريمي",
        text_en:
          "Pulse a third of the foul in the Food Chopper for 5 seconds and fold back into the pot for restaurant-style creamy broth, then cool and chill in the Fridge.",
        text_ar:
          "اضرب تلت الكمية في الكبة ٥ ثواني ورجّعه على الباقي عشان يعمل صوص تقيل زي عربيات الفول، وبعدين احفظه في التلاجة.",
        tool_used: "electric_chopper",
        heat_level: "NO_HEAT",
        duration_sec: 60,
        doneness_cue_en: "Thick, glossy broth surrounding whole tender beans.",
        doneness_cue_ar: "صوص كريمي تقيل مع حبات فول كاملة وطرية.",
      },
    ],
  },

  comp_tahini_quraish_sauce: {
    source_ref: "Kitchen OS Prep Lab · High-Protein Whipped Sauces",
    instructions: [
      {
        step_number: 1,
        title_en: "Load Quraish & Tahini into the Food Chopper",
        title_ar: "حط الجبنة القريش والطحينة في الكبة",
        text_en:
          "Crumble the Quraish cheese into the Food Chopper bowl, add the sesame tahini, juice of ½ lemon, ½ tsp cumin, a pinch of salt, and 2 tbsp cold water.",
        text_ar:
          "فتّت الجبنة القريش في الكبة، وضيف عليها الطحينة الخام، وعصير نص ليمونة، ونص معلقة كمون، ورشة ملح، ومعلقتين مية ساقعة.",
        tool_used: "electric_chopper",
        heat_level: "NO_HEAT",
        duration_sec: 60,
        inline_ingredients: [
          {
            ingredient_id: "ing_quraish_tub",
            name_en: "Quraish Cheese",
            name_ar: "جبنة قريش",
            grams: 60,
            household_en: "~4 tbsp crumbled",
            household_ar: "حوالي ٤ معالق كبار",
          },
          {
            ingredient_id: "ing_tahini",
            name_en: "Pure Sesame Tahini",
            name_ar: "طحينة سمسم خام",
            grams: 10,
            household_en: "~2 tsp",
            household_ar: "حوالي معلقتين صغيرين",
          },
        ],
        doneness_cue_en: "All ingredients sit below the chopper blade line.",
        doneness_cue_ar: "كل المكونات في الكبة وجاهزة للضرب.",
      },
      {
        step_number: 2,
        title_en: "Whip silky-smooth & chill",
        title_ar: "اضربها لحد ما تبقى ناعمة وحريري",
        text_en:
          "Run the Food Chopper for 45–60 seconds, scraping down the sides once and adding 1 tsp water if needed, until completely lump-free. Store in a jar in the Fridge up to 5 days.",
        text_ar:
          "شغّل الكبة ٤٥ لـ ٦٠ ثانية ونزّل الجوانب مرة في النص، وزوّد نقطة مية لو تقيلة، لحد ما تبقى كريمة ناعمة تماماً بدون أي تكتلات. احفظها في برطمان في التلاجة ٥ أيام.",
        tool_used: "electric_chopper",
        heat_level: "NO_HEAT",
        duration_sec: 60,
        doneness_cue_en: "Glossy, velvety sauce with zero Quraish curds.",
        doneness_cue_ar: "صوص ناعم بيلمع ومفيهوش أي حبيبات قريش.",
      },
    ],
  },

  comp_quraish_yogurt_whipped_base: {
    source_ref: "Kitchen OS No-Bake Dessert Lab · Aerated Sweet Cream",
    instructions: [
      {
        step_number: 1,
        title_en: "Puree Quraish completely smooth in Food Chopper",
        title_ar: "نعّم الجبنة القريش تماماً في الكبة",
        text_en:
          "Place Quraish cheese, a splash of vanilla extract, and your zero-cal sweetener in the Food Chopper. Blend 60 seconds straight until every curd disappears into cheesecake-smooth cream.",
        text_ar:
          "حط الجبنة القريش مع نقطة فانيليا وسكر دايت في الكبة، واضربها ٦٠ ثانية متواصل لحد ما الحبيبات تختفي وتبقى ناعمة زي التشيزكيك.",
        tool_used: "electric_chopper",
        heat_level: "NO_HEAT",
        duration_sec: 60,
        inline_ingredients: [
          {
            ingredient_id: "ing_quraish_tub",
            name_en: "Quraish Cheese",
            name_ar: "جبنة قريش",
            grams: 125,
            household_en: "½ tub (250g tub)",
            household_ar: "نص علبة قريش ٢٥٠ جم",
          },
          {
            ingredient_id: "ing_greek_yogurt",
            name_en: "Greek Yogurt",
            name_ar: "زبادي يوناني",
            grams: 85,
            household_en: "½ cup (170g cup)",
            household_ar: "نص علبة زبادي يوناني",
          },
        ],
        doneness_cue_en: "Zero graininess when rubbed between two fingers.",
        doneness_cue_ar: "ملمس حريري تماماً من غير أي خشونة.",
      },
      {
        step_number: 2,
        title_en: "Aerate with Hand Mixer & chill in Fridge",
        title_ar: "اخفقها بمضرب البيض وبرّدها في التلاجة",
        text_en:
          "Transfer the silky Quraish cream to a chilled bowl, add the cold Greek yogurt, and whip with the Hand Mixer on Medium-High for 90 seconds until airy and mousse-like. Chill 15 min in the Fridge.",
        text_ar:
          "انقل القريش الناعمة لبولة باردة، ضيف الزبادي اليوناني الساقع، واخفقهم بمضرب البيض على سرعة متوسطة عالية ٩٠ ثانية لحد ما تنفش وتبقى زي الموس. برّدها ١٥ دقيقة في التلاجة.",
        tool_used: "hand_mixer",
        heat_level: "NO_HEAT",
        duration_sec: 90,
        doneness_cue_en: "Light, fluffy peaks hold their shape on the whisk beaters.",
        doneness_cue_ar: "الكريمة منفوشة وبتسيب علامة ثابتة على مضرب البيض.",
      },
    ],
  },

  comp_boiled_eggs_batch: {
    source_ref: "Egypt Nov-2026 Staples · Foolproof Batch Eggs",
    instructions: [
      {
        step_number: 1,
        title_en: "Simmer eggs in Deep Granite Pan + Lid",
        title_ar: "اسلق البيض في الطاسة الجرانيت بغطاء",
        text_en:
          "Arrange eggs in a single layer in the Deep Granite Pan, cover with water by 2 cm, and bring to a gentle boil on the Electric Hotplate. Cover with the Lid and simmer 9 min for jammy-firm yolks.",
        text_ar:
          "رصّ البيض في طبقة واحدة في الطاسة الجرانيت الغويطة، غطّيه بمية بزيادة ٢ سم، وأول ما يغلي على الشعلة الكهربا غطّيه وسيبه ٩ دقايق على نار متوسطة.",
        tool_used: "single_hotplate",
        heat_level: "MED",
        duration_sec: 540,
        inline_ingredients: [
          {
            ingredient_id: "ing_eggs_carton",
            name_en: "Eggs",
            name_ar: "بيض",
            grams: 150,
            household_en: "~3 large eggs",
            household_ar: "حوالي ٣ بيضات",
          },
        ],
        doneness_cue_en: "Gentle steady bubbles around the eggs without violent cracking.",
        doneness_cue_ar: "غليان هادي منتظم من غير ما البيض يخبط في بعضه.",
      },
      {
        step_number: 2,
        title_en: "Cold-water shock & Fridge storage",
        title_ar: "صدمة مية ساقعة وحفظ في التلاجة",
        text_en:
          "Drain immediately and submerge in cold tap water for 5 min so shells slip off cleanly. Keep unpeeled in the Fridge for up to 4 days.",
        text_ar:
          "صفّي المية السخنة فوراً وحط البيض في مية ساقعة ٥ دقايق عشان يتقشّر بسهولة. احفظه بقشره في التلاجة لحد ٤ أيام.",
        tool_used: "fridge_freezer",
        heat_level: "NO_HEAT",
        duration_sec: 300,
        doneness_cue_en: "Eggs feel cool to the touch; yolks stay bright golden without grey rings.",
        doneness_cue_ar: "البيض برد تماماً والصفار لونه أصفر دهبي حلو.",
      },
    ],
  },

  comp_spiced_yogurt_garlic_sauce: {
    source_ref: "Kitchen OS Prep Lab · Egyptian Garlic-Cumin Yogurt",
    instructions: [
      {
        step_number: 1,
        title_en: "Mince garlic & herbs in Food Chopper",
        title_ar: "افرم الثوم والشبت في الكبة",
        text_en:
          "Drop 2 garlic cloves and a pinch of fresh dill or dried mint into the Food Chopper and pulse 3 times until finely minced.",
        text_ar:
          "حط فصين ثوم مع رشة شبت أو نعناع ناشف في الكبة واضربهم ٣ ضربات متقطعة لحد ما ينعموا.",
        tool_used: "electric_chopper",
        heat_level: "NO_HEAT",
        duration_sec: 30,
        inline_ingredients: [
          {
            ingredient_id: "ing_greek_yogurt",
            name_en: "Greek Yogurt",
            name_ar: "زبادي يوناني",
            grams: 85,
            household_en: "½ cup (170g cup)",
            household_ar: "نص علبة زبادي يوناني",
          },
        ],
        doneness_cue_en: "Garlic is finely minced with zero large chunks.",
        doneness_cue_ar: "الثوم مفروم ناعم ومفيش قطع كبيرة.",
      },
      {
        step_number: 2,
        title_en: "Fold into cold Greek yogurt & chill",
        title_ar: "قلّبهم مع الزبادي اليوناني واحفظه في التلاجة",
        text_en:
          "Add the Greek yogurt, ½ tsp cumin, lemon juice, and salt right into the chopper bowl, pulse twice for 5 seconds, and transfer to a Fridge jar (stays fresh 5 days).",
        text_ar:
          "ضيف الزبادي اليوناني ونص معلقة كمون وعصير ليمون وملح في الكبة، واضربهم ضربتين ٥ ثواني، واحفظ الصوص في برطمان في التلاجة ٥ أيام.",
        tool_used: "fridge_freezer",
        heat_level: "NO_HEAT",
        duration_sec: 45,
        doneness_cue_en: "Thick, cool, pourable sauce speckled with cumin.",
        doneness_cue_ar: "صوص متماسك وبارد ومتبل بالكمون والليمون.",
      },
    ],
  },

  /* ===================== ASSEMBLY MEALS — SEED + BUNDLE ===================== */
  meal_baneh_adas_warm_bowl: {
    source_ref: "Kitchen OS Stovetop Cookbook · Warm Protein Bowls",
    instructions: [
      {
        step_number: 1,
        title_en: "Pan-revive lentils & chicken in Deep Granite Pan + Lid",
        title_ar: "سخّن العدس والفراخ بالبخار في الطاسة الجرانيت",
        text_en:
          "Place the prepped yellow lentils on one side of the Deep Granite Pan and sliced pan-seared chicken on the other. Splash 2 tbsp water, clamp the Lid, and warm on Low Electric Hotplate for 4 min (no microwave needed).",
        text_ar:
          "حط العدس الأصفر المتحضر في جنب من الطاسة الجرانيت وشرايح الفراخ البانية في الجنب التاني. زوّد معلقتين مية، اقفل الغطاء، وسخّنهم على الشعلة الكهربا على نار هادية ٤ دقايق من غير ميكروويف.",
        tool_used: "deep_nonstick_pan",
        heat_level: "COVERED_LOW",
        duration_sec: 240,
        inline_ingredients: [
          {
            ingredient_id: "ing_chicken_breast_baneh",
            name_en: "Seared Chicken Breast Base",
            name_ar: "صدور فراخ بانيه مشوية",
            grams: 160,
            household_en: "1 prepped breast",
            household_ar: "صدر فراخ متحضر",
          },
          {
            ingredient_id: "ing_lentils_dry",
            name_en: "Simmered Yellow Lentils",
            name_ar: "عدس أصفر مطبوخ",
            grams: 65,
            household_en: "~1 cup cooked",
            household_ar: "حوالي كوب عدس مطبوخ",
          },
        ],
        doneness_cue_en: "Steam curls from the lid and lentils loosen back to creamy consistency.",
        doneness_cue_ar: "البخار طالع والعدس رجع طري وكريمي والفراخ سخنة وطرية.",
      },
      {
        step_number: 2,
        title_en: "Plate warm & swirl cold Quraish Tahini Sauce",
        title_ar: "اغرف الطبق وزيّنه بصوص القريش بالطحينة البارد",
        text_en:
          "Spoon warm lentils into your bowl, fan the hot chicken over top, and finish with cold Whipped Quraish & Tahini Lemon Sauce straight from the Fridge plus a pinch of cumin.",
        text_ar:
          "اغرف العدس السخن في الطبق، رصّ فوقه الفراخ السخنة، وحط معلقتين كبار من صوص الجبنة القريش بالطحينة الساقع من التلاجة مع رشة كمون.",
        tool_used: "fridge_freezer",
        heat_level: "NO_HEAT",
        duration_sec: 90,
        inline_ingredients: [
          {
            ingredient_id: "ing_quraish_tub",
            name_en: "Whipped Quraish Tahini Sauce",
            name_ar: "صوص القريش بالطحينة",
            grams: 70,
            household_en: "~3 tbsp sauce",
            household_ar: "حوالي ٣ معالق كبار صوص",
          },
        ],
        doneness_cue_en: "Steaming warm base contrasted with cool creamy sauce swirl.",
        doneness_cue_ar: "تباين لذيذ بين العدس والفراخ السخنة والصوص الكريمي الساقع.",
      },
    ],
  },

  meal_baneh_yogurt_garlic_skillet: {
    source_ref: "Kitchen OS Stovetop Cookbook · Crisp & Savory Plates",
    instructions: [
      {
        step_number: 1,
        title_en: "Re-crisp chicken edges in Deep Granite Pan",
        title_ar: "حمّص أطراف الفراخ في الطاسة الجرانيت",
        text_en:
          "Warm sliced prepped chicken breast in the Deep Granite Pan over Medium Electric Hotplate heat for 3 min with a splash of lemon juice and dried oregano until edges sizzle.",
        text_ar:
          "سخّن شرايح الفراخ المتحضرة في الطاسة الجرانيت على الشعلة الكهربا على نار متوسطة ٣ دقايق مع عصرة ليمون ورشة زعتر لحد ما تاخد تحميصة خفيفة.",
        tool_used: "single_hotplate",
        heat_level: "MED",
        duration_sec: 180,
        inline_ingredients: [
          {
            ingredient_id: "ing_chicken_breast_baneh",
            name_en: "Seared Chicken Breast Base",
            name_ar: "صدور فراخ بانيه مشوية",
            grams: 160,
            household_en: "1 prepped breast",
            household_ar: "صدر فراخ متحضر",
          },
        ],
        doneness_cue_en: "Chicken sizzles lightly and edges turn fragrant golden.",
        doneness_cue_ar: "الفراخ بتطشطش خفيف وريحتها بالليمون والزعتر طلعت.",
      },
      {
        step_number: 2,
        title_en: "Pair with cold Garlic Yogurt & Rice Cakes",
        title_ar: "قدّمها مع صوص الزبادي بالثوم والرايس كيك المقرمش",
        text_en:
          "Transfer hot chicken to your plate, spoon chilled Garlic Cumin Greek Yogurt Sauce from the Fridge alongside, and break 2 Crispy Rice Cakes on the side for crunch.",
        text_ar:
          "انقل الفراخ السخنة في الطبق، حط جنبها صوص الزبادي بالثوم الساقع من التلاجة، ومعاهم ٢ رايس كيك مقرمش للتغميس.",
        tool_used: "fridge_freezer",
        heat_level: "NO_HEAT",
        duration_sec: 90,
        inline_ingredients: [
          {
            ingredient_id: "ing_greek_yogurt",
            name_en: "Garlic Yogurt Sauce",
            name_ar: "صوص الزبادي بالثوم",
            grams: 85,
            household_en: "~½ cup sauce",
            household_ar: "حوالي نص كوب صوص",
          },
          {
            ingredient_id: "ing_rice_cakes",
            name_en: "Crispy Rice Cakes",
            name_ar: "رايس كيك مقرمش",
            grams: 18,
            household_en: "2 rice cakes",
            household_ar: "٢ قطعة رايس كيك",
          },
        ],
        doneness_cue_en: "Warm seared chicken meets cool tangy yogurt and dry crunch.",
        doneness_cue_ar: "فراخ سخنة مع صوص بارد وقرمشة الرايس كيك.",
      },
    ],
  },

  meal_foul_egg_shakshuka_pan: {
    source_ref: "Egypt Nov-2026 Staples · Stovetop Foul & Egg Skillet",
    instructions: [
      {
        step_number: 1,
        title_en: "Simmer prepped Foul in Deep Granite Pan",
        title_ar: "سخّن الفول المدمس في الطاسة الجرانيت",
        text_en:
          "Scoop your prepped foul into the Deep Granite Pan with 2 tbsp water, ½ tsp cumin, and chili flakes. Warm on Medium-Low Electric Hotplate heat for 3 min while gently mashing half the beans with the back of a spoon.",
        text_ar:
          "حط الفول المتحضر في الطاسة الجرانيت مع معلقتين مية ونص معلقة كمون ورشة شطة. سخّنه على الشعلة الكهربا على نار هادية ٣ دقايق واهرس نصه بضهر المعلقة.",
        tool_used: "single_hotplate",
        heat_level: "LOW",
        duration_sec: 180,
        inline_ingredients: [
          {
            ingredient_id: "ing_foul_dry",
            name_en: "Simmered Foul Base",
            name_ar: "فول مدمس مطبوخ",
            grams: 85,
            household_en: "~1 cup cooked foul",
            household_ar: "حوالي كوب فول مدمس",
          },
        ],
        doneness_cue_en: "Foul bubbles gently and looks thick and creamy.",
        doneness_cue_ar: "الفول بيبكبك على الهادي وقوامه تقيل وكريمي.",
      },
      {
        step_number: 2,
        title_en: "Nestle halved boiled eggs & cover 1 min",
        title_ar: "رصّ البيض المسلوق وغطّي الطاسة دقيقة",
        text_en:
          "Peel and halve your prepped Hard-Boiled Eggs from the Fridge, nestle them into the hot foul, cover the Deep Granite Pan with the Lid for 60 seconds, then top with cold Garlic Yogurt Sauce.",
        text_ar:
          "قشّر واقسم البيض المسلوق من التلاجة، رصّه فوق الفول السخن وغطّي الطاسة دقيقة واحدة ياخد دفا الفول، وبعدين زيّنه بصوص الزبادي بالثوم.",
        tool_used: "deep_nonstick_pan",
        heat_level: "COVERED_LOW",
        duration_sec: 60,
        inline_ingredients: [
          {
            ingredient_id: "ing_eggs_carton",
            name_en: "Hard-Boiled Eggs",
            name_ar: "بيض مسلوق",
            grams: 150,
            household_en: "3 boiled eggs",
            household_ar: "٣ بيضات مسلوقة",
          },
          {
            ingredient_id: "ing_greek_yogurt",
            name_en: "Garlic Yogurt Sauce",
            name_ar: "صوص الزبادي بالثوم",
            grams: 85,
            household_en: "~3 tbsp sauce",
            household_ar: "حوالي ٣ معالق كبار صوص",
          },
        ],
        doneness_cue_en: "Eggs are warmed through without rubbery whites; cool yogurt contrasts on top.",
        doneness_cue_ar: "البيض دفي جوه الفول مع وش صوص زبادي بارد.",
      },
    ],
  },

  meal_adas_quraish_power_bowl: {
    source_ref: "Egypt Nov-2026 Staples · High-Protein Lentil Bowl",
    instructions: [
      {
        step_number: 1,
        title_en: "Warm Golden Lentils on Electric Hotplate",
        title_ar: "سخّن العدس الأصفر على الشعلة الكهربا",
        text_en:
          "Add prepped yellow lentils and 3 tbsp water to the Deep Granite Pan. Cover with the Lid and heat on Low Electric Hotplate for 3–4 min, stirring once until velvety.",
        text_ar:
          "حط العدس الأصفر المتحضر مع ٣ معالق مية في الطاسة الجرانيت، غطّيه وسخّنه على الشعلة الكهربا على نار هادية ٣ لـ ٤ دقايق مع تقليبة واحدة.",
        tool_used: "deep_nonstick_pan",
        heat_level: "COVERED_LOW",
        duration_sec: 210,
        inline_ingredients: [
          {
            ingredient_id: "ing_lentils_dry",
            name_en: "Simmered Yellow Lentils",
            name_ar: "عدس أصفر مطبوخ",
            grams: 65,
            household_en: "~1 cup cooked",
            household_ar: "حوالي كوب عدس مطبوخ",
          },
        ],
        doneness_cue_en: "Hot, steaming, and spoonable without sticking.",
        doneness_cue_ar: "سخن وبيطلع بخار وقوامه ناعم من غير ما يلزق.",
      },
      {
        step_number: 2,
        title_en: "Swirl in Whipped Quraish Tahini Sauce",
        title_ar: "قلّب فوقه صوص الجبنة القريش بالطحينة",
        text_en:
          "Pour into a deep bowl and generously swirl cold Whipped Quraish & Tahini Lemon Sauce straight from the Fridge on top with fresh lemon juice and toasted cumin.",
        text_ar:
          "اغرف العدس في طبق غويط ووزّع فوقه صوص القريش بالطحينة الساقع من التلاجة مع عصرة ليمون ورشة كمون.",
        tool_used: "fridge_freezer",
        heat_level: "NO_HEAT",
        duration_sec: 60,
        inline_ingredients: [
          {
            ingredient_id: "ing_quraish_tub",
            name_en: "Whipped Quraish Tahini Sauce",
            name_ar: "صوص القريش بالطحينة",
            grams: 70,
            household_en: "~4 tbsp sauce",
            household_ar: "حوالي ٤ معالق كبار صوص",
          },
        ],
        doneness_cue_en: "Creamy white ribbons melt slightly into golden lentils.",
        doneness_cue_ar: "الصوص الكريمي يختلط خفيف مع العدس السخن.",
      },
    ],
  },

  meal_tuna_foul_protein_salad: {
    source_ref: "Kitchen OS Zero-Stress Meals · 4-Min High-Protein Plate",
    instructions: [
      {
        step_number: 1,
        title_en: "Quick-warm Foul on Electric Hotplate (or serve chilled)",
        title_ar: "دفّي الفول المدمس دقيقة أو قدّمه بارد",
        text_en:
          "Warm prepped foul in the Deep Granite Pan on Low Electric Hotplate for 2 min with a squeeze of lemon (or skip heat on hot days for a zero-burner salad).",
        text_ar:
          "دفّي الفول المتحضر في الطاسة الجرانيت على نار هادية دقيقتين مع عصرة ليمون (أو قدّمه بارد لو الجو حر ومستعجل).",
        tool_used: "deep_nonstick_pan",
        heat_level: "LOW",
        duration_sec: 120,
        inline_ingredients: [
          {
            ingredient_id: "ing_foul_dry",
            name_en: "Simmered Foul Base",
            name_ar: "فول مدمس مطبوخ",
            grams: 85,
            household_en: "~1 cup cooked foul",
            household_ar: "حوالي كوب فول مدمس",
          },
        ],
        doneness_cue_en: "Foul is warm and fragrant with lemon and cumin.",
        doneness_cue_ar: "الفول دافي وريحته بالليمون والكمون.",
      },
      {
        step_number: 2,
        title_en: "Drain tuna & layer with Whipped Quraish Tahini",
        title_ar: "صفّي التونة ورصّها مع صوص القريش بالطحينة",
        text_en:
          "Drain the 140g shredded tuna can thoroughly, flake it over the foul, and top with cold Whipped Quraish Tahini Sauce from the Fridge plus cracked black pepper.",
        text_ar:
          "صفّي علبة التونة ١٤٠ جم كويس من المحلول، وزّعها فوق الفول، وحط فوقها صوص القريش بالطحينة الساقع من التلاجة ورشة فلفل أسود.",
        tool_used: "fridge_freezer",
        heat_level: "NO_HEAT",
        duration_sec: 90,
        inline_ingredients: [
          {
            ingredient_id: "ing_tuna_shredded",
            name_en: "Shredded Canned Tuna",
            name_ar: "تونة مفتتة مصفاة",
            grams: 140,
            household_en: "1 drained can (140g)",
            household_ar: "علبة تونة مصفاة ١٤٠ جم",
          },
          {
            ingredient_id: "ing_quraish_tub",
            name_en: "Whipped Quraish Tahini Sauce",
            name_ar: "صوص القريش بالطحينة",
            grams: 70,
            household_en: "~4 tbsp sauce",
            household_ar: "حوالي ٤ معالق كبار صوص",
          },
        ],
        doneness_cue_en: "Flaky tuna sits cleanly over warm cumin foul and cool tahini cream.",
        doneness_cue_ar: "التونة المصفاة فوق الفول الدافي والصوص الكريمي الساقع.",
      },
    ],
  },

  meal_eggs_quraish_tahini_plate: {
    source_ref: "Kitchen OS Zero-Heat Rescue · 4-Min Cold Protein Plate",
    instructions: [
      {
        step_number: 1,
        title_en: "Peel & quarter prepped Fridge eggs",
        title_ar: "قشّر وقطّع البيض المسلوق من التلاجة",
        text_en:
          "Grab 3 Hard-Boiled Eggs straight from the Fridge, peel under cool water, and slice into quarters on a wide plate — zero burner needed.",
        text_ar:
          "طلّع ٣ بيضات مسلوقين جاهزين من التلاجة، قشّرهم وقطّعهم أرباع في طبق واسع — من غير ولا شعلة نار.",
        tool_used: "fridge_freezer",
        heat_level: "NO_HEAT",
        duration_sec: 120,
        inline_ingredients: [
          {
            ingredient_id: "ing_eggs_carton",
            name_en: "Hard-Boiled Eggs",
            name_ar: "بيض مسلوق",
            grams: 150,
            household_en: "3 boiled eggs",
            household_ar: "٣ بيضات مسلوقة",
          },
        ],
        doneness_cue_en: "Cleanly halved or quartered eggs arranged in a ring.",
        doneness_cue_ar: "البيض متقطّع أرباع ومترصص بشكل مرتب في الطبق.",
      },
      {
        step_number: 2,
        title_en: "Dollop Whipped Quraish Tahini & herbs",
        title_ar: "وزّع صوص القريش بالطحينة والأعشاب",
        text_en:
          "Spoon chilled Whipped Quraish & Tahini Lemon Sauce (whipped smooth in the Food Chopper) in the center of the plate and dust with za'atar, sumac, or dukkah.",
        text_ar:
          "حط صوص الجبنة القريش بالطحينة المضروب في الكبة في نص الطبق، ورش فوقه زعتر أو سماق أو دقة.",
        tool_used: "electric_chopper",
        heat_level: "NO_HEAT",
        duration_sec: 60,
        inline_ingredients: [
          {
            ingredient_id: "ing_quraish_tub",
            name_en: "Whipped Quraish Tahini Sauce",
            name_ar: "صوص القريش بالطحينة",
            grams: 70,
            household_en: "~4 tbsp sauce",
            household_ar: "حوالي ٤ معالق كبار صوص",
          },
        ],
        doneness_cue_en: "Velvety herb-dusted sauce ready for dipping every egg wedge.",
        doneness_cue_ar: "صوص ناعم متبل بالزعتر جاهز للتغميس مع البيض.",
      },
    ],
  },

  meal_tuna_lentil_dukkah_bowl: {
    source_ref: "Kitchen OS Stovetop Cookbook · Egyptian Dukkha Bowls",
    instructions: [
      {
        step_number: 1,
        title_en: "Warm prepped lentils in Deep Granite Pan",
        title_ar: "دفّي العدس الأصفر في الطاسة الجرانيت",
        text_en:
          "Reheat prepped yellow lentils in the Deep Granite Pan over Low Electric Hotplate with 2 tbsp water and the Lid on for 3 min until steaming.",
        text_ar:
          "سخّن العدس الأصفر المتحضر في الطاسة الجرانيت على الشعلة الكهربا الهادية مع معلقتين مية وغطاء لمدة ٣ دقايق.",
        tool_used: "deep_nonstick_pan",
        heat_level: "COVERED_LOW",
        duration_sec: 180,
        inline_ingredients: [
          {
            ingredient_id: "ing_lentils_dry",
            name_en: "Simmered Yellow Lentils",
            name_ar: "عدس أصفر مطبوخ",
            grams: 65,
            household_en: "~1 cup cooked",
            household_ar: "حوالي كوب عدس مطبوخ",
          },
        ],
        doneness_cue_en: "Warm, loose, and fragrant.",
        doneness_cue_ar: "دافي وقوامه مظبوط وريحته حلوة.",
      },
      {
        step_number: 2,
        title_en: "Top with drained tuna, cold Garlic Yogurt & dukkah",
        title_ar: "ضيف التونة المصفاة وصوص الزبادي بالثوم والدقة",
        text_en:
          "Spoon warm lentils into a bowl, pile drained shredded tuna on one side, add cold Garlic Cumin Greek Yogurt from the Fridge on the other, and finish with lemon zest and dukkah.",
        text_ar:
          "اغرف العدس الدافي، حط التونة المصفاة في جنب، وصوص الزبادي بالثوم الساقع من التلاجة في الجنب التاني، مع رشة دقة وعصرة ليمون.",
        tool_used: "fridge_freezer",
        heat_level: "NO_HEAT",
        duration_sec: 90,
        inline_ingredients: [
          {
            ingredient_id: "ing_tuna_shredded",
            name_en: "Shredded Canned Tuna",
            name_ar: "تونة مفتتة مصفاة",
            grams: 140,
            household_en: "1 drained can",
            household_ar: "علبة تونة ١٤٠ جم",
          },
          {
            ingredient_id: "ing_greek_yogurt",
            name_en: "Garlic Yogurt Sauce",
            name_ar: "صوص الزبادي بالثوم",
            grams: 85,
            household_en: "~½ cup sauce",
            household_ar: "نص كوب صوص زبادي",
          },
        ],
        doneness_cue_en: "Contrasting warm lentils, cool garlicky yogurt, and flaky tuna.",
        doneness_cue_ar: "عدس دافي مع تونة مفتتة وصوص زبادي بارد.",
      },
    ],
  },

  meal_baneh_foul_smoky_bowl: {
    source_ref: "Kitchen OS Stovetop Cookbook · High-Protein Egyptian Bowls",
    instructions: [
      {
        step_number: 1,
        title_en: "Warm chicken & foul together in Deep Granite Pan + Lid",
        title_ar: "سخّن الفراخ والفول سوا في الطاسة الجرانيت بالغطاء",
        text_en:
          "Put prepped foul on one half of the Deep Granite Pan and sliced seared chicken breast on the other. Add 2 tbsp water, dust with smoked paprika and cumin, cover with Lid on Low Electric Hotplate for 4 min.",
        text_ar:
          "حط الفول المتحضر في نص الطاسة الجرانيت وشرايح الفراخ المشوية في النص التاني. زوّد معلقتين مية ورشة بابريكا مدخنة وكمون، واقفل الغطاء على نار هادية ٤ دقايق.",
        tool_used: "deep_nonstick_pan",
        heat_level: "COVERED_LOW",
        duration_sec: 240,
        inline_ingredients: [
          {
            ingredient_id: "ing_chicken_breast_baneh",
            name_en: "Seared Chicken Breast Base",
            name_ar: "صدور فراخ بانيه مشوية",
            grams: 160,
            household_en: "1 prepped breast",
            household_ar: "صدر فراخ متحضر",
          },
          {
            ingredient_id: "ing_foul_dry",
            name_en: "Simmered Foul Base",
            name_ar: "فول مدمس مطبوخ",
            grams: 85,
            household_en: "~1 cup cooked foul",
            household_ar: "حوالي كوب فول مدمس",
          },
        ],
        doneness_cue_en: "Both chicken and foul are piping hot and smoky-aromatic.",
        doneness_cue_ar: "الفول والفراخ سخنين وريحتهم مدخنة بالبابريكا والكمون.",
      },
      {
        step_number: 2,
        title_en: "Finish with chilled Quraish Tahini Sauce",
        title_ar: "زيّنها بصوص القريش بالطحينة الساقع",
        text_en:
          "Slide into your bowl and drizzle cold Whipped Quraish & Tahini Lemon Sauce from the Fridge across the top with a fresh squeeze of lemon.",
        text_ar:
          "اغرفهم في طبق غويط ووزّع فوقهم صوص الجبنة القريش بالطحينة الساقع من التلاجة وعصرة ليمون طازة.",
        tool_used: "fridge_freezer",
        heat_level: "NO_HEAT",
        duration_sec: 60,
        inline_ingredients: [
          {
            ingredient_id: "ing_quraish_tub",
            name_en: "Whipped Quraish Tahini Sauce",
            name_ar: "صوص القريش بالطحينة",
            grams: 70,
            household_en: "~4 tbsp sauce",
            household_ar: "حوالي ٤ معالق كبار صوص",
          },
        ],
        doneness_cue_en: "Glossy tahini-quraish ribbons sit cleanly on smoky chicken and foul.",
        doneness_cue_ar: "صوص الطحينة والقريش متوزع فوق الفراخ والفول السخنين.",
      },
    ],
  },

  meal_foul_tahini_protein_plate: {
    source_ref: "Egypt Nov-2026 Staples · Everyday High-Protein Foul",
    instructions: [
      {
        step_number: 1,
        title_en: "Heat Foul with cumin in Deep Granite Pan",
        title_ar: "سخّن الفول بالكمون في الطاسة الجرانيت",
        text_en:
          "Warm prepped foul in the Deep Granite Pan over Medium-Low Electric Hotplate heat for 3 min with 2 tbsp water, ½ tsp cumin, and lemon juice until creamy.",
        text_ar:
          "سخّن الفول المتحضر في الطاسة الجرانيت على الشعلة الكهربا الهادية ٣ دقايق مع معلقتين مية ونص معلقة كمون وعصير ليمون.",
        tool_used: "single_hotplate",
        heat_level: "LOW",
        duration_sec: 180,
        inline_ingredients: [
          {
            ingredient_id: "ing_foul_dry",
            name_en: "Simmered Foul Base",
            name_ar: "فول مدمس مطبوخ",
            grams: 85,
            household_en: "~1 cup cooked foul",
            household_ar: "حوالي كوب فول مدمس",
          },
        ],
        doneness_cue_en: "Creamy simmering foul with rich cumin aroma.",
        doneness_cue_ar: "فول سخن وكريمي وريحته بالكمون والليمون.",
      },
      {
        step_number: 2,
        title_en: "Swirl cold Whipped Quraish Tahini on top",
        title_ar: "حط فوقه كريمة القريش بالطحينة الساقعة",
        text_en:
          "Spread warm foul onto a shallow plate, make a well in the center, and spoon chilled Whipped Quraish & Tahini Lemon Sauce straight from the Fridge.",
        text_ar:
          "افرد الفول السخن في طبق، اعمل حفرة في النص وحط فيها كريمة القريش بالطحينة الساقعة من التلاجة.",
        tool_used: "fridge_freezer",
        heat_level: "NO_HEAT",
        duration_sec: 60,
        inline_ingredients: [
          {
            ingredient_id: "ing_quraish_tub",
            name_en: "Whipped Quraish Tahini Sauce",
            name_ar: "صوص القريش بالطحينة",
            grams: 70,
            household_en: "~4 tbsp sauce",
            household_ar: "حوالي ٤ معالق كبار صوص",
          },
        ],
        doneness_cue_en: "Cool white cream pools cleanly inside the steaming foul.",
        doneness_cue_ar: "كريمة القريش بالطحينة متجمعة في نص طبق الفول السخن.",
      },
    ],
  },

  meal_lentil_citrus_egg_lunch: {
    source_ref: "Egypt Nov-2026 Staples · 6-Min Lentil & Egg Lunch",
    instructions: [
      {
        step_number: 1,
        title_en: "Revive prepped lentils in Deep Granite Pan + Lid",
        title_ar: "سخّن العدس الأصفر بالبخار في الطاسة الجرانيت",
        text_en:
          "Add prepped yellow lentils and 2 tbsp water to the Deep Granite Pan, cover with the Lid, and warm on Low Electric Hotplate for 3 min until steamy and smooth.",
        text_ar:
          "حط العدس الأصفر المتحضر مع معلقتين مية في الطاسة الجرانيت، غطّيه وسخّنه على الشعلة الكهربا الهادية ٣ دقايق لحد ما ينعم ويسخن.",
        tool_used: "deep_nonstick_pan",
        heat_level: "COVERED_LOW",
        duration_sec: 180,
        inline_ingredients: [
          {
            ingredient_id: "ing_lentils_dry",
            name_en: "Simmered Yellow Lentils",
            name_ar: "عدس أصفر مطبوخ",
            grams: 65,
            household_en: "~1 cup cooked",
            household_ar: "حوالي كوب عدس مطبوخ",
          },
        ],
        doneness_cue_en: "Smooth golden lentils steaming lightly.",
        doneness_cue_ar: "عدس أصفر سخن وناعم.",
      },
      {
        step_number: 2,
        title_en: "Top with sliced Fridge eggs & Garlic Yogurt",
        title_ar: "رصّ البيض المسلوق وصوص الزبادي بالثوم",
        text_en:
          "Peel and halve your chilled Hard-Boiled Eggs over the hot lentils, add a generous spoonful of cold Garlic Cumin Greek Yogurt from the Fridge, and finish with lemon juice.",
        text_ar:
          "قشّر واقسم البيض المسلوق من التلاجة فوق العدس السخن، وزوّد صوص الزبادي بالثوم والكمون وعصرة ليمون.",
        tool_used: "fridge_freezer",
        heat_level: "NO_HEAT",
        duration_sec: 90,
        inline_ingredients: [
          {
            ingredient_id: "ing_eggs_carton",
            name_en: "Hard-Boiled Eggs",
            name_ar: "بيض مسلوق",
            grams: 150,
            household_en: "3 boiled eggs",
            household_ar: "٣ بيضات مسلوقة",
          },
          {
            ingredient_id: "ing_greek_yogurt",
            name_en: "Garlic Yogurt Sauce",
            name_ar: "صوص الزبادي بالثوم",
            grams: 85,
            household_en: "~½ cup sauce",
            household_ar: "نص كوب صوص زبادي",
          },
        ],
        doneness_cue_en: "Bright yellow yolks, steaming lentils, and cool garlicky yogurt.",
        doneness_cue_ar: "البيض والصوص الساقع متناسقين فوق العدس الدافي.",
      },
    ],
  },

  meal_tuna_quraish_crunch_lunch: {
    source_ref: "Kitchen OS Zero-Heat Rescue · 4-Min Crunchy Tuna",
    instructions: [
      {
        step_number: 1,
        title_en: "Drain tuna & toss with Whipped Quraish Tahini",
        title_ar: "صفّي التونة وقلّبها مع صوص القريش بالطحينة",
        text_en:
          "Drain the 140g shredded tuna well, then fold it in a bowl with cold Whipped Quraish & Tahini Lemon Sauce from the Fridge, a squeeze of lemon, and black pepper — zero stove needed.",
        text_ar:
          "صفّي علبة التونة ١٤٠ جم كويس جداً، وقلّبها في بولة مع صوص الجبنة القريش بالطحينة الساقع من التلاجة وعصرة ليمون وفلفل أسود — من غير نار.",
        tool_used: "fridge_freezer",
        heat_level: "NO_HEAT",
        duration_sec: 120,
        inline_ingredients: [
          {
            ingredient_id: "ing_tuna_shredded",
            name_en: "Shredded Canned Tuna",
            name_ar: "تونة مفتتة مصفاة",
            grams: 140,
            household_en: "1 drained can",
            household_ar: "علبة تونة ١٤٠ جم",
          },
          {
            ingredient_id: "ing_quraish_tub",
            name_en: "Whipped Quraish Tahini Sauce",
            name_ar: "صوص القريش بالطحينة",
            grams: 70,
            household_en: "~4 tbsp sauce",
            household_ar: "٤ معالق كبار صوص",
          },
        ],
        doneness_cue_en: "Creamy, cohesive tuna salad with zero excess liquid.",
        doneness_cue_ar: "سلطة تونة كريمي متماسكة ومفيهاش مية زايدة.",
      },
      {
        step_number: 2,
        title_en: "Pile onto Crispy Rice Cakes right before eating",
        title_ar: "وزّعها على الرايس كيك المقرمش قبل الأكل فوراً",
        text_en:
          "Spoon the creamy tuna mix over 2 Crispy Unsalted Rice Cakes right before serving so they stay loud and crunchy.",
        text_ar:
          "افرد خليط التونة الكريمي على ٢ رايس كيك مقرمش قبل الأكل مباشرة عشان يفضل مقرمش.",
        tool_used: "fridge_freezer",
        heat_level: "NO_HEAT",
        duration_sec: 60,
        inline_ingredients: [
          {
            ingredient_id: "ing_rice_cakes",
            name_en: "Crispy Rice Cakes",
            name_ar: "رايس كيك مقرمش",
            grams: 18,
            household_en: "2 rice cakes",
            household_ar: "٢ قطعة رايس كيك",
          },
        ],
        doneness_cue_en: "Crisp rice cakes topped high with chilled creamy tuna.",
        doneness_cue_ar: "رايس كيك مقرمش متغطي بسلطة تونة باردة.",
      },
    ],
  },

  meal_baneh_garlic_lentil_lunch: {
    source_ref: "Kitchen OS Stovetop Cookbook · Sumac Garlic Bowl",
    instructions: [
      {
        step_number: 1,
        title_en: "Covered pan-revive chicken & lentils",
        title_ar: "سخّن الفراخ والعدس بالبخار في الطاسة الجرانيت",
        text_en:
          "Arrange prepped yellow lentils and seared chicken breast side-by-side in the Deep Granite Pan with 2 tbsp water. Cover with the Lid on Low Electric Hotplate for 4 min.",
        text_ar:
          "رصّ العدس الأصفر والفراخ المشوية جنب بعض في الطاسة الجرانيت مع معلقتين مية. غطّي الطاسة على الشعلة الكهربا الهادية ٤ دقايق.",
        tool_used: "deep_nonstick_pan",
        heat_level: "COVERED_LOW",
        duration_sec: 240,
        inline_ingredients: [
          {
            ingredient_id: "ing_chicken_breast_baneh",
            name_en: "Seared Chicken Breast Base",
            name_ar: "صدور فراخ بانيه مشوية",
            grams: 160,
            household_en: "1 prepped breast",
            household_ar: "صدر فراخ متحضر",
          },
          {
            ingredient_id: "ing_lentils_dry",
            name_en: "Simmered Yellow Lentils",
            name_ar: "عدس أصفر مطبوخ",
            grams: 65,
            household_en: "~1 cup cooked",
            household_ar: "حوالي كوب عدس مطبوخ",
          },
        ],
        doneness_cue_en: "Chicken stays juicy and lentils steam smoothly.",
        doneness_cue_ar: "الفراخ طرية وسخنة والعدس سخن وناعم.",
      },
      {
        step_number: 2,
        title_en: "Top with cold Garlic Yogurt & sumac",
        title_ar: "زيّن بصوص الزبادي بالثوم ورشة سماق",
        text_en:
          "Plate warm, add chilled Garlic Cumin Greek Yogurt Sauce straight from the Fridge, and finish with a generous pinch of tangy sumac.",
        text_ar:
          "اغرف الطبق سخن، حط فوقه صوص الزبادي بالثوم الساقع من التلاجة ورشة سماق تدي مزازة حلوة.",
        tool_used: "fridge_freezer",
        heat_level: "NO_HEAT",
        duration_sec: 60,
        inline_ingredients: [
          {
            ingredient_id: "ing_greek_yogurt",
            name_en: "Garlic Yogurt Sauce",
            name_ar: "صوص الزبادي بالثوم",
            grams: 85,
            household_en: "~½ cup sauce",
            household_ar: "نص كوب صوص زبادي",
          },
        ],
        doneness_cue_en: "Ruby-red sumac over cool white yogurt and steaming lentils.",
        doneness_cue_ar: "السماق فوق الصوص الساقع والعدس والفراخ السخنة.",
      },
    ],
  },

  /* ===================== NO-BAKE PROTEIN DESSERTS ===================== */
  meal_quraish_espresso_tiramisu: {
    source_ref: "Kitchen OS No-Bake Dessert Lab · Quraish Tiramisu",
    instructions: [
      {
        step_number: 1,
        title_en: "Whip Quraish silky in Food Chopper, then aerate with Hand Mixer",
        title_ar: "نعّم القريش في الكبة واخفق الكريمة بمضرب البيض",
        text_en:
          "If making fresh, puree Quraish cheese in the Food Chopper for 60 sec until lump-free, then whip with Greek yogurt, vanilla, and sweetener using the Hand Mixer for 90 sec (or scoop straight from your prepped Fridge cream tub).",
        text_ar:
          "لو بتعملها طازة، اضرب القريش في الكبة ٦٠ ثانية لحد ما تنعم تماماً، وبعدين اخفقها مع الزبادي اليوناني والفانيليا بمضرب البيض ٩٠ ثانية (أو استخدم كريمة القريش المتحضرة في التلاجة مباشرة).",
        tool_used: "hand_mixer",
        heat_level: "NO_HEAT",
        duration_sec: 90,
        inline_ingredients: [
          {
            ingredient_id: "ing_quraish_tub",
            name_en: "Whipped Quraish & Yogurt Cream",
            name_ar: "كريمة القريش والزبادي المخفوقة",
            grams: 210,
            household_en: "~1 cup whipped cream",
            household_ar: "حوالي كوب كريمة مخفوقة",
          },
        ],
        doneness_cue_en: "Airy, mascarpone-like cream holds soft peaks on the mixer.",
        doneness_cue_ar: "كريمة منفوشة وناعمة زي المسكربوني من غير أي حبيبات.",
      },
      {
        step_number: 2,
        title_en: "Espresso-dip Rice Cakes & layer in a cup",
        title_ar: "غمّس الرايس كيك في القهوة واعمل طبقات في الكوباية",
        text_en:
          "Break 2 Crispy Rice Cakes into chunks, quickly dip (2 seconds each) in cooled black instant coffee/espresso, and alternate layers of coffee-dipped crunch and whipped protein cream in a dessert cup.",
        text_ar:
          "كسّر ٢ رايس كيك لقطع، وغمّس كل قطعة ثانيتين بس في قهوة سريعة الذوبان باردة، ورصّ طبقات متبادلة من الرايس كيك والكريمة المخفوقة في كوباية حلو.",
        tool_used: "electric_chopper",
        heat_level: "NO_HEAT",
        duration_sec: 90,
        inline_ingredients: [
          {
            ingredient_id: "ing_rice_cakes",
            name_en: "Crispy Rice Cakes",
            name_ar: "رايس كيك مقرمش",
            grams: 18,
            household_en: "2 rice cakes",
            household_ar: "٢ قطعة رايس كيك",
          },
        ],
        doneness_cue_en: "Distinct layered stripes visible through the cup walls.",
        doneness_cue_ar: "طبقات واضحة ومنظمة من البسكوت والكريمة في الكوباية.",
      },
      {
        step_number: 3,
        title_en: "Dust with unsweetened cocoa & Fridge chill",
        title_ar: "رش الكاكاو الخام وبرّدها في التلاجة",
        text_en:
          "Sift unsweetened cocoa powder generously over the top layer and chill in the Fridge for 15–20 min so the rice cakes turn tender like ladyfingers.",
        text_ar:
          "انخل الكاكاو الخام على الوش كله ودخّلها التلاجة ١٥ لـ ٢٠ دقيقة عشان الطبقات تتماسك والرايس كيك يطرى زي بسكوت التراميسو.",
        tool_used: "fridge_freezer",
        heat_level: "NO_HEAT",
        duration_sec: 900,
        inline_ingredients: [
          {
            ingredient_id: "ing_cocoa_powder",
            name_en: "Unsweetened Cocoa Powder",
            name_ar: "كاكاو خام غير محلى",
            grams: 5,
            household_en: "~1 tbsp dusted",
            household_ar: "حوالي معلقة كبيرة",
          },
        ],
        doneness_cue_en: "Velvety cocoa top and chilled, spoon-soft tiramisu layers.",
        doneness_cue_ar: "وش كاكاو مخملي وطبقات باردة طرية بالمعلقة.",
      },
    ],
  },

  meal_quraish_vanilla_oat_parfait: {
    source_ref: "Kitchen OS No-Bake Dessert Lab · Vanilla Cheesecake Parfait",
    instructions: [
      {
        step_number: 1,
        title_en: "Puree Quraish completely smooth in Food Chopper",
        title_ar: "اضرب الجبنة القريش في الكبة لحد ما تبقى حريري",
        text_en:
          "Blend Quraish cheese, vanilla extract, cinnamon, and sweetener in the Food Chopper for 60 seconds straight until zero curds remain.",
        text_ar:
          "اضرب الجبنة القريش مع فانيليا وقرفة وسكر دايت في الكبة ٦٠ ثانية متواصل لحد ما تبقى ناعمة خالص بدون حبيبات.",
        tool_used: "electric_chopper",
        heat_level: "NO_HEAT",
        duration_sec: 60,
        inline_ingredients: [
          {
            ingredient_id: "ing_quraish_tub",
            name_en: "Quraish Cheese",
            name_ar: "جبنة قريش",
            grams: 125,
            household_en: "½ tub (250g tub)",
            household_ar: "نص علبة قريش",
          },
        ],
        doneness_cue_en: "Silky cheesecake cream with zero graininess.",
        doneness_cue_ar: "قوام كريمي ناعم زي التشيزكيك.",
      },
      {
        step_number: 2,
        title_en: "Whip airy with Hand Mixer & layer with rolled oats",
        title_ar: "اخفق مع الزبادي بمضرب البيض ورصّ طبقات الشوفان",
        text_en:
          "Transfer to a bowl, add Greek yogurt, and whip with the Hand Mixer for 60 seconds until fluffy. Layer into a glass with rolled oats and a pinch of cinnamon, then chill 15 min in the Fridge.",
        text_ar:
          "ضيف الزبادي اليوناني واخفقهم بمضرب البيض ٦٠ ثانية لحد ما الكريمة تنفش. رصّها في كوباية طبقات مع الشوفان ورشة قرفة، وبرّدها ١٥ دقيقة في التلاجة.",
        tool_used: "hand_mixer",
        heat_level: "NO_HEAT",
        duration_sec: 60,
        inline_ingredients: [
          {
            ingredient_id: "ing_greek_yogurt",
            name_en: "Greek Yogurt",
            name_ar: "زبادي يوناني",
            grams: 85,
            household_en: "½ cup",
            household_ar: "نص علبة زبادي يوناني",
          },
          {
            ingredient_id: "ing_rolled_oats",
            name_en: "Rolled Oats",
            name_ar: "شوفان حبة كاملة",
            grams: 15,
            household_en: "~2 tbsp oats",
            household_ar: "حوالي معلقتين كبار شوفان",
          },
        ],
        doneness_cue_en: "Fluffy cold vanilla mousse layered with chewy cinnamon oats.",
        doneness_cue_ar: "موس فانيليا بارد ومنفوش مع طبقات شوفان بالقرفة.",
      },
    ],
  },

  /* ===================== ADDITIONAL BUNDLE MEALS ===================== */
  meal_bf_quraish_egg_rice_cakes: {
    source_ref: "Egypt Nov-2026 Starter Bundle · 4-Min Cold Breakfast",
    instructions: [
      {
        step_number: 1,
        title_en: "Spread Whipped Quraish Tahini over Rice Cakes",
        title_ar: "افرد كريمة القريش بالطحينة على الرايس كيك",
        text_en:
          "Lay 3 Crispy Rice Cakes on a plate and spread a thick layer of chilled Whipped Quraish Tahini Sauce (from your Fridge jar) over each one — zero heat required.",
        text_ar:
          "رصّ ٣ رايس كيك مقرمش في طبق وافرد عليهم طبقة حلوة من كريمة القريش بالطحينة الساقعة من التلاجة — بدون أي تسخين.",
        tool_used: "fridge_freezer",
        heat_level: "NO_HEAT",
        duration_sec: 90,
        inline_ingredients: [
          {
            ingredient_id: "ing_rice_cakes",
            name_en: "Puffed Rice Cakes",
            name_ar: "رايس كيك مقرمش",
            grams: 27,
            household_en: "3 rice cakes",
            household_ar: "٣ قطع رايس كيك",
          },
          {
            ingredient_id: "ing_quraish_tub",
            name_en: "Whipped Quraish Tahini Sauce",
            name_ar: "كريمة القريش بالطحينة",
            grams: 81,
            household_en: "~4 tbsp",
            household_ar: "٤ معالق كبار",
          },
        ],
        doneness_cue_en: "Every rice cake coated edge-to-edge with velvety cream.",
        doneness_cue_ar: "كل قطعة رايس كيك متغطية بكريمة القريش الناعمة.",
      },
      {
        step_number: 2,
        title_en: "Top with sliced boiled eggs & fresh tomato",
        title_ar: "رصّ شرايح البيض المسلوق والطماطم الطازة",
        text_en:
          "Slice prepped Hard-Boiled Eggs and fresh Roma tomato on top, then finish with dried dill, salt, and black pepper.",
        text_ar:
          "قطّع البيض المسلوق المتحضر والطماطم شرايح فوقهم، ورش رشة شبت وملح وفلفل أسود.",
        tool_used: "fridge_freezer",
        heat_level: "NO_HEAT",
        duration_sec: 90,
        inline_ingredients: [
          {
            ingredient_id: "ing_eggs_carton",
            name_en: "Hard-Boiled Eggs",
            name_ar: "بيض مسلوق",
            grams: 100,
            household_en: "2 boiled eggs",
            household_ar: "٢ بيضة مسلوقة",
          },
          {
            ingredient_id: "ing_tomato_fresh",
            name_en: "Fresh Roma Tomatoes",
            name_ar: "طماطم طازجة",
            grams: 80,
            household_en: "1 small tomato",
            household_ar: "طماطماية صغيرة",
          },
        ],
        doneness_cue_en: "Open-face crisp protein tartines ready in 4 minutes.",
        doneness_cue_ar: "فطار مقرمش غني بالبروتين جاهز في ٤ دقايق.",
      },
    ],
  },

  meal_bf_quraish_foul_cumin_plate: {
    source_ref: "Egypt Nov-2026 Starter Bundle · Classic Morning Foul",
    instructions: [
      {
        step_number: 1,
        title_en: "Warm prepped Foul on Electric Hotplate",
        title_ar: "سخّن الفول بالكمون على الشعلة الكهربا",
        text_en:
          "Warm prepped tomato foul in the Deep Granite Pan over Low Electric Hotplate heat for 3 min with 2 tbsp water, ½ tsp cumin, and lemon juice.",
        text_ar:
          "سخّن الفول بالطماطم المتحضر في الطاسة الجرانيت على الشعلة الكهربا الهادية ٣ دقايق مع معلقتين مية وكمون وليمون.",
        tool_used: "single_hotplate",
        heat_level: "LOW",
        duration_sec: 180,
        inline_ingredients: [
          {
            ingredient_id: "ing_foul_dry",
            name_en: "Simmered Foul Base",
            name_ar: "فول مدمس مطبوخ",
            grams: 85,
            household_en: "~1 cup cooked",
            household_ar: "كوب فول مدمس",
          },
        ],
        doneness_cue_en: "Foul bubbles gently and releases warm cumin aroma.",
        doneness_cue_ar: "الفول دافي وكريمي وريحته بالكمون والليمون.",
      },
      {
        step_number: 2,
        title_en: "Plate alongside cool Quraish & Rice Cakes",
        title_ar: "قدّمه مع الجبنة القريش الساقعة والرايس كيك",
        text_en:
          "Spoon warm foul onto half your plate, crumble cold Loose Quraish Cheese on the other half (drizzled with cumin), and serve with 2 Crispy Rice Cakes.",
        text_ar:
          "اغرف الفول السخن في نص الطبق، والجبنة القريش السايبة الساقعة في النص التاني برشة كمون، ومعاهم ٢ رايس كيك مقرمش.",
        tool_used: "fridge_freezer",
        heat_level: "NO_HEAT",
        duration_sec: 60,
        inline_ingredients: [
          {
            ingredient_id: "ing_quraish_loose",
            name_en: "Loose Quraish Cheese",
            name_ar: "جبنة قريش سايبة",
            grams: 90,
            household_en: "~½ cup crumbled",
            household_ar: "نص كوب جبنة قريش",
          },
          {
            ingredient_id: "ing_rice_cakes",
            name_en: "Puffed Rice Cakes",
            name_ar: "رايس كيك مقرمش",
            grams: 18,
            household_en: "2 rice cakes",
            household_ar: "٢ قطعة رايس كيك",
          },
        ],
        doneness_cue_en: "Warm cumin foul balanced by cool salty-fresh Quraish.",
        doneness_cue_ar: "توازن ممتاز بين الفول الدافي والجبنة القريش الباردة.",
      },
    ],
  },

  meal_bf_skillet_oat_egg_flatcake: {
    source_ref: "Kitchen OS Stovetop Guide · Covered-Pan Oat Flatcake (No Microwave)",
    instructions: [
      {
        step_number: 1,
        title_en: "Blend oat-egg batter smooth in Food Chopper or Hand Mixer",
        title_ar: "اضرب خليط الشوفان والبيض في الكبة أو بمضرب البيض",
        text_en:
          "Combine eggs, rolled oats, skim milk, cinnamon, and vanilla in the Food Chopper (or whip with the Hand Mixer) for 30 seconds until a smooth pancake batter forms.",
        text_ar:
          "حط البيض والشوفان واللبن خالي الدسم والقرفة والفانيليا في الكبة (أو بمضرب البيض) ٣٠ ثانية لحد ما يبقى خليط بانكيك متجانس.",
        tool_used: "electric_chopper",
        heat_level: "NO_HEAT",
        duration_sec: 45,
        inline_ingredients: [
          {
            ingredient_id: "ing_eggs_carton",
            name_en: "Eggs",
            name_ar: "بيض",
            grams: 100,
            household_en: "2 large eggs",
            household_ar: "٢ بيضة",
          },
          {
            ingredient_id: "ing_rolled_oats",
            name_en: "Rolled Oats",
            name_ar: "شوفان كامل",
            grams: 35,
            household_en: "~⅓ cup oats",
            household_ar: "تلت كوب شوفان",
          },
          {
            ingredient_id: "ing_skim_milk",
            name_en: "Skim Milk",
            name_ar: "لبن خالي الدسم",
            grams: 60,
            household_en: "¼ cup milk",
            household_ar: "ربع كوب لبن",
          },
        ],
        doneness_cue_en: "Pourable batter with oats evenly suspended.",
        doneness_cue_ar: "خليط بانكيك سائل ناعم ومتجانس.",
      },
      {
        step_number: 2,
        title_en: "Cook covered in Deep Granite Pan + Lid (Microwave replacement)",
        title_ar: "سوّيه في الطاسة الجرانيت بالغطاء (بديل الميكروويف)",
        text_en:
          "Lightly mist the Deep Granite Pan on Medium-Low Electric Hotplate heat. Pour the batter in, clamp the Lid on for 2 min until tiny bubbles set on top, flip once, and cover 2 more min.",
        text_ar:
          "امسح الطاسة الجرانيت بمسحة زيت خفيفة على الشعلة الكهربا الهادية، صب الخليط وغطّي الطاسة دقيقتين لحد ما الفقاقيع تثبت، اقلبه وغطّيه دقيقتين كمان.",
        tool_used: "deep_nonstick_pan",
        heat_level: "COVERED_LOW",
        duration_sec: 240,
        doneness_cue_en: "Puffed golden-brown flatcake springs back when pressed lightly.",
        doneness_cue_ar: "بانكيك منفوش ولونه دهبي وبيرتد لما تضغط عليه خفيف.",
      },
      {
        step_number: 3,
        title_en: "Top warm flatcake with cold Greek Yogurt",
        title_ar: "قدّمه سخن مع زبادي يوناني ساقع",
        text_en:
          "Slide onto a plate and dollop cold Greek Yogurt straight from the Fridge on top with an extra pinch of cinnamon.",
        text_ar:
          "نزّله في الطبق وحط فوقه الزبادي اليوناني الساقع من التلاجة ورشة قرفة.",
        tool_used: "fridge_freezer",
        heat_level: "NO_HEAT",
        duration_sec: 45,
        inline_ingredients: [
          {
            ingredient_id: "ing_greek_yogurt",
            name_en: "Greek Yogurt",
            name_ar: "زبادي يوناني",
            grams: 85,
            household_en: "½ cup",
            household_ar: "نص علبة زبادي يوناني",
          },
        ],
        doneness_cue_en: "Warm cinnamon pancake melting slightly under cool yogurt.",
        doneness_cue_ar: "بانكيك سخن بالقرفة مع زبادي يوناني ساقع.",
      },
    ],
  },

  meal_dn_citrus_garlic_baneh_skillet: {
    source_ref: "Egypt Nov-2026 Starter Bundle · Citrus Skillet Dinner",
    instructions: [
      {
        step_number: 1,
        title_en: "Pan-revive Citrus Baneh & Golden Lentils",
        title_ar: "سخّن بانية الليمون والعدس الأصفر في الطاسة الجرانيت",
        text_en:
          "Place prepped Citrus Garlic Chicken Baneh and yellow lentils side-by-side in the Deep Granite Pan with 2 tbsp water. Cover with the Lid on Low Electric Hotplate for 4 min.",
        text_ar:
          "حط صدور البانية بالليمون والثوم مع العدس الأصفر المتحضر في الطاسة الجرانيت مع معلقتين مية، غطّي الطاسة وسخّن على نار هادية ٤ دقايق.",
        tool_used: "deep_nonstick_pan",
        heat_level: "COVERED_LOW",
        duration_sec: 240,
        inline_ingredients: [
          {
            ingredient_id: "ing_chicken_breast_baneh",
            name_en: "Citrus Garlic Chicken Baneh",
            name_ar: "صدور بانية بالليمون والثوم",
            grams: 155,
            household_en: "1 prepped cutlet",
            household_ar: "صدر فراخ متحضر",
          },
          {
            ingredient_id: "ing_lentils_dry",
            name_en: "Simmered Golden Lentils",
            name_ar: "عدس أصفر مطبوخ",
            grams: 65,
            household_en: "~1 cup cooked",
            household_ar: "كوب عدس مطبوخ",
          },
        ],
        doneness_cue_en: "Glossy citrus glaze warms around tender chicken.",
        doneness_cue_ar: "الفراخ سخنة وطرية وصوص الليمون والثوم لامع.",
      },
      {
        step_number: 2,
        title_en: "Serve with cold Garlic Yogurt & Rice Cakes",
        title_ar: "قدّمها مع صوص الزبادي الساقع والرايس كيك",
        text_en:
          "Plate over the warm lentils, spoon cold Spiced Garlic Yogurt Sauce from the Fridge on top, and serve with 2 Crispy Rice Cakes.",
        text_ar:
          "اغرف العدس وفوقه الفراخ، وزّع صوص الزبادي بالثوم الساقع من التلاجة ومعاهم ٢ رايس كيك مقرمش.",
        tool_used: "fridge_freezer",
        heat_level: "NO_HEAT",
        duration_sec: 60,
        inline_ingredients: [
          {
            ingredient_id: "ing_rice_cakes",
            name_en: "Puffed Rice Cakes",
            name_ar: "رايس كيك مقرمش",
            grams: 18,
            household_en: "2 rice cakes",
            household_ar: "٢ رايس كيك",
          },
        ],
        doneness_cue_en: "Bright lemon-garlic aroma with cool yogurt and crunch.",
        doneness_cue_ar: "نكهة ليمون وثوم مع صوص بارد وقرمشة.",
      },
    ],
  },

  meal_dn_spicy_baneh_rice_cakes: {
    source_ref: "Egypt Nov-2026 Starter Bundle · 5-Min Shredded Crunch",
    instructions: [
      {
        step_number: 1,
        title_en: "Quick-pulse Chicken Baneh in Food Chopper",
        title_ar: "فتّت صدور الفراخ بضربتين في الكبة",
        text_en:
          "Pulse your prepped Chicken Baneh in the Food Chopper 3 short times (5 sec total) with ½ tsp chili flakes or harissa so it shreds cleanly without turning into paste.",
        text_ar:
          "اضرب صدور الفراخ المتحضرة ٣ ضربات سريعة في الكبة (٥ ثواني بالكتير) مع نص معلقة شطة أو هريسة عشان تتفتت ناعم من غير ما تتعجن.",
        tool_used: "electric_chopper",
        heat_level: "NO_HEAT",
        duration_sec: 45,
        inline_ingredients: [
          {
            ingredient_id: "ing_chicken_breast_baneh",
            name_en: "Seared Chicken Baneh",
            name_ar: "صدور بانية مشوية",
            grams: 160,
            household_en: "1 prepped breast",
            household_ar: "صدر فراخ متحضر",
          },
        ],
        doneness_cue_en: "Evenly shredded spicy chicken strands.",
        doneness_cue_ar: "فراخ مفتتة بالتساوي ومتبلة بالشطة.",
      },
      {
        step_number: 2,
        title_en: "Stack on Rice Cakes with Garlic Yogurt & Tomato",
        title_ar: "رصّها على الرايس كيك مع صوص الزبادي والطماطم",
        text_en:
          "Spread chilled Spiced Garlic Yogurt from the Fridge over 4 Crispy Rice Cakes, pile on the spicy shredded chicken, and top with diced Roma tomato.",
        text_ar:
          "افرد صوص الزبادي بالثوم الساقع على ٤ قطع رايس كيك، حط فوقهم الفراخ الحارة المفتتة ومكعبات طماطم طازة.",
        tool_used: "fridge_freezer",
        heat_level: "NO_HEAT",
        duration_sec: 90,
        inline_ingredients: [
          {
            ingredient_id: "ing_rice_cakes",
            name_en: "Puffed Rice Cakes",
            name_ar: "رايس كيك مقرمش",
            grams: 36,
            household_en: "4 rice cakes",
            household_ar: "٤ قطع رايس كيك",
          },
          {
            ingredient_id: "ing_tomato_fresh",
            name_en: "Fresh Roma Tomatoes",
            name_ar: "طماطم طازجة",
            grams: 80,
            household_en: "1 small tomato",
            household_ar: "طماطماية صغيرة",
          },
        ],
        doneness_cue_en: "Crunchy, spicy-cool loaded bites ready with zero burner.",
        doneness_cue_ar: "مقرمشات محملة فراخ حارة وصوص زبادي بارد من غير نار.",
      },
    ],
  },

  meal_quraish_cocoa_protein_mousse: {
    source_ref: "Kitchen OS No-Bake Dessert Lab · Dark Cocoa Silk Mousse",
    instructions: [
      {
        step_number: 1,
        title_en: "Puree Quraish & milk silky in Food Chopper",
        title_ar: "نعّم القريش واللبن في الكبة",
        text_en:
          "Add Quraish cheese, skim milk, unsweetened cocoa powder, vanilla, and sweetener into the Food Chopper. Blend 60 seconds straight until completely dark, glossy, and curd-free.",
        text_ar:
          "حط الجبنة القريش واللبن خالي الدسم والكاكاو الخام والفانيليا وسكر دايت في الكبة، واضربهم ٦٠ ثانية متواصل لحد ما يبقى صوص شوكولاتة ناعم تماماً.",
        tool_used: "electric_chopper",
        heat_level: "NO_HEAT",
        duration_sec: 60,
        inline_ingredients: [
          {
            ingredient_id: "ing_quraish_tub",
            name_en: "Quraish Cheese",
            name_ar: "جبنة قريش",
            grams: 135,
            household_en: "~½ tub",
            household_ar: "نص علبة قريش",
          },
          {
            ingredient_id: "ing_skim_milk",
            name_en: "Skim Milk",
            name_ar: "لبن خالي الدسم",
            grams: 40,
            household_en: "~3 tbsp",
            household_ar: "٣ معالق كبار",
          },
          {
            ingredient_id: "ing_cocoa_powder",
            name_en: "Unsweetened Cocoa Powder",
            name_ar: "كاكاو خام",
            grams: 8,
            household_en: "~1.5 tbsp",
            household_ar: "معلقة ونص كاكاو",
          },
        ],
        doneness_cue_en: "Deep chocolate satin cream with zero white Quraish specks.",
        doneness_cue_ar: "كريمة شوكولاتة غامقة وناعمة من غير أي نقط بيضا.",
      },
      {
        step_number: 2,
        title_en: "Whip airy with Hand Mixer & chill 15 min in Fridge",
        title_ar: "اخفق بمضرب البيض وبرّده ١٥ دقيقة في التلاجة",
        text_en:
          "Scrape into a cold bowl, add Greek yogurt, and whip with the Hand Mixer on High for 90 seconds until doubled in airiness. Spoon into a cup and chill 15 min in the Fridge.",
        text_ar:
          "انقلها لبولة باردة مع الزبادي اليوناني واخفقهم بمضرب البيض على أعلى سرعة ٩٠ ثانية لحد ما ينفش زي الموس. صبّه في كوباية وبرّده ١٥ دقيقة في التلاجة.",
        tool_used: "hand_mixer",
        heat_level: "NO_HEAT",
        duration_sec: 90,
        inline_ingredients: [
          {
            ingredient_id: "ing_greek_yogurt",
            name_en: "Greek Yogurt",
            name_ar: "زبادي يوناني",
            grams: 60,
            household_en: "~⅓ cup",
            household_ar: "تلت علبة زبادي يوناني",
          },
        ],
        doneness_cue_en: "Spoon stands upright slightly in chilled dark cocoa mousse.",
        doneness_cue_ar: "موس شوكولاتة بارد متماسك ومنفوش.",
      },
    ],
  },
};

// Map bundle meal aliases that share exact recipes with seed meals so EVERY single bundle ID resolves cleanly.
export const BUNDLE_RECIPE_INSTRUCTION_ALIASES: Readonly<Record<string, string>> = {
  meal_dn_baneh_adas_warm_bowl: "meal_baneh_adas_warm_bowl",
  meal_dn_eggs_quraish_no_chop_plate: "meal_eggs_quraish_tahini_plate",
  meal_dn_foul_egg_shakshuka_pan: "meal_foul_egg_shakshuka_pan",
  meal_dn_tuna_foul_tahini_plate: "meal_tuna_foul_protein_salad",
  meal_dn_tuna_lentil_herb_bowl: "meal_tuna_lentil_dukkah_bowl",
  meal_ln_baneh_lentil_yogurt_lunch: "meal_baneh_garlic_lentil_lunch",
  meal_ln_foul_tahini_egg_bowl: "meal_foul_egg_shakshuka_pan",
  meal_ln_lentil_yogurt_egg_plate: "meal_lentil_citrus_egg_lunch",
  meal_ln_tuna_foul_citrus_lunch: "meal_tuna_foul_protein_salad",
  meal_ln_tuna_rice_cakes_open: "meal_tuna_quraish_crunch_lunch",
  meal_quraish_cinnamon_oat_parfait: "meal_quraish_vanilla_oat_parfait",
};

/**
 * Looks up structured EN + Egyptian AR instructions for any starter recipe/component ID.
 */
export function getStarterInstructions(id: string): RecipeInstructionEntry | undefined {
  const direct = STARTER_RECIPE_INSTRUCTIONS[id];
  if (direct) return direct;
  const alias = BUNDLE_RECIPE_INSTRUCTION_ALIASES[id];
  return alias ? STARTER_RECIPE_INSTRUCTIONS[alias] : undefined;
}
