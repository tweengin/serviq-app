import { findTrVehicleModel, TR_BRAND_NAMES } from "@/data/tr-vehicles";

export type StudioBodyType = "HATCHBACK" | "SEDAN" | "SUV" | "COMMERCIAL";

const MODEL_BODY_RULES: Array<{ keywords: string[]; bodyType: StudioBodyType }> = [
  {
    keywords: [
      "golf",
      "polo",
      "clio",
      "i20",
      "i10",
      "corsa",
      "astra",
      "208",
      "308",
      "yaris",
      "fabia",
      "scala",
      "leon",
      "ibiza",
      "fiesta",
      "sandero",
      "a3",
      "a-serisi",
      "a180",
      "1 serisi",
    ],
    bodyType: "HATCHBACK",
  },
  {
    keywords: [
      "tiguan",
      "t-roc",
      "taigo",
      "touareg",
      "austral",
      "captur",
      "duster",
      "egea cross",
      "tucson",
      "kona",
      "bayon",
      "puma",
      "kuga",
      "2008",
      "3008",
      "5008",
      "mokka",
      "crossland",
      "grandland",
      "kamiq",
      "karoq",
      "kodiaq",
      "c-hr",
      "corolla cross",
      "rav4",
      "qashqai",
      "juke",
      "x1",
      "x3",
      "x5",
      "gla",
      "glb",
      "glc",
      "q2",
      "q3",
      "q5",
      "t10x",
      "omoda",
      "tiggo",
      "sportage",
      "stonic",
      "niro",
      "ateca",
      "formentor",
    ],
    bodyType: "SUV",
  },
  {
    keywords: [
      "passat",
      "jetta",
      "megane",
      "taliant",
      "fluence",
      "egea",
      "corolla",
      "civic",
      "accord",
      "focus",
      "mondeo",
      "octavia",
      "superb",
      "elantra",
      "accent",
      "3 serisi",
      "320",
      "5 serisi",
      "520",
      "c-serisi",
      "c200",
      "e-serisi",
      "a4",
      "a6",
      "s60",
      "insignia",
    ],
    bodyType: "SEDAN",
  },
];

export const BODY_TYPE_LABELS: Record<StudioBodyType, string> = {
  HATCHBACK: "Hatchback",
  SEDAN: "Sedan",
  SUV: "SUV / Crossover",
  COMMERCIAL: "Ticari",
};

export const POPULAR_BRAND_PRESETS = TR_BRAND_NAMES;

export function inferBodyType(
  brand: string,
  model: string,
  fallback: StudioBodyType = "SEDAN"
): StudioBodyType {
  const exact = findTrVehicleModel(brand, model);
  if (exact) {
    return exact.bodyType;
  }

  const combined = `${brand} ${model}`.toLocaleLowerCase("tr-TR");
  for (const rule of MODEL_BODY_RULES) {
    if (rule.keywords.some((kw) => combined.includes(kw))) {
      return rule.bodyType;
    }
  }
  return fallback;
}

