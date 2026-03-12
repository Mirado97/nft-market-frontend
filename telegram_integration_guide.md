# Руководство по интеграции Telegram Mini App и NFT-маркетплейса

Ниже представлено полное руководство по интеграции твоего NFT-маркетплейса с Telegram Mini App (TMA). Ответ структурирован пошагово: от архитектуры и базы данных до конкретных примеров кода на связке **Node.js (Express) + React (Next.js/Vite)**.

---

### 1. Архитектура и User Flow (Шаг за шагом)

**Сценарий 1: Привязка Telegram к кошельку**
1. Пользователь заходит на сайт Маркетплейса (React) и коннектит Web3-кошелек (например, MetaMask). Сайту известен `wallet_address`, сервер аутентифицирует пользователя (например, через подписание сообщения SiWE — Sign-in with Ethereum) и выдает сессионный токен (JWT).
2. Пользователь переходит в Личный Кабинет и жмет **«Подключить Telegram»**.
3. Маркетплейс генерирует уникальный одноразовый пинкод/токен (nonce), привязанный к текущей сессии кошелька, и открывает ссылку вида: `https://t.me/YourBotName_bot/app?startapp=link_12345nonce`.
4. В Telegram открывается твое Mini App. Оно 'читает' этот `startapp` параметр и видит, что юзер пришел с намерением привязки.
5. Mini App берет `initData` пользователя Telegram (включая его `telegram_id` и подпись `hash`) и делает POST-запрос на твой бэкенд вместе с кодом `link_12345nonce`.
6. Твой бэкенд проверяет валидность Telegram `hash` (что запрос реально из ТГ), находит кошелек, сгенерировавший `nonce`, и записывает `telegram_id` в базу рядом с `wallet_address`.

**Сценарий 2: Минт сгенерированной картинки**
1. Тот же пользователь (уже привязанный) открывает твое Telegram Mini App напрямую или через бота.
2. Он нажимает кнопку «Сгенерировать», получает `base64` картинку.
3. Mini App отправляет POST-запрос на твой бэкенд: отдает `base64` + валидный `initData` (чтобы сервер понял, кто это прислал).
4. Сервер проверяет логин по `initData`, находит привязанный к этому Telegram `wallet_address`.
5. Сервер загружает картинку в IPFS (например, через Pinata) и сразу делает off-chain транзакцию `safeMint` через `ethers.js` на смарт-контракт, делая владельцем NFT `wallet_address` юзера.

---

### 2. Схема Данных (База Данных)

Если у тебя реляционная БД (PostgreSQL) + ORM (например, Prisma):

```prisma
model User {
  id                String   @id @default(uuid())
  walletAddress    String   @unique
  telegramId       BigInt?  @unique // BigInt, т.к. ID в телеге бывают очень длинными
  telegramUsername String?
  
  // Для процесса привязки (одноразовый код):
  linkNonce        String?  @unique
  linkNonceExpires DateTime?

  createdAt        DateTime @default(now())
  updatedAt        DateTime @updatedAt
}
```
*Зачем `linkNonce`?* Это нужно, чтобы безопасно "склеить" сессию человека в браузере (где есть доступ к Web3 кошельку) с сессией в Telegram-браузере (где нет кошелька, но есть Telegram ID).

---

### 3. Бэкенд-Логика (Node.js + Express)

#### Шаг 3.1: Валидация подписи Telegram (Безопасность)
Никогда не доверяй переданному `telegram_id` напрямую. Нужно вычислять HMAC-SHA256 подпись.

```javascript
// utils/telegramAuth.js
const crypto = require('crypto');

const TELEGRAM_BOT_TOKEN = process.env.BOT_TOKEN;

function validateTelegramInitData(initData) {
  const urlParams = new URLSearchParams(initData);
  const hash = urlParams.get('hash');
  urlParams.delete('hash');
  
  // Сортируем параметры по алфавиту
  const dataCheckString = Array.from(urlParams.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${key}=${value}`)
    .join('\n');

  const secretKey = crypto.createHmac('sha256', 'WebAppData')
    .update(TELEGRAM_BOT_TOKEN)
    .digest();

  const generatedHash = crypto.createHmac('sha256', secretKey)
    .update(dataCheckString)
    .digest('hex');

  if (generatedHash !== hash) throw new Error('Invalid Telegram signature');

  // Если подпись верна, возвращаем данные пользователя
  const user = JSON.parse(urlParams.get('user'));
  return user; // { id: 12345, username: "foo", ... }
}
```

#### Шаг 3.2: Эндпоинты

**1. `GET /api/user/generate-link-nonce`**
*(Вызывается фронтом Маркетплейса, нужен JWT токен кошелька)*
Генерирует уникальный код, чтобы фронт мог собрать ссылку `https://t.me/Bot/app?startapp=NONCE`.

