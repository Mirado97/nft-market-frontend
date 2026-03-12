import { X, Heart, Share2, ExternalLink, Activity, Eye } from 'lucide-react';
import type { NFTStrain } from '../types';

interface Props {
    nft: NFTStrain;
    liked: boolean;
    owned: boolean;
    onClose: () => void;
    onLike: () => void;
    onAcquire: () => void;
}

// Simple SVG sparkline
function PriceChart({ data }: { data: number[] }) {
    const w = 300, h = 80;
    const min = Math.min(...data) * 0.95;
    const max = Math.max(...data) * 1.05;
    const xs = data.map((_, i) => (i / (data.length - 1)) * w);
    const ys = data.map(v => h - ((v - min) / (max - min)) * h);
    const points = xs.map((x, i) => `${x},${ys[i]}`).join(' ');
    const area = `M ${xs[0]},${ys[0]} ${xs.map((x, i) => i > 0 ? `L ${x},${ys[i]}` : '').join(' ')} L ${xs[xs.length - 1]},${h} L 0,${h} Z`;
    const trend = data[data.length - 1] >= data[0];

    return (
        <svg viewBox={`0 0 ${w} ${h}`} className="w-full" style={{ height: 80 }}>
            <defs>
                <linearGradient id="chartGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={trend ? '#00ff9d' : '#f87171'} stopOpacity="0.3" />
                    <stop offset="100%" stopColor={trend ? '#00ff9d' : '#f87171'} stopOpacity="0" />
                </linearGradient>
            </defs>
            <path d={area} fill="url(#chartGrad)" />
            <polyline points={points} fill="none" stroke={trend ? '#00ff9d' : '#f87171'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            {/* Last point dot */}
            <circle cx={xs[xs.length - 1]} cy={ys[ys.length - 1]} r="4" fill={trend ? '#00ff9d' : '#f87171'} />
        </svg>
    );
}

// Rarity bar
function RarityBar({ rarity }: { rarity: number }) {
    const color = rarity <= 5 ? '#fbbf24' : rarity <= 15 ? '#a78bfa' : rarity <= 30 ? '#00e5ff' : '#6b7280';
    const label = rarity <= 5 ? 'LEGENDARY' : rarity <= 15 ? 'RARE' : rarity <= 30 ? 'UNCOMMON' : 'COMMON';
    return (
        <div className="flex items-center gap-2">
            <div className="flex-1 h-1 bg-white/5 rounded-full overflow-hidden">
                <div className="h-full rounded-full" style={{ width: `${100 - rarity}%`, background: color }} />
            </div>
            <span className="text-[10px] mono font-bold" style={{ color, minWidth: 72 }}>{label}</span>
        </div>
    );
}

export default function NFTModal({ nft, liked, owned, onClose, onLike, onAcquire }: Props) {
    const trend = nft.priceHistory[nft.priceHistory.length - 1] >= nft.priceHistory[0];

    return (
        <div
            className="fixed inset-0 z-[100] flex items-center justify-center p-4"
            style={{ background: 'rgba(3,8,17,0.85)', backdropFilter: 'blur(16px)' }}
            onClick={onClose}
        >
            <div
                className="relative w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-3xl border border-white/10"
                style={{ background: 'rgba(6,13,26,0.98)', boxShadow: '0 0 80px rgba(0,255,157,0.1)' }}
                onClick={e => e.stopPropagation()}
            >
                {/* Close */}
                <button
                    onClick={onClose}
                    className="absolute top-4 right-4 z-10 w-9 h-9 rounded-xl border border-white/10 bg-white/5 flex items-center justify-center text-bio-text hover:text-white hover:border-white/20 transition-all"
                >
                    <X size={16} />
                </button>

                <div className="grid grid-cols-1 md:grid-cols-2">
                    {/* Left – Image */}
                    <div className="p-6">
                        <div className="relative rounded-2xl overflow-hidden aspect-square">
                            <img src={nft.img} alt={nft.title} className="w-full h-full object-cover" style={{ filter: 'saturate(1.1)' }} />
                            {nft.endTime && (
                                <div className="absolute top-4 left-4 mono text-xs bg-red-900/80 border border-red-500/40 text-red-300 px-3 py-1 rounded-full flex items-center gap-1.5">
                                    <span className="w-1.5 h-1.5 rounded-full bg-red-400 animate-pulse" />
                                    Auction ends {nft.endTime}
                                </div>
                            )}
                            {owned && (
                                <div className="absolute top-4 right-4 mono text-xs bg-neon-green/20 border border-neon-green/40 text-neon-green px-3 py-1 rounded-full">
                                    ✓ OWNED
                                </div>
                            )}
                        </div>

                        {/* Stats row */}
                        <div className="flex justify-around mt-4 py-3 border border-white/5 rounded-xl">
                            {[
                                { Icon: Heart, val: nft.likes.toLocaleString(), label: 'LIKES' },
                                { Icon: Eye, val: nft.views.toLocaleString(), label: 'VIEWS' },
                                { Icon: Activity, val: `${nft.stability}%`, label: 'STABILITY' },
                            ].map(({ Icon, val, label }) => (
                                <div key={label} className="text-center">
                                    <Icon size={14} className="text-neon-green mx-auto mb-1" />
                                    <p className="text-white font-bold mono text-sm">{val}</p>
                                    <p className="text-bio-text text-[10px] mono tracking-widest">{label}</p>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Right – Details */}
                    <div className="p-6 flex flex-col gap-5">
                        {/* Title */}
                        <div>
                            <div className="flex items-center gap-2 mb-2">
                                <span className={`badge-${nft.badge} badge`}>
                                    <span className="w-1.5 h-1.5 rounded-full bg-current animate-pulse" />
                                    {nft.badgeLabel}
                                </span>
                                <span className="mono text-xs text-purple-300 border border-neon-violet/30 px-2 py-0.5 rounded-md">
                                    {nft.generation}
                                </span>
                            </div>
                            <h2 className="text-2xl font-black text-white mono">{nft.title}</h2>
                            <p className="text-bio-text text-sm mt-1">by <span className="text-neon-green">{nft.creator}</span></p>
                        </div>

                        {/* Description */}
                        <p className="text-bio-text text-sm leading-relaxed">{nft.description}</p>

                        {/* Price + chart */}
                        <div className="glass-card p-4">
                            <div className="flex justify-between items-start mb-3">
                                <div>
                                    <p className="text-bio-text mono text-xs mb-1">CURRENT PRICE</p>
                                    <p className="text-2xl font-black mono text-white flex items-center gap-2">
                                        <svg className="w-4 h-4 text-neon-cyan" viewBox="0 0 320 512" fill="currentColor">
                                            <path d="M311.9 260.8L160 353.6 8 260.8 160 0l151.9 260.8zM160 383.4L8 290.6 160 512l152-221.4-152 92.8z" />
                                        </svg>
                                        {nft.price}
                                        <span className="text-base font-normal text-bio-text">{nft.priceUsd}</span>
                                    </p>
                                </div>
                                <span className="mono text-xs px-2 py-1 rounded-lg" style={{ color: trend ? '#00ff9d' : '#f87171', background: trend ? 'rgba(0,255,157,0.1)' : 'rgba(248,113,113,0.1)' }}>
                                    {trend ? '↑' : '↓'} {Math.abs(((nft.priceHistory[7] - nft.priceHistory[0]) / nft.priceHistory[0]) * 100).toFixed(0)}%
                                </span>
                            </div>
                            <PriceChart data={nft.priceHistory} />
                            <p className="text-bio-text text-[10px] mono text-right mt-1">Price history (8 periods)</p>
                        </div>

                        {/* Traits */}
                        <div>
                            <p className="mono text-xs text-bio-text font-bold tracking-widest mb-3">// GENETIC TRAITS</p>
                            <div className="space-y-2.5">
                                {nft.traits.map(trait => (
                                    <div key={trait.name} className="flex items-center gap-3">
                                        <div className="flex-1 min-w-0">
                                            <div className="flex justify-between mb-1">
                                                <span className="text-xs text-bio-text mono">{trait.name}</span>
                                                <span className="text-xs text-white font-bold mono">{trait.value}</span>
                                            </div>
                                            <RarityBar rarity={trait.rarity} />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Actions */}
                        <div className="flex gap-3 mt-auto">
                            <button
                                onClick={onAcquire}
                                className="btn-primary flex-1 justify-center text-sm"
                            >
                                {owned ? <><ExternalLink size={15} /> VIEW IN PORTFOLIO</> : <><svg className="w-4 h-4" viewBox="0 0 320 512" fill="currentColor"><path d="M311.9 260.8L160 353.6 8 260.8 160 0l151.9 260.8zM160 383.4L8 290.6 160 512l152-221.4-152 92.8z" /></svg> ACQUIRE</>}
                            </button>
                            <button
                                onClick={onLike}
                                className="p-3 rounded-xl border transition-all duration-200"
                                style={{ borderColor: liked ? 'rgba(239,68,68,0.4)' : 'rgba(255,255,255,0.1)', color: liked ? '#f87171' : '#6b7280', background: liked ? 'rgba(239,68,68,0.1)' : 'rgba(255,255,255,0.03)' }}
                            >
                                <Heart size={18} fill={liked ? 'currentColor' : 'none'} />
                            </button>
                            <button
                                className="p-3 rounded-xl border border-white/10 bg-white/3 text-bio-text hover:text-white hover:border-white/20 transition-all duration-200"
                                onClick={() => { navigator.clipboard?.writeText(window.location.href); }}
                            >
                                <Share2 size={18} />
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