const MODEL_VISUAL_RULES: Array<{
  brands: string[];
  keywords: string[];
  imageSrc: string;
}> = [
  {
    brands: ["renault"],
    keywords: ["clio"],
    imageSrc: "/vehicles/models/renault-clio.jpg",
  },
  {
    brands: ["renault"],
    keywords: ["megane"],
    imageSrc: "/vehicles/models/renault-megane-sedan.jpg",
  },
  {
    brands: ["fiat"],
    keywords: ["egea", "tipo"],
    imageSrc: "/vehicles/models/fiat-egea-sedan.jpg",
  },
  {
    brands: ["fiat"],
    keywords: ["doblo"],
    imageSrc: "/vehicles/models/fiat-doblo.jpg",
  },
  {
    brands: ["volkswagen", "vw"],
    keywords: ["passat"],
    imageSrc: "/vehicles/models/vw-passat.jpg",
  },
  {
    brands: ["volkswagen", "vw"],
    keywords: ["golf"],
    imageSrc: "/vehicles/models/vw-golf.jpg",
  },
  {
    brands: ["volkswagen", "vw"],
    keywords: ["polo"],
    imageSrc: "/vehicles/models/vw-polo.jpg",
  },
  {
    brands: ["volkswagen", "vw"],
    keywords: ["tiguan"],
    imageSrc: "/vehicles/models/vw-tiguan.jpg",
  },
  {
    brands: ["volkswagen", "vw"],
    keywords: ["caddy"],
    imageSrc: "/vehicles/models/vw-caddy.jpg",
  },
  {
    brands: ["volkswagen", "vw"],
    keywords: ["t-roc", "troc"],
    imageSrc: "/vehicles/models/vw-t-roc.jpg",
  },
  {
    brands: ["volkswagen", "vw"],
    keywords: ["jetta"],
    imageSrc: "/vehicles/models/vw-jetta.jpg",
  },
  {
    brands: ["volkswagen", "vw"],
    keywords: ["transporter", "caravelle"],
    imageSrc: "/vehicles/models/vw-transporter.jpg",
  },
  {
    brands: ["volkswagen", "vw"],
    keywords: ["amarok"],
    imageSrc: "/vehicles/models/vw-amarok.jpg",
  },
  {
    brands: ["volkswagen", "vw"],
    keywords: ["t-cross", "tcross"],
    imageSrc: "/vehicles/models/vw-t-cross.jpg",
  },
  {
    brands: ["volkswagen", "vw"],
    keywords: ["taigo"],
    imageSrc: "/vehicles/models/vw-taigo.jpg",
  },
  {
    brands: ["volkswagen", "vw"],
    keywords: ["arteon"],
    imageSrc: "/vehicles/models/vw-arteon.jpg",
  },
  {
    brands: ["volkswagen", "vw"],
    keywords: ["touareg"],
    imageSrc: "/vehicles/models/vw-touareg.jpg",
  },
  {
    brands: ["volkswagen", "vw"],
    keywords: ["crafter"],
    imageSrc: "/vehicles/models/vw-crafter.jpg",
  },
  {
    brands: ["volkswagen", "vw"],
    keywords: ["id.3", "id3"],
    imageSrc: "/vehicles/models/vw-id3.jpg",
  },
  {
    brands: ["volkswagen", "vw"],
    keywords: ["id.4", "id4"],
    imageSrc: "/vehicles/models/vw-id4.jpg",
  },
  {
    brands: ["skoda"],
    keywords: ["octavia"],
    imageSrc: "/vehicles/models/skoda-octavia.jpg",
  },
  {
    brands: ["skoda"],
    keywords: ["superb"],
    imageSrc: "/vehicles/models/skoda-superb.jpg",
  },
  {
    brands: ["skoda"],
    keywords: ["fabia"],
    imageSrc: "/vehicles/models/skoda-fabia.jpg",
  },
  {
    brands: ["skoda"],
    keywords: ["kamiq"],
    imageSrc: "/vehicles/models/skoda-kamiq.jpg",
  },
  {
    brands: ["skoda"],
    keywords: ["karoq"],
    imageSrc: "/vehicles/models/skoda-karoq.jpg",
  },
  {
    brands: ["skoda"],
    keywords: ["kodiaq"],
    imageSrc: "/vehicles/models/skoda-kodiaq.jpg",
  },
  {
    brands: ["skoda"],
    keywords: ["scala"],
    imageSrc: "/vehicles/models/skoda-scala.jpg",
  },
  {
    brands: ["skoda"],
    keywords: ["rapid"],
    imageSrc: "/vehicles/models/skoda-rapid.jpg",
  },
  {
    brands: ["skoda"],
    keywords: ["enyaq"],
    imageSrc: "/vehicles/models/skoda-enyaq.jpg",
  },
  {
    brands: ["seat"],
    keywords: ["leon"],
    imageSrc: "/vehicles/models/seat-leon.jpg",
  },
  {
    brands: ["seat"],
    keywords: ["ibiza"],
    imageSrc: "/vehicles/models/seat-ibiza.jpg",
  },
  {
    brands: ["seat"],
    keywords: ["arona"],
    imageSrc: "/vehicles/models/seat-arona.jpg",
  },
  {
    brands: ["seat"],
    keywords: ["ateca"],
    imageSrc: "/vehicles/models/seat-ateca.jpg",
  },
  {
    brands: ["cupra"],
    keywords: ["formentor"],
    imageSrc: "/vehicles/models/cupra-formentor.jpg",
  },
  {
    brands: ["toyota"],
    keywords: ["corolla"],
    imageSrc: "/vehicles/models/toyota-corolla.jpg",
  },
];

