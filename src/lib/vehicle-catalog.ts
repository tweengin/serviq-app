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

export const POPULAR_BRAND_PRESETS = [
  "Volkswagen",
  "Renault",
  "Fiat",
  "Toyota",
  "Hyundai",
  "Ford",
  "Peugeot",
  "Opel",
  "Skoda",
  "Honda",
  "Dacia",
  "Togg",
  "BMW",
  "Mercedes-Benz",
  "Audi",
  "Nissan",
  "Chery",
] as const;

export function inferBodyType(
  brand: string,
  model: string,
  fallback: StudioBodyType = "SEDAN"
): StudioBodyType {
  const combined = `${brand} ${model}`.toLocaleLowerCase("tr-TR");
  for (const rule of MODEL_BODY_RULES) {
    if (rule.keywords.some((kw) => combined.includes(kw))) {
      return rule.bodyType;
    }
  }
  return fallback;
}

export function resolveVehicleVisual(
  brand: string,
  model: string,
  explicitBodyType?: StudioBodyType | null
): { imageSrc: string; bodyType: StudioBodyType; bodyLabel: string } {
  const bodyType = explicitBodyType ?? inferBodyType(brand, model, "HATCHBACK");

  let imageSrc = "/vehicles/sedan.png";
  if (bodyType === "HATCHBACK") {
    imageSrc = "/vehicles/hatchback.png";
  } else if (bodyType === "SUV" || bodyType === "COMMERCIAL") {
    imageSrc = "/vehicles/suv.png";
  }

  return {
    imageSrc,
    bodyType,
    bodyLabel: BODY_TYPE_LABELS[bodyType],
  };
}
