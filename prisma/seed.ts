import {
  ConsentScope,
  ConsentStatus,
  PrismaClient,
  ProApprovalStatus,
  RecordSource,
  ServiceTier,
  UserRole,
  VehicleBodyType,
} from "@prisma/client";
import { prepareVehicleIdentifiers } from "../src/lib/crypto-core";
import { hashPassword } from "../src/lib/password-core";

const prisma = new PrismaClient();

const TURKEY_INSURANCE_COMPANIES = [
  { name: "Allianz Sigorta", code: "ALLIANZ" },
  { name: "Anadolu Sigorta", code: "ANADOLU" },
  { name: "AXA Sigorta", code: "AXA" },
  { name: "Türkiye Sigorta", code: "TURKIYE_SIGORTA" },
  { name: "Aksigorta", code: "AKSIGORTA" },
  { name: "Sompo Sigorta", code: "SOMPO" },
  { name: "HDI Sigorta", code: "HDI" },
  { name: "Mapfre Sigorta", code: "MAPFRE" },
  { name: "Quick Sigorta", code: "QUICK" },
  { name: "Doğa Sigorta", code: "DOGA" },
  { name: "Neova Katılım Sigorta", code: "NEOVA" },
  { name: "Ray Sigorta", code: "RAY" },
] as const;

const MAINTENANCE_CATEGORIES = [
  {
    slug: "periyodik-bakim",
    name: "Periyodik Bakım",
    description: "Kilometre ve yıl bazlı standart üretici periyodik bakımı",
    defaultIntervalKm: 15000,
    defaultIntervalMonths: 12,
    sortOrder: 1,
  },
  {
    slug: "yag-filtre",
    name: "Motor Yağı & Filtre Değişimi",
    description: "Motor yağı, yağ, hava, yakıt ve polen filtresi değişimleri",
    defaultIntervalKm: 10000,
    defaultIntervalMonths: 12,
    sortOrder: 2,
  },
  {
    slug: "fren-sistemi",
    name: "Fren Sistemi (Balata / Disk / Hidrolik)",
    description: "Ön-arka balata, disk değişimi ve fren hidroliği kontrolü",
    defaultIntervalKm: 30000,
    defaultIntervalMonths: 24,
    sortOrder: 3,
  },
  {
    slug: "triger-kayis",
    name: "Triger & V Kayışı Seti",
    description: "Triger kayışı/zinciri, devirdaim ve gergi bilyası bakımı",
    defaultIntervalKm: 90000,
    defaultIntervalMonths: 60,
    sortOrder: 4,
  },
  {
    slug: "lastik-rot-balans",
    name: "Lastik & Rot-Balans",
    description: "Mevsimlik lastik değişimi, rot ve balans ayarları",
    defaultIntervalKm: 15000,
    defaultIntervalMonths: 12,
    sortOrder: 5,
  },
  {
    slug: "aku-elektrik",
    name: "Akü & Elektrik Sistemi",
    description: "Akü değişimi, alternatör, marş motoru ve aydınlatma",
    defaultIntervalKm: null,
    defaultIntervalMonths: 36,
    sortOrder: 6,
  },
  {
    slug: "klima-bakim",
    name: "Klima Gazı & Dezenfeksiyon",
    description: "Klima gaz dolumu, kompresör kontrolü ve ozon temizliği",
    defaultIntervalKm: 20000,
    defaultIntervalMonths: 12,
    sortOrder: 7,
  },
  {
    slug: "sanziman-bakim",
    name: "Şanzıman & Kavrama Bakımı",
    description: "Otomatik/manuel şanzıman yağı, mekatronik ve baskı-balata",
    defaultIntervalKm: 60000,
    defaultIntervalMonths: 48,
    sortOrder: 8,
  },
  {
    slug: "on-duzen-suspansiyon",
    name: "Ön Düzen & Süspansiyon",
    description: "Amortisör, salıncak, rotil ve Z-rot kontrolleri",
    defaultIntervalKm: 40000,
    defaultIntervalMonths: 24,
    sortOrder: 9,
  },
  {
    slug: "ekspertiz-genel-kontrol",
    name: "Genel Kontrol & Diagnostik",
    description: "OBD arıza tespiti, mevsimlik veya uzun yol öncesi kontrol",
    defaultIntervalKm: 15000,
    defaultIntervalMonths: 12,
    sortOrder: 10,
  },
] as const;

