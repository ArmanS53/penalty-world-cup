# Penalty World Cup 2026 V4

Tek bir kullanıcı sitesi üzerinden üç bölgesel oyun sunucusuna bağlanan online penaltı oyunu.

## Tek kullanıcı bağlantısı

`https://pwc26-armansivri-eu-0726.onrender.com`

## Mimari

- Ana site + Avrupa oyunu: Frankfurt
- Asya oyunu: Singapur
- Amerika oyunu: Virginia
- Hesap/arkadaşlık API: Frankfurt
- Mevcut Render PostgreSQL veritabanı

## Test

```bash
npm test
```

Testler; giriş/kayıt butonlarını, hesap akışını, arkadaşlık/maç davetini,
tek-site bağlantı sözleşmesini ve WebSocket oyun akışını kontrol eder.

Kurulum için `KURULUM_ADIM_ADIM_TR.txt` dosyasını kullan.
