import type { IconName } from "../components/Icon.js";

export type GuideLocale = "en" | "ar";
export type CulinaryPillar = "heat" | "pantry" | "protein" | "treat";

export interface BilingualText {
  readonly en: string;
  readonly ar: string;
}

export interface BrochurePinItem {
  readonly number: number;
  readonly label: BilingualText;
}

export interface BeforeAfterPair {
  readonly id: string;
  readonly before: BilingualText;
  readonly after: BilingualText;
}

export interface WeekFlowStep {
  readonly number: string;
  readonly duration: BilingualText;
  readonly title: BilingualText;
  readonly body: BilingualText;
}

export interface BrochureBentoModule {
  readonly id: "gear" | "budget" | "waves" | "treat";
  readonly pillar: CulinaryPillar;
  readonly title: BilingualText;
  readonly body: BilingualText;
  readonly pins: readonly BrochurePinItem[];
}

export interface BrochureScenarioCard {
  readonly id: string;
  readonly pillar: CulinaryPillar;
  readonly icon: IconName;
  readonly title: BilingualText;
  readonly subtitle: BilingualText;
  readonly proof: BilingualText;
}

export interface ComparisonRow {
  readonly feature: BilingualText;
  readonly kitchenOs: BilingualText;
  readonly genericApps: BilingualText;
}

export interface QuickStartStepDef {
  readonly id: "ready" | "gear" | "plan" | "eat";
  readonly endowed: boolean;
  readonly minutes: number;
  readonly title: BilingualText;
  readonly outcome: BilingualText;
  readonly targetView?: "gear" | "planner" | "today";
  readonly ctaLabel?: BilingualText;
}

export interface PlaybookItem {
  readonly id: string;
  readonly anchor: string;
  readonly dayTag: BilingualText;
  readonly pillar: CulinaryPillar;
  readonly title: BilingualText;
  readonly summary: BilingualText;
  readonly steps: readonly BilingualText[];
  readonly sandboxId?: "gear_filter" | "budget_crossoff" | "protein_rescue";
  readonly chefNotes: readonly BilingualText[];
  readonly edgeCases: readonly {
    readonly title: BilingualText;
    readonly body: BilingualText;
  }[];
}

export interface MentalModelItem {
  readonly id: "capability_gating" | "anti_boredom" | "local_first";
  readonly pillar: CulinaryPillar;
  readonly title: BilingualText;
  readonly summary: BilingualText;
  readonly keyRule: BilingualText;
}

export interface ControlMapPin {
  readonly pin: string;
  readonly area: "top" | "hero" | "rail" | "bottom";
  readonly title: BilingualText;
  readonly detail: BilingualText;
  readonly targetView: "today" | "planner" | "codex" | "gear" | "batch";
}

export interface GlossaryEntry {
  readonly id: string;
  readonly icon: IconName;
  readonly rtlPolicy: "never" | "mirror";
  readonly label: BilingualText;
  readonly meaning: BilingualText;
  readonly group: "hardware" | "status";
}

export interface FaqEntry {
  readonly id: string;
  readonly category: "gear" | "planning" | "privacy" | "cooking";
  readonly question: BilingualText;
  readonly answer: BilingualText;
}

export function pickText(text: BilingualText, locale: GuideLocale): string {
  return locale === "ar" ? text.ar : text.en;
}

