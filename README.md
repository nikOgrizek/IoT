# Greenhouse IoT Serverless

Serverless IoT sistem za spremljanje in upravljanje rastlinjaka.

## Lokalne zahteve
- Node.js 18+
- Docker (za SQS emulacijo)

## Namestitev
```bash
npm install
```

Nastavi okolje:
```bash
copy .env.example .env
```

## Discord Webhook
Za obveščanja v Discord:

1. Odpri Discord strežer > Settings > Webhooks
2. Klikni "New Webhook" in ga poimenuj "Greenhouse Monitor"
3. Kopiraj URL
4. V `.env` datoteki nastavi:
```
DISCORD_WEBHOOK_URL=https://discordapp.com/api/webhooks/...
```

## Zagon lokalno

V enem terminalu:
```bash
npm run start:dev
```

API bo tekel na http://localhost:9100

**Pomembno:** Projekt koristi in-memory bazi (mock) - podatki se ne shranijo med ponovnimi zagoni. To je za hitro testiranje!
