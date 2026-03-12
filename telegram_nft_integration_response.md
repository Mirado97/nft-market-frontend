# Интеграция Telegram Mini App и NFT-маркетплейса GENESIS Protocol

> **Стек проекта**: Vite + React 19 + TypeScript + TailwindCSS + wagmi v2 + RainbowKit + viem  
> **Бэкенд (рекомендация)**: Node.js (Express) + Prisma + PostgreSQL  
> **Блокчейн**: EVM-совместимые сети (Ethereum, Polygon, Arbitrum, Base)

---

## 1. Текущее состояние проекта

На маркетплейсе уже реализовано:
- ✅ Подключение кошелька через **RainbowKit** (MetaMask, WalletConnect, Rainbow, Base Account)
- ✅ Отображение реального адреса и баланса ETH в интерфейсе
- ✅ Хуки `useAccount`, `useBalance`, `useDisconnect` из wagmi
- ✅ Конфигурация цепочек в `wagmiConfig.ts` (mainnet, sepolia, polygon, arbitrum, base)

**Что нужно добавить** для интеграции с Telegram:
- Бэкенд с API-эндпоинтами
- Привязка Telegram ID к адресу кошелька
- Минт NFT из Telegram Mini App
- Компонент «Подключить Telegram» в личном кабинете

---

## 2. Архитектура (общая схема)

```
┌─────────────────────────┐    ┌─────────────────────────┐
│   Сайт GENESIS Protocol │    │   Telegram Mini App      │
│   (React + wagmi)       │    │   (React SPA)            │
│                         │    │                          │
│   - useAccount()        │    │   - window.Telegram.     │
│   - RainbowKit modal    │    │     WebApp.initData      │
│   - Кнопка «Подключить  │    │   - Генератор картинок   │
│     Telegram»           │    │   - Кнопка «Минт NFT»    │
└───────────┬─────────────┘    └───────────┬──────────────┘
            │ JWT (кошелёк)                │ initData (TG подпись)
            ▼                              ▼
┌──────────────────────────────────────────────────────────┐
│              Backend API (Node.js + Express)              │
│                                                          │
│  POST /api/auth/wallet-login   — SiWE → JWT              │
│  GET  /api/user/generate-nonce — nonce для привязки TG    │
│  GET  /api/user/profile        — статус привязки          │
│  POST /api/telegram/link       — привязка TG ID           │
│  POST /api/telegram/unlink     — отвязка TG               │
│  POST /api/telegram/create-nft — минт NFT                 │
│  GET  /api/nft/:id/status      — статус минта             │
└─────────────────┬────────────────────────────────────────┘
                  │
   ┌──────────────┼──────────────┐
   ▼              ▼              ▼
┌──────────┐ ┌──────────┐ ┌───────────────┐
│PostgreSQL│ │  IPFS    │ │  Blockchain   │
│ (Prisma) │ │ (Pinata) │ │ (EVM-контракт)│
└──────────┘ └──────────┘ └───────────────┘
```

### Сценарий привязки (User Flow)

1. Пользователь открывает GENESIS Protocol → нажимает «Sync Neural Link» → RainbowKit → MetaMask → подключен
2. В WalletDrawer (или отдельной странице) нажимает **«Подключить Telegram»**
3. Фронт вызывает `GET /api/user/generate-nonce` → получает одноразовый `nonce` (10 минут жизни)
4. Открывается ссылка `https://t.me/GenesisBot/app?startapp=<nonce>` → Telegram Mini App
5. Mini App читает `start_param` (nonce) из `tg.initDataUnsafe` и автоматически шлёт `POST /api/telegram/link` с `initData` + `startParam`
6. Бэкенд: валидирует HMAC-подпись initData → находит кошелёк по nonce → записывает `telegram_id`
7. Mini App показывает «✅ Привязано!» → закрывается
8. Сайт (по поллингу) обновляет статус: «Telegram подключен: @username»

### Сценарий минта NFT

1. Пользователь (уже привязанный) открывает Mini App → генерирует картинку (base64)
2. Нажимает «Создать NFT» → Mini App шлёт `POST /api/telegram/create-nft` с `initData` + `base64Image`
3. Бэкенд: валидация → `PENDING` → загрузка в IPFS (Pinata) → `safeMint` через ethers.js → `MINTED`
4. Бот отправляет push-уведомление: «🎉 NFT создан!»

---