const PICKUP_KEYWORDS = ["amarok", "hilux", "ranger", "l200", "navara", "d-max", "pick-up", "pickup"];
const WAGON_KEYWORDS = ["station wagon", "touring", "variant", "avant", "estate", "alltrack", "shooting brake"];

export function resolveVehicleVisual(
  brand: string,
  model: string,
  explicitBodyType?: StudioBodyType | null
): { imageSrc: string; bodyType: StudioBodyType; bodyLabel: string } {
  const normBrand = brand.trim().toLocaleLowerCase("tr-TR");
  const normModel = model.trim().toLocaleLowerCase("tr-TR");
  const combined = `${normBrand} ${normModel}`;

  const bodyType = explicitBodyType ?? inferBodyType(brand, model, "HATCHBACK");

  // 1. Exact model-specific studio visual (avoid hatchback/station wagon mismatch for Megane/Egea/Corolla)
  const isHatchOrCrossOverride =
    normModel.includes("hatchback") ||
    normModel.includes("cross") ||
    normModel.includes("station wagon");

  for (const rule of MODEL_VISUAL_RULES) {
    if (!rule.brands.some((b) => normBrand.includes(b))) continue;
    if (!rule.keywords.some((kw) => normModel.includes(kw))) continue;

    // Only apply sedan-specific model renders when bodyType matches sedan
    const isSedanRender =
      rule.imageSrc.includes("megane-sedan") ||
      rule.imageSrc.includes("egea-sedan") ||
      rule.imageSrc.includes("corolla") ||
      rule.imageSrc.includes("passat") ||
      rule.imageSrc.includes("jetta") ||
      rule.imageSrc.includes("arteon") ||
      rule.imageSrc.includes("octavia") ||
      rule.imageSrc.includes("superb") ||
      rule.imageSrc.includes("rapid");
    if (isSedanRender && (isHatchOrCrossOverride || bodyType !== "SEDAN")) {
      continue;
    }

    return {
      imageSrc: rule.imageSrc,
      bodyType,
      bodyLabel: BODY_TYPE_LABELS[bodyType],
    };
  }

  // 2. Specialized neutral body-type silhouettes (Pickup / Wagon / Commercial)
  if (PICKUP_KEYWORDS.some((kw) => combined.includes(kw))) {
    return {
      imageSrc: "/vehicles/pickup.jpg",
      bodyType,
      bodyLabel: "Pickup",
    };
  }
  if (WAGON_KEYWORDS.some((kw) => combined.includes(kw))) {
    return {
      imageSrc: "/vehicles/wagon.jpg",
      bodyType,
      bodyLabel: "Station Wagon",
    };
  }

  // 3. Neutral unbranded studio fallback by body type
  let imageSrc = "/vehicles/sedan.jpg";
  if (bodyType === "HATCHBACK") {
    imageSrc = "/vehicles/hatchback.jpg";
  } else if (bodyType === "SUV") {
    imageSrc = "/vehicles/suv.jpg";
  } else if (bodyType === "COMMERCIAL") {
    imageSrc = "/vehicles/commercial.jpg";
  }

  return {
    imageSrc,
    bodyType,
    bodyLabel: BODY_TYPE_LABELS[bodyType],
  };
}
