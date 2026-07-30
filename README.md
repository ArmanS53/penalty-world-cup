# Penalty World Cup 2026 — Realistic Browser V11

Mevcut offline turnuva, online oda, hesap, arkadaşlık, üç bölgesel sunucu,
takım yetenekleri, falso, ayrı şut yüksekliği ve mobil kaydırma kontrollerini
koruyan; maç grafiklerini Plan A yaklaşımıyla baştan geliştiren sürüm.

## V11 grafik yenilikleri

- Ayrıntılı gece stadyumu, tribün katları ve projektör ışıkları
- Perspektifli çim saha, saha çizgileri ve reklam panoları
- Derinlikli kale direkleri ve perspektifli file
- Kukla yerine eklemli ve gölgeli insan kaleci
- Şut ekranında arkadan görünen futbolcu
- Kaleci ekranında koşu ve vuruş animasyonlu futbolcu
- Gerçekçi birinci şahıs kaleci kolları ve eldivenleri
- Küresel ışık, panel dikişleri, gölge ve dönüş efekti olan futbol topu
- Offline ve online modda aynı görsel motor
- Performans için önbelleğe alınmış statik stadyum arka planı

## Masaüstü kontrolleri

- Fare veya A/D: nişan
- W/S: şut yüksekliği
- Sol/Sağ ok: falso
- Space: yalnızca şut gücü
- Kaleciyken fare: eldivenler

## Mobil kontroller

- Kaleye dokun: nişan
- Dikey kaydır: yükseklik
- Yatay kaydır: falso
- Şut düğmesine basılı tut: güç
- Kaleciyken parmakla sürükle: eldivenler

## Bilgisayar tarayıcısında test

Mac'te `START_LOCAL_MAC.command` dosyasını çalıştır veya Terminalde:

```bash
npm start
```

Ardından tarayıcıda:

```text
http://localhost:3000
```

adresini aç.

## Testler

```bash
npm test
```

V11 paketi sözdizimi, offline/online akış, hesap, oda, takım ratingleri,
mobil hareketler, Android başlangıç yapısı ve gerçekçi grafik bağlantı
testlerinden geçirilmiştir.
