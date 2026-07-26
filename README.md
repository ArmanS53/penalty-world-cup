# Penalty World Cup 2026 — Complete Online System

Bu sürüm üç bölgesel oyun sunucusu, kullanıcı hesabı, arkadaşlık ve doğrudan maç daveti sistemini birlikte içerir.

## Mimari

- `server.js`: Bölgesel WebSocket oyun sunucusu ve web dosyaları
- `account-server.js`: Hesap, giriş, arkadaş ve maç daveti API'si
- `account-store.js`: PostgreSQL veri katmanı ve yerel test belleği
- `public/index.html`: Ana menü ve offline turnuva
- `public/online.html`: Online kullanıcı arayüzü
- `public/online-client.js`: Hesap, arkadaş, bölge ve oyun istemcisi
- `public/app-config.js`: Canlı Render servis adresleri
- `render.yaml`: Mevcut Render PostgreSQL veritabanını kullanan Blueprint
- `render-new-workspace.yaml`: Boş bir workspace için veritabanı da oluşturan alternatif Blueprint

## Canlı servisler

- Hesap API: `pwc26-armansivri-account-0726` — Frankfurt
- Avrupa: `pwc26-armansivri-eu-0726` — Frankfurt
- Asya: `pwc26-armansivri-asia-0726` — Singapur
- Amerika: `pwc26-armansivri-us-0726` — Virginia

## Hesap güvenliği

- Kullanıcı adı + şifre
- Şifreler `scrypt` ile salt eklenerek hashlenir
- Sunucuda düz şifre saklanmaz
- Oturum anahtarlarının yalnız hash değerleri veritabanında tutulur
- Hesap API'sinde CORS izin listesi ve temel hız sınırı bulunur
- Tablolar mevcut veritabanında ayrı `pwc26` şemasına kurulur

## Test

```bash
npm test
```

Bu komut şunları test eder:

- JavaScript sözdizimi
- İki kullanıcı kayıt/giriş akışı
- Arkadaşlık isteği ve kabulü
- Doğrudan maç daveti
- İki WebSocket oyuncusuyla oda kurma, katılma, hazır olma ve şut sonucu

Kurulum için `KURULUM_ADIM_ADIM_TR.txt` dosyasını okuyun.