export const BROCHURE_CONTENT = {
  brandKicker: {
    en: "Kitchen OS · Module 01: Food System",
    ar: "Kitchen OS · نظام المطبخ العملي",
  },
  heroHeadline: {
    en: "Daily high protein on your budget—zero boredom, zero waste.",
    ar: "بروتينك اليومي بسعر اقتصادي—من غير زهق ولا هدر.",
  },
  heroSubhead: {
    en: "Plan your whole week around the appliances you actually own, with local prices, two short prep waves, and zero cloud lock-in.",
    ar: "خطّط أسبوعك كله بوصفات اقتصادية تناسب الأدوات اللي عندك فعلاً في المطبخ. يعمل بدون إنترنت بالكامل، بدون اشتراك.",
  },
  heroCtaPrimary: {
    en: "Build My First Week",
    ar: "ابدأ جدولي دلوقتي",
  },
  heroCtaPdf: {
    en: "Print / Save Commercial PDF",
    ar: "طباعة / حفظ كتيّب PDF",
  },
  heroTrustLine: {
    en: "Free · Works 100% Offline · No Sign-Up",
    ar: "مجاني · يعمل بدون إنترنت · بدون تسجيل",
  },
  heroCardPins: [
    {
      number: 1,
      label: {
        en: "Only your real kitchen gear",
        ar: "بأدوات مطبخك بس",
      },
    },
    {
      number: 2,
      label: {
        en: "Ready in 6 minutes from fridge bases",
        ar: "تجهيز في 6 دقايق",
      },
    },
    {
      number: 3,
      label: {
        en: "Real macros and EGP cost per plate",
        ar: "بروتين وتكلفة واضحة من غير هدر",
      },
    },
  ] as readonly BrochurePinItem[],
  problemHeading: {
    en: "The 7 PM Dinner Loop",
    ar: "دوامة الساعة 7 بالليل",
  },
  beforeColumnTitle: {
    en: "The Usual Dinner Loop",
    ar: "العادي (قبل Kitchen OS)",
  },
  afterColumnTitle: {
    en: "With Kitchen OS",
    ar: "مع نظام Kitchen OS",
  },
  beforeAfterPairs: [
    {
      id: "delivery",
      before: {
        en: "Stare at the fridge after work, lose energy, and order pricey delivery.",
        ar: "تفتح التلاجة محتار تاكل إيه فتطلب دليفري غالي.",
      },
      after: {
        en: "Plate a 40g+ protein dinner in under 8 minutes from prepped bases.",
        ar: "تجهّز وجبتك في أقل من 10 دقايق من التلاجة.",
      },
    },
    {
      id: "boredom",
      before: {
        en: "Burn out on identical plain boiled chicken containers by day three.",
        ar: "تزهق من علبة الفراخ المسلوقة من تالت يوم.",
      },
      after: {
        en: "Rotate sauces and textures daily without starting a new cooking session.",
        ar: "تغيّر النكهة والصوص كل يوم من غير طبيخ تاني.",
      },
    },
    {
      id: "waste",
      before: {
        en: "Buy specialty ingredients for one recipe and throw half away on Friday.",
        ar: "تشتري خضار للوصفة وترمي نصّه آخر الأسبوع.",
      },
      after: {
        en: "Shop one consolidated list sized to standard packs so your budget holds.",
        ar: "تشتري بس اللي هتستخدمه وتوفّر من ميزانيتك.",
      },
    },
  ] as readonly BeforeAfterPair[],
  weekFlowHeading: {
    en: "How a Real Week Works in 3 Minutes",
    ar: "جدول أسبوعك كله في 3 دقايق",
  },
  weekFlowSteps: [
    {
      number: "01",
      duration: { en: "1 min", ar: "دقيقة" },
      title: { en: "Pick Your Real Kitchen Gear", ar: "اختار أدوات مطبخك" },
      body: {
        en: "Toggle the appliances and pan type you own. Uncookable oven or microwave dishes disappear automatically.",
        ar: "علّم على اللي عندك فعلاً عشان تختفي أي وصفة محتاجة أداة مش عندك.",
      },
    },
    {
      number: "02",
      duration: { en: "1 min", ar: "دقيقة" },
      title: { en: "Schedule Two Short Prep Waves", ar: "ظبّط جدولك بموجتين في الأسبوع" },
      body: {
        en: "Prep twice a week (Wave A + Wave B) while swapping sauces and textures daily to stop food fatigue.",
        ar: "تحضير مسبق مرتين بس، ونكهات بتتغيّر كل يوم عشان متزهقش.",
      },
    },
    {
      number: "03",
      duration: { en: "1 min", ar: "دقيقة" },
      title: { en: "One Grocery List & Calm Cooking", ar: "قائمة مشتريات واحدة وطبخ هادي" },
      body: {
        en: "Cross off staples already at home, edit neighborhood prices, and cook hands-free with screen wake-lock.",
        ar: "مقادير مجمّعة من غير هدر، ووضع طبخ خطوة بخطوة.",
      },
    },
  ] as readonly WeekFlowStep[],
  countertopHeading: {
    en: "Inside the Countertop",
    ar: "جوه مطبخ Kitchen OS",
  },
  countertopSubhead: {
    en: "Four practical tools working together—live on web, crisp on paper.",
    ar: "أربع أدوات عملية بتشتغل مع بعض—تفاعلية على الويب، وواضحة في الطباعة.",
  },
  bentoModules: [
    {
      id: "gear",
      pillar: "heat",
      title: { en: "Kitchen Gear Filter", ar: "فلتر أدوات مطبخك" },
      body: {
        en: "Never see an oven recipe when you own a hotplate and deep pan. Adding a new appliance unlocks more dishes.",
        ar: "مش هتشوف وصفة فرن لو مطبخك شعلة وطاسة بس. وكل أداة جديدة بتجيبها بتفتحلك وصفات أكتر.",
      },
      pins: [
        { number: 1, label: { en: "Only your real kitchen gear", ar: "بأدوات مطبخك بس" } },
        { number: 2, label: { en: "Covered-pan stovetop workaround", ar: "بديل الطاسة المغطاة" } },
      ],
    },
    {
      id: "budget",
      pillar: "pantry",
      title: { en: "Budget High-Protein Staples", ar: "بروتين عالي على قد الميزانية" },
      body: {
        en: "Balances Quraish cheese, Foul, yellow lentils, eggs, tuna, and chicken breast with local editable EGP prices.",
        ar: "يوازن بين الجبنة القريش والفول والعدس والبيض والفراخ عشان توصل لهدفك من غير ما تصرف نص مرتبك.",
      },
      pins: [
        { number: 1, label: { en: "Cross off home staples", ar: "شطب اللي عندك في البيت" } },
        { number: 2, label: { en: "Zero leftover waste", ar: "من غير هدر" } },
      ],
    },
    {
      id: "waves",
      pillar: "protein",
      title: { en: "Prep Twice, Fresh Flavor Daily", ar: "تحضير واحد، طعم جديد كل يوم" },
      body: {
        en: "Cook neutral bases twice a week, then switch sauces or tap Low Energy for a 5-minute no-chop swap.",
        ar: "جهّز الأساس مرتين بس في الأسبوع، وبدّل الصوص والقوام كل يوم عشان الأكل يفضل يفتح النفس.",
      },
      pins: [
        { number: 1, label: { en: "One-tap meal swap", ar: "تبديل بضغطة واحدة" } },
        { number: 2, label: { en: "5-min low-energy rescue", ar: "تجهيز في 5 دقايق" } },
      ],
    },
    {
      id: "treat",
      pillar: "treat",
      title: { en: "Guilt-Free Daily Sweet Treat", ar: "مكافأة الحلو اليومية من غير تأنيب" },
      body: {
        en: "No-bake Quraish Espresso Tiramisu (31g protein) is planned inside your daily target—unlocked at 80% protein.",
        ar: "تيراميسو وحلويات باردة عالية البروتين محسوبة جوّه هدفك اليومي—مش وجبة «فري» تبوّظ نظامك.",
      },
      pins: [
        { number: 1, label: { en: "Counted inside daily protein", ar: "محسوب في البروتين" } },
        { number: 2, label: { en: "No oven · chopper + mixer", ar: "بدون فرن · كبة ومضرب" } },
      ],
    },
  ] as readonly BrochureBentoModule[],
  scenariosHeading: {
    en: "Built for Real Kitchens, Not Studio Sets",
    ar: "مبني لمطابخ حقيقية، مش استوديو تصوير",
  },
  scenarios: [
    {
      id: "no-oven",
      pillar: "heat",
      icon: "hotplate",
      title: { en: "No-Oven Kitchen", ar: "مطبخ من غير فرن" },
      subtitle: {
        en: "Single electric hotplate + deep pan with lid",
        ar: "شعلة كهربا + طاسة غويطة بغطاء",
      },
      proof: {
        en: "Covered-pan steaming replaces oven baking and microwave reheating without drying out chicken.",
        ar: "التسوية على البخار بالغطا بديل عملي للفرن والميكروويف من غير ما الفراخ تنشف.",
      },
    },
    {
      id: "budget-protein",
      pillar: "pantry",
      icon: "sparkles",
      title: { en: "High Protein on a Real Budget", ar: "بروتين عالي بميزانية اقتصادية" },
      subtitle: {
        en: "Quraish, Foul, lentils, eggs, tuna & chicken",
        ar: "قريش، فول، عدس، بيض، تونة، فراخ",
      },
      proof: {
        en: "Hits 120g daily protein within a 1000 EGP/week default cap using Egypt Nov-2026 staple packs.",
        ar: "يوصل لهدف 120 جم بروتين يومياً داخل ميزانية 1000 ج.م أسبوعياً بالأسعار المحلية.",
      },
    },
    {
      id: "low-energy",
      pillar: "protein",
      icon: "battery-low",
      title: { en: "Exhausted Tonight? 5-Min Meal", ar: "تعبان النهاردة؟ وجبة 5 دقايق" },
      subtitle: {
        en: "Instant no-chop swap + prep pushed +24h",
        ar: "تبديل فوري من غير تقطيع وتأجيل التحضير",
      },
      proof: {
        en: "Swaps dinner to a 4–5 min rice-cake tuna or boiled-egg plate and shifts batch work calmly.",
        ar: "يبدّل العشا لطبق تونة ورايس كيك أو بيض في 5 دقايق ويأجّل التحضير من غير أي تأنيب.",
      },
    },
    {
      id: "offline-shop",
      pillar: "treat",
      icon: "calendar-days",
      title: { en: "Offline Supermarket Run", ar: "نزولة السوبر ماركت أوفلاين" },
      subtitle: {
        en: "Aisle-grouped list with editable local prices",
        ar: "قائمة مجمّعة بالأقسام وبالأسعار المحلية",
      },
      proof: {
        en: "Works with zero signal inside the aisle; tap to cross off items already in your fridge.",
        ar: "شغّال بدون شبكة جوّه السوبر ماركت، وتقدر تشطب اللي عندك وتعدّل الأسعار فوراً.",
      },
    },
  ] as readonly BrochureScenarioCard[],
  comparisonHeading: {
    en: "Honest Side-by-Side Comparison",
    ar: "مقارنة صريحة ومباشرة",
  },
  comparisonHeaders: {
    feature: { en: "Capability", ar: "الميزة" },
    kitchenOs: { en: "Kitchen OS", ar: "Kitchen OS" },
    genericApps: { en: "Typical Diet & Recipe Apps", ar: "تطبيقات الدايت والوصفات المعتادة" },
  },
  comparisonRows: [
    {
      feature: { en: "Equipment & Pan Reality", ar: "مراعاة أدوات المطبخ" },
      kitchenOs: {
        en: "Filters by exact appliances + pan depth/lid with stovetop workarounds",
        ar: "يفلتر حسب أدواتك ومقاس الطاسة مع بدائل عملية على الشعلة",
      },
      genericApps: {
        en: "Assumes full oven, blender, and multi-burner stove",
        ar: "تفترض وجود فرن كامل ومطبخ مجهّز بالكامل",
      },
    },
    {
      feature: { en: "Daily Protein Tracking", ar: "متابعة البروتين اليومي" },
      kitchenOs: {
        en: "One-tap Ate This check-off; macros calculated from your plan",
        ar: "ضغطة واحدة «أكلت الوجبة» وحساب تلقائي من خطتك",
      },
      genericApps: {
        en: "Tedious manual barcode scanning and daily gram weighing",
        ar: "تسجيل يدوي مرهق لكل جرام ومسح باركود يومياً",
      },
    },
    {
      feature: { en: "Offline & Privacy", ar: "العمل بدون إنترنت والخصوصية" },
      kitchenOs: {
        en: "100% local browser storage + JSON export, zero account needed",
        ar: "بياناتك محلية بالكامل على جهازك مع تصدير JSON، بدون حساب",
      },
      genericApps: {
        en: "Mandatory account login, cloud tracking, and monthly paywalls",
        ar: "حساب إجباري واشتراك شهري وبيانات على سيرفرات خارجية",
      },
    },
    {
      feature: { en: "Daily Dessert & Adherence", ar: "الحلو اليومي والاستمرارية" },
      kitchenOs: {
        en: "No-bake high-protein desserts built in + forgiving weekly freeze",
        ar: "تحلية يومية عالية البروتين جوّه الهدف + تجميد سلسلة مرن",
      },
      genericApps: {
        en: "Strict bans, guilt-driven scores, and broken-streak penalties",
        ar: "حرمان كامل وتقييمات قاسية وتصفير فوري للسلسلة",
      },
    },
    {
      feature: { en: "Local Budget & Waste", ar: "الميزانية المحلية والهدر" },
      kitchenOs: {
        en: "Egypt staple prices (editable EGP/USD/EUR) & pack-size waste math",
        ar: "أسعار محلية قابلة للتعديل وحساب العبوات لتقليل الهدر",
      },
      genericApps: {
        en: "Imported ingredients with no local cost or leftover estimate",
        ar: "مكونات مستوردة بدون حساب التكلفة المحلية أو الفائض",
      },
    },
  ] as readonly ComparisonRow[],
  closingHeadline: {
    en: "High-protein meals you enjoy—built for your real countertop.",
    ar: "أكل بروتين وطعمه حلو—على مزاجك وبأدوات مطبخك.",
  },
  closingSubhead: {
    en: "All data stays privately on your device with instant JSON backup anytime.",
    ar: "جميع بياناتك محفوظة محلياً على جهازك، مع إمكانية التصدير بملف JSON في أي وقت.",
  },
  closingCta: {
    en: "Set Up My First Week",
    ar: "جهّز أسبوعي الأول",
  },
  gearStripTitle: {
    en: "Printable Countertop Check — Tick the gear in your kitchen:",
    ar: "قائمة مطبخك للطباعة — علّم على الأدوات الموجودة عندك:",
  },
};

