import { Search, SlidersHorizontal, X, ChevronDown } from 'lucide-react';
import { useState } from 'react';
import type { FilterState } from '../types';

interface Props {
    filter: FilterState;
    onChange: (f: FilterState) => void;
    total: number;
    shown: number;
}

const BADGES = ['All', 'auction', 'rare', 'top', 'new', 'common'];
const GENERATIONS = ['All', 'Gen I', 'Gen II', 'Gen III', 'Gen IV', 'Gen Ω'];
const SORTS = [
    { value: 'newest', label: 'Newest' },
    { value: 'price_asc', label: 'Price ↑' },
    { value: 'price_desc', label: 'Price ↓' },
    { value: 'stability', label: 'Stability ↑' },
];

const BADGE_COLORS: Record<string, string> = {
    All: 'bg-white/10 text-white border-white/20',
    auction: 'bg-red-500/15 text-red-400 border-red-500/40',
    rare: 'bg-neon-violet/15 text-purple-300 border-neon-violet/40',
    top: 'bg-yellow-500/15 text-yellow-400 border-yellow-500/40',
    new: 'bg-neon-green/15 text-neon-green border-neon-green/40',
    common: 'bg-white/5 text-white/40 border-white/10',
};

export default function FilterBar({ filter, onChange, total, shown }: Props) {
    const [expanded, setExpanded] = useState(false);

    const set = (partial: Partial<FilterState>) => onChange({ ...filter, ...partial });
    const clearAll = () => onChange({ search: '', badges: [], generation: 'All', minPrice: '', maxPrice: '', sortBy: 'newest' });
    const hasFilters = filter.search || filter.badges.length > 0 || (filter.generation && filter.generation !== 'All') || filter.minPrice || filter.maxPrice;

    const toggleBadge = (badge: string) => {
        if (badge === 'All') return set({ badges: [] });
        const next = filter.badges.includes(badge)
            ? filter.badges.filter(b => b !== badge)
            : [...filter.badges, badge];
        set({ badges: next });
    };

    return (
        <div className="glass-card p-4 mb-8">
            {/* Top row: Search + Sort + Expand */}
            <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                    <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-bio-text pointer-events-none" />
                    <input
                        type="text"
                        placeholder="Search strains, creators..."
                        value={filter.search}
                        onChange={e => set({ search: e.target.value })}
                        className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-white/10 bg-white/5 text-white placeholder-bio-text mono text-sm outline-none transition-all duration-200 focus:border-neon-green/40 focus:bg-white/8"
                    />
                    {filter.search && (
                        <button onClick={() => set({ search: '' })} className="absolute right-3 top-1/2 -translate-y-1/2 text-bio-text hover:text-white">
                            <X size={14} />
                        </button>
                    )}
                </div>

                <div className="flex gap-2">
                    <select
                        value={filter.sortBy}
                        onChange={e => set({ sortBy: e.target.value as FilterState['sortBy'] })}
                        className="px-3 py-2.5 rounded-xl border border-white/10 bg-bio-black/50 text-white mono text-sm outline-none cursor-pointer"
                    >
                        {SORTS.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
                    </select>

                    <button
                        onClick={() => setExpanded(!expanded)}
                        className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border mono text-sm transition-all duration-200 ${expanded ? 'border-neon-green/40 text-neon-green bg-neon-green/5' : 'border-white/10 text-bio-text hover:text-white'}`}
                    >
                        <SlidersHorizontal size={15} />
                        <span className="hidden sm:inline">Filters</span>
                        <ChevronDown size={13} className={`transition-transform ${expanded ? 'rotate-180' : ''}`} />
                    </button>

                    {hasFilters && (
                        <button onClick={clearAll} className="px-3 py-2.5 rounded-xl border border-red-500/30 text-red-400 mono text-sm hover:bg-red-500/10 transition-all">
                            <X size={14} />
                        </button>
                    )}
                </div>
            </div>

            {/* Expanded filters */}
            {expanded && (
                <div className="mt-4 pt-4 border-t border-white/5 space-y-4">
                    {/* Badge filter */}
                    <div>
                        <p className="mono text-xs text-bio-text mb-2 tracking-widest">RARITY TYPE</p>
                        <div className="flex flex-wrap gap-2">
                            {BADGES.map(badge => {
                                const active = badge === 'All' ? filter.badges.length === 0 : filter.badges.includes(badge);
                                return (
                                    <button
                                        key={badge}
                                        onClick={() => toggleBadge(badge)}
                                        className={`px-3 py-1 rounded-full border mono text-xs font-bold transition-all duration-200 ${active ? BADGE_COLORS[badge] : 'border-white/10 text-white/30 hover:text-white/60'}`}
                                    >
                                        {badge.toUpperCase()}
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {/* Generation filter */}
                        <div>
                            <p className="mono text-xs text-bio-text mb-2 tracking-widest">GENERATION</p>
                            <div className="flex flex-wrap gap-2">
                                {GENERATIONS.map(gen => (
                                    <button
                                        key={gen}
                                        onClick={() => set({ generation: gen })}
                                        className={`px-3 py-1 rounded-full border mono text-xs font-bold transition-all duration-200 ${filter.generation === gen ? 'border-neon-violet/50 text-purple-300 bg-neon-violet/10' : 'border-white/10 text-white/30 hover:text-white/60'}`}
                                    >
                                        {gen}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Price range */}
                        <div>
                            <p className="mono text-xs text-bio-text mb-2 tracking-widest">PRICE RANGE (ETH)</p>
                            <div className="flex items-center gap-2">
                                <input
                                    type="number"
                                    placeholder="Min"
                                    value={filter.minPrice}
                                    onChange={e => set({ minPrice: e.target.value })}
                                    className="w-full px-3 py-2 rounded-xl border border-white/10 bg-white/5 text-white mono text-sm outline-none focus:border-neon-green/40"
                                    min="0" step="0.1"
                                />
                                <span className="text-bio-text mono text-sm flex-shrink-0">—</span>
                                <input
                                    type="number"
                                    placeholder="Max"
                                    value={filter.maxPrice}
                                    onChange={e => set({ maxPrice: e.target.value })}
                                    className="w-full px-3 py-2 rounded-xl border border-white/10 bg-white/5 text-white mono text-sm outline-none focus:border-neon-green/40"
                                    min="0" step="0.1"
                                />
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Result count */}
            <div className="mt-3 pt-3 border-t border-white/5 flex items-center justify-between">
                <p className="mono text-xs text-bio-text">
                    Showing <span className="text-white font-bold">{shown}</span> of <span className="text-white font-bold">{total}</span> strains
                </p>
                {hasFilters && (
                    <button onClick={clearAll} className="mono text-xs text-neon-green hover:underline">Clear all filters</button>
                )}
            </div>
        </div>
    );
}
