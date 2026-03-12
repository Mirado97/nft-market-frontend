import { useState, useEffect, useCallback } from 'react';
import { useAccount } from 'wagmi';
import { Send, Loader2, Link2Off, QrCode, X } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';

type LinkState = 'idle' | 'loading' | 'linked' | 'qr' | 'error';

const API = 'https://nft-market-backend-production.up.railway.app';

export default function TelegramLink() {
    const { address } = useAccount();
    const [state, setState] = useState<LinkState>('loading');
    const [tgUsername, setTgUsername] = useState<string | null>(null);
    const [qrData, setQrData] = useState<string | null>(null);

    // Проверка статуса привязки при загрузке
    useEffect(() => {
        if (!address) {
            setState('idle');
            return;
        }
        fetch(`${API}/api/user/check-link`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ walletAddress: address }),
        })
            .then(r => r.json())
            .then(data => {
                if (data.linked) {
                    setState('linked');
                    setTgUsername(data.telegramUsername);
                } else {
                    setState('idle');
                }
            })
            .catch(() => setState('idle'));
    }, [address]);

    // Генерация QR-кода
    const handleShowQR = useCallback(async () => {
        if (!address) return;
        setState('loading');
        try {
            const res = await fetch(`${API}/api/user/generate-nonce-by-wallet`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ walletAddress: address }),
            });
            const data = await res.json();

            if (data.error) {
                if (data.telegram) {
                    setState('linked');
                    setTgUsername(data.telegram.username);
                } else {
                    setState('error');
                }
                return;
            }

            // QR содержит: genesis-link:<nonce>
            setQrData(`genesis-link:${data.nonce}`);
            setState('qr');

            // Поллинг каждые 3 сек — ждём пока Mini App считает QR
            const interval = setInterval(async () => {
                try {
                    const check = await fetch(`${API}/api/user/check-link`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ walletAddress: address }),
                    }).then(r => r.json());

                    if (check.linked) {
                        clearInterval(interval);
                        setState('linked');
                        setTgUsername(check.telegramUsername);
                        setQrData(null);
                    }
                } catch { /* ignore */ }
            }, 3000);

            // Таймаут 10 мин
            setTimeout(() => {
                clearInterval(interval);
                if (qrData) {
                    setState('idle');
                    setQrData(null);
                }
            }, 10 * 60 * 1000);
        } catch {
            setState('error');
        }
    }, [address]);

    // Закрыть QR
    const handleCloseQR = () => {
        setState('idle');
        setQrData(null);
    };

    // Отвязка
    const handleUnlink = useCallback(async () => {
        if (!address) return;
        await fetch(`${API}/api/telegram/unlink`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ walletAddress: address }),
        });
        setState('idle');
        setTgUsername(null);
    }, [address]);

    return (
        <div className="glass-card p-4 mt-4">
            <h4 className="text-white font-bold mono text-xs tracking-widest mb-3 flex items-center gap-2">
                <Send size={13} className="text-neon-cyan" />
                TELEGRAM
            </h4>

            {/* Loading */}
            {state === 'loading' && (
                <div className="flex items-center gap-2 text-bio-text text-xs">
                    <Loader2 size={13} className="animate-spin" /> Loading...
                </div>
            )}

            {/* Привязан */}
            {state === 'linked' && (
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-neon-cyan animate-pulse" />
                        <span className="text-neon-cyan mono text-xs font-bold">
                            @{tgUsername || 'connected'}
                        </span>
                    </div>
                    <button
                        onClick={handleUnlink}
                        className="flex items-center gap-1 text-red-400 text-xs mono hover:text-red-300 transition-colors bg-transparent border-none cursor-pointer"
                    >
                        <Link2Off size={11} /> Unlink
                    </button>
                </div>
            )}

            {/* QR-код */}
            {state === 'qr' && qrData && (
                <div className="flex flex-col items-center">
                    <div className="relative bg-white p-3 rounded-xl">
                        <QRCodeSVG
                            value={qrData}
                            size={180}
                            level="M"
                            bgColor="#ffffff"
                            fgColor="#060d1a"
                        />
                        <button
                            onClick={handleCloseQR}
                            className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-red-500 text-white flex items-center justify-center border-none cursor-pointer hover:bg-red-400 transition-colors"
                        >
                            <X size={12} />
                        </button>
                    </div>
                    <p className="text-neon-cyan mono text-xs mt-3 font-bold tracking-wider animate-pulse">
                        SCAN IN MINI APP
                    </p>
                    <p className="text-bio-text text-xs mt-1 text-center leading-relaxed">
                        Открой сканер в Telegram Mini App<br />и считай этот QR-код
                    </p>
                </div>
            )}

            {/* Не привязан, кнопка */}
            {state === 'idle' && (
                <div>
                    <p className="text-bio-text text-xs mb-3 leading-relaxed">
                        Link Telegram to create NFTs via Mini App
                    </p>
                    <button
                        onClick={handleShowQR}
                        disabled={!address}
                        className="w-full py-2 rounded-xl border border-neon-cyan/30 bg-neon-cyan/5 text-neon-cyan mono text-xs font-bold tracking-wider hover:bg-neon-cyan/10 hover:border-neon-cyan/50 transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                    >
                        <QrCode size={14} /> CONNECT TELEGRAM
                    </button>
                </div>
            )}

            {/* Ошибка */}
            {state === 'error' && (
                <div>
                    <p className="text-red-400 text-xs mono mb-2">Connection error</p>
                    <button
                        onClick={() => setState('idle')}
                        className="text-bio-text text-xs mono hover:text-white transition-colors bg-transparent border-none cursor-pointer"
                    >
                        Try again
                    </button>
                </div>
            )}
        </div>
    );
}
