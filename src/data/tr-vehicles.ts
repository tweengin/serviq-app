export type VehicleStudioBodyType = "SEDAN" | "HATCHBACK" | "SUV" | "COMMERCIAL";

export interface TrVehicleModel {
  name: string;
  bodyType: VehicleStudioBodyType;
}

export interface TrVehicleBrand {
  brand: string;
  models: TrVehicleModel[];
}

export const OTHER_MODEL_VALUE = "__OTHER_MODEL__";
export const OTHER_BRAND_VALUE = "__OTHER_BRAND__";

/**
 * Türkiye pazarında en yaygın 43 otomobil ve hafif ticari araç markası + modelleri.
 * Client & server güvenli statik veri seti.
 */
export const TR_VEHICLE_BRANDS: TrVehicleBrand[] = [
  {
    brand: "Renault",
    models: [
      { name: "Clio", bodyType: "HATCHBACK" },
      { name: "Megane Sedan", bodyType: "SEDAN" },
      { name: "Megane Hatchback", bodyType: "HATCHBACK" },
      { name: "Taliant", bodyType: "SEDAN" },
      { name: "Fluence", bodyType: "SEDAN" },
      { name: "Symbol", bodyType: "SEDAN" },
      { name: "Captur", bodyType: "SUV" },
      { name: "Austral", bodyType: "SUV" },
      { name: "Kadjar", bodyType: "SUV" },
      { name: "Koleos", bodyType: "SUV" },
      { name: "Rafale", bodyType: "SUV" },
      { name: "Megane E-Tech", bodyType: "SUV" },
      { name: "Zoe", bodyType: "HATCHBACK" },
      { name: "Kangoo", bodyType: "COMMERCIAL" },
      { name: "Express", bodyType: "COMMERCIAL" },
      { name: "Trafic", bodyType: "COMMERCIAL" },
      { name: "Master", bodyType: "COMMERCIAL" },
    ],
  },
  {
    brand: "Fiat",
    models: [
      { name: "Egea Sedan", bodyType: "SEDAN" },
      { name: "Egea Hatchback", bodyType: "HATCHBACK" },
      { name: "Egea Cross", bodyType: "SUV" },
      { name: "Egea Station Wagon", bodyType: "SEDAN" },
      { name: "Linea", bodyType: "SEDAN" },
      { name: "Punto", bodyType: "HATCHBACK" },
      { name: "500", bodyType: "HATCHBACK" },
      { name: "500X", bodyType: "SUV" },
      { name: "600", bodyType: "SUV" },
      { name: "Panda", bodyType: "HATCHBACK" },
      { name: "Topolino", bodyType: "HATCHBACK" },
      { name: "Doblo", bodyType: "COMMERCIAL" },
      { name: "Fiorino", bodyType: "COMMERCIAL" },
      { name: "Scudo", bodyType: "COMMERCIAL" },
      { name: "Ducato", bodyType: "COMMERCIAL" },
      { name: "Pratico", bodyType: "COMMERCIAL" },
    ],
  },
  {
    brand: "Volkswagen",
    models: [
      { name: "Polo", bodyType: "HATCHBACK" },
      { name: "Golf", bodyType: "HATCHBACK" },
      { name: "Passat", bodyType: "SEDAN" },
      { name: "Jetta", bodyType: "SEDAN" },
      { name: "Arteon", bodyType: "SEDAN" },
      { name: "T-Cross", bodyType: "SUV" },
      { name: "Taigo", bodyType: "SUV" },
      { name: "T-Roc", bodyType: "SUV" },
      { name: "Tiguan", bodyType: "SUV" },
      { name: "Touareg", bodyType: "SUV" },
      { name: "ID.3", bodyType: "HATCHBACK" },
      { name: "ID.4", bodyType: "SUV" },
      { name: "Caddy", bodyType: "COMMERCIAL" },
      { name: "Transporter", bodyType: "COMMERCIAL" },
      { name: "Caravelle", bodyType: "COMMERCIAL" },
      { name: "Crafter", bodyType: "COMMERCIAL" },
      { name: "Amarok", bodyType: "COMMERCIAL" },
    ],
  },
  {
    brand: "Toyota",
    models: [
      { name: "Corolla", bodyType: "SEDAN" },
      { name: "Corolla Hatchback", bodyType: "HATCHBACK" },
      { name: "Corolla Cross", bodyType: "SUV" },
      { name: "Yaris", bodyType: "HATCHBACK" },
      { name: "Yaris Cross", bodyType: "SUV" },
      { name: "C-HR", bodyType: "SUV" },
      { name: "RAV4", bodyType: "SUV" },
      { name: "Camry", bodyType: "SEDAN" },
      { name: "Auris", bodyType: "HATCHBACK" },
      { name: "Avensis", bodyType: "SEDAN" },
      { name: "Land Cruiser", bodyType: "SUV" },
      { name: "Hilux", bodyType: "COMMERCIAL" },
      { name: "Proace City", bodyType: "COMMERCIAL" },
      { name: "Proace", bodyType: "COMMERCIAL" },
    ],
  },
  {
    brand: "Ford",
    models: [
      { name: "Focus Sedan", bodyType: "SEDAN" },
      { name: "Focus Hatchback", bodyType: "HATCHBACK" },
      { name: "Fiesta", bodyType: "HATCHBACK" },
      { name: "Mondeo", bodyType: "SEDAN" },
      { name: "Puma", bodyType: "SUV" },
      { name: "Kuga", bodyType: "SUV" },
      { name: "EcoSport", bodyType: "SUV" },
      { name: "Explorer", bodyType: "SUV" },
      { name: "Mustang Mach-E", bodyType: "SUV" },
      { name: "Tourneo Courier", bodyType: "COMMERCIAL" },
      { name: "Transit Courier", bodyType: "COMMERCIAL" },
      { name: "Tourneo Connect", bodyType: "COMMERCIAL" },
      { name: "Transit Custom", bodyType: "COMMERCIAL" },
      { name: "Transit", bodyType: "COMMERCIAL" },
      { name: "Ranger", bodyType: "COMMERCIAL" },
    ],
  },
  {
    brand: "Opel",
    models: [
      { name: "Corsa", bodyType: "HATCHBACK" },
      { name: "Astra", bodyType: "HATCHBACK" },
      { name: "Astra Sedan", bodyType: "SEDAN" },
      { name: "Insignia", bodyType: "SEDAN" },
      { name: "Crossland", bodyType: "SUV" },
      { name: "Mokka", bodyType: "SUV" },
      { name: "Grandland", bodyType: "SUV" },
      { name: "Frontera", bodyType: "SUV" },
      { name: "Combo", bodyType: "COMMERCIAL" },
      { name: "Vivaro", bodyType: "COMMERCIAL" },
      { name: "Movano", bodyType: "COMMERCIAL" },
    ],
  },
  {
    brand: "Hyundai",
    models: [
      { name: "i10", bodyType: "HATCHBACK" },
      { name: "i20", bodyType: "HATCHBACK" },
      { name: "i30", bodyType: "HATCHBACK" },
      { name: "Accent Blue", bodyType: "SEDAN" },
      { name: "Elantra", bodyType: "SEDAN" },
      { name: "Bayon", bodyType: "SUV" },
      { name: "Kona", bodyType: "SUV" },
      { name: "Tucson", bodyType: "SUV" },
      { name: "Santa Fe", bodyType: "SUV" },
      { name: "IONIQ 5", bodyType: "SUV" },
      { name: "IONIQ 6", bodyType: "SEDAN" },
      { name: "Staria", bodyType: "COMMERCIAL" },
      { name: "H-100", bodyType: "COMMERCIAL" },
    ],
  },
  {
    brand: "Peugeot",
    models: [
      { name: "208", bodyType: "HATCHBACK" },
      { name: "308", bodyType: "HATCHBACK" },
      { name: "301", bodyType: "SEDAN" },
      { name: "408", bodyType: "SUV" },
      { name: "508", bodyType: "SEDAN" },
      { name: "2008", bodyType: "SUV" },
      { name: "3008", bodyType: "SUV" },
      { name: "5008", bodyType: "SUV" },
      { name: "Rifter", bodyType: "COMMERCIAL" },
      { name: "Partner", bodyType: "COMMERCIAL" },
      { name: "Expert", bodyType: "COMMERCIAL" },
      { name: "Boxer", bodyType: "COMMERCIAL" },
    ],
  },
  {
    brand: "Dacia",
    models: [
      { name: "Sandero", bodyType: "HATCHBACK" },
      { name: "Sandero Stepway", bodyType: "SUV" },
      { name: "Duster", bodyType: "SUV" },
      { name: "Jogger", bodyType: "SUV" },
      { name: "Logan", bodyType: "SEDAN" },
      { name: "Spring", bodyType: "HATCHBACK" },
      { name: "Lodgy", bodyType: "SUV" },
      { name: "Dokker", bodyType: "COMMERCIAL" },
    ],
  },
  {
    brand: "Honda",
    models: [
      { name: "Civic", bodyType: "SEDAN" },
      { name: "City", bodyType: "SEDAN" },
      { name: "Accord", bodyType: "SEDAN" },
      { name: "Jazz", bodyType: "HATCHBACK" },
      { name: "HR-V", bodyType: "SUV" },
      { name: "ZR-V", bodyType: "SUV" },
      { name: "CR-V", bodyType: "SUV" },
    ],
  },
  {
    brand: "Citroën",
    models: [
      { name: "C3", bodyType: "HATCHBACK" },
      { name: "C3 Aircross", bodyType: "SUV" },
      { name: "C4", bodyType: "HATCHBACK" },
      { name: "C4 X", bodyType: "SUV" },
      { name: "C5 Aircross", bodyType: "SUV" },
      { name: "C-Elysée", bodyType: "SEDAN" },
      { name: "Ami", bodyType: "HATCHBACK" },
      { name: "Berlingo", bodyType: "COMMERCIAL" },
      { name: "Jumpy", bodyType: "COMMERCIAL" },
      { name: "Jumper", bodyType: "COMMERCIAL" },
    ],
  },
  {
    brand: "Skoda",
    models: [
      { name: "Fabia", bodyType: "HATCHBACK" },
      { name: "Scala", bodyType: "HATCHBACK" },
      { name: "Octavia", bodyType: "SEDAN" },
      { name: "Superb", bodyType: "SEDAN" },
      { name: "Rapid", bodyType: "SEDAN" },
      { name: "Kamiq", bodyType: "SUV" },
      { name: "Karoq", bodyType: "SUV" },
      { name: "Kodiaq", bodyType: "SUV" },
      { name: "Enyaq", bodyType: "SUV" },
    ],
  },
  {
    brand: "Seat",
    models: [
      { name: "Ibiza", bodyType: "HATCHBACK" },
      { name: "Leon", bodyType: "HATCHBACK" },
      { name: "Toledo", bodyType: "SEDAN" },
      { name: "Arona", bodyType: "SUV" },
      { name: "Ateca", bodyType: "SUV" },
      { name: "Tarraco", bodyType: "SUV" },
    ],
  },
  {
    brand: "Audi",
    models: [
      { name: "A1", bodyType: "HATCHBACK" },
      { name: "A3 Sportback", bodyType: "HATCHBACK" },
      { name: "A3 Sedan", bodyType: "SEDAN" },
      { name: "A4", bodyType: "SEDAN" },
      { name: "A5", bodyType: "SEDAN" },
      { name: "A6", bodyType: "SEDAN" },
      { name: "A7", bodyType: "SEDAN" },
      { name: "A8", bodyType: "SEDAN" },
      { name: "Q2", bodyType: "SUV" },
      { name: "Q3", bodyType: "SUV" },
      { name: "Q5", bodyType: "SUV" },
      { name: "Q7", bodyType: "SUV" },
      { name: "Q8", bodyType: "SUV" },
      { name: "Q4 e-tron", bodyType: "SUV" },
    ],
  },
  {
    brand: "BMW",
    models: [
      { name: "1 Serisi", bodyType: "HATCHBACK" },
      { name: "2 Serisi Gran Coupé", bodyType: "SEDAN" },
      { name: "3 Serisi", bodyType: "SEDAN" },
      { name: "4 Serisi", bodyType: "SEDAN" },
      { name: "5 Serisi", bodyType: "SEDAN" },
      { name: "7 Serisi", bodyType: "SEDAN" },
      { name: "X1", bodyType: "SUV" },
      { name: "X2", bodyType: "SUV" },
      { name: "X3", bodyType: "SUV" },
      { name: "X4", bodyType: "SUV" },
      { name: "X5", bodyType: "SUV" },
      { name: "X6", bodyType: "SUV" },
      { name: "i4", bodyType: "SEDAN" },
      { name: "iX", bodyType: "SUV" },
    ],
  },
  {
    brand: "Mercedes-Benz",
    models: [
      { name: "A-Serisi Hatchback", bodyType: "HATCHBACK" },
      { name: "A-Serisi Sedan", bodyType: "SEDAN" },
      { name: "B-Serisi", bodyType: "HATCHBACK" },
      { name: "C-Serisi", bodyType: "SEDAN" },
      { name: "CLA", bodyType: "SEDAN" },
      { name: "E-Serisi", bodyType: "SEDAN" },
      { name: "S-Serisi", bodyType: "SEDAN" },
      { name: "GLA", bodyType: "SUV" },
      { name: "GLB", bodyType: "SUV" },
      { name: "GLC", bodyType: "SUV" },
      { name: "GLE", bodyType: "SUV" },
      { name: "G-Serisi", bodyType: "SUV" },
      { name: "EQA", bodyType: "SUV" },
      { name: "EQB", bodyType: "SUV" },
      { name: "EQE", bodyType: "SEDAN" },
      { name: "Vito", bodyType: "COMMERCIAL" },
      { name: "Sprinter", bodyType: "COMMERCIAL" },
      { name: "Citan", bodyType: "COMMERCIAL" },
    ],
  },
  {
    brand: "Kia",
    models: [
      { name: "Picanto", bodyType: "HATCHBACK" },
      { name: "Rio", bodyType: "HATCHBACK" },
      { name: "Ceed", bodyType: "HATCHBACK" },
      { name: "Cerato", bodyType: "SEDAN" },
      { name: "Stonic", bodyType: "SUV" },
      { name: "XCeed", bodyType: "SUV" },
      { name: "Niro", bodyType: "SUV" },
      { name: "Sportage", bodyType: "SUV" },
      { name: "Sorento", bodyType: "SUV" },
      { name: "EV6", bodyType: "SUV" },
      { name: "EV9", bodyType: "SUV" },
      { name: "Bongo", bodyType: "COMMERCIAL" },
    ],
  },
  {
    brand: "Nissan",
    models: [
      { name: "Micra", bodyType: "HATCHBACK" },
      { name: "Note", bodyType: "HATCHBACK" },
      { name: "Juke", bodyType: "SUV" },
      { name: "Qashqai", bodyType: "SUV" },
      { name: "X-Trail", bodyType: "SUV" },
      { name: "Navara", bodyType: "COMMERCIAL" },
    ],
  },
  {
    brand: "Volvo",
    models: [
      { name: "S60", bodyType: "SEDAN" },
      { name: "S90", bodyType: "SEDAN" },
      { name: "V40", bodyType: "HATCHBACK" },
      { name: "XC40", bodyType: "SUV" },
      { name: "EX30", bodyType: "SUV" },
      { name: "EX40", bodyType: "SUV" },
      { name: "XC60", bodyType: "SUV" },
      { name: "XC90", bodyType: "SUV" },
    ],
  },
  {
    brand: "Chery",
    models: [
      { name: "Omoda 5", bodyType: "SUV" },
      { name: "Tiggo 7 Pro", bodyType: "SUV" },
      { name: "Tiggo 7 Pro Max", bodyType: "SUV" },
      { name: "Tiggo 8 Pro", bodyType: "SUV" },
      { name: "Tiggo 8 Pro Max", bodyType: "SUV" },
    ],
  },
  {
    brand: "Togg",
    models: [
      { name: "T10X", bodyType: "SUV" },
      { name: "T10F", bodyType: "SEDAN" },
    ],
  },
  {
    brand: "Suzuki",
    models: [
      { name: "Swift", bodyType: "HATCHBACK" },
      { name: "Ignis", bodyType: "HATCHBACK" },
      { name: "Baleno", bodyType: "HATCHBACK" },
      { name: "Vitara", bodyType: "SUV" },
      { name: "S-Cross", bodyType: "SUV" },
      { name: "Jimny", bodyType: "SUV" },
    ],
  },
  {
    brand: "MG",
    models: [
      { name: "MG4", bodyType: "HATCHBACK" },
      { name: "MG3", bodyType: "HATCHBACK" },
      { name: "ZS", bodyType: "SUV" },
      { name: "ZS EV", bodyType: "SUV" },
      { name: "HS", bodyType: "SUV" },
      { name: "Marvel R", bodyType: "SUV" },
    ],
  },
  {
    brand: "Cupra",
    models: [
      { name: "Leon", bodyType: "HATCHBACK" },
      { name: "Born", bodyType: "HATCHBACK" },
      { name: "Formentor", bodyType: "SUV" },
      { name: "Ateca", bodyType: "SUV" },
      { name: "Terramar", bodyType: "SUV" },
    ],
  },
  {
    brand: "Jeep",
    models: [
      { name: "Avenger", bodyType: "SUV" },
      { name: "Renegade", bodyType: "SUV" },
      { name: "Compass", bodyType: "SUV" },
      { name: "Wrangler", bodyType: "SUV" },
      { name: "Grand Cherokee", bodyType: "SUV" },
    ],
  },
  {
    brand: "Mazda",
    models: [
      { name: "Mazda2", bodyType: "HATCHBACK" },
      { name: "Mazda3 Hatchback", bodyType: "HATCHBACK" },
      { name: "Mazda3 Sedan", bodyType: "SEDAN" },
      { name: "CX-3", bodyType: "SUV" },
      { name: "CX-30", bodyType: "SUV" },
      { name: "CX-5", bodyType: "SUV" },
      { name: "MX-5", bodyType: "SEDAN" },
    ],
  },
  {
    brand: "Mitsubishi",
    models: [
      { name: "Space Star", bodyType: "HATCHBACK" },
      { name: "Lancer", bodyType: "SEDAN" },
      { name: "ASX", bodyType: "SUV" },
      { name: "Eclipse Cross", bodyType: "SUV" },
      { name: "Outlander", bodyType: "SUV" },
      { name: "L200", bodyType: "COMMERCIAL" },
    ],
  },
  {
    brand: "Subaru",
    models: [
      { name: "Impreza", bodyType: "HATCHBACK" },
      { name: "XV / Crosstrek", bodyType: "SUV" },
      { name: "Forester", bodyType: "SUV" },
      { name: "Outback", bodyType: "SUV" },
      { name: "Solterra", bodyType: "SUV" },
    ],
  },
  {
    brand: "Chevrolet",
    models: [
      { name: "Aveo", bodyType: "HATCHBACK" },
      { name: "Cruze", bodyType: "SEDAN" },
      { name: "Spark", bodyType: "HATCHBACK" },
      { name: "Captiva", bodyType: "SUV" },
      { name: "Trax", bodyType: "SUV" },
    ],
  },
  {
    brand: "Alfa Romeo",
    models: [
      { name: "Giulietta", bodyType: "HATCHBACK" },
      { name: "Giulia", bodyType: "SEDAN" },
      { name: "Junior", bodyType: "SUV" },
      { name: "Tonale", bodyType: "SUV" },
      { name: "Stelvio", bodyType: "SUV" },
    ],
  },
  {
    brand: "Mini",
    models: [
      { name: "Cooper", bodyType: "HATCHBACK" },
      { name: "Clubman", bodyType: "HATCHBACK" },
      { name: "Countryman", bodyType: "SUV" },
      { name: "Aceman", bodyType: "SUV" },
    ],
  },
  {
    brand: "Land Rover",
    models: [
      { name: "Range Rover Evoque", bodyType: "SUV" },
      { name: "Range Rover Velar", bodyType: "SUV" },
      { name: "Range Rover Sport", bodyType: "SUV" },
      { name: "Range Rover", bodyType: "SUV" },
      { name: "Discovery Sport", bodyType: "SUV" },
      { name: "Defender", bodyType: "SUV" },
    ],
  },
  {
    brand: "Porsche",
    models: [
      { name: "Macan", bodyType: "SUV" },
      { name: "Cayenne", bodyType: "SUV" },
      { name: "Taycan", bodyType: "SEDAN" },
      { name: "Panamera", bodyType: "SEDAN" },
      { name: "911", bodyType: "SEDAN" },
    ],
  },
  {
    brand: "Tesla",
    models: [
      { name: "Model Y", bodyType: "SUV" },
      { name: "Model 3", bodyType: "SEDAN" },
      { name: "Model S", bodyType: "SEDAN" },
      { name: "Model X", bodyType: "SUV" },
    ],
  },
  {
    brand: "BYD",
    models: [
      { name: "Dolphin", bodyType: "HATCHBACK" },
      { name: "Seal", bodyType: "SEDAN" },
      { name: "Seal U", bodyType: "SUV" },
      { name: "Atto 3", bodyType: "SUV" },
      { name: "Han", bodyType: "SEDAN" },
      { name: "Tang", bodyType: "SUV" },
    ],
  },
  {
    brand: "SsangYong (KGM)",
    models: [
      { name: "Tivoli", bodyType: "SUV" },
      { name: "Korando", bodyType: "SUV" },
      { name: "Torres", bodyType: "SUV" },
      { name: "Torres EVX", bodyType: "SUV" },
      { name: "Musso Grand", bodyType: "COMMERCIAL" },
      { name: "Rexton", bodyType: "SUV" },
    ],
  },
  {
    brand: "DS Automobiles",
    models: [
      { name: "DS 3", bodyType: "SUV" },
      { name: "DS 4", bodyType: "HATCHBACK" },
      { name: "DS 7", bodyType: "SUV" },
      { name: "DS 9", bodyType: "SEDAN" },
    ],
  },
  {
    brand: "Lexus",
    models: [
      { name: "LBX", bodyType: "SUV" },
      { name: "UX", bodyType: "SUV" },
      { name: "NX", bodyType: "SUV" },
      { name: "RX", bodyType: "SUV" },
      { name: "ES", bodyType: "SEDAN" },
    ],
  },
  {
    brand: "Jaguar",
    models: [
      { name: "XE", bodyType: "SEDAN" },
      { name: "XF", bodyType: "SEDAN" },
      { name: "E-Pace", bodyType: "SUV" },
      { name: "F-Pace", bodyType: "SUV" },
      { name: "I-Pace", bodyType: "SUV" },
    ],
  },
  {
    brand: "Isuzu",
    models: [
      { name: "D-Max", bodyType: "COMMERCIAL" },
      { name: "NPR / N-Wide", bodyType: "COMMERCIAL" },
    ],
  },
  {
    brand: "Iveco",
    models: [{ name: "Daily", bodyType: "COMMERCIAL" }],
  },
  {
    brand: "Skywell",
    models: [{ name: "ET5", bodyType: "SUV" }],
  },
  {
    brand: "Jaecoo",
    models: [{ name: "Jaecoo 7", bodyType: "SUV" }],
  },
];

export const TR_BRAND_NAMES: string[] = TR_VEHICLE_BRANDS.map(
  (b) => b.brand
).sort((a, b) => a.localeCompare(b, "tr-TR"));

export function getModelsByBrand(brand: string): TrVehicleModel[] {
  const norm = brand.trim().toLocaleLowerCase("tr-TR");
  const found = TR_VEHICLE_BRANDS.find(
    (b) => b.brand.toLocaleLowerCase("tr-TR") === norm
  );
  if (!found) return [];
  return [...found.models].sort((a, b) =>
    a.name.localeCompare(b.name, "tr-TR")
  );
}

export function findTrVehicleModel(
  brand: string,
  model: string
): TrVehicleModel | null {
  const models = getModelsByBrand(brand);
  const normModel = model.trim().toLocaleLowerCase("tr-TR");
  return (
    models.find((m) => m.name.toLocaleLowerCase("tr-TR") === normModel) ?? null
  );
}
