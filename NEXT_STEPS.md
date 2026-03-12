# Следующие шаги после деплоя бэкенда

> **Backend URL**: `https://nft-market-backend-production.up.railway.app`  
> **Mini App URL**: `https://evolution-production-4313.up.railway.app`

---

## Шаг 1: Проверить что бэкенд работает

Открой в браузере:
```
https://nft-market-backend-production.up.railway.app/api/health
```
Должен вернуть `{"status":"ok","timestamp":"..."}`.

Если ошибка — проверь логи в Railway Dashboard.

---

## Шаг 2: Настроить переменные окружения в Railway

В Railway Dashboard → Variables добавь:

| Переменная | Значение | Обязательно |
|-----------|---------|:-----------:|
| `DATABASE_URL` | `postgresql://...` (Railway даёт автоматически если добавил PostgreSQL) | ✅ |
| `JWT_SECRET` | Любая случайная строка (минимум 32 символа) | ✅ |
| `BOT_TOKEN` | Токен Telegram-бота от @BotFather | ✅ |
| `TG_BOT_USERNAME` | Username бота без @ (например `GenesisProtocol_Bot`) | ✅ |
| `FRONTEND_URL` | URL твоего фронтенда (для CORS) | ✅ |
| `PORT` | `3001` (или Railway сам выставит) | ⬜ |
| `PINATA_API_KEY` | Ключ от Pinata (для IPFS) | ⬜ позже |
| `PINATA_SECRET` | Секрет от Pinata | ⬜ позже |
| `RPC_URL` | URL RPC-провайдера (Alchemy/Infura) | ⬜ позже |
| `NFT_CONTRACT` | Адрес смарт-контракта | ⬜ позже |
| `MINTER_PRIVATE_KEY` | Приватный ключ для минта | ⬜ позже |

> ⚠️ Без `PINATA_API_KEY` и `MINTER_PRIVATE_KEY` бэкенд работает в DEV-режиме (пропускает IPFS и блокчейн).

---

## Шаг 3: Добавить PostgreSQL в Railway

1. В Railway Dashboard → **New** → **Database** → **PostgreSQL**
2. Railway автоматически создаст `DATABASE_URL` в переменных
3. После этого бэкенд подключится к БД автоматически

---

## Шаг 4: Запустить миграцию БД

В Railway → Settings → **Custom Start Command**:
```bash
npx prisma migrate deploy && node dist/index.js
```
Или через Railway CLI:
```bash
railway run npx prisma migrate dev --name init
```

---

## Шаг 5: Telegram-бот (если ещё не создан)

> Если бот уже есть и Mini App задеплоен на `https://evolution-production-4313.up.railway.app` — **пропускай этот шаг**.

---

## Шаг 6: Интегрировать бэкенд в СУЩЕСТВУЮЩИЙ Telegram Mini App

> ⚠️ Исходники Mini App находятся **на другом ПК**.  
> Открой проект Mini App на том ПК и найди **главный файл** (обычно `App.jsx`, `App.tsx`, `main.js` или `index.js`) — тот, где вызывается `Telegram.WebApp.ready()`.

### 6.1. Привязка аккаунта

В **начало главного файла** добавь константу, а в инициализацию — проверку `start_param`:

```javascript
const API = 'https://nft-market-backend-production.up.railway.app';
const tg = window.Telegram.WebApp;

// При загрузке Mini App:
const startParam = tg.initDataUnsafe?.start_param;
if (startParam) {
  // Пользователь пришёл привязать кошелёк
  fetch(`${API}/api/telegram/link`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      initData: tg.initData,
      startParam: startParam
    })
  })
  .then(r => r.json())
  .then(data => {
    if (data.success) {
      tg.showAlert('✅ Кошелёк привязан: ' + data.walletAddress);
      setTimeout(() => tg.close(), 2000);
    } else {
      tg.showAlert('❌ ' + data.error);
    }
  });
}
```

### 6.2. Создание NFT

Когда пользователь генерирует картинку (base64) и нажимает «Создать NFT»:

```javascript
async function createNFT(base64Image) {
  const res = await fetch(`${API}/api/telegram/create-nft`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      initData: tg.initData,
      base64Image: base64Image
    })
  });
  const data = await res.json();
  if (data.success) {
    tg.showAlert('🎉 NFT отправлен на минт! ID: ' + data.nftId);
  } else {
    tg.showAlert('❌ ' + data.error);
  }
}
```

> 📁 Файл `telegram-mini-app/index.html` в проекте маркетплейса — это шаблон/пример. Используй код выше в своём существующем Mini App.

---

## Шаг 7: Обновить фронтенд маркетплейса

В файле `src/components/TelegramLink.tsx` замени:
```typescript
const API = 'http://localhost:3001';
```
на:
```typescript
const API = 'https://nft-market-backend-production.up.railway.app';
```

---

## Шаг 8: Тестирование

1. Открой маркетплейс → подключи MetaMask → открой WalletDrawer → нажми **CONNECT TELEGRAM**
2. Должна открыться ссылка `t.me/ТвойБот/app?startapp=<nonce>`
3. В Telegram Mini App должно пройти «Привязка кошелька...» → «✅ Привязано!»
4. На маркетплейсе статус обновится на `@username`

---

## Шаг 9 (когда будет смарт-контракт): Настроить минт

1. Задеплой ERC-721 контракт (например через Remix или Hardhat)
2. Получи ключ API от [Pinata](https://www.pinata.cloud/) (бесплатно)
3. Получи RPC URL от [Alchemy](https://www.alchemy.com/) или [Infura](https://www.infura.io/)
4. Добавь в Railway Variables:
   - `NFT_CONTRACT` = адрес контракта
   - `MINTER_PRIVATE_KEY` = приватный ключ кошелька-минтера
   - `RPC_URL` = URL RPC
   - `PINATA_API_KEY` + `PINATA_SECRET`

---

## Порядок приоритетов

```
[Сейчас]    Шаги 1-4: Бэкенд + БД ✅
[Сегодня]   Шаги 5-7: Бот + Mini App + фронтенд
[Завтра]    Шаг 8: Тестирование привязки
[Позже]     Шаг 9: Смарт-контракт + IPFS + реальный минт
```