## 3. Схема данных (Prisma + PostgreSQL)

```prisma
model User {
  id               String    @id @default(cuid())
  walletAddress    String    @unique @db.VarChar(42)
  
  // Telegram-привязка
  telegramId       BigInt?   @unique  // TG ID бывает > 5 млрд
  telegramUsername  String?   @db.VarChar(64)
  telegramLinkedAt DateTime?
  
  // Одноразовый nonce для привязки
  linkNonce        String?   @unique @db.VarChar(64)
  linkNonceExpiry  DateTime?
  
  createdAt        DateTime  @default(now())
  updatedAt        DateTime  @updatedAt
  nfts             Nft[]
}

model Nft {
  id            String    @id @default(cuid())
  tokenId       Int?      // ID в смарт-контракте (после минта)
  txHash        String?   @db.VarChar(66)
  ipfsImageUri  String
  ipfsMetaUri   String
  status        NftStatus @default(PENDING)
  
  ownerId       String
  owner         User      @relation(fields: [ownerId], references: [id])
  createdAt     DateTime  @default(now())
}

enum NftStatus {
  PENDING   // создана запись, минт не начат
  MINTING   // транзакция отправлена
  MINTED    // подтверждена на блокчейне
  FAILED    // ошибка
}
```

**Ключевые решения:**
- `BigInt` для `telegramId` — Telegram ID уже превышают 5 млрд, `Int` не хватит
- `NftStatus` enum — минт асинхронный, клиент не ждёт
- `linkNonce` с TTL 10 минут — защита от перехвата ссылки

---

## 4. Бэкенд: Валидация Telegram (КРИТИЧЕСКИ ВАЖНО)

```javascript
// src/utils/validateTelegram.js
const crypto = require('crypto');

function validateTelegramInitData(initDataRaw, botToken) {
  const params = new URLSearchParams(initDataRaw);
  const hash = params.get('hash');
  if (!hash) throw new Error('Отсутствует hash в initData');
  
  params.delete('hash');
  
  // Сортировка ключей + join через \n
  const dataCheckString = [...params.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, val]) => `${key}=${val}`)
    .join('\n');
  
  // HMAC-SHA256("WebAppData", botToken) → secretKey
  const secretKey = crypto
    .createHmac('sha256', 'WebAppData')
    .update(botToken)
    .digest();
  
  // HMAC-SHA256(secretKey, dataCheckString) → hash
  const calculatedHash = crypto
    .createHmac('sha256', secretKey)
    .update(dataCheckString)
    .digest('hex');
  
  // timing-safe сравнение (защита от timing-атак)
  if (!crypto.timingSafeEqual(
    Buffer.from(calculatedHash, 'hex'),
    Buffer.from(hash, 'hex')
  )) {
    throw new Error('Невалидная подпись Telegram initData');
  }
  
  // Проверка свежести (не старше 5 минут)
  const authDate = parseInt(params.get('auth_date'), 10);
  if (Math.floor(Date.now() / 1000) - authDate > 300) {
    throw new Error('initData устарели');
  }
  
  return JSON.parse(params.get('user'));
}
```

---

## 5. Бэкенд: API-эндпоинты

### 5.1. Генерация nonce

```
GET /api/user/generate-nonce
Headers: Authorization: Bearer <JWT>
Response: { nonce, expiresAt, telegramLink }
```