```javascript
app.get('/api/user/generate-link-nonce', authenticateWeb3User, async (req, res) => {
  const nonce = crypto.randomBytes(16).toString('hex');
  // Сохраняем nonce в БД юзеру и даем ему 10 минут
  await db.user.update({
    where: { walletAddress: req.user.walletAddress },
    data: { 
      linkNonce: nonce, 
      linkNonceExpires: new Date(Date.now() + 10 * 60 * 1000) 
    }
  });
  
  res.json({ nonce });
});
```

**2. `POST /api/telegram/link`**
*(Вызывается из Telegram Mini App при первом входе)*

```javascript
app.post('/api/telegram/link', async (req, res) => {
  const { initData, start_param } = req.body; // start_param приходит из Mini App (из ссылки tg://)
  
  try {
    const tgUser = validateTelegramInitData(initData);
    
    // Проверяем, существует ли этот токен связи
    const user = await db.user.findUnique({ where: { linkNonce: start_param } });
    if (!user || user.linkNonceExpires < new Date()) {
      return res.status(400).json({ error: 'Ссылка истекла или недействительна' });
    }

    // Защита от перепривязки: вдруг этот Telegram ID уже привязан к чужому кошельку
    const existingTgParams = await db.user.findUnique({ where: { telegramId: tgUser.id } });
    if (existingTgParams) {
      return res.status(400).json({ error: 'Этот Telegram уже привязан к другому кошельку' });
    }

    // Привязываем аккаунты
    await db.user.update({
      where: { id: user.id },
      data: {
        telegramId: tgUser.id,
        telegramUsername: tgUser.username,
        linkNonce: null, // Очищаем одноразовый пароль
        linkNonceExpires: null
      }
    });

    res.json({ success: true, message: 'Telegram успешко подключен к Web3' });
  } catch (error) {
    res.status(401).json({ error: 'Auth failed' });
  }
});
```

**3. `POST /api/telegram/create-nft`**
*(Вызывается из Mini App)*

```javascript
const { ethers } = require('ethers');

app.post('/api/telegram/create-nft', async (req, res) => {
  const { initData, base64Image } = req.body;
  
  try {
    const tgUser = validateTelegramInitData(initData);
    
    // 1. Ищем чей это кошелек?
    const user = await db.user.findUnique({ where: { telegramId: tgUser.id } });
    if (!user) return res.status(404).json({ error: 'Сначала привяжите кошелек на сайте' });

    // 2. Превращаем base64 в файл (в памяти) и грузим в IPFS
    const buffer = Buffer.from(base64Image.split(',')[1], "base64");
    
    // Псевдокод: функция uploadToIPFS(buffer) -> вернет строку: "ipfs://QmXYZ..."
    const ipfsImageUri = await uploadToPinataIPFS(buffer); 
    
    // 3. Формируем JSON метаданные и тоже грузим в IPFS
    const metadata = {
        name: `GenNFT by ${tgUser.username || tgUser.id}`,
        image: ipfsImageUri
    };
    const ipfsTokenUri = await uploadJSONToPinata(metadata);

    // 4. Mint смарт-контракта (off-chain) с админского кошелька-оператора
    // ВНИМАНИЕ: Для этого нужен приватный ключ "оплачивающего" кошелька на бэкенде
    const provider = new ethers.JsonRpcProvider(process.env.RPC_URL);
    const adminWallet = new ethers.Wallet(process.env.ADMIN_PRIVATE_KEY, provider);
    const contract = new ethers.Contract(CONTRACT_ADDRESS, ABI, adminWallet);

    const tx = await contract.safeMint(user.walletAddress, ipfsTokenUri);
    await tx.wait(); // Ждем завершения

    res.json({ success: true, transactionHash: tx.hash, openseaUrl: `.../${user.walletAddress}` });

  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
```
*Заметка про base64:* Если base64-строка очень большая (весит мегабайты), лучше не держать её в ОЗУ долго. Конвертируй буфер через поток `Stream` напрямую в HTTP запрос к IPFS-провайдеру.

---

### 4. Frontend Личный Кабинет (React Сайт Маркетплейса)
Здесь нам нужно получить `nonce` с бэка и нарисовать ссылку-кнопку.

