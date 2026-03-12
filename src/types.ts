export interface NFTTrait {
    name: string;
    value: string;
    rarity: number; // 0–100, lower = rarer
}

export interface NFTStrain {
    id: number;
    title: string;
    creator: string;
    price: string;
    priceUsd: string;
    badge: 'auction' | 'rare' | 'new' | 'top' | 'common';
    badgeLabel: string;
    stability: number;
    generation: string;
    genNum: number; // 1–5 for filtering
    img: string;
    traits: NFTTrait[];
    priceHistory: number[];
    description: string;
    likes: number;
    views: number;
    endTime?: string; // for auctions
}

export interface Transaction {
    id: string;
    type: 'buy' | 'sell' | 'transfer' | 'like';
    nft: string;
    price: string;
    date: string;
    from: string;
    to: string;
    img: string;
}

export type FilterState = {
    search: string;
    badges: string[];
    generation: string;
    minPrice: string;
    maxPrice: string;
    sortBy: 'price_asc' | 'price_desc' | 'stability' | 'newest';
};

export type Page = 'home' | 'collection' | 'wallet';
