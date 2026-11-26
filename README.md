# Sezzle Calculator

React frontend ve Python backend'den oluşan hesap makinesi uygulaması.

## Docker ile çalıştırma

Gereksinim: Docker Desktop (veya Docker Engine ile Compose eklentisi).

Proje kökünde çalıştırın:

```bash
docker compose up --build
```

Backend sağlık kontrolü başarılı olduktan sonra frontend başlar. Uygulamayı <http://localhost:8080> adresinde açın. Backend sağlık kontrolüne <http://localhost:3001/health> adresinden erişebilirsiniz.

Container'ları arka planda çalıştırmak için:

```bash
docker compose up --build -d
```

Logları görüntülemek için:

```bash
docker compose logs -f
```

Uygulamayı durdurmak için:

```bash
docker compose down
```

Port çakışması yaşarsanız önce daha önce başlatılmış proje container'larını durdurun:

```bash
docker compose down
```

## Docker olmadan çalıştırma

Backend:

```bash
cd "Sezzle Backend"
python3 -m calculator.server
```

Başka bir terminalde frontend:

```bash
cd "Sezzle Frontend"
npm install
npm run dev
```

Ardından <http://localhost:5173> adresini açın.