```jsx
import { useState, useEffect } from 'react';

const ProfilePage = () => {
  const [tgUser, setTgUser] = useState(null); // получаем с бэкенда при загрузке страницы { username }
  const [nonce, setNonce] = useState(null);

  useEffect(() => {
    // Делаем API запрос к бэкенду маркетплейса за инфой о юзере
    // Если он еще не привязан, дергаем генерацию nonce:
    if (!tgUser) {
        fetch('/api/user/generate-link-nonce', { headers: { 'Auth': 'JWT-Token-Кошелька' }})
          .then(res => res.json())
          .then(data => setNonce(data.nonce));
    }
  }, []);

  const openTelegram = () => {
    // Открываем telegram клиента
    const botUrl = `https://t.me/MyNftMarket_Bot/app?startapp=${nonce}`;
    window.open(botUrl, '_blank');
  };

  return (
    <div className="profile-card">
      {tgUser ? (
        <div className="status-connected">
          <p>Telegram подключен: <b>@{tgUser.username}</b></p>
          {/* Сюда можно добавить кнопку отвязки, если нужно */}
        </div>
      ) : (
        <div className="status-disconnected">
          <p>Telegram не подключен</p>
          <button onClick={openTelegram} className="btn-telegram">
            🔗 Подключить Telegram
          </button>
        </div>
      )}
    </div>
  );
};
```

---

### 5. Telegram Mini App Frontend (React/Vanilla JS)
Здесь нам нужен SDK от телеги. Используем `window.Telegram.WebApp`.

```html
<!-- В index.html MiniApp'a -->
<script src="https://telegram.org/js/telegram-web-app.js"></script>
```

```javascript
import { useEffect, useState } from 'react';

function MiniApp() {
  const [status, setStatus] = useState('Загрузка...');
  
  useEffect(() => {
    const tg = window.Telegram.WebApp;
    tg.ready();

    const initData = tg.initData; 
    // Читаем параметр startapp (тот самый nonce с сайта)
    // В tgSDK 6.x+ это доступно так: tg.initDataUnsafe.start_param
    const startParam = tg.initDataUnsafe?.start_param;

    if (startParam) {
      // Это процесс привязки
      setStatus('Привязка аккаунтов...');
      fetch('https://api.my-marketplace.com/api/telegram/link', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ initData, start_param: startParam })
      })
      .then(res => res.json())
      .then(data => {
        if(data.success) {
          setStatus('Успешно привязано! Можете закрыть окно и обновить сайт.');
          tg.close(); // можно сразу закрыть окно
        }
      })
      .catch(e => setStatus('Ошибка привязки'));
    } else {
      // Это обычный вход для генерации картинки
      setStatus('Готов к генерации');
    }
  }, []);

  const handleCreateNft = async (base64Image) => {
    const initData = window.Telegram.WebApp.initData;
    setStatus('Минтинг...');
    const res = await fetch('https://api.my-marketplace.com/api/telegram/create-nft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ initData, base64Image })
    });
    
    if (res.ok) {
       setStatus('NFT Успешно создан!');
       window.Telegram.WebApp.showAlert("Твоя картинка отправлена на твой кошелек!");
    } else {
       const err = await res.json();
       window.Telegram.WebApp.showAlert("Ошибка: " + err.error);
       setStatus('Ошибка');
    }
  };

  return <div>{status}</div>;
}
```

### Безопасность и UX - Чеклист:
1. **Проверка `initData` ОБЯЗАТЕЛЬНА.** Никогда не полагайся только на `tg.initDataUnsafe`. Всегда читай сырую строку `tg.initData` и валидируй её хэш на сервере, используя секрет бота.
2. **Время жизни Nonce:** В коде генерации `nonсe` я добавил срок годности (10 минут). Это защищает от кражи ссылок-линковки.
3. **Защита от перезаписи:** Если к `Telegram ID = 1` уже привязан `Wallet A`, и юзер пытается привязать `Wallet B` к тому же боту, сервер должен отклонить `POST /api/telegram/link` (или предложить принудительно отвязать старый).
4. **Газ:** В моем примере минта (`safeMint`) за газ (комиссию сети) платит бэкенд (операторский кошелек). Это лучший UX для юзера (ему не нужно подписывать метамаском транзу, будучи в телефоне в Телеграме). Но учти, что это тратит твои деньги на газ. (Если это Polygon, Arbitrum, Base - копейки. Для Ethereum L1 - дорого). Если ты хочешь, чтобы юзер платил сам — бэкенд не должен вызывать смарт-контракт; он должен загрузить метадата в IPFS, вернуть ссылку в Telegram Mini App, а Mini App через *TonConnect* или обертки WalletConnect/Metamask внутри телеги должен попросить юзера подтвердить транзакцию.