export const GUIDE_CONTENT = {
  pageTitle: {
    en: "Kitchen OS Field Manual",
    ar: "دليل التشغيل العملي — Kitchen OS",
  },
  pageSubtitle: {
    en: "Start in 3 minutes, test interactive sandboxes safely, and look up any control or icon offline.",
    ar: "ابدأ في 3 دقايق، جرّب الأدوات بأمان من غير تعديل خطتك، وراجع أي زر أو أيقونة أوفلاين.",
  },
  searchTriggerLabel: {
    en: "Search manual, icons, FAQ…",
    ar: "ابحث في الدليل، الأيقونات، الأسئلة…",
  },
  openBrochureLabel: {
    en: "Commercial Brochure",
    ar: "الكتيّب التعريفي",
  },
  backToAppLabel: {
    en: "Back to Kitchen",
    ar: "رجوع للمطبخ",
  },
  printQuickCardLabel: {
    en: "Print Quick Card",
    ar: "طباعة بطاقة سريعة",
  },
  tocHeading: {
    en: "On This Page",
    ar: "محتويات الدليل",
  },
  zones: [
    {
      id: "zone-quickstart",
      number: "01",
      tag: { en: "Tutorial", ar: "ابدأ سريعاً" },
      title: { en: "3-Minute Quick-Start", ar: "بداية سريعة في 3 دقايق" },
    },
    {
      id: "zone-playbooks",
      number: "02",
      tag: { en: "How-To", ar: "سيناريوهات عملية" },
      title: { en: "First-Week Playbooks", ar: "دليل الأسبوع الأول خطوة بخطوة" },
    },
    {
      id: "zone-mental-models",
      number: "03",
      tag: { en: "Explanation", ar: "كيف يعمل النظام" },
      title: { en: "How Kitchen OS Thinks", ar: "كيف يفكر Kitchen OS" },
    },
    {
      id: "zone-reference",
      number: "04",
      tag: { en: "Reference", ar: "المرجع الكامل" },
      title: { en: "Control Map, Icons & FAQ", ar: "خريطة الأزرار، الأيقونات والأسئلة" },
    },
  ] as const,
  quickStartReassurance: {
    en: "Chef Note: Feel free to toggle any appliance or try sandboxes below—nothing breaks, and you can adjust your plan anytime in seconds.",
    ar: "معلومة عالماشي: متخافش تفعّل وتقفل أي أداة في مطبخك وتجرّب—مفيش حاجة هتبوظ، وتقدر ترجع في ثانية وتغيّر خطتك وقت ما تحب.",
  },
  quickStartSteps: [
    {
      id: "ready",
      endowed: true,
      minutes: 0,
      title: {
        en: "Offline workspace & Egypt staple catalog ready",
        ar: "مساحة العمل أوفلاين وقائمة الأسعار المحلية جاهزة",
      },
      outcome: {
        en: "Your browser already stores 21 recipes, 10 prep bases, and 18 local staples with zero sign-up.",
        ar: "متصفحك حفظ بالفعل 21 وجبة و10 أساسيات تحضير مسبق و18 مكوّن محلي بدون تسجيل.",
      },
    },
    {
      id: "gear",
      endowed: false,
      minutes: 1,
      title: {
        en: "Confirm your real appliances & skillet depth",
        ar: "أكّد أدوات مطبخك ومقاس الطاسة",
      },
      outcome: {
        en: "Lock out oven or microwave recipes you cannot cook and activate covered-skillet tips.",
        ar: "أخفِ وصفات الفرن والميكروويف تلقائياً وفعّل بدائل الطاسة المغطاة.",
      },
      targetView: "gear",
      ctaLabel: { en: "Open My Kitchen Gear", ar: "افتح معدات المطبخ" },
    },
    {
      id: "plan",
      endowed: false,
      minutes: 1,
      title: {
        en: "Lock favorites & cross off home staples",
        ar: "ثبّت وجباتك المفضلة وشطب اللي في البيت",
      },
      outcome: {
        en: "Shuffle Wave A & Wave B meals, then mark pantry staples you already own to drop checkout spend.",
        ar: "بدّل وجبات الموجة أ و ب، وشطب المكونات الموجودة عندك لتقليل فاتورة السوبر ماركت.",
      },
      targetView: "planner",
      ctaLabel: { en: "Open Plan & Shop", ar: "افتح الخطة والمشتريات" },
    },
    {
      id: "eat",
      endowed: false,
      minutes: 1,
      title: {
        en: "Check off your first meal & fill the protein bar",
        ar: "سجّل أول وجبة وشوف شريط البروتين بيتملّي",
      },
      outcome: {
        en: "One tap on Ate This advances your daily protein goal toward the 80% sweet-treat unlock.",
        ar: "ضغطة واحدة على «أكلت الوجبة» تحرك هدف البروتين اليومي نحو فتح مكافأة الحلو عند 80%.",
      },
      targetView: "today",
      ctaLabel: { en: "Open Today", ar: "افتح لوحة اليوم" },
    },
  ] as readonly QuickStartStepDef[],
  playbooks: [
    {
      id: "pb-gear",
      anchor: "playbook-gear",
      dayTag: { en: "Day 0 · Setup", ar: "اليوم 0 · التجهيز" },
      pillar: "heat",
      title: {
        en: "Match Your Exact Appliances & Pan Geometry",
        ar: "اضبط أدواتك الحقيقية ونوع الطاسة",
      },
      summary: {
        en: "Tell Kitchen OS what heats, chops, and chills food on your counter so every scheduled meal is genuinely cookable.",
        ar: "عرّف النظام بأدواتك الفعلية عشان كل وجبة في الجدول تكون قابلة للتنفيذ في مطبخك من غير مفاجآت.",
      },
      steps: [
        {
          en: "Open My Kitchen Gear and toggle each tile you own (starter set: Single Hotplate, Skillet & Pan, Food Chopper, Hand Mixer, Fridge).",
          ar: "افتح «معدات المطبخ» وفعّل الأدوات الموجودة عندك فعلاً (الأساسي: شعلة كهربا، طاسة، كبة، مضرب بيض، تلاجة).",
        },
        {
          en: "Expand Pan Specifications under Skillet & Pan to pick Deep with Lid, Deep Open, or Flat / Tawa plus diameter (20–30 cm).",
          ar: "افتح «مواصفات الطاسة» عشان تحدد هي غويطة بغطاء ولا بدون غطاء ولا مسطّحة ومقاسها.",
        },
        {
          en: "Tap any dashed blueprint tile (Air Fryer, Kettle, Oven) to preview how many new recipes it unlocks before buying anything.",
          ar: "اضغط على أي أداة مخططة (إير فراير، كاتل، فرن) عشان تشوف كام وصفة جديدة هتتفتح قبل ما تشتريها.",
        },
      ],
      sandboxId: "gear_filter",
      chefNotes: [
        {
          en: "Chef Tip: Your lid is a stovetop oven. For thick chicken breast on a single hotplate, sear 3 min per side then cover on low heat for 4 min so it stays tender.",
          ar: "تركة الشيف: الغطا هو فرن الطاسة! لو الوصفة محتاجة تسوية هادية، غطّي الطاسة الجرانيت على أقل درجة في الشعلة وهتطلع مستوية ومش ناشفة.",
        },
      ],
      edgeCases: [
        {
          title: {
            en: "What if I only have a flat crepe or tawa pan?",
            ar: "إيه اللي بيحصل لو عندي طاسة مسطّحة بس بدون غطاء؟",
          },
          body: {
            en: "Select Flat / Tawa in Pan Specifications. Deep-simmer and covered-skillet recipes lock automatically while quick seared and cold high-protein plates stay playable.",
            ar: "اختار «مسطّحة» من مواصفات الطاسة؛ هيتقفل التسبيك العميق والطهي المغطى تلقائياً وتفضل وصفات الشوي السريع والوجبات الباردة متاحة.",
          },
        },
        {
          title: {
            en: "Can I plan future gear without breaking today's menu?",
            ar: "أقدر أجرّب أداة قبل ما أشتريها من غير ما أبوظ جدولي؟",
          },
          body: {
            en: "Yes. Clicking a dashed upgrade tile opens the Upgrade Preview inspector and lets you pin it to your Wishlist without adding it to your active plan.",
            ar: "أيوة، الضغط على الأداة المخططة يفتح معاينة «+1» وتقدر تحفظها في قائمة الرغبات من غير تعديل جدولك الحالي.",
          },
        },
      ],
    },
    {
      id: "pb-prep",
      anchor: "playbook-prep",
      dayTag: { en: "Prep Day · Shop & Wave A", ar: "يوم التحضير · المشتريات والموجة أ" },
      pillar: "pantry",
      title: {
        en: "Shop Offline & Prep Wave A on One Hotplate",
        ar: "تسوّق أوفلاين وجهّز أساسيات التلاجة على شعلة واحدة",
      },
      summary: {
        en: "Turn your 7-day plan into one aisle-grouped list, cut checkout cost by crossing off home staples, then cook hands-free.",
        ar: "حوّل خطة الأسبوع لقائمة مشتريات واحدة، شطب اللي موجود في بيتك، وبعدين ادخل وضع الطبخ المريح.",
      },
      steps: [
        {
          en: "In Plan & Shop, lock any meal you love, hit Shuffle Unlocked to refresh the rest, and tap Swap Meal to compare EGP deltas.",
          ar: "في «الخطة والمشتريات»، ثبّت الوجبات اللي بتحبها، واستخدم التبديل لمقارنة فرق السعر قبل الحفظ.",
        },
        {
          en: "Scroll to the Grocery List, cross off staples already in your kitchen, and edit any neighborhood EGP/kg price inline.",
          ar: "انزل لقائمة المشتريات، شطب المكونات اللي عندك في البيت، وعدّل أي سعر محلي عشان المجموع يطلع مظبوط.",
        },
        {
          en: "Tap Start Cooking to enter Wake-Locked Cook Mode: scale ingredients (1×/2×/4×), chop cold sauces while your hotplate simmers, and run floating timers.",
          ar: "دوس «ابدأ الطبخ» لوضع التحضير المسبق: الشاشة هتفضل منوّرة، وتقدر تشغّل مؤقتات الشعلة وتعمل الصوص البارد أثناء السلق.",
        },
      ],
      sandboxId: "budget_crossoff",
      chefNotes: [
        {
          en: "Chef Tip (Reheating without a microwave): Never dry out prepped chicken in an empty pan—add 2 tablespoons of water, cover on low heat for 2 minutes, and steam restores tenderness.",
          ar: "تركة الشيف: بلاش تسخّن الفراخ ناشفة—رشّ معلقتين مية في الطاسة وغطيها دقيقتين على نار هادية، البخار هيرجّعها طرية كأنها لسه مطبوخة.",
        },
      ],
      edgeCases: [
        {
          title: {
            en: "Why two prep waves (Wave A & Wave B) instead of one Sunday marathon?",
            ar: "ليه التحضير المسبق على موجتين (أ و ب) مش يوم واحد في الأسبوع؟",
          },
          body: {
            en: "Fresh cooked chicken and whipped Quraish taste best within 3–4 fridge days. Splitting into Day 1 (Wave A) and Day 4 (Wave B) keeps food crisp without freezing everything.",
            ar: "الفراخ المطهية والجبنة القريش المخفوقة بتفضل طازجة 3 لـ 4 أيام في التلاجة؛ تقسيمهم على موجتين يحافظ على الطعم من غير تجميد كل حاجة.",
          },
        },
      ],
    },
    {
      id: "pb-weeknight",
      anchor: "playbook-weeknight",
      dayTag: { en: "Weeknights · Eat & Rescue", ar: "أيام الأسبوع · الأكل والإنقاذ السريع" },
      pillar: "treat",
      title: {
        en: "Hit Daily Protein, Rescue Low-Energy Nights & Unlock Dessert",
        ar: "اوصل لهدف البروتين، أنقذ الأيام التقيلة وافتح مكافأة الحلو",
      },
      summary: {
        en: "Track protein with a single tap, use the guilt-free 5-minute escape hatch when drained, and enjoy your planned high-protein dessert.",
        ar: "تابع بروتينك بضغطة واحدة، بدّل العشا في الأيام المجهدة بوجبة 5 دقايق، واستمتع بتحلية عالية البروتين محسوبة في نظامك.",
      },
      steps: [
        {
          en: "On Today, tap Ate This on your plated meal—your 4-segment Protein Trough fills immediately with zero manual macro typing.",
          ar: "في «اليوم»، دوس «أكلت الوجبة دي»—شريط البروتين بيتملّي فوراً من غير كتابة أرقام يدوية.",
        },
        {
          en: "Cross 80% of your daily protein target to flip open your planned No-Bake Quraish Espresso Tiramisu (31g protein).",
          ar: "أول ما تعدّي 80% من هدف البروتين اليومي، كارت تحلية البروتين اليومية (تيراميسو القريش 31 جم بروتين) بيتفتح فوراً.",
        },
        {
          en: "Exhausted? Tap Low Energy? 5-Min Meals to swap dinner to a zero-chop plate and shift batch work +24h with fridge safety reminders.",
          ar: "يومك كان زحمة؟ دوس «تعبان النهاردة؟» لتبديل العشا بوجبة 5 دقايق وتأجيل التحضير 24 ساعة بهدوء.",
        },
      ],
      sandboxId: "protein_rescue",
      chefNotes: [
        {
          en: "Creamy Quraish Secret: Blend Quraish cheese with 2 tablespoons of milk in the Food Chopper for 45 seconds until silky, then whip with the Hand Mixer—lighter than mascarpone.",
          ar: "سرّ القريش الكريمي: اضرب الجبنة القريش مع معلقتين لبن في الكبة 45 ثانية لحد ما تنعم خالص، وبعدين كمل بمضرب البيض—هتطلع أخف من الماسكاربوني.",
        },
        {
          en: "Heavy Day? Totally fine: Tap Low Energy Today to swap dinner to a 5-minute no-chop plate and push prep to tomorrow without guilt.",
          ar: "يومك كان تقيل؟ عادي جداً: دوس «تعبان النهاردة» عشان تبدّل العشا بوجبة 5 دقايق من غير تقطيع، وهيتأجل التحضير ليوم تاني من غير أي تأنيب.",
        },
      ],
      edgeCases: [
        {
          title: {
            en: "Do I need 7 different breakfasts every week?",
            ar: "هل لازم أغيّر الفطار 7 مرات كل أسبوع؟",
          },
          body: {
            en: "Save your kitchen energy for dinner—anchor 2 breakfasts you enjoy and let lunch/dinner sauce rotations carry variety.",
            ar: "وفّر مجهودك للعشا: مش لازم 7 فطار مختلفين كل أسبوع—ثبّت فطارين بتحبهم، وسيب التنويع وتغيير النكهات للغدا والعشا.",
          },
        },
        {
          title: {
            en: "What if I miss a week or prefer zero counters?",
            ar: "إيه اللي بيحصل لو فوتّ أسبوع أو مش بحب العدّادات؟",
          },
          body: {
            en: "Your forgiving weekly rhythm includes 1 free monthly Streak Freeze, and you can toggle Zen Mode in Settings to hide badges anytime.",
            ar: "يومك كان زحمة؟ تجميد السلسلة شغّال ومافيش مشكلة، وتقدر تفعّل «وضع الهدوء» من الإعدادات لإخفاء الشارات والعدّادات.",
          },
        },
      ],
    },
    {
      id: "pb-custom",
      anchor: "playbook-custom",
      dayTag: { en: "Weekend · Personalize", ar: "آخر الأسبوع · كتاب طبخك" },
      pillar: "protein",
      title: {
        en: "Add Custom Recipes, Snap Photos & Export JSON Backups",
        ar: "أضف وصفاتك، صوّر أطباقك واحتفظ بنسخة احتياطية",
      },
      summary: {
        en: "Expand the offline recipe library with your own home dishes, unlock blueprint cards with real photos, and keep portable backups.",
        ar: "وسّع مكتبة الوصفات بأطباقك المفضلة، حوّل الكروت التخطيطية لصور أطباقك الحقيقية، وصدّر بياناتك في أي وقت.",
      },
      steps: [
        {
          en: "Open Recipes and tap + Add Recipe to enter a custom dish, paste a YouTube bookmark, or import a RecipeBundle JSON.",
          ar: "افتح «الوصفات» ودوس «+ إضافة وصفة» لإدخال طبقك أو حفظ رابط وصفة أو استيراد ملف JSON.",
        },
        {
          en: "Tap any blueprint card and use Cook & Snap to save a compressed 4:3 WebP photo privately in browser IndexedDB.",
          ar: "افتح أي وصفة عليها رسمة تخطيطية وصوّر طبقك بعد الطبخ لتحويلها لصورة محفوظة على جهازك.",
        },
        {
          en: "Open Settings → Export JSON anytime to copy a complete backup of your profile, plans, history, and recipes.",
          ar: "من «الإعدادات» اختر «تصدير JSON» في أي وقت للاحتفاظ بنسخة كاملة من ملفك وخططك ووصفاتك.",
        },
      ],
      chefNotes: [
        {
          en: "Cook & Snap Blueprint: Any recipe showing a drafting-line vessel is undiscovered—once you cook it, snap one quick photo to turn it into your personal cookbook card.",
          ar: "صوّر طبقك وافتح الكارت: أي وصفة عليها رسمة تخطيطية لسه «مكتشفتهاش»—أول ما تطبخها خُد لها صورة سريعة وهتتحوّل لكتاب طبخك الشخصي.",
        },
      ],
      edgeCases: [
        {
          title: {
            en: "What are Mastery Seals I, II, and III on recipe cards?",
            ar: "إيه معنى الأختام الرومانية I و II و III على كروت الوصفات؟",
          },
          body: {
            en: "Completing a dish builds mastery from Level I (full guided steps) to Level III (condensed Pro Card ticket for fast glance cooking).",
            ar: "كل ما تطبخ الوصفة بتتدرّج من المستوى I (شرح تفصيلي) للمستوى III (كارت مختصر سريع للطبخ بخبرة).",
          },
        },
      ],
    },
  ] as readonly PlaybookItem[],
  mentalModels: [
    {
      id: "capability_gating",
      pillar: "heat",
      title: { en: "Hardware Capability Gating", ar: "فلترة القدرات الحقيقية للمطبخ" },
      summary: {
        en: "Every appliance and pan geometry emits capabilities (SEAR_SAUTE, DEEP_PAN, COVERED_SKILLET). Recipes compare required capabilities against your kitchen: Native Unlocked, Stovetop Workaround, or Locked.",
        ar: "كل جهاز ونوع طاسة يحدد قدرات مطبخك الفعلية (تشويح، تسبيك عميق، طهي مغطى). كل وصفة تتصنّف تلقائياً: جاهزة، بطريقة بديلة على الطاسة، أو مقفولة.",
      },
      keyRule: {
        en: "Zero oven or microwave dishes ever enter your plan without a verified stovetop workaround.",
        ar: "مستحيل تدخل وصفة فرن أو ميكروويف في جدولك بدون بديل عملي ومجرب على الطاسة.",
      },
    },
    {
      id: "anti_boredom",
      pillar: "protein",
      title: { en: "14-Day Anti-Boredom & Two-Wave Prep", ar: "منع الملل لمدة 14 يوم وموجتا التحضير" },
      summary: {
        en: "The scheduler scores recent meal history with exponential decay across protein source, flavor profile, and texture class—paired with Wave A (Days 1–3) and Wave B (Days 4–7) freshness windows.",
        ar: "المجدول يحسب تنوع البروتين والنكهة والقوام عبر آخر 14 يوم عشان متكررش نفس الطعم، مع تقسيم التحضير لموجتين للحفاظ على الطعام طازجاً.",
      },
      keyRule: {
        en: "Neutral protein bases prep fast; bright sauces (Garlic Yogurt, Quraish Tahini) change the dish daily.",
        ar: "الأساس السادة يتجهز مرة واحدة، والصوصات المختلفة (زبادي بالثوم، قريش بالطحينة) تغيّر الطعم يومياً.",
      },
    },
    {
      id: "local_first",
      pillar: "pantry",
      title: { en: "Offline Local Storage & JSON Portability", ar: "تخزين محلي كامل ونسخ احتياطي JSON" },
      summary: {
        en: "An offline Service Worker caches all code, fonts, and 42 dish photos while IndexedDB stores your plans, history, and captured WebP photos solely inside your browser.",
        ar: "جميع بياناتك محفوظة محلياً على جهازك داخل IndexedDB مع تشغيل كامل بدون إنترنت، وإمكانية التصدير والاستعادة بملف JSON في أي وقت.",
      },
      keyRule: {
        en: "No server account, no subscription wall, and instant JSON/Markdown export from Settings.",
        ar: "بدون حساب سحابي، بدون اشتراك، وتصدير فوري لملف JSON أو Markdown من الإعدادات.",
      },
    },
  ] as readonly MentalModelItem[],
  controlMapHeading: {
    en: "Workspace Control Map (01–10)",
    ar: "خريطة عناصر التحكم في التطبيق (01–10)",
  },
  controlMapPins: [
    {
      pin: "01",
      area: "top",
      title: { en: "Primary Section Tabs", ar: "الأقسام الرئيسية" },
      detail: {
        en: "Switch between Today, Plan & Shop, Recipes, and My Kitchen Gear (moves to the thumb bar on mobile).",
        ar: "التنقل بين اليوم، الخطة والمشتريات، الوصفات، ومعدات المطبخ (تظهر في الشريط السفلي على الموبايل).",
      },
      targetView: "today",
    },
    {
      pin: "02",
      area: "top",
      title: { en: "Field Manual Trigger (?)", ar: "زر دليل التشغيل (؟)" },
      detail: {
        en: "Opens this offline Field Manual anytime without resetting your current weekly plan.",
        ar: "يفتح دليل التشغيل هذا في أي وقت بدون التأثير على خطتك الحالية.",
      },
      targetView: "today",
    },
    {
      pin: "03",
      area: "top",
      title: { en: "Settings, Theme, Audio & Language", ar: "الإعدادات، المظهر، الصوت واللغة" },
      detail: {
        en: "Edit daily protein/budget targets, switch Daylight/Evening Dark mode, mute kitchen chimes, or toggle EN/AR.",
        ar: "تعديل أهداف البروتين والميزانية، التبديل بين وضع النهار والمساء، كتم الأصوات، وتغيير اللغة.",
      },
      targetView: "today",
    },
    {
      pin: "04",
      area: "hero",
      title: { en: "Plated Next Meal Card", ar: "كارت الوجبة الجاية" },
      detail: {
        en: "Tap the 4:3 photo or title to open full step-by-step instructions, macros, and Cook & Snap photo capture.",
        ar: "اضغط على الصورة أو العنوان لفتح خطوات الوصفة الكاملة، الماكروز، أو تصوير طبقك.",
      },
      targetView: "today",
    },
    {
      pin: "05",
      area: "hero",
      title: { en: "Ate This / Swap / Start Cooking", ar: "أكلت الوجبة / تبديل / ابدأ الطبخ" },
      detail: {
        en: "Log your meal in one tap, compare budget-ranked swaps, or launch Wake-Locked Cook Mode.",
        ar: "سجّل وجبتك بضغطة واحدة، قارن بدائل الوجبة حسب السعر، أو افتح وضع الطبخ.",
      },
      targetView: "today",
    },
    {
      pin: "06",
      area: "hero",
      title: { en: "Low Energy? 5-Min Meals", ar: "زر تعبان النهاردة؟ وجبات 5 دقايق" },
      detail: {
        en: "Guilt-free escape hatch that swaps dinner to a no-chop 5-minute plate and shifts prep work +24h.",
        ar: "مخرج إنقاذ سريع يبدّل العشا بوجبة 5 دقايق بدون تقطيع ويؤجل التحضير 24 ساعة.",
      },
      targetView: "today",
    },
    {
      pin: "07",
      area: "rail",
      title: { en: "4-Segment Daily Protein Trough", ar: "شريط هدف البروتين اليومي" },
      detail: {
        en: "Fills automatically as you check off meals; crossing the 80% notch unlocks your planned sweet treat.",
        ar: "يمتلئ تلقائياً مع تسجيل وجباتك؛ وتجاوز علامة 80% يفتح كارت مكافأة الحلو اليومية.",
      },
      targetView: "today",
    },
    {
      pin: "08",
      area: "rail",
      title: { en: "Daily Sweet Treat Reward Card", ar: "كارت مكافأة الحلو اليومية" },
      detail: {
        en: "Planned no-bake high-protein dessert (such as Quraish Espresso Tiramisu) counted inside your daily macros.",
        ar: "تحلية باردة عالية البروتين (مثل تيراميسو القريش) محسوبة مسبقاً ضمن هدفك اليومي.",
      },
      targetView: "today",
    },
    {
      pin: "09",
      area: "bottom",
      title: { en: "Plan & Shop Grocery Cross-Off", ar: "قائمة المشتريات والشطب المسبق" },
      detail: {
        en: "Aisle-grouped shopping list with tap-to-cross home staples and editable EGP/kg neighborhood prices.",
        ar: "قائمة مشتريات مقسّمة بالأقسام مع شطب الموجود في البيت وتعديل أسعار السوق المحلي.",
      },
      targetView: "planner",
    },
    {
      pin: "10",
      area: "bottom",
      title: { en: "Gear Pegboard & Pan Specs", ar: "لوحة المعدات ومواصفات الطاسة" },
      detail: {
        en: "Toggle owned appliances, set pan depth/material/size, and inspect +1 upgrade unlocks before buying.",
        ar: "تفعيل الأدوات المتاحة، ضبط عمق ومقاس الطاسة، ومعاينة الوصفات التي تفتحها أي أداة جديدة.",
      },
      targetView: "gear",
    },
  ] as readonly ControlMapPin[],
  glossaryEntries: [
    {
      id: "hotplate",
      icon: "hotplate",
      rtlPolicy: "never",
      group: "hardware",
      label: { en: "Single Electric Hotplate", ar: "شعلة كهربا واحدة" },
      meaning: {
        en: "1 heat lane · enables searing, sautéing, and simmering.",
        ar: "شعلة تسخين واحدة · تتيح التشويح والسلق والتسبيك.",
      },
    },
    {
      id: "granite_pan",
      icon: "granite_pan",
      rtlPolicy: "never",
      group: "hardware",
      label: { en: "Skillet & Pan", ar: "طاسة طهي" },
      meaning: {
        en: "Customizable depth (Deep with Lid / Open / Flat) for stovetop workarounds.",
        ar: "قابلة للتخصيص (غويطة بغطاء / مفتوحة / مسطّحة) لتحديد بدائل الفرن.",
      },
    },
    {
      id: "chopper",
      icon: "chopper",
      rtlPolicy: "never",
      group: "hardware",
      label: { en: "Food Chopper", ar: "كبة كهربائية" },
      meaning: {
        en: "Chops herbs and blends smooth Quraish sauces while the hotplate cooks.",
        ar: "فرم سريع وتنعيم صوصات وكريمة الجبنة القريش بالتوازي مع الشعلة.",
      },
    },
    {
      id: "hand_mixer",
      icon: "hand_mixer",
      rtlPolicy: "never",
      group: "hardware",
      label: { en: "Hand Mixer", ar: "مضرب بيض" },
      meaning: {
        en: "Whips airy no-bake high-protein desserts like Quraish Espresso Tiramisu.",
        ar: "خفق الحلويات الباردة عالية البروتين مثل تيراميسو الجبنة القريش.",
      },
    },
    {
      id: "fridge",
      icon: "fridge",
      rtlPolicy: "never",
      group: "hardware",
      label: { en: "Fridge & Freezer", ar: "تلاجة وفريزر" },
      meaning: {
        en: "Stores Wave A / Wave B prepped bases safely for 3–5 days or frozen.",
        ar: "حفظ أساسيات التحضير المسبق لمدة 3 إلى 5 أيام أو تجميد الفائض.",
      },
    },
    {
      id: "air_fryer",
      icon: "air_fryer",
      rtlPolicy: "never",
      group: "hardware",
      label: { en: "Air Fryer / Kettle / Oven / Microwave", ar: "إير فراير / كاتل / فرن / ميكروويف" },
      meaning: {
        en: "Optional +1 upgrade tiles; click to inspect newly unlocked dishes before purchasing.",
        ar: "أدوات ترقية اختيارية؛ اضغط عليها لمعاينة الوصفات الجديدة التي تفتحها.",
      },
    },
    {
      id: "no_bake_cup",
      icon: "no_bake_cup",
      rtlPolicy: "never",
      group: "status",
      label: { en: "Daily Sweet Treat Cup", ar: "كارت مكافأة الحلو اليومية" },
      meaning: {
        en: "No-bake dessert unlocked once you hit 80% of your daily protein target.",
        ar: "تحلية باردة عالية البروتين تُفتح عند الوصول إلى 80% من هدف البروتين اليومي.",
      },
    },
    {
      id: "battery-low",
      icon: "battery-low",
      rtlPolicy: "never",
      group: "status",
      label: { en: "Low Energy Escape Hatch", ar: "تبديل الأيام المجهدة (5 دقايق)" },
      meaning: {
        en: "Switches dinner to a <=5-min no-chop meal and shifts prep forward +24h.",
        ar: "يبدّل العشا لوجبة 5 دقايق بدون تقطيع ويؤجل التحضير 24 ساعة.",
      },
    },
    {
      id: "camera",
      icon: "camera",
      rtlPolicy: "never",
      group: "status",
      label: { en: "Cook & Snap Blueprint Unlock", ar: "صوّر طبقك وافتح الكارت" },
      meaning: {
        en: "Replaces a drafting-grid blueprint with your own local compressed WebP dish photo.",
        ar: "يستبدل الرسم التخطيطي بصورة طبقك الحقيقي محفوظة محلياً بصيغة WebP.",
      },
    },
    {
      id: "lock",
      icon: "lock",
      rtlPolicy: "never",
      group: "status",
      label: { en: "Slot Lock / Locked Recipe", ar: "تثبيت الوجبة / وصفة مقفولة" },
      meaning: {
        en: "In Planner, protects a favorite meal during Shuffle. In Codex, marks missing gear.",
        ar: "في الخطة يثبّت وجبتك أثناء التبديل، وفي الوصفات يشير إلى أداة مطبخ غير متوفرة.",
      },
    },
  ] as readonly GlossaryEntry[],
  faqs: [
    {
      id: "faq-offline",
      category: "privacy",
      question: {
        en: "Does Kitchen OS work without internet or an account?",
        ar: "هل يعمل Kitchen OS بدون إنترنت أو إنشاء حساب؟",
      },
      answer: {
        en: "Yes. After the first load, all recipes, 42 dish photos, and your weekly plans run 100% offline in your browser with zero login required.",
        ar: "نعم. بعد التحميل الأول تعمل جميع الوصفات و42 صورة طبق وخطتك الأسبوعية بدون إنترنت بالكامل وبدون تسجيل حساب.",
      },
    },
    {
      id: "faq-no-oven",
      category: "gear",
      question: {
        en: "I only have a single hotplate and one pan—will recipes fail?",
        ar: "لدي شعلة كهربا واحدة وطاسة فقط—هل ستظهر لي وصفات فرن؟",
      },
      answer: {
        en: "No. Keep only your owned appliances active in My Kitchen Gear; oven and microwave recipes stay locked unless a verified covered-pan workaround exists.",
        ar: "لا. فعّل أدواتك الفعلية فقط في «معدات المطبخ»، وستبقى وصفات الفرن والميكروويف مخفية إلا إذا توفر بديل طاسة مغطاة.",
      },
    },
    {
      id: "faq-backup",
      category: "privacy",
      question: {
        en: "How do I move my plans and recipes to another device?",
        ar: "كيف أنقل خططي وصفاتي إلى جهاز آخر؟",
      },
      answer: {
        en: "Open Settings, click Export JSON to copy your workspace snapshot, and paste it into Restore Backup on the new browser. Local UI preferences like theme and pan specs stay per-device.",
        ar: "افتح الإعدادات واختر «تصدير JSON» لنسخ بياناتك، ثم الصقها في «استعادة النسخة» على الجهاز الجديد. التفضيلات البصرية مثل المظهر ومواصفات الطاسة تُحفظ لكل جهاز.",
      },
    },
    {
      id: "faq-prices",
      category: "planning",
      question: {
        en: "Are supermarket prices fixed to Egypt defaults?",
        ar: "هل أسعار السوبر ماركت ثابتة ولا يمكن تعديلها؟",
      },
      answer: {
        en: "Defaults reflect Egypt Nov-2026 staples in EGP, but you can edit any item's price/kg inline inside the Grocery List or switch currency (EGP, USD, EUR) in Settings.",
        ar: "الأسعار الافتراضية مبنية على السوق المصري بالجنيه، ويمكنك تعديل سعر الكيلو لأي مكوّن مباشرة من قائمة المشتريات أو تغيير العملة من الإعدادات.",
      },
    },
    {
      id: "faq-tiramisu",
      category: "cooking",
      question: {
        en: "Why is my Daily Sweet Treat locked at the start of the day?",
        ar: "لماذا يكون كارت مكافأة الحلو مقفولاً في بداية اليوم؟",
      },
      answer: {
        en: "It unlocks automatically once your checked-off meals pass 80% of your daily protein target, keeping dessert built into your nutrition goal.",
        ar: "يُفتح تلقائياً فور تجاوز وجباتك المسجلة 80% من هدف البروتين اليومي، لتظل التحلية جزءاً محسوباً من خطتك.",
      },
    },
    {
      id: "faq-streak",
      category: "planning",
      question: {
        en: "What happens if I skip cooking during a busy week?",
        ar: "ماذا يحدث إذا لم أطبخ خلال أسبوع مزدحم؟",
      },
      answer: {
        en: "Nothing punitive happens. Your monthly Streak Freeze absorbs a missed week automatically, and Zen Mode in Settings hides all counters if you prefer a quiet view.",
        ar: "لا توجد أي عقوبات. ميزة تجميد السلسلة الشهرية تحفظ استمراريتك تلقائياً، ويمكنك تفعيل «وضع الهدوء» من الإعدادات لإخفاء العدّادات.",
      },
    },
  ] as readonly FaqEntry[],
};
