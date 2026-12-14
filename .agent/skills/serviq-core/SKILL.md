---
name: serviq-core
description: Türkiye pazarı için B2B2C SERVIQ (Dijital Araç Geçmişi Ağı) projesinin değişmez mimari, tasarım sistemi, PWA ve Sıfır Bilgi (Zero-Knowledge) gizlilik kuralları.
---

# SERVIQ — Çekirdek Geliştirme ve Ürün Kuralları

Bu belge, SERVIQ platformunun tüm geliştirme aşamalarında bağlayıcı referanstır. Hiçbir özellik bu belgedeki güvenlik, gizlilik ve tasarım kurallarını esnetemez.

## 1. Teknoloji Yığını & Best Practices
- **Çatı:** Next.js App Router (TypeScript `strict: true`). Veri okuma ve hassas işlemler varsayılan olarak Server Components / Server Actions / Route Handlers içinde çalışır.
- **Stil:** Tailwind CSS v4 (`@theme inline` tasarım token'ları ile). Inline rastgele hex renkler yerine SERVIQ renk token'ları kullanılır.
- **Veritabanı & ORM:** PostgreSQL + Prisma ORM (`src/lib/prisma.ts` singleton). Lokal geliştirme ortamı `docker-compose.yml` ile ayağa kaldırılır.
- **PWA (Mağazasız Mobil Deneyim):**
  - Native `src/app/manifest.ts` + minimal `public/sw.js` kullanılır.
  - iOS ve Android cihazlarda "Ana Ekrana Ekle" (`display: standalone`) tam desteklenir.
  - Kamera/OCR akışları için HTTPS bağlamı ve `Permissions-Policy: camera=(self)` başlığı korunur.
  - Service Worker yalnızca statik ikon/kabuk varlıklarını önbelleğe alır; `/api/*` uçlarını veya kişisel araç/bakım verisi içeren HTML sayfalarını asla önbelleğe almaz.

## 2. SERVIQ Tasarım Sistemi
- **Slogan:** `SERVIQ — Akıllı Servis, Güvenli Yolculuk`
- **Renk Paleti:**
  - Deep Navy (`#101A2B`): Sol sabit masaüstü menü, otorite ve ana başlıklar (`--color-navy`).
  - Electric Blue (`#2457E6`): Ana CTA butonları ve aktif vurgular (`--color-electric`).
  - Digital Green (`#13B88A`): Onay ve "Doğrulandı" rozetleri (`--color-digital-green`).
  - Cloud White (`#F8FAFC`): Yüksek kontrastlı ana zemin (`--color-cloud`).
  - Slate Gray (`#64748B`): İkincil metin ve etiketler (`--color-slate-muted`).
  - Amber (`#F59E0B`): Yaklaşan bakım uyarıları (`--color-amber-warn`).
- **Navigasyon ve Dokunma Alanları:**
  - Mobil PWA'da altta sabit **4'lü navigasyon**: `Ana Sayfa`, `Araçlarım`, `Servisler`, `Profil`.
  - Sanayi ortamında tek elle ve eldivenle rahat kullanım için tüm etkileşimli butonlar ve navigasyon öğeleri en az `48px` (`min-h-12`) dokunma alanına sahip olur; yüksek kontrastlı açık tema esastır.
  - Masaüstünde (`lg:` ve üzeri) solda sabit koyu lacivert (`#101A2B`) sidebar yer alır.
- **Landing Page:** Az metinli, görsel odaklı, kurumsal ve sade; yalnızca iki ana giriş sunar: **"Aracımı Takip Et"** ve **"Servis Hesabı Aç"**.

## 3. Değişmez Gizlilik ve Ürün Kuralları
- **Çift Katmanlı Hassas Veri Koruması (`src/lib/crypto.ts`):**
  - Şase numarası (VIN) ve plaka veritabanında `AES-256-GCM` ile şifreli (`vinEncrypted`, `plateEncrypted`) saklanır.
  - Arama ve tekillik kontrolü için sunucu taraflı gizli anahtarlı `HMAC-SHA256` özetleri (`vin_hash`, `plate_hash`) kullanılır.
  - Düz metin VIN veya plaka veritabanına, sunucu loglarına, URL parametrelerine veya istemci `localStorage`/`sessionStorage` alanlarına **asla** yazılmaz.
- **Sıfır Bilgi (Zero-Knowledge) Servis Erişimi:**
  - Servis ekranlarında ham VIN ve plaka gösterilmez ve servis tarafında kalıcı olarak saklanmaz.
  - Servis, bir araca yalnızca araç fiilen servisteyken kamera/OCR ile açılan geçici iş emri oturumu (`WorkOrderSession`) süresince erişebilir.
  - Araç teslim edildiğinde veya süre dolduğunda oturum kapanır ve servisin araç geçmişine erişimi kesilir.
- **Fiziksel QR Etiket YOKTUR:**
  - Araç üstüne yapıştırılan fiziksel QR etiket veya barkod bulunmaz. Tüm akış kamera/OCR taraması, WhatsApp/SMS doğrulama linki ve uygulama içi dijital ekranlar üzerinden yürür.
- **Servis Paket Modeli:**
  - `BASIC` (Ücretsiz): Temel iş emri ve doğrulanmış bakım kaydı girişi.
  - `PRO` (İlk 3 ay ücretsiz deneme, sonrası ücretli / admin onaylı): Gelişmiş servis yönetimi, hatırlatmalar ve raporlama (`ProApprovalStatus`: `NONE`, `TRIAL`, `PENDING_APPROVAL`, `ACTIVE`, `EXPIRED`).
- **Zorunlu Fotoğraf Kanıtı:**
  - **Servis bakım kaydı (`SERVICE_VERIFIED`):** Kilometre kadranı fotoğrafı (`odometerPhotoUrl`) zorunludur.
  - **Araç sahibi beyan kaydı (`OWNER_DECLARATION`):** Kilometre kadranı fotoğrafı (`odometerPhotoUrl`) + fatura/işlem fotoğrafı (`invoicePhotoUrl`) birlikte zorunludur.
