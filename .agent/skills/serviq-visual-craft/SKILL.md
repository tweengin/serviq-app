---
name: serviq-visual-craft
description: UI/UX Pro Max ve Frontend Design ilkelerinin SERVIQ B2B2C sanayi ve sürücü arayüzleri için uygulanmış görsel zanaat kuralları.
---

# SERVIQ — Görsel Zanaat ve Arayüz Kuralları

Bu belge, `ui-ux-pro-max` ve `frontend-design` yaklaşımlarını SERVIQ platformunun sanayi ve son kullanıcı deneyimine uyarlar.

## 1. "Usta Okumaz, Görerek Anlar" İlkesi
- Uzun paragraflar veya küçük ("sinek gibi") açıklamalar yerine **büyük görsel Bento arayüz kartları**, rozetler, ikonlar ve canlı önizleme balonları kullanılır.
- Gövde metinleri en az `14px` (`text-sm`), önemli özetler `15px–16px` (`text-base`) boyutunda tutulur.
- Tüm tıklanabilir aksiyonlar sanayide eldivenle veya tek elle kullanım için en az `48px` (`min-h-12`) yüksekliğinde olur.

## 2. Kusursuz Stüdyo Görseli (Kutu İzi Olmadan)
- Araç stüdyo PNG görselleri (`hatchback.png`, `sedan.png`, `suv.png`) asla dikdörtgen çerçeve iziyle görünmemelidir.
- Kart arka planıyla uyumlu `#EEF4FC` stüdyo tonu ve radial kenar yumuşatma maskesi (`[mask-image:radial-gradient(ellipse_78%_76%_at_50%_52%,black_58%,transparent_96%)]`) birlikte uygulanır.

## 3. Otoriter Üst Alan & Dengeli Çağrı Butonları
- Kurumsal landing üst bandı koyu lacivert (`#101A2B`) zemin üzerinde yüksek kontrastlı büyük SERVIQ logosu ve sosyal medya güven bağlantıları ile otorite verir.
- İki ana giriş butonu anlam olarak dengeli ve net olur:
  - **"Araç Sahibi Hesabı Aç"** (takip edilme hissi uyandıran ifadeler yerine sahiplik vurgusu)
  - **"Servis Hesabı Aç"**

## 4. Kesin Terminoloji Kuralları
- **Şase / Şase No:** Kullanıcıya görünen hiçbir ekranda `VIN` kısaltması yazılmaz.
- **Serviste:** İş emri ve kamera akışlarında `kapıda` yerine **"serviste"** ifadesi kullanılır.
- **Geçmiş Erişimi:** Rakip servislerin kayıtlarını gözetleme algısı yaratacak ifadeler yerine **"Servise gelen aracın tüm bakım geçmişi"** ifadesi kullanılır.

## 5. Çapraz Tarayıcı Mobil Form & Taşma Kuralları (iOS Safari + Android Chrome)
- **iOS Auto-Zoom Koruması:** Mobilde (`< 768px`) tüm `input`, `select` ve `textarea` alanları en az `16px` font boyutunda tutulur; böylece dokunulduğunda ekran yakınlaşıp üst bar dışarı taşmaz.
- **Tek Tip `<select>` Görünümü:** Tüm tarayıcılarda `appearance: none` + özel SVG ok ikonu ile `48px` (`min-h-12`) yükseklik ve köşe yuvarlaklığı korunur.
- **Yatay Taşma Kilidi:** Sticky header ve alt menüyü bozmamak için `overflow-x: hidden` yerine köklerde `overflow-x: clip` ve flex/grid sütunlarında `min-w-0` kullanılır.
