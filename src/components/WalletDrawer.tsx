import { X, Copy, Check, TrendingUp, ArrowUpRight, ArrowDownLeft, ArrowRight, Dna } from 'lucide-react';
import { useState } from 'react';
import type { Transaction, NFTStrain } from '../types';
import TelegramLink from './TelegramLink';

interface Props {
    onClose: () => void;
    likedItems: Set<number>;
    ownedIds: number[];
    transactions: Transaction[];
    allStrains: NFTStrain[];
    onViewNFT: (nft: NFTStrain) => void;
    walletAddress: string;
    balance: string;
    onDisconnect: () => void;
}

type Tab = 'owned' | 'liked' | 'history';

const TX_ICONS: Record<string, React.ReactNode> = {
    buy: <ArrowDownLeft size={14} className="text-neon-green" />,
    sell: <ArrowUpRight size={14} className="text-red-400" />,
    transfer: <ArrowRight size={14} className="text-neon-cyan" />,
};

const TX_COLORS: Record<string, string> = {
    buy: 'text-neon-green',
    sell: 'text-red-400',
    transfer: 'text-neon-cyan',
};

export default function WalletDrawer({ onClose, likedItems, ownedIds, transactions, allStrains, onViewNFT, walletAddress, balance, onDisconnect }: Props) {
    const [tab, setTab] = useState<Tab>('owned');
    const [copied, setCopied] = useState(false);

    const shortAddress = walletAddress
        ? `${walletAddress.slice(0, 6)}...${walletAddress.slice(-4)}`
        : '---';

    const owned = allStrains.filter(s => ownedIds.includes(s.id));
    const liked = allStrains.filter(s => likedItems.has(s.id));

    const handleCopy = () => {
        if (walletAddress) {
            navigator.clipboard?.writeText(walletAddress);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        }
    };

    return (
        <div
            className="fixed inset-0 z-[100] flex justify-end"
            style={{ background: 'rgba(3,8,17,0.6)', backdropFilter: 'blur(8px)' }}
            onClick={onClose}
        >
            <div
                className="w-full max-w-md h-full overflow-y-auto flex flex-col border-l border-white/10"
                style={{ background: 'rgba(6,13,26,0.99)', boxShadow: '-20px 0 60px rgba(0,0,0,0.5)' }}
                onClick={e => e.stopPropagation()}
            >
                {/* Header */}
                <div className="p-6 border-b border-white/5">
                    <div className="flex items-center justify-between mb-5">
                        <h2 className="font-black mono text-white text-lg">// NEURAL PROFILE</h2>
                        <button onClick={onClose} className="w-8 h-8 rounded-xl border border-white/10 bg-white/5 flex items-center justify-center text-bio-text hover:text-white transition-colors">
                            <X size={15} />
                        </button>
                    </div>

                    {/* Avatar + address */}
                    <div className="flex items-center gap-4 mb-4">
                        <div className="w-14 h-14 rounded-2xl border border-neon-green/30 bg-neon-green/10 flex items-center justify-center flex-shrink-0">
                            <Dna size={28} className="text-neon-green" />
                        </div>
                        <div className="min-w-0">
                            <p className="text-white font-bold mono">Genesis Architect</p>
                            <div className="flex items-center gap-2 mt-1">
                                <span className="text-bio-text mono text-xs truncate">{shortAddress}</span>
                                <button onClick={handleCopy} className="text-bio-text hover:text-neon-green transition-colors flex-shrink-0">
                                    {copied ? <Check size={13} className="text-neon-green" /> : <Copy size={13} />}
                                </button>
                            </div>
                            <div className="flex items-center gap-1.5 mt-1">
                                <span className="w-1.5 h-1.5 rounded-full bg-neon-green animate-pulse" />
                                <span className="text-neon-green text-xs mono">Neural Link Active</span>
                            </div>
                        </div>
                    </div>

                    {/* Portfolio value */}
                    <div className="grid grid-cols-2 gap-3">
                        <div className="glass-card p-3 text-center">
                            <p className="text-lg font-black mono text-white">{balance}</p>
                            <p className="text-[10px] mono text-bio-text tracking-widest mt-0.5">BALANCE</p>
                        </div>
                        <div className="glass-card p-3 text-center">
                            <p className="text-lg font-black mono text-white flex items-center justify-center gap-1">
                                <TrendingUp size={14} className="text-neon-green" />
                                Active
                            </p>
                            <p className="text-[10px] mono text-bio-text tracking-widest mt-0.5">STATUS</p>
                        </div>
                    </div>

                    {/* Disconnect button */}
                    <button
                        onClick={onDisconnect}
                        className="w-full mt-3 py-2.5 rounded-xl border border-red-500/30 bg-red-500/5 text-red-400 mono text-xs font-bold tracking-widest hover:bg-red-500/10 hover:border-red-500/50 transition-all duration-200"
                    >
                        DISCONNECT NEURAL LINK
                    </button>

                    {/* Telegram Link (QR) */}
                    <TelegramLink />
                </div>

                {/* Tabs */}
                <div className="flex border-b border-white/5">
                    {(['owned', 'liked', 'history'] as Tab[]).map(t => (
                        <button
                            key={t}
                            onClick={() => setTab(t)}
                            className={`flex-1 py-3.5 mono text-xs font-bold tracking-widest uppercase transition-all duration-200 relative ${tab === t ? 'text-neon-green' : 'text-bio-text hover:text-white'}`}
                        >
                            {t === 'owned' ? `OWNED (${owned.length})` : t === 'liked' ? `LIKED (${liked.length})` : 'HISTORY'}
                            {tab === t && (
                                <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-neon-green" />
                            )}
                        </button>
                    ))}
                </div>

                {/* Content */}
                <div className="flex-1 p-4">
                    {/* OWNED */}
                    {tab === 'owned' && (
                        <div className="space-y-3">
                            {owned.length === 0 ? (
                                <div className="text-center py-16 text-bio-text mono text-sm">
                                    <Dna size={32} className="mx-auto mb-3 opacity-20" />
                                    No strains owned yet
                                </div>
                            ) : owned.map(nft => (
                                <button
                                    key={nft.id}
                                    onClick={() => { onViewNFT(nft); onClose(); }}
                                    className="w-full glass-card p-3 flex items-center gap-3 text-left transition-all duration-200 hover:border-neon-green/20"
                                >
                                    <img src={nft.img} alt={nft.title} className="w-14 h-14 rounded-xl object-cover flex-shrink-0" style={{ filter: 'saturate(0.8)' }} />
                                    <div className="flex-1 min-w-0">
                                        <p className="text-white font-bold mono text-sm truncate">{nft.title}</p>
                                        <p className="text-bio-text text-xs">{nft.creator}</p>
                                        <div className="flex items-center gap-2 mt-1">
                                            <span className="mono text-xs text-white font-bold">{nft.price} ETH</span>
                                            <span className="mono text-xs text-neon-green">{nft.generation}</span>
                                        </div>
                                    </div>
                                    <ArrowRight size={14} className="text-bio-text flex-shrink-0" />
                                </button>
                            ))}
                        </div>
                    )}

                    {/* LIKED */}
                    {tab === 'liked' && (
                        <div className="space-y-3">
                            {liked.length === 0 ? (
                                <div className="text-center py-16 text-bio-text mono text-sm">
                                    <span className="text-3xl block mb-3">♡</span>
                                    No liked strains yet
                                </div>
                            ) : liked.map(nft => (
                                <button
                                    key={nft.id}
                                    onClick={() => { onViewNFT(nft); onClose(); }}
                                    className="w-full glass-card p-3 flex items-center gap-3 text-left transition-all duration-200 hover:border-neon-green/20"
                                >
                                    <img src={nft.img} alt={nft.title} className="w-14 h-14 rounded-xl object-cover flex-shrink-0" style={{ filter: 'saturate(0.8)' }} />
                                    <div className="flex-1 min-w-0">
                                        <p className="text-white font-bold mono text-sm truncate">{nft.title}</p>
                                        <p className="text-bio-text text-xs">{nft.creator}</p>
                                        <p className="mono text-xs text-white font-bold mt-1">{nft.price} ETH</p>
                                    </div>
                                    <ArrowRight size={14} className="text-bio-text flex-shrink-0" />
                                </button>
                            ))}
                        </div>
                    )}

                    {/* HISTORY */}
                    {tab === 'history' && (
                        <div className="space-y-3">
                            {transactions.map(tx => (
                                <div key={tx.id} className="glass-card p-3 flex items-center gap-3">
                                    <img src={tx.img} alt={tx.nft} className="w-12 h-12 rounded-xl object-cover flex-shrink-0" />
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-2 mb-0.5">
                                            {TX_ICONS[tx.type]}
                                            <span className={`mono text-xs font-bold uppercase ${TX_COLORS[tx.type]}`}>{tx.type}</span>
                                        </div>
                                        <p className="text-white text-sm mono font-bold truncate">{tx.nft}</p>
                                        <div className="flex items-center justify-between mt-0.5">
                                            <span className="text-bio-text text-xs mono">{tx.date}</span>
                                            <span className={`text-xs font-bold mono ${TX_COLORS[tx.type]}`}>{tx.price}</span>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