function currentPeriodMonth(): string {
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

async function main() {
  const pilotPasswordHash = hashPassword("Serviq2026!");

  for (const company of TURKEY_INSURANCE_COMPANIES) {
    await prisma.insuranceCompany.upsert({
      where: { code: company.code },
      update: { name: company.name, isActive: true },
      create: {
        name: company.name,
        code: company.code,
        offersKasko: true,
        offersTrafik: true,
        isActive: true,
      },
    });
  }

  for (const category of MAINTENANCE_CATEGORIES) {
    await prisma.maintenanceCategory.upsert({
      where: { slug: category.slug },
      update: {
        name: category.name,
        description: category.description,
        defaultIntervalKm: category.defaultIntervalKm,
        defaultIntervalMonths: category.defaultIntervalMonths,
        sortOrder: category.sortOrder,
        isActive: true,
      },
      create: category,
    });
  }

  const superAdmin = await prisma.user.upsert({
    where: { phone: "+905000000001" },
    update: {
      fullName: "SERVIQ Süper Admin",
      email: "admin@serviq.tr",
      passwordHash: pilotPasswordHash,
      role: UserRole.PLATFORM_ADMIN,
    },
    create: {
      phone: "+905000000001",
      fullName: "SERVIQ Süper Admin",
      email: "admin@serviq.tr",
      passwordHash: pilotPasswordHash,
      role: UserRole.PLATFORM_ADMIN,
    },
  });

  const pilotServiceOwner = await prisma.user.upsert({
    where: { phone: "+905320000002" },
    update: {
      fullName: "Mehmet Şentürk",
      email: "info@senturkotopilot.tr",
      passwordHash: pilotPasswordHash,
      role: UserRole.SERVICE_ADMIN,
    },
    create: {
      phone: "+905320000002",
      fullName: "Mehmet Şentürk",
      email: "info@senturkotopilot.tr",
      passwordHash: pilotPasswordHash,
      role: UserRole.SERVICE_ADMIN,
    },
  });

  const trialEndsAt = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000);
  const pilotService = await prisma.serviceCenter.upsert({
    where: { id: "pilot-senturk-oto-servis" },
    update: {
      ownerId: pilotServiceOwner.id,
      name: "Şentürk Oto Servis",
      city: "İstanbul",
      district: "Ümraniye",
      tier: ServiceTier.PRO,
      proStatus: ProApprovalStatus.TRIAL,
      trialEndsAt,
      isVerified: true,
      googlePlaceId: "ChIJ_PILOT_SENTURK_UMRANIYE",
      phone: "+90 216 555 01 02",
      address: "Atatürk Mah. Alemdağ Cad. No:142 Ümraniye/İstanbul",
      latitude: 41.0226,
      longitude: 29.0972,
    },
    create: {
      id: "pilot-senturk-oto-servis",
      ownerId: pilotServiceOwner.id,
      name: "Şentürk Oto Servis",
      city: "İstanbul",
      district: "Ümraniye",
      tier: ServiceTier.PRO,
      proStatus: ProApprovalStatus.TRIAL,
      trialEndsAt,
      isVerified: true,
      googlePlaceId: "ChIJ_PILOT_SENTURK_UMRANIYE",
      phone: "+90 216 555 01 02",
      address: "Atatürk Mah. Alemdağ Cad. No:142 Ümraniye/İstanbul",
      latitude: 41.0226,
      longitude: 29.0972,
    },
  });

  // Second pilot service (BASIC tier) to demonstrate Zero-Knowledge cross-service history lock
  const basicServiceOwner = await prisma.user.upsert({
    where: { phone: "+905320000004" },
    update: {
      fullName: "Ali Kaya",
      email: "info@anadolubasic.tr",
      passwordHash: pilotPasswordHash,
      role: UserRole.SERVICE_ADMIN,
    },
    create: {
      phone: "+905320000004",
      fullName: "Ali Kaya",
      email: "info@anadolubasic.tr",
      passwordHash: pilotPasswordHash,
      role: UserRole.SERVICE_ADMIN,
    },
  });

  const basicService = await prisma.serviceCenter.upsert({
    where: { id: "pilot-anadolu-basic-servis" },
    update: {
      ownerId: basicServiceOwner.id,
      name: "Anadolu Basic Oto",
      city: "İstanbul",
      district: "Kartal",
      tier: ServiceTier.BASIC,
      proStatus: ProApprovalStatus.NONE,
      trialEndsAt: null,
      isVerified: true,
      googlePlaceId: "ChIJ_PILOT_ANADOLU_KARTAL",
      phone: "+90 216 555 01 04",
      address: "Kordonboyu Mah. Ankara Cad. No:58 Kartal/İstanbul",
      latitude: 40.8886,
      longitude: 29.1856,
    },
    create: {
      id: "pilot-anadolu-basic-servis",
      ownerId: basicServiceOwner.id,
      name: "Anadolu Basic Oto",
      city: "İstanbul",
      district: "Kartal",
      tier: ServiceTier.BASIC,
      proStatus: ProApprovalStatus.NONE,
      trialEndsAt: null,
      isVerified: true,
      googlePlaceId: "ChIJ_PILOT_ANADOLU_KARTAL",
      phone: "+90 216 555 01 04",
      address: "Kordonboyu Mah. Ankara Cad. No:58 Kartal/İstanbul",
      latitude: 40.8886,
      longitude: 29.1856,
    },
  });

  const periodMonth = currentPeriodMonth();
  await prisma.serviceAnalytics.upsert({
    where: {
      serviceCenterId_periodMonth: {
        serviceCenterId: pilotService.id,
        periodMonth,
      },
    },
    update: {
      totalWorkOrders: 18,
      verifiedRecordsCount: 16,
      completedRecallsCount: 4,
      avgVehicleKm: 78500,
      topCategorySlug: "periyodik-bakim",
      brandBreakdownJson: {
        Volkswagen: 5,
        Renault: 4,
        Fiat: 4,
        Toyota: 3,
        Ford: 2,
      },
    },
    create: {
      serviceCenterId: pilotService.id,
      periodMonth,
      totalWorkOrders: 18,
      verifiedRecordsCount: 16,
      completedRecallsCount: 4,
      avgVehicleKm: 78500,
      topCategorySlug: "periyodik-bakim",
      brandBreakdownJson: {
        Volkswagen: 5,
        Renault: 4,
        Fiat: 4,
        Toyota: 3,
        Ford: 2,
      },
    },
  });

  const sampleOwner = await prisma.user.upsert({
    where: { phone: "+905320000003" },
    update: {
      fullName: "Engin Çelik",
      email: "engin@serviq.tr",
      passwordHash: pilotPasswordHash,
      role: UserRole.OWNER,
    },
    create: {
      phone: "+905320000003",
      fullName: "Engin Çelik",
      email: "engin@serviq.tr",
      passwordHash: pilotPasswordHash,
      role: UserRole.OWNER,
    },
  });

  const pilotIdentifiers = prepareVehicleIdentifiers("WVWZZZ1KZAW123456", "34SRQ2026");

  const pilotVehicle = await prisma.vehicle.upsert({
    where: { id: "pilot-vehicle-vw-golf" },
    update: {
      ownerId: sampleOwner.id,
      vinEncrypted: pilotIdentifiers.vinEncrypted,
      vinHash: pilotIdentifiers.vinHash,
      plateEncrypted: pilotIdentifiers.plateEncrypted,
      plateHash: pilotIdentifiers.plateHash,
      brand: "Volkswagen",
      model: "Golf",
      year: 2022,
      bodyType: VehicleBodyType.HATCHBACK,
      currentKm: 54200,
    },
    create: {
      id: "pilot-vehicle-vw-golf",
      ownerId: sampleOwner.id,
      vinEncrypted: pilotIdentifiers.vinEncrypted,
      vinHash: pilotIdentifiers.vinHash,
      plateEncrypted: pilotIdentifiers.plateEncrypted,
      plateHash: pilotIdentifiers.plateHash,
      brand: "Volkswagen",
      model: "Golf",
      year: 2022,
      bodyType: VehicleBodyType.HATCHBACK,
      currentKm: 54200,
    },
  });

  await prisma.vehicleConsent.upsert({
    where: { id: "pilot-consent-golf-history" },
    update: {
      vehicleId: pilotVehicle.id,
      grantedByUserId: sampleOwner.id,
      scope: ConsentScope.SERVICE_HISTORY_READ,
      status: ConsentStatus.ACTIVE,
      revokedAt: null,
    },
    create: {
      id: "pilot-consent-golf-history",
      vehicleId: pilotVehicle.id,
      grantedByUserId: sampleOwner.id,
      scope: ConsentScope.SERVICE_HISTORY_READ,
      status: ConsentStatus.ACTIVE,
    },
  });

  const catPeriyodik = await prisma.maintenanceCategory.findUnique({
    where: { slug: "periyodik-bakim" },
  });
  const catFren = await prisma.maintenanceCategory.findUnique({
    where: { slug: "fren-sistemi" },
  });
  const catKlima = await prisma.maintenanceCategory.findUnique({
    where: { slug: "klima-bakim" },
  });

  await prisma.maintenanceRecord.upsert({
    where: { id: "pilot-rec-1" },
    update: {
      vehicleId: pilotVehicle.id,
      serviceCenterId: pilotService.id,
      categoryId: catPeriyodik?.id ?? null,
      source: RecordSource.SERVICE_VERIFIED,
      title: "Periyodik Yağ & Filtre Bakımı",
      description: "5W-30 sentetik motor yağı, yağ ve hava filtresi değişimi.",
      kmAtService: 45100,
      odometerPhotoUrl: "/icons/icon.svg",
      nextServiceKm: 60000,
      performedAt: new Date("2026-04-12T10:00:00Z"),
    },
    create: {
      id: "pilot-rec-1",
      vehicleId: pilotVehicle.id,
      serviceCenterId: pilotService.id,
      categoryId: catPeriyodik?.id ?? null,
      source: RecordSource.SERVICE_VERIFIED,
      title: "Periyodik Yağ & Filtre Bakımı",
      description: "5W-30 sentetik motor yağı, yağ ve hava filtresi değişimi.",
      kmAtService: 45100,
      odometerPhotoUrl: "/icons/icon.svg",
      nextServiceKm: 60000,
      performedAt: new Date("2026-04-12T10:00:00Z"),
    },
  });

  await prisma.maintenanceRecord.upsert({
    where: { id: "pilot-rec-2" },
    update: {
      vehicleId: pilotVehicle.id,
      serviceCenterId: basicService.id,
      categoryId: catFren?.id ?? null,
      source: RecordSource.SERVICE_VERIFIED,
      title: "Ön Fren Balata & Disk Değişimi",
      description: "Ön takım disk ve seramik balata seti yenilendi.",
      kmAtService: 38400,
      odometerPhotoUrl: "/icons/icon.svg",
      performedAt: new Date("2025-11-18T14:30:00Z"),
    },
    create: {
      id: "pilot-rec-2",
      vehicleId: pilotVehicle.id,
      serviceCenterId: basicService.id,
      categoryId: catFren?.id ?? null,
      source: RecordSource.SERVICE_VERIFIED,
      title: "Ön Fren Balata & Disk Değişimi",
      description: "Ön takım disk ve seramik balata seti yenilendi.",
      kmAtService: 38400,
      odometerPhotoUrl: "/icons/icon.svg",
      performedAt: new Date("2025-11-18T14:30:00Z"),
    },
  });

  await prisma.maintenanceRecord.upsert({
    where: { id: "pilot-rec-3" },
    update: {
      vehicleId: pilotVehicle.id,
      serviceCenterId: pilotService.id,
      categoryId: catKlima?.id ?? null,
      source: RecordSource.SERVICE_VERIFIED,
      title: "Klima Gazı & Polen Filtresi",
      description: "R1234yf klima gaz dolumu ve karbon polen filtresi değişimi.",
      partsSummary: "R1234yf Gaz, Karbon Polen Filtresi",
      kmAtService: 51000,
      odometerPhotoUrl: "/icons/icon.svg",
      nextServiceKm: 60000,
      performedAt: new Date("2026-09-05T09:15:00Z"),
    },
    create: {
      id: "pilot-rec-3",
      vehicleId: pilotVehicle.id,
      serviceCenterId: pilotService.id,
      categoryId: catKlima?.id ?? null,
      source: RecordSource.SERVICE_VERIFIED,
      title: "Klima Gazı & Polen Filtresi",
      description: "R1234yf klima gaz dolumu ve karbon polen filtresi değişimi.",
      partsSummary: "R1234yf Gaz, Karbon Polen Filtresi",
      kmAtService: 51000,
      odometerPhotoUrl: "/icons/icon.svg",
      nextServiceKm: 60000,
      performedAt: new Date("2026-09-05T09:15:00Z"),
    },
  });

  // Anonymized ServiceAnalyticsLog entries (zero VIN/plate/user PII)
  const now = Date.now();
  const sampleLogs = [
    {
      id: "pilot-alog-1",
      serviceCenterId: pilotService.id,
      vehicleBrand: "Volkswagen",
      vehicleModel: "Golf",
      categorySlug: "periyodik-bakim",
      operationTitle: "Periyodik Yağ & Filtre Bakımı",
      partsSummary: "5W-30 Castrol Edge, Mann Yağ & Hava Filtresi",
      performedAt: new Date(now - 2 * 60 * 60 * 1000),
    },
    {
      id: "pilot-alog-2",
      serviceCenterId: pilotService.id,
      vehicleBrand: "Renault",
      vehicleModel: "Megane",
      categorySlug: "fren-sistemi",
      operationTitle: "Fren Sistemi (Balata / Disk / Hidrolik)",
      partsSummary: "Bosch Ön Balata Takımı, DOT4 Hidrolik",
      performedAt: new Date(now - 3 * 24 * 60 * 60 * 1000),
    },
    {
      id: "pilot-alog-3",
      serviceCenterId: pilotService.id,
      vehicleBrand: "Fiat",
      vehicleModel: "Egea",
      categorySlug: "triger-kayis",
      operationTitle: "Triger & V Kayışı Seti",
      partsSummary: "INA Triger Seti + Devirdaim Pompası",
      performedAt: new Date(now - 15 * 24 * 60 * 60 * 1000),
    },
    {
      id: "pilot-alog-4",
      serviceCenterId: basicService.id,
      vehicleBrand: "Volkswagen",
      vehicleModel: "Golf",
      categorySlug: "fren-sistemi",
      operationTitle: "Ön Fren Balata & Disk Değişimi",
      partsSummary: "TRW Ön Disk & Seramik Balata",
      performedAt: new Date(now - 5 * 24 * 60 * 60 * 1000),
    },
  ];

  for (const log of sampleLogs) {
    await prisma.serviceAnalyticsLog.upsert({
      where: { id: log.id },
      update: {
        serviceCenterId: log.serviceCenterId,
        vehicleBrand: log.vehicleBrand,
        vehicleModel: log.vehicleModel,
        categorySlug: log.categorySlug,
        operationTitle: log.operationTitle,
        partsSummary: log.partsSummary,
        performedAt: log.performedAt,
      },
      create: log,
    });
  }

  // Insurance partners for Şentürk Oto Servis (PRO)
  const partnerCodes = ["ALLIANZ", "ANADOLU", "AXA", "TURKIYE_SIGORTA"];
  for (const code of partnerCodes) {
    const ins = await prisma.insuranceCompany.findUnique({ where: { code } });
    if (ins) {
      await prisma.serviceInsurancePartner.upsert({
        where: {
          serviceCenterId_insuranceCompanyId: {
            serviceCenterId: pilotService.id,
            insuranceCompanyId: ins.id,
          },
        },
        update: {},
        create: {
          serviceCenterId: pilotService.id,
          insuranceCompanyId: ins.id,
        },
      });
    }
  }

  // Reviews & Service Replies on Şentürk Oto Servis
  await prisma.serviceReview.upsert({
    where: { id: "pilot-rev-1" },
    update: {
      serviceCenterId: pilotService.id,
      authorUserId: sampleOwner.id,
      rating: 5,
      comment:
        "Kadran fotoğrafı ve parça listesini WhatsApp linkiyle hemen paylaştılar, çok şeffaf bir servis.",
      serviceReply:
        "Güveniniz için teşekkür ederiz Engin Bey, aracınızı iyi günlerde kullanın.",
      repliedAt: new Date("2026-09-06T11:00:00Z"),
    },
    create: {
      id: "pilot-rev-1",
      serviceCenterId: pilotService.id,
      authorUserId: sampleOwner.id,
      rating: 5,
      comment:
        "Kadran fotoğrafı ve parça listesini WhatsApp linkiyle hemen paylaştılar, çok şeffaf bir servis.",
      serviceReply:
        "Güveniniz için teşekkür ederiz Engin Bey, aracınızı iyi günlerde kullanın.",
      repliedAt: new Date("2026-09-06T11:00:00Z"),
    },
  });

  await prisma.serviceReview.upsert({
    where: { id: "pilot-rev-2" },
    update: {
      serviceCenterId: pilotService.id,
      authorUserId: sampleOwner.id,
      rating: 5,
      comment: "Sıfır bilgi oturumuyla hızlı ve temiz bakım yapıldı.",
    },
    create: {
      id: "pilot-rev-2",
      serviceCenterId: pilotService.id,
      authorUserId: sampleOwner.id,
      rating: 5,
      comment: "Sıfır bilgi oturumuyla hızlı ve temiz bakım yapıldı.",
    },
  });

  // Active RECALL_CONTACT consent for pilot vehicle + Şentürk Oto Servis
  await prisma.vehicleConsent.upsert({
    where: { id: "pilot-consent-golf-recall" },
    update: {
      vehicleId: pilotVehicle.id,
      grantedByUserId: sampleOwner.id,
      serviceCenterId: pilotService.id,
      scope: ConsentScope.RECALL_CONTACT,
      status: ConsentStatus.ACTIVE,
      revokedAt: null,
    },
    create: {
      id: "pilot-consent-golf-recall",
      vehicleId: pilotVehicle.id,
      grantedByUserId: sampleOwner.id,
      serviceCenterId: pilotService.id,
      scope: ConsentScope.RECALL_CONTACT,
      status: ConsentStatus.ACTIVE,
    },
  });

  await prisma.auditLog.upsert({
    where: { id: "pilot-audit-1" },
    update: {
      actorUserId: superAdmin.id,
      actorRole: UserRole.PLATFORM_ADMIN,
      action: "PILOT_SERVICE_INITIALIZED",
      targetType: "ServiceCenter",
      targetId: pilotService.id,
      metadataJson: { tier: "PRO", trialDays: 90 },
    },
    create: {
      id: "pilot-audit-1",
      actorUserId: superAdmin.id,
      actorRole: UserRole.PLATFORM_ADMIN,
      action: "PILOT_SERVICE_INITIALIZED",
      targetType: "ServiceCenter",
      targetId: pilotService.id,
      metadataJson: { tier: "PRO", trialDays: 90 },
    },
  });

  await prisma.serviceCampaign.upsert({
    where: { id: "pilot-campaign-1" },
    update: {
      serviceCenterId: pilotService.id,
      title: "Kışlık Periyodik Bakımda %20 İndirim",
      discountBadge: "%20 İNDİRİM",
      description:
        "Motor yağı, filtre seti ve antifriz kontrolü dahil kampanyalı bakım.",
      validUntil: new Date(Date.now() + 45 * 24 * 60 * 60 * 1000),
      isActive: true,
    },
    create: {
      id: "pilot-campaign-1",
      serviceCenterId: pilotService.id,
      title: "Kışlık Periyodik Bakımda %20 İndirim",
      discountBadge: "%20 İNDİRİM",
      description:
        "Motor yağı, filtre seti ve antifriz kontrolü dahil kampanyalı bakım.",
      validUntil: new Date(Date.now() + 45 * 24 * 60 * 60 * 1000),
      isActive: true,
    },
  });

  await prisma.serviceMessage.upsert({
    where: { id: "pilot-msg-1" },
    update: {
      serviceCenterId: pilotService.id,
      senderUserId: sampleOwner.id,
      subject: "60.000 km Periyodik Bakım",
      body: "Merhaba, Volkswagen Golf aracım için periyodik bakım randevusu ve ortalama süre bilgisi alabilir miyim?",
    },
    create: {
      id: "pilot-msg-1",
      serviceCenterId: pilotService.id,
      senderUserId: sampleOwner.id,
      subject: "60.000 km Periyodik Bakım",
      body: "Merhaba, Volkswagen Golf aracım için periyodik bakım randevusu ve ortalama süre bilgisi alabilir miyim?",
    },
  });

  console.log("SERVIQ seed completed:", {
    insuranceCompanies: TURKEY_INSURANCE_COMPANIES.length,
    maintenanceCategories: MAINTENANCE_CATEGORIES.length,
    superAdminPhone: superAdmin.phone,
    proPilotService: pilotService.name,
    basicPilotService: basicService.name,
    sampleOwnerPhone: sampleOwner.phone,
    pilotVehicle: `${pilotVehicle.brand} ${pilotVehicle.model}`,
    recordsSeeded: 3,
    periodMonth,
  });
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