```javascript
router.get('/generate-nonce', authenticateWallet, async (req, res) => {
  const wallet = req.user.walletAddress;
  const user = await db.user.findUnique({ where: { walletAddress: wallet } });
  
  if (user?.telegramId) {
    return res.status(400).json({ error: 'Telegram уже привязан' });
  }
  
  const nonce = crypto.randomBytes(24).toString('base64url');
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
  
  await db.user.update({
    where: { walletAddress: wallet },
    data: { linkNonce: nonce, linkNonceExpiry: expiresAt }
  });
  
  const telegramLink = `https://t.me/${process.env.TG_BOT_USERNAME}/app?startapp=${nonce}`;
  res.json({ nonce, expiresAt: expiresAt.toISOString(), telegramLink });
});
```

### 5.2. Привязка Telegram

```
POST /api/telegram/link
Body: { initData, startParam }
Response: { success, walletAddress }
```

```javascript
router.post('/link', async (req, res) => {
  const { initData, startParam } = req.body;
  
  try {
    const tgUser = validateTelegramInitData(initData, process.env.BOT_TOKEN);
    
    const user = await db.user.findUnique({ where: { linkNonce: startParam } });
    if (!user) return res.status(404).json({ error: 'Код не найден' });
    if (user.linkNonceExpiry < new Date()) return res.status(410).json({ error: 'Код истёк' });
    
    // Защита: один TG = один кошелёк
    const existing = await db.user.findUnique({ where: { telegramId: BigInt(tgUser.id) } });
    if (existing && existing.id !== user.id) {
      return res.status(409).json({ error: 'Этот Telegram уже привязан к другому кошельку' });
    }
    
    await db.user.update({
      where: { id: user.id },
      data: {
        telegramId: BigInt(tgUser.id),
        telegramUsername: tgUser.username || null,
        telegramLinkedAt: new Date(),
        linkNonce: null,
        linkNonceExpiry: null,
      }
    });
    
    res.json({ success: true, walletAddress: user.walletAddress });
  } catch (err) {
    res.status(401).json({ error: err.message });
  }
});
```

### 5.3. Создание NFT (асинхронный минт)

```
POST /api/telegram/create-nft
Body: { initData, base64Image }
Response: { success, nftId, status: "PENDING" }
```

```javascript
router.post('/create-nft', async (req, res) => {
  const { initData, base64Image } = req.body;
  
  if (!base64Image || base64Image.length > 10 * 1024 * 1024 * 1.37) {
    return res.status(400).json({ error: 'Изображение отсутствует или >10MB' });
  }
  
  try {
    const tgUser = validateTelegramInitData(initData, process.env.BOT_TOKEN);
    const user = await db.user.findUnique({ where: { telegramId: BigInt(tgUser.id) } });
    if (!user) return res.status(403).json({ error: 'Сначала привяжите кошелёк' });
    
    // Создаём запись со статусом PENDING
    const nft = await db.nft.create({
      data: { ownerId: user.id, ipfsImageUri: '', ipfsMetaUri: '', status: 'PENDING' }
    });
    
    // Отвечаем сразу, минт идёт в фоне
    res.json({ success: true, nftId: nft.id, status: 'PENDING' });
    
    // Фоновый процесс
    mintInBackground(nft.id, user.walletAddress, base64Image, tgUser);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

async function mintInBackground(nftId, walletAddress, base64Image, tgUser) {
  try {
    await db.nft.update({ where: { id: nftId }, data: { status: 'MINTING' } });
    
    // base64 → Buffer → IPFS
    const buffer = Buffer.from(base64Image.replace(/^data:image\/\w+;base64,/, ''), 'base64');
    const { Readable } = require('stream');
    const stream = Readable.from(buffer);
    stream.path = `nft_${nftId}.png`;
    
    const imgResult = await pinata.pinFileToIPFS(stream, {
      pinataMetadata: { name: `nft-image-${nftId}` }
    });
    const ipfsImageUri = `ipfs://${imgResult.IpfsHash}`;
    
    // Метаданные → IPFS
    const metadata = {
      name: `Genesis NFT #${nftId.slice(-6)}`,
      description: `Создан через TG Mini App пользователем ${tgUser.username || tgUser.id}`,
      image: ipfsImageUri,
      attributes: [
        { trait_type: 'Creator', value: tgUser.username || String(tgUser.id) },
        { trait_type: 'Platform', value: 'Telegram Mini App' }
      ]
    };
    const metaResult = await pinata.pinJSONToIPFS(metadata);
    const ipfsMetaUri = `ipfs://${metaResult.IpfsHash}`;
    
    // safeMint через ethers.js (бэкенд платит газ)
    const provider = new ethers.JsonRpcProvider(process.env.RPC_URL);
    const signer = new ethers.Wallet(process.env.MINTER_PRIVATE_KEY, provider);
    const contract = new ethers.Contract(process.env.NFT_CONTRACT, [
      'function safeMint(address to, string memory uri) public returns (uint256)'
    ], signer);
    
    const tx = await contract.safeMint(walletAddress, ipfsMetaUri);
    const receipt = await tx.wait();
    
    // Извлекаем tokenId из события Transfer
    const transferLog = receipt.logs.find(log => {
      try { return contract.interface.parseLog(log)?.name === 'Transfer'; }
      catch { return false; }
    });
    const tokenId = transferLog
      ? Number(contract.interface.parseLog(transferLog).args.tokenId)
      : null;
    
    await db.nft.update({
      where: { id: nftId },
      data: { ipfsImageUri, ipfsMetaUri, txHash: tx.hash, tokenId, status: 'MINTED' }
    });
  } catch (err) {
    console.error(`Mint failed for NFT ${nftId}:`, err);
    await db.nft.update({ where: { id: nftId }, data: { status: 'FAILED' } });
  }
}
```

---

## 6. Frontend: Компонент «Подключить Telegram»

Этот компонент добавляется в `WalletDrawer.tsx` или на отдельную страницу профиля. Он использует `useAccount()` из wagmi для получения реального адреса кошелька.

```tsx
// src/components/TelegramLink.tsx
import { useState, useEffect, useCallback } from 'react';
import { useAccount } from 'wagmi';
import { Send, Check, Loader2, Unlink } from 'lucide-react';

export default function TelegramLink() {
  const { address } = useAccount();
  const [state, setState] = useState<'loading' | 'linked' | 'unlinked' | 'error'>('loading');
  const [tgInfo, setTgInfo] = useState<{ username?: string } | null>(null);
  const [linkUrl, setLinkUrl] = useState<string | null>(null);

  // Здесь authToken — это JWT, полученный при SiWE-аутентификации
  const authToken = '...'; // из контекста авторизации

  useEffect(() => {
    fetch('/api/user/profile', { headers: { Authorization: `Bearer ${authToken}` } })
      .then(r => r.json())
      .then(data => {
        if (data.telegramId) {
          setState('linked');
          setTgInfo({ username: data.telegramUsername });
        } else {
          setState('unlinked');
        }
      })
      .catch(() => setState('error'));
  }, []);

  const handleLink = useCallback(async () => {
    setState('loading');
    const res = await fetch('/api/user/generate-nonce', {
      headers: { Authorization: `Bearer ${authToken}` }
    });
    const { telegramLink } = await res.json();
    setLinkUrl(telegramLink);
    window.open(telegramLink, '_blank');
    setState('unlinked');

    // Поллинг каждые 3 сек до привязки (или 10 мин таймаут)
    const interval = setInterval(async () => {
      const profile = await fetch('/api/user/profile', {
        headers: { Authorization: `Bearer ${authToken}` }
      }).then(r => r.json());
      if (profile.telegramId) {
        clearInterval(interval);
        setState('linked');
        setTgInfo({ username: profile.telegramUsername });
      }
    }, 3000);
    setTimeout(() => clearInterval(interval), 10 * 60 * 1000);
  }, [authToken]);

  return (
    <div className="glass-card p-5 mt-4">
      <h3 className="text-white font-bold mono text-sm mb-3 flex items-center gap-2">
        <Send size={14} className="text-neon-cyan" /> TELEGRAM LINK
      </h3>

      {state === 'loading' && (
        <div className="flex items-center gap-2 text-bio-text text-sm">
          <Loader2 size={14} className="animate-spin" /> Загрузка...
        </div>
      )}

      {state === 'linked' && (
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Check size={14} className="text-neon-green" />
            <span className="text-neon-green mono text-sm">
              @{tgInfo?.username || 'connected'}
            </span>
          </div>
          <button className="text-red-400 text-xs mono hover:text-red-300 transition-colors">
            <Unlink size={12} /> Отвязать
          </button>
        </div>
      )}

      {state === 'unlinked' && (
        <div>
          <p className="text-bio-text text-xs mb-3">
            Привяжи Telegram, чтобы создавать NFT в Mini App
          </p>
          <button onClick={handleLink}
            className="w-full py-2.5 rounded-xl border border-neon-cyan/30 bg-neon-cyan/5 text-neon-cyan mono text-xs font-bold hover:bg-neon-cyan/10 transition-all">
            🔗 CONNECT TELEGRAM
          </button>
          {linkUrl && (
            <p className="text-bio-text text-xs mt-2">
              Не открылось? <a href={linkUrl} target="_blank" className="text-neon-cyan underline">Нажми здесь</a>
            </p>
          )}
        </div>
      )}
    </div>
  );
}
```

---

## 7. Telegram Mini App (React)

```jsx
// telegram-mini-app/src/App.jsx
import { useEffect, useState } from 'react';

const API = 'https://api.genesis-protocol.com';

export default function App() {
  const [screen, setScreen] = useState('loading');
  const [generatedImage, setGeneratedImage] = useState(null);

  useEffect(() => {
    const tg = window.Telegram.WebApp;
    tg.ready();
    tg.expand();

    const startParam = tg.initDataUnsafe?.start_param;
    if (startParam) {
      // Привязка
      linkAccount(tg.initData, startParam);
    } else {
      setScreen('generator');
    }
  }, []);

  async function linkAccount(initData, startParam) {
    setScreen('linking');
    const res = await fetch(`${API}/api/telegram/link`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ initData, startParam })
    });
    const data = await res.json();
    if (data.success) {
      window.Telegram.WebApp.showAlert('✅ Кошелёк привязан!');
      setTimeout(() => window.Telegram.WebApp.close(), 2000);
    } else {
      window.Telegram.WebApp.showAlert('❌ ' + data.error);
      setScreen('error');
    }
  }

  async function mintNft() {
    if (!generatedImage) return;
    setScreen('minting');
    const res = await fetch(`${API}/api/telegram/create-nft`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        initData: window.Telegram.WebApp.initData,
        base64Image: generatedImage
      })
    });
    const data = await res.json();
    if (data.success) {
      window.Telegram.WebApp.showAlert('🎉 NFT отправлен на минт!');
      setScreen('success');
    } else {
      window.Telegram.WebApp.showAlert('❌ ' + data.error);
    }
  }

  // Генератор изображения + UI для каждого screen...
}
```

---

## 8. Безопасность — Таблица угроз и решений

| Угроза | Решение |
|--------|---------|
| Подмена `telegram_id` | HMAC-SHA256 валидация `initData` на бэкенде |
| Перехват nonce-ссылки | TTL = 10 мин, одноразовый, удаляется после использования |
| Один TG → много кошельков | `UNIQUE` constraint на `telegramId` |
| Replay-атака initData | Проверка `auth_date` (не старше 5 мин) |
| Timing-атака на hash | `crypto.timingSafeEqual()` |
| RAM overflow от base64 | Лимит body 10-15 MB, стриминг в IPFS |
| Минт зависает | Асинхронный минт: `PENDING → MINTING → MINTED / FAILED` |
| Юзер не видит статус | Поллинг `GET /api/nft/:id/status` + push через бота |

---

## 9. Переменные окружения (.env)

```env
DATABASE_URL=postgresql://user:pass@localhost:5432/genesis_nft

