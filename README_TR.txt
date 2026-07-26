PENALTY WORLD CUP 2026 — BİRLEŞİK OFFLINE + ONLINE SÜRÜM

ANA MENÜ
- BAŞLA: Tek oyunculu offline Dünya Kupası turnuvası
- DEVAM ET: Kayıtlı offline turnuva varsa görünür
- ONLINE: Gerçek internet üzerinden iki oyunculu oda sistemi
- AYARLAR: Offline zorluk ve ses ayarları
- ÇIKIŞ: Tarayıcı sekmesini kapatmayı dener

DOSYA YAPISI
public/index.html   Ana menü ve offline Dünya Kupası
public/online.html  Online multiplayer
server.js           HTTP ve WebSocket sunucusu
render.yaml         Render Blueprint ayarları

DOĞRU GITHUB YAPISI
repository/
├── server.js
├── package.json
├── render.yaml
├── Dockerfile
└── public/
    ├── index.html
    └── online.html

ONLINE DAVET BAĞLANTISI
Davet bağlantıları otomatik olarak:
https://SIZIN-SERVIS.onrender.com/online.html?room=ODA_KODU
biçiminde oluşur.

Offline turnuva kayıtları tarayıcıda saklanır.
Online mod için Render sunucusunun çalışıyor olması gerekir.
