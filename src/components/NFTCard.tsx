import type { NFTStrain } from '../types';
import { Heart } from 'lucide-react';

interface Props {
    item: NFTStrain;
    liked: boolean;
    owned: boolean;
    onLike: () => void;
    onAcquire: () => void;
    onClick: () => void;
}

const BADGE_CLASSES: Record<string, string> = {
    auction: 'badge-auction',
    rare: 'badge-rare',
    new: 'badge-new',
    top: 'badge-top',
    common: 'badge bg-white/10 text-white/60 border border-white/10',
};

export default function NFTCard({ item, liked, owned, onLike, onAcquire, onClick }: Props) {
    return (
        <div
            className="group glass-card overflow-hidden flex flex-col transition-all duration-500 cursor-pointer"
            style={{ position: 'relative' }}
            onMouseEnter={e => {
                (e.currentTarget as HTMLElement).style.borderColor = 'rgba(0,255,157,0.25)';
                (e.currentTarget as HTMLElement).style.boxShadow = '0 0 30px rgba(0,255,157,0.08)';
            }}
            onMouseLeave={e => {
                (e.currentTarget as HTMLElement).style.borderColor = '';
                (e.currentTarget as HTMLElement).style.boxShadow = '';
            }}
            onClick={onClick}
        >
            {/* Image */}
            <div className="relative aspect-square overflow-hidden p-2">
                <img
                    src={item.img}
                    alt={item.title}
                    className="w-full h-full object-cover rounded-xl transition-all duration-700 group-hover:scale-105"
                    style={{ filter: 'saturate(0.7)' }}
                    onMouseEnter={e => (e.currentTarget.style.filter = 'saturate(1)')}
                    onMouseLeave={e => (e.currentTarget.style.filter = 'saturate(0.7)')}
                    loading="lazy"
                    onClick={e => { e.stopPropagation(); onClick(); }}
                />

                {/* Scan line on hover */}
                <div className="absolute inset-2 rounded-xl overflow-hidden pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-500">
                    <div
                        className="absolute w-full h-0.5 bg-gradient-to-r from-transparent via-neon-green/70 to-transparent"
                        style={{ animation: 'scan 2s linear infinite', top: 0 }}
                    />
                </div>

                {/* Badge */}
                <div className="absolute top-4 left-4" onClick={e => e.stopPropagation()}>
                    <span className={BADGE_CLASSES[item.badge] ?? 'badge'}>
                        <span className="w-1.5 h-1.5 rounded-full bg-current animate-pulse" />
                        {item.badgeLabel}
                    </span>
                </div>

                {/* Like button */}
                <button
                    onClick={e => { e.stopPropagation(); onLike(); }}
                    className="absolute top-4 right-4 p-2 rounded-full border backdrop-blur-sm transition-all duration-200"
                    style={{
                        background: 'rgba(3,8,17,0.6)',
                        borderColor: liked ? 'rgba(239,68,68,0.5)' : 'rgba(255,255,255,0.1)',
                        color: liked ? '#f87171' : 'rgba(255,255,255,0.4)',
                        opacity: 0,
                    }}
                    onMouseEnter={e => { const el = e.currentTarget; el.style.opacity = '1'; el.style.color = '#f87171'; }}
                    onMouseLeave={e => { const el = e.currentTarget; el.style.opacity = liked ? '1' : ''; el.style.color = liked ? '#f87171' : ''; }}
                >
                    <Heart size={14} fill={liked ? 'currentColor' : 'none'} />
                </button>
                {liked && (
                    <div className="absolute top-4 right-4 p-2 rounded-full border backdrop-blur-sm pointer-events-none"
                        style={{ background: 'rgba(3,8,17,0.6)', borderColor: 'rgba(239,68,68,0.5)', color: '#f87171' }}>
                        <Heart size={14} fill="currentColor" />
                    </div>
                )}

                {/* Auction timer */}
                {item.endTime && (
                    <div className="absolute bottom-4 left-4 mono text-xs bg-red-900/70 border border-red-500/30 text-red-300 px-2 py-0.5 rounded-md flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-red-400 animate-pulse" />
                        {item.endTime}
                    </div>
                )}

                {/* Generation badge */}
                <div className="absolute bottom-4 right-4 mono text-xs bg-bio-black/80 border border-neon-violet/30 text-purple-300 px-2 py-0.5 rounded-md">
                    {item.generation}
                </div>

                {/* Owned badge */}
                {owned && (
                    <div className="absolute top-4 left-1/2 -translate-x-1/2 mono text-xs bg-neon-green/20 border border-neon-green/40 text-neon-green px-2 py-0.5 rounded-md">
                        OWNED
                    </div>
                )}
            </div>

            {/* Info */}
            <div className="p-4 flex flex-col gap-3 flex-grow">
                <div>
                    <h3 className="font-bold text-white group-hover:text-neon-green transition-colors duration-300 mono">
                        {item.title}
                    </h3>
                    <p className="text-sm text-bio-text mt-0.5">{item.creator}</p>
                </div>

                {/* Stability bar */}
                <div>
                    <div className="flex justify-between mb-1">
                        <span className="text-xs text-bio-text mono">STABILITY</span>
                        <span className="text-xs font-bold mono text-neon-green">{item.stability}%</span>
                    </div>
                    <div className="h-1 bg-white/5 rounded-full overflow-hidden">
                        <div
                            className="h-full rounded-full"
                            style={{
                                width: `${item.stability}%`,
                                background: `linear-gradient(to right, ${item.stability > 85 ? '#00ff9d' : item.stability > 60 ? '#00e5ff' : '#f87171'}, ${item.stability > 60 ? '#00e5ff' : '#fbbf24'})`,
                                transition: 'width 1s ease'
                            }}
                        />
                    </div>
                </div>

                <div className="mt-auto pt-3 border-t border-white/5 flex justify-between items-center">
                    <div>
                        <p className="text-xs text-bio-text mono mb-0.5">PRICE</p>
                        <p className="font-bold text-white flex items-center gap-1.5 mono text-sm">
                            <svg className="w-3 h-3 text-neon-cyan" viewBox="0 0 320 512" fill="currentColor">
                                <path d="M311.9 260.8L160 353.6 8 260.8 160 0l151.9 260.8zM160 383.4L8 290.6 160 512l152-221.4-152 92.8z" />
                            </svg>
                            {item.price} ETH
                        </p>
                    </div>
                    <button
                        onClick={e => { e.stopPropagation(); onAcquire(); }}
                        className="text-xs font-bold mono px-3 py-1.5 rounded-lg border border-neon-green/30 text-neon-green transition-all duration-200"
                        style={{ cursor: 'pointer' }}
                        onMouseEnter={e => {
                            e.currentTarget.style.background = '#00ff9d';
                            e.currentTarget.style.color = '#030811';
                            e.currentTarget.style.borderColor = '#00ff9d';
                        }}
                        onMouseLeave={e => {
                            e.currentTarget.style.background = '';
                            e.currentTarget.style.color = '#00ff9d';
                            e.currentTarget.style.borderColor = 'rgba(0,255,157,0.3)';
                        }}
                    >
                        {owned ? 'VIEW →' : 'ACQUIRE →'}
                    </button>
                </div>
            </div>
        </div>
    );
}
