---
name: serviq-qa-matrix
description: SERVIQ projesi için değişmez gerçek-hayat QA test matrisi: VIN×Plaka kimlik kuralları, plaka devri arşivi, 2. el sahiplik devri, KVKK fatura gizliliği, KM tutarlılığı, PRO/Basic sınırları ve e-posta aktivasyonu.
---

# SERVIQ Kalıcı QA & Mantık Doğrulama Matrisi

Her mimari, araç kabul, sahiplik veya bakım kaydı revizyonundan sonra aşağıdaki senaryoları sentetik test verileriyle uçtan uca doğrula ve test verilerini temizle.

## 1. VIN × Plaka Servis Kabul Kuralları (Şase = Değişmez Kimlik)
1. **Şase + Plaka eşleşir:** Mevcut araç oturumu açılır (`200`, `plateChangeDetected: false`).
2. **Aynı Şase + Farklı Plaka (sahipli araç):** Oturum açılır (`200`, `plateChangeDetected: true`, `plateChangeMode: "OWNER_PROPOSAL_SENT"`); `PlateChangeProposal` oluşturulur. Servis `update-unclaimed-plate` çağıramaz (`403`).
3. **Aynı Şase + Farklı Plaka (sahipsiz araç):** Oturum açılır (`200`, `plateChangeDetected: true`, `plateChangeMode: "UNCLAIMED_MISMATCH"`); eski plaka asla gösterilmez; servis tek tıkla `update-unclaimed-plate` ile güncelleyebilir (`200`).
4. **Farklı Şase + Eski Plaka (Kritik):** Eski araç **ASLA açılmaz!** `409 PLATE_BELONGS_TO_DIFFERENT_VIN` döner (`canOnboardWithPlateTransfer: true`).
5. **Plaka Devri Onaylı Kayıt (`confirmPlateReassignment: true`):** Eski aracın plakası `DEVREDILDI-<id>` olarak arşive çekilir (şase ve tüm bakım geçmişi korunur, eski sahibe gürültülü bildirim gönderilmez). Artık:
   - Sadece eski plaka girildiğinde **yeni araç** açılır.
   - Eski şase + yeni plaka girildiğinde **eski araç ve tüm bakım geçmişi** aynen yüklenir.
6. **Yalnızca Plaka:** Tek eşleşmede açılır; aynı plakada `>1` kayıt varsa `409 PLATE_AMBIGUOUS_VIN_REQUIRED` döner.

## 2. Sahiplik Doğrulama, 2. El Devir & KVKK
- Sahipsiz aracı sahiplenmede hem `vinHash` hem `plateHash` eşleşmesi zorunludur; yanlış plakada `409 UNCLAIMED_PLATE_MISMATCH`.
- Başkasına ait şasede `409 VEHICLE_OWNED_BY_OTHER` → kanıtlı `OwnershipClaimRequest`.
- Satıcı reddi → `DISPUTED_BY_OWNER` (Süper Admin incelemesine düşer).
- Atomik devirde eski sahibin rızaları `REVOKED` yapılır, teknik bakım geçmişi yeni sahibe kalır.
- **Sıkı KVKK Fatura Gizliliği:** Fatura görselini (`kind="invoice"`) yalnızca yükleyen kişi (`uploadedById === user.id`) görebilir (`200`); yeni 2. el alıcı, servisler ve **Süper Admin** kesinlikle **`403`** alır.

## 3. KM Tutarlılığı & Kanıt Görseli
- `nextServiceKm <= kmAtService` → hem arayüzde kilitlenir hem backend'de **`400 INVALID_NEXT_SERVICE_KM`**.
- `kmAtService < currentVehicleKm` → 2. adımda anında sarı uyarı + onay kutusu, backend'de **`409 KM_LOWER_THAN_PREVIOUS`**.
- Kadran Vision AI yalnızca gerçek araç gösterge paneli kabul eder; yanıt veremezse akışı çökertmeden `UNAVAILABLE` fallback döner.

## 4. Paket & E-posta Doğrulama Sınırları
- **PRO vs Basic:** Basic servisler usta ekleyemez (`403`), diğer servis kayıtlarını (`BASIC_TIER`) ve günlük/haftalık raporu göremez; anlık WhatsApp onay linki oluşturamaz (`403`).
- **Usta Gizliliği:** `performedByName` yalnızca kaydı giren kendi servisinde görünür; ortak havuzda diğer servislere **`null`** döner.
- **Yumuşak E-posta Aktivasyonu:** Doğrulanmamış kullanıcı (`email && !emailVerifiedAt`) giriş yapıp paneli kullanır, ancak yorum yazma ve sahiplik talebi oluşturmada **`403 EMAIL_VERIFICATION_REQUIRED`** alır; doğrulama sonrası açılır.
- **Tam-Sayfa Ruhsat OCR:** `/api/ocr/ruhsat` görseli RAM'de işler (DB'ye kaydetmez), anahtar/kota sorunu olursa kullanıcıya teknik hata göstermeden `{ ok: false, fallback: true }` döner.

## 5. Yayın & Güvenlik Kontrolü
- Her zaman `npm run typecheck` ve `npm run build` sıfır hata geçmelidir.
- `.env` ve yerel görseller (`asamalar.jpeg`, `hatalar/`, `icon-logo.jpeg`, `reklam.jpeg`) asla commit edilmez.
- `prisma/schema.prisma` değiştiyse Coolify Terminal'inden `npx prisma db push` hatırlatılır.