JWT_SECRET=your-jwt-secret

BOT_TOKEN=123456:ABC-DEF...
TG_BOT_USERNAME=GenesisProtocol_Bot

PINATA_API_KEY=your-pinata-key
PINATA_SECRET=your-pinata-secret

RPC_URL=https://polygon-rpc.com
NFT_CONTRACT=0x...
MINTER_PRIVATE_KEY=0x...  # ⚠️ На проде — в секрет-менеджере!
```

---

## 10. Структура бэкенд-проекта

```
backend/
├── prisma/
│   └── schema.prisma
├── src/
│   ├── index.js              # Express + CORS + JSON body
│   ├── routes/
│   │   ├── auth.js            # POST /api/auth/wallet-login (SiWE)
│   │   ├── user.js            # GET /api/user/profile, generate-nonce
│   │   └── telegram.js        # POST link, create-nft, unlink
│   ├── middleware/
│   │   └── authWallet.js      # JWT из SiWE
│   ├── utils/
│   │   ├── validateTelegram.js # HMAC-SHA256 валидация
│   │   └── ipfs.js            # Pinata upload
│   └── services/
│       └── mintService.js     # ethers.js safeMint
├── .env
└── package.json
```

---

## 11. Пошаговый план реализации

1. **Бэкенд**: инициализировать Express + Prisma, создать схему БД, сделать `npx prisma migrate dev`
2. **SiWE**: реализовать `POST /api/auth/wallet-login` (Sign-in with Ethereum → JWT)
3. **Привязка TG**: реализовать `generate-nonce` + `POST /telegram/link` + валидацию initData
4. **Минт**: реализовать `POST /telegram/create-nft` с Pinata + ethers.js
5. **Frontend**: добавить компонент `TelegramLink` в WalletDrawer
6. **Mini App**: создать отдельный Vite-проект, задеплоить (Vercel/Netlify), подключить к @BotFather
7. **Бот**: создать Telegram-бота, настроить WebApp URL в @BotFather
8. **Тестирование**: привязка на Sepolia, тестовый минт, проверка UX
