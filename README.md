# Görev — Innovex

`gorev.innovexdijital.com` üzerinde yayınlanmak üzere hazırlanmış, basit bir müşteri
görev takip panosu. Tek bir sahibi (Innovex) vardır; her müşteri için ayrı,
tahmin edilemeyecek kadar rastgele bir link üretilir ve o linki elinde
bulunduran herkes ilgili panoyu **salt okunur** görebilir.

## Kişi bazlı ana ekran

- **`/login`** — kişi seçilir (Gaye, Hakan, Canan…) + ortak ekip parolası
  (`OWNER_PASSWORD`). Kişiler `members` tablosundadır; Claude da bir kişi
  olarak kayıtlıdır (`isBot`, giriş yapamaz).
- **`/`** — giriş yapanın tek ekranı: bugün / yaklaşan / kontrol bekleyen /
  Claude'un işleri sekmeleri, haftalık takvim (görevler + saatli toplantılar),
  hızlı ekleme ve görev detayı (atama, kontrol eden, marka, plan günü/saati,
  son tarih, aciliyet, renk, işaret, yorumlar). Üstten başka bir kişinin ya
  da "Herkes"in ekranına geçilebilir.
- **`/markalar`** — eski marka panoları ve istatistikler (değişmedi).

### Claude için API (`Authorization: Bearer <API_KEY>`)

- `GET /api/tasks` — ana ekrandaki tüm görevler.
- `GET /api/members` — kişiler.
- `POST /api/tasks` — görev/toplantı ekler. Kişi ve marka isimle verilebilir:
  `{"title":"...","assignee":"Hakan","reviewer":"Gaye","board":"Aph","plannedFor":"2026-12-05","dueDate":"2026-12-10","priority":"urgent"}`;
  toplantı için `"kind":"meeting","plannedAt":"2026-12-05T14:00:00+03:00"`.
- `PATCH /api/tasks/:id`, `DELETE /api/tasks/:id`, `POST /api/tasks/:id/comments` (`{"body":"..."}`).

## Nasıl çalışır (marka panoları)

- **`/login`** — tek parola ile giriş (kullanıcı adı/e-posta yok). Parola
  `OWNER_PASSWORD` ortam değişkeninde tutulur.
- **`/`** — giriş yapan sahibin panosu: müşteri panoları listesi, yeni pano
  oluşturma, her panonun gizli linkini kopyalama, pano silme.
- **`/panolar/[id]`** — bir panonun tam yönetimi (görev ekleme, durum
  değiştirme, silme). Girişli sahip dışında kimse erişemez.
- **`/b/[gizli-slug]`** — müşteriyle paylaşılan, kimlik doğrulaması
  gerektirmeyen salt okunur görünüm. Slug, müşteri adından türetilen okunabilir
  bir önek + rastgele 8 karakterlik bir sonekten oluşur (örn.
  `aph-innovex-x8Hg27KU`) — bu sonek olmadan pano bulunamaz, dolayısıyla
  linki bilmeyen biri panoya erişemez.
- Her sayfa `X-Robots-Tag: noindex, nofollow` header'ı ve `/robots.txt` ile
  arama motorlarına tamamen kapalıdır.

### Görevlerin kaynağı

Bir görev iki şekilde eklenebilir:

1. **Manuel** — sahip, `/panolar/[id]` üzerinden panelden ekler.
2. **Claude** — `API_KEY` ortam değişkeni tanımlıysa, o anahtarla
   `Authorization: Bearer <API_KEY>` header'ı kullanılarak
   `POST /api/boards/:boardId/tasks` çağrılabilir; bu yolla eklenen görevler
   otomatik olarak "Claude" kaynaklı işaretlenir. Bu, bir Claude
   oturumunun (örn. bu projeyi yöneten Claude Code oturumunun) panoya
   doğrudan görev ekleyebilmesini sağlar — owner parolasını bilmesine gerek
   kalmadan.

## Kurulum

```bash
npm install
cp .env.example .env   # DATABASE_URL, OWNER_PASSWORD, SESSION_SECRET doldurulmalı
npm run prisma:migrate
npm run dev             # http://localhost:3000
```

### Ortam değişkenleri

| Değişken         | Zorunlu | Açıklama                                                          |
| ---------------- | ------- | ------------------------------------------------------------------ |
| `DATABASE_URL`   | Evet    | PostgreSQL bağlantı adresi.                                        |
| `OWNER_PASSWORD` | Evet    | `/login` sayfasındaki tek parola.                                  |
| `SESSION_SECRET` | Evet    | Oturum çerezini imzalamak için rastgele metin (`openssl rand -hex 32`). |
| `API_KEY`        | Hayır   | Tanımlıysa, Claude/otomasyonun görev eklemesine izin verir.         |

## Vercel'e deploy

Bu proje tek bir Next.js uygulamasıdır (frontend + API route'ları + Prisma),
ayrı bir backend servisi gerekmez:

1. Vercel'de bu repodan yeni bir proje oluştur.
2. Project Settings → Environment Variables altında yukarıdaki değişkenleri
   gir (`DATABASE_URL` için Vercel Postgres/Neon/Supabase gibi herhangi bir
   yönetilen Postgres kullanılabilir).
3. Migration'lar elle çalıştırılmaz — `npm run build` komutu
   (`prisma generate && prisma migrate deploy && next build`) her Vercel
   build'inde otomatik olarak bekleyen migration'ları uygular. Tek şart:
   build başlamadan önce `DATABASE_URL` tanımlı olmalı.
4. Project Settings → Domains altında `gorev.innovexdijital.com`'u ekle; Vercel
   sana ekleyeceğin bir CNAME/A kaydı gösterecek — bunu innovexdijital.com'un
   DNS sağlayıcısında tanımla.

## Klasör yapısı

```
prisma/schema.prisma       Board + Task modelleri
src/lib/auth.ts             Tek parolalı oturum + API anahtarı doğrulama
src/lib/slug.ts              Gizli pano linki üretimi
src/lib/tasks.ts             Prisma <-> API veri dönüşümü
src/app/login/                Giriş sayfası
src/app/page.tsx               Sahip panosu (pano listesi)
src/app/panolar/[boardId]/      Bir panonun tam yönetimi
src/app/b/[slug]/                 Salt okunur, gizli link ile erişilen görünüm
src/app/api/                       Route handler'lar
src/components/                     Paylaşılan UI (TaskBoard, formlar, vb.)
```
