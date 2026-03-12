import { useState, useEffect } from 'react';
import {
  Dna, Search, Menu, X, ArrowRight, Zap,
  FlaskConical, Microscope, TrendingUp, ShieldCheck, ChevronRight,
  Twitter, Send, Github, Activity, Wallet, Check, Copy
} from 'lucide-react';
import { useAccount, useDisconnect, useBalance } from 'wagmi';
import { useConnectModal } from '@rainbow-me/rainbowkit';

import DnaCanvas from './components/DnaCanvas';
import Toast from './components/Toast';
import NFTCard from './components/NFTCard';
import NFTModal from './components/NFTModal';
import WalletDrawer from './components/WalletDrawer';
import FilterBar from './components/FilterBar';

import { ALL_STRAINS, GENOMES, MOCK_TRANSACTIONS, OWNED_IDS } from './data';
import type { NFTStrain, FilterState, Page } from './types';

// ─── Nav Links ────────────────────────────────────────────────────────────────
const NAV_LINKS = [
  { label: 'Discover', page: 'home' as Page, scroll: 'discover' },
  { label: 'Genomes', page: 'home' as Page, scroll: 'genomes' },
  { label: 'Architects', page: 'home' as Page, scroll: 'how' },
  { label: 'Collection', page: 'collection' as Page },
  { label: 'Incubate', page: 'home' as Page, scroll: 'cta' },
];

// ─── Steps data ───────────────────────────────────────────────────────────────
const STEPS = [
  { icon: Wallet, label: 'Sync Neural Link', desc: 'Подключи свой крипто-кошелек для доступа к биолаборатории.' },
  { icon: Microscope, label: 'Extract DNA', desc: 'Изучи банки данных и выбери редкие генетические образцы.' },
  { icon: FlaskConical, label: 'Initiate Splice', desc: 'Приобрети или скрести NFT-штаммы для создания новых форм.' },
  { icon: Activity, label: 'Observe Evolution', desc: 'Следи за мутациями и управляй своим генетическим портфелем.' },
];

const DEFAULT_FILTER: FilterState = {
  search: '', badges: [], generation: 'All', minPrice: '', maxPrice: '', sortBy: 'newest',
};

// ─── Helpers ──────────────────────────────────────────────────────────────────
function scrollTo(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
}

function shortenAddress(addr: string) {
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
}

function applyFilter(strains: NFTStrain[], f: FilterState): NFTStrain[] {
  let result = [...strains];
  if (f.search) {
    const q = f.search.toLowerCase();
    result = result.filter(s => s.title.toLowerCase().includes(q) || s.creator.toLowerCase().includes(q));
  }
  if (f.badges.length > 0) {
    result = result.filter(s => f.badges.includes(s.badge));
  }
  if (f.generation && f.generation !== 'All') {
    result = result.filter(s => s.generation === f.generation);
  }
  if (f.minPrice) result = result.filter(s => parseFloat(s.price) >= parseFloat(f.minPrice));
  if (f.maxPrice) result = result.filter(s => parseFloat(s.price) <= parseFloat(f.maxPrice));

  switch (f.sortBy) {
    case 'price_asc': result.sort((a, b) => parseFloat(a.price) - parseFloat(b.price)); break;
    case 'price_desc': result.sort((a, b) => parseFloat(b.price) - parseFloat(a.price)); break;
    case 'stability': result.sort((a, b) => b.stability - a.stability); break;
    default: break; // newest = original order
  }
  return result;
}


// ─── Main App ─────────────────────────────────────────────────────────────────
export default function App() {
  // ── Web3 hooks ──
  const { address, isConnected: walletConnected } = useAccount();
  const { disconnect } = useDisconnect();
  const { openConnectModal } = useConnectModal();
  const { data: balanceData } = useBalance({ address });

  const [page, setPage] = useState<Page>('home');
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [walletDrawerOpen, setWalletDrawerOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [likedItems, setLikedItems] = useState<Set<number>>(new Set());
  const [ownedIds] = useState<number[]>(OWNED_IDS);
  const [selectedNFT, setSelectedNFT] = useState<NFTStrain | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [filter, setFilter] = useState<FilterState>(DEFAULT_FILTER);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (page === 'home') window.scrollTo({ top: 0 });
    else window.scrollTo({ top: 0 });
  }, [page]);

  const showToast = (msg: string) => setToast(msg);

  const handleConnect = () => {
    if (walletConnected) {
      disconnect();
      setWalletDrawerOpen(false);
      showToast('Neural Link disconnected');
    } else {
      openConnectModal?.();
    }
  };

  const handleLike = (id: number) => {
    setLikedItems(prev => {
      const next = new Set(prev);
      if (next.has(id)) { next.delete(id); showToast('Removed from Bio-Library'); }
      else { next.add(id); showToast('Added to Bio-Library ♥'); }
      return next;
    });
  };

  const handleAcquire = (nft: NFTStrain) => {
    if (!walletConnected) { showToast('⚠ Connect Neural Link first'); return; }
    if (ownedIds.includes(nft.id)) { showToast(`You own ${nft.title}`); return; }
    showToast(`🧬 Initiating splice for ${nft.title}...`);
  };

  const handleCopyAddress = () => {
    if (address) {
      navigator.clipboard?.writeText(address);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      showToast('Address copied!');
    }
  };

  const displayAddress = address ? shortenAddress(address) : '';
  const displayBalance = balanceData
    ? `${parseFloat(balanceData.formatted).toFixed(4)} ${balanceData.symbol}`
    : '0.0000 ETH';

  const filteredStrains = applyFilter(ALL_STRAINS, filter);
  const heroStrains = ALL_STRAINS.slice(0, 4);

  // ── Header ──
  const Header = () => (
    <header className={`fixed top-0 w-full z-50 transition-all duration-500 ${scrolled ? 'bg-bio-black/92 backdrop-blur-xl border-b border-neon-green/10' : 'bg-transparent'}`}>
      <div className="container mx-auto px-4 md:px-8 max-w-7xl">
        <div className="flex items-center justify-between h-20">

          {/* Logo */}
          <button
            onClick={() => setPage('home')}
            className="flex items-center gap-3 cursor-pointer group bg-transparent border-none"
          >
            <div className="relative w-10 h-10">
              <div className="absolute inset-0 rounded-xl opacity-20 blur-sm group-hover:opacity-50 transition-opacity"
                style={{ background: 'linear-gradient(135deg,#00ff9d,#00e5ff)' }} />
              <div className="relative w-full h-full rounded-xl border border-neon-green/30 bg-neon-green/5 flex items-center justify-center group-hover:border-neon-green/60 group-hover:bg-neon-green/10 transition-all duration-300">
                <Dna size={20} className="text-neon-green" />
              </div>
            </div>
            <span className="font-black text-xl tracking-wider mono text-white hidden sm:block">
              GEN<span className="text-neon-green">ESIS</span>
            </span>
          </button>

          {/* Desktop Nav */}
          <nav className="hidden md:flex items-center gap-1">
            {NAV_LINKS.map(({ label, page: p, scroll }) => (
              <button
                key={label}
                onClick={() => {
                  if (p) setPage(p);
                  if (scroll && p === 'home') setTimeout(() => scrollTo(scroll), 50);
                }}
                className={`px-4 py-2 rounded-lg mono text-sm font-medium tracking-wide transition-all duration-200 bg-transparent border-none cursor-pointer ${page === p && label === 'Collection' ? 'text-neon-green bg-neon-green/5' : 'text-bio-text hover:text-neon-green hover:bg-neon-green/5'}`}
              >
                {label}
              </button>
            ))}
          </nav>

          {/* Actions */}
          <div className="flex items-center gap-3">
            <button onClick={() => { setPage('collection'); showToast('🔬 Opening lab...'); }}
              className="hidden sm:flex p-2.5 rounded-xl border border-white/10 bg-white/5 text-bio-text hover:text-neon-green hover:border-neon-green/30 transition-all duration-200">
              <Search size={18} />
            </button>

            {walletConnected ? (
              <div className="flex items-center gap-2">
                <button onClick={() => setWalletDrawerOpen(true)}
                  className="btn-ghost text-sm py-2 flex items-center gap-2" style={{ position: 'relative' }}>
                  <span className="w-1.5 h-1.5 rounded-full bg-neon-green animate-pulse" />
                  <span className="hidden sm:inline mono">{displayAddress}</span>
                </button>
                <button onClick={handleCopyAddress}
                  className="hidden sm:flex p-2.5 rounded-xl border border-white/10 bg-white/5 text-bio-text hover:text-neon-green transition-all">
                  {copied ? <Check size={15} className="text-neon-green" /> : <Copy size={15} />}
                </button>
              </div>
            ) : (
              <button onClick={handleConnect} className="btn-primary text-sm py-2.5">
                <Zap size={15} />
                <span className="hidden sm:inline">Sync Neural Link</span>
                <span className="sm:hidden">Sync</span>
              </button>
            )}

            <button className="md:hidden p-2.5 text-bio-text hover:text-white transition-colors border-none bg-transparent cursor-pointer"
              onClick={() => setMenuOpen(!menuOpen)}>
              {menuOpen ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>
      </div>

      {menuOpen && (
        <div className="md:hidden border-b border-neon-green/10 py-4" style={{ background: 'rgba(6,13,26,0.97)', backdropFilter: 'blur(20px)' }}>
          <div className="container mx-auto px-4 space-y-1">
            {NAV_LINKS.map(({ label, page: p, scroll }) => (
              <button key={label}
                onClick={() => { if (p) setPage(p); if (scroll) setTimeout(() => scrollTo(scroll), 50); setMenuOpen(false); }}
                className="w-full block px-4 py-3 rounded-xl text-bio-text mono hover:text-neon-green hover:bg-neon-green/5 transition-all text-left border-none bg-transparent cursor-pointer">
                {label}
              </button>
            ))}
            {walletConnected ? (
              <button onClick={() => { setWalletDrawerOpen(true); setMenuOpen(false); }}
                className="w-full block px-4 py-3 rounded-xl text-neon-green mono hover:bg-neon-green/5 transition-all text-left border-none bg-transparent cursor-pointer">
                👾 My Profile
              </button>
            ) : (
              <button onClick={() => { handleConnect(); setMenuOpen(false); }}
                className="w-full block px-4 py-3 rounded-xl text-neon-green mono hover:bg-neon-green/5 transition-all text-left border-none bg-transparent cursor-pointer">
                ⚡ Sync Neural Link
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );

  // ── HOME PAGE ──
  const HomePage = () => (
    <>
      {/* HERO */}
      <section id="hero" className="relative pt-32 pb-24 md:pt-44 md:pb-36 overflow-hidden px-4">
        <div className="bio-orb w-[600px] h-[600px] bg-neon-green/10 -top-40 -left-40" />
        <div className="bio-orb w-[500px] h-[500px] bg-neon-violet/10 top-1/3 -right-40" />


        <div className="container mx-auto max-w-7xl relative" style={{ zIndex: 10 }}>
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-neon-green/30 bg-neon-green/5 mb-8 mono text-xs text-neon-green">
              <span className="w-1.5 h-1.5 rounded-full bg-neon-green animate-pulse" />
              GENOME PROTOCOL v2.4.1 · {ALL_STRAINS.length} ACTIVE STRAINS
            </div>

            <h1 className="text-5xl sm:text-6xl lg:text-7xl font-black leading-[1.08] tracking-tight mb-6">
              <span className="text-white">Evolve Your</span><br />
              <span className="gradient-text text-shadow-neon">Digital Assets</span>
            </h1>

            <p className="text-lg text-bio-text max-w-xl mb-10 leading-relaxed">
              Инкубируйте, скрещивайте и торгуйте редкими генетическими NFT-штаммами.
              Каждый токен — уникальный геном с историей мутаций и доказанной редкостью.
            </p>

            <div className="flex flex-wrap gap-4 mb-14">
              <button onClick={() => scrollTo('discover')} className="btn-primary text-base">
                Access Incubator <ArrowRight size={18} />
              </button>
              <button onClick={() => { setPage('collection'); showToast('Opening full collection...'); }} className="btn-ghost text-base">
                View Collection
              </button>
            </div>

            <div className="flex items-center gap-8 sm:gap-12 pt-8 border-t border-white/5">
              {[['48K+', 'Genomes'], ['14K+', 'Architects'], ['9.2M', 'ETH Volume']].map(([val, lab], i, arr) => (
                <div key={lab} className="flex items-center gap-8 sm:gap-12">
                  <div className="text-center">
                    <p className="text-3xl font-black text-white mono mb-1">{val}</p>
                    <p className="text-xs text-bio-text font-medium tracking-widest uppercase">{lab}</p>
                  </div>
                  {i < arr.length - 1 && <div className="w-px h-10 bg-white/10" />}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* TRENDING STRAINS */}
      <section id="discover" className="py-24 px-4">
        <div className="container mx-auto max-w-7xl">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4 mb-12">
            <div>
              <h2 className="text-3xl sm:text-4xl font-black mb-2 flex items-center gap-3 mono text-white">
                <TrendingUp className="text-neon-green" size={28} />Active Mutations
              </h2>
              <p className="text-bio-text">Наиболее активные штаммы за 24 часа</p>
            </div>
            <button onClick={() => setPage('collection')} className="btn-ghost text-sm py-2">
              View All Strains <ArrowRight size={14} />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {heroStrains.map(item => (
              <NFTCard key={item.id} item={item}
                liked={likedItems.has(item.id)} owned={ownedIds.includes(item.id)}
                onLike={() => handleLike(item.id)}
                onAcquire={() => handleAcquire(item)}
                onClick={() => setSelectedNFT(item)}
              />
            ))}
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section id="how" className="py-24 px-4 relative overflow-hidden border-y border-white/5 bg-bio-navy/30">
        <div className="bio-orb w-[400px] h-[400px] bg-neon-violet/8 top-0 right-1/4" />
        <div className="container mx-auto max-w-7xl relative" style={{ zIndex: 10 }}>
          <div className="text-center mb-16">
            <p className="text-neon-green mono text-sm font-bold tracking-widest mb-3">// SYNTHESIS PROTOCOL</p>
            <h2 className="text-3xl sm:text-4xl font-black text-white mb-4">Процесс синтеза</h2>
            <p className="text-bio-text max-w-2xl mx-auto">Четыре шага от подключения до управления генетическим портфелем</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {STEPS.map((step, i) => {
              const Icon = step.icon;
              return (
                <div key={step.label} className="group glass-card p-8 text-center transition-all duration-300"
                  onMouseEnter={e => { (e.currentTarget as HTMLElement).style.borderColor = 'rgba(0,255,157,0.2)'; }}
                  onMouseLeave={e => { (e.currentTarget as HTMLElement).style.borderColor = ''; }}>
                  <div className="w-16 h-16 mx-auto mb-6 rounded-2xl border border-neon-green/20 bg-neon-green/5 flex items-center justify-center relative transition-all duration-300 group-hover:border-neon-green/50 group-hover:bg-neon-green/10">
                    <Icon className="text-neon-green" size={26} />
                    <span className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-bio-black border border-neon-green/40 text-neon-green text-[10px] font-black mono flex items-center justify-center">{i + 1}</span>
                  </div>
                  <h3 className="font-bold text-white mb-3 mono">{step.label}</h3>
                  <p className="text-sm text-bio-text leading-relaxed">{step.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* TOP GENOMES */}
      <section id="genomes" className="py-24 px-4 relative">
        <div className="bio-orb w-[400px] h-[400px] bg-neon-green/6 bottom-0 left-0" />
        <div className="container mx-auto max-w-7xl relative" style={{ zIndex: 10 }}>
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4 mb-12">
            <div>
              <p className="text-neon-cyan mono text-sm font-bold tracking-widest mb-3">// GENOME DATABASE</p>
              <h2 className="text-3xl sm:text-4xl font-black text-white mb-2">Банки Данных</h2>
              <p className="text-bio-text">Топ курируемых генетических коллекций</p>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {GENOMES.map((item, i) => (
              <div key={item.id}
                className="group glass-card p-4 flex items-center gap-5 transition-all duration-300 cursor-pointer"
                onClick={() => showToast(`Opened ${item.name} — ${item.dominance}`)}
                onMouseEnter={e => { (e.currentTarget as HTMLElement).style.borderColor = 'rgba(0,255,157,0.2)'; }}
                onMouseLeave={e => { (e.currentTarget as HTMLElement).style.borderColor = ''; }}
              >
                <span className="text-2xl font-black mono text-white/20 w-7 text-center group-hover:text-neon-green/50 transition-colors">{String(i + 1).padStart(2, '0')}</span>
                <div className="relative flex-shrink-0">
                  <div className="w-14 h-14 rounded-xl border border-white/10 group-hover:border-neon-green/30 transition-all flex items-center justify-center" style={{ background: `hsl(${item.id * 70},60%,12%)` }}>
                    <Dna size={20} className="text-neon-green opacity-60" />
                  </div>
                  <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-neon-green flex items-center justify-center border-2 border-bio-black">
                    <ShieldCheck size={10} className="text-bio-black" />
                  </div>
                </div>
                <div className="flex-grow min-w-0">
                  <h3 className="font-bold text-white group-hover:text-neon-green transition-colors truncate mono">{item.name}</h3>
                  <p className="text-sm text-bio-text mt-0.5">
                    <span className="text-white font-semibold">{item.dominance}</span> · {item.population}
                  </p>
                  <div className="mt-1.5 h-1 w-24 rounded-full bg-white/5 overflow-hidden">
                    <div className="h-full rounded-full" style={{ width: `${item.stability}%`, background: 'rgba(0,255,157,0.6)' }} />
                  </div>
                </div>
                <ChevronRight size={16} className="text-bio-text group-hover:text-neon-green group-hover:translate-x-1 transition-all flex-shrink-0" />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section id="cta" className="py-24 px-4">
        <div className="container mx-auto max-w-7xl">
          <div className="glass-card-bright p-10 md:p-16 text-center overflow-hidden relative">
            <div className="bio-orb w-[300px] h-[300px] bg-neon-green/15 -top-20 -left-20" />
            <div className="bio-orb w-[300px] h-[300px] bg-neon-violet/15 -bottom-20 -right-20" />
            <div className="relative" style={{ zIndex: 10 }}>
              <p className="mono text-neon-green text-sm font-bold tracking-widest mb-4">// BEGIN YOUR EXPERIMENT</p>
              <h2 className="text-3xl sm:text-5xl font-black text-white mb-5 leading-tight">
                Создай свой первый<br /><span className="gradient-text">генетический шедевр</span>
              </h2>
              <p className="text-bio-text mb-10 max-w-lg mx-auto">
                Присоединяйся к 14 000+ архитекторов, которые уже синтезируют редких цифровых существ.
              </p>
              <div className="flex flex-wrap justify-center gap-4">
                <button onClick={handleConnect} className="btn-primary text-base">
                  <FlaskConical size={18} />
                  {walletConnected ? 'Start Incubating' : 'Connect & Incubate'}
                </button>
                <button onClick={() => setPage('collection')} className="btn-ghost text-base">
                  View Showcase
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="border-t border-white/5 pt-16 pb-8 px-4 relative overflow-hidden">
        <div className="container mx-auto max-w-7xl relative" style={{ zIndex: 10 }}>
          <div className="grid grid-cols-1 md:grid-cols-12 gap-12 mb-16">
            <div className="md:col-span-4 space-y-5">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl border border-neon-green/30 bg-neon-green/5 flex items-center justify-center">
                  <Dna size={18} className="text-neon-green" />
                </div>
                <span className="font-black text-xl mono tracking-wider">GEN<span className="text-neon-green">ESIS</span></span>
              </div>
              <p className="text-bio-text text-sm leading-relaxed max-w-xs">
                Премиальная платформа для инкубации, скрещивания и торговли генетическими NFT-штаммами.
              </p>
              <div className="flex items-center gap-3">
                {[{ Icon: Twitter, label: 'Twitter' }, { Icon: Send, label: 'Telegram' }, { Icon: Github, label: 'GitHub' }].map(({ Icon, label }) => (
                  <button key={label} onClick={() => showToast(`Opening ${label}...`)}
                    className="w-9 h-9 rounded-xl border border-white/10 bg-white/5 flex items-center justify-center text-bio-text hover:text-neon-green hover:border-neon-green/30 hover:bg-neon-green/5 transition-all duration-200">
                    <Icon size={16} />
                  </button>
                ))}
              </div>
            </div>

            <div className="md:col-span-8 grid grid-cols-2 sm:grid-cols-3 gap-10">
              {[
                { title: 'Marketplace', links: ['All Genomes', 'Rare Strains', 'Live Auctions', 'New Sequences', 'Architects'] },
                { title: 'Resources', links: ['Research Notes', 'DNA Docs', 'API Access', 'Protocol Blog', 'Support'] },
                { title: 'Company', links: ['About Genesis', 'Careers', 'Bio-Privacy', 'Protocols', 'Contact'] },
              ].map(col => (
                <div key={col.title}>
                  <h4 className="font-bold mono text-white mb-5 tracking-wide text-sm">{col.title}</h4>
                  <ul className="space-y-3">
                    {col.links.map(link => (
                      <li key={link}>
                        <button onClick={() => showToast(`${link} — coming soon`)}
                          className="text-sm text-bio-text hover:text-neon-green transition-colors duration-200 bg-transparent border-none text-left cursor-pointer">
                          {link}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
          <div className="pt-8 border-t border-white/5 flex flex-col md:flex-row justify-between items-center gap-4">
            <p className="text-bio-text text-xs mono">© 2024 GENESIS PROTOCOL · All strains reserved · v2.4.1</p>
            <div className="flex gap-6">
              {['Bio-Privacy', 'Protocols', 'Support'].map(link => (
                <button key={link} onClick={() => showToast(`${link}...`)}
                  className="text-xs text-bio-text hover:text-neon-green transition-colors mono bg-transparent border-none cursor-pointer">
                  {link}
                </button>
              ))}
            </div>
          </div>
        </div>
      </footer>
    </>
  );

  // ── COLLECTION PAGE ──
  const CollectionPage = () => (
    <div className="pt-28 pb-16 px-4 min-h-screen">
      <div className="container mx-auto max-w-7xl">
        {/* Page header */}
        <div className="mb-10">
          <p className="text-neon-green mono text-sm font-bold tracking-widest mb-2">// MUTATION ARCHIVE</p>
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4">
            <h1 className="text-4xl sm:text-5xl font-black text-white mono">All Strains</h1>
            <button onClick={handleConnect} className={walletConnected ? 'btn-ghost text-sm' : 'btn-primary text-sm'}>
              {walletConnected ? <><span className="w-1.5 h-1.5 rounded-full bg-neon-green animate-pulse" />Connected</> : <><Zap size={14} />Connect to Acquire</>}
            </button>
          </div>
        </div>

        <FilterBar filter={filter} onChange={setFilter} total={ALL_STRAINS.length} shown={filteredStrains.length} />

        {filteredStrains.length === 0 ? (
          <div className="text-center py-24 text-bio-text">
            <Dna size={48} className="mx-auto mb-4 opacity-20" />
            <p className="mono text-lg font-bold text-white">No strains found</p>
            <p className="mono text-sm mt-2">Try adjusting your filters</p>
            <button onClick={() => setFilter(DEFAULT_FILTER)} className="btn-primary text-sm mt-6">Clear all filters</button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {filteredStrains.map((item, idx) => (
              <div key={item.id} style={{ animationDelay: `${idx * 50}ms` }}>
                <NFTCard item={item}
                  liked={likedItems.has(item.id)} owned={ownedIds.includes(item.id)}
                  onLike={() => handleLike(item.id)}
                  onAcquire={() => handleAcquire(item)}
                  onClick={() => setSelectedNFT(item)}
                />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-bio-black hex-bg">
      <DnaCanvas />
      {toast && <Toast msg={toast} onClose={() => setToast(null)} />}
      {selectedNFT && (
        <NFTModal nft={selectedNFT}
          liked={likedItems.has(selectedNFT.id)} owned={ownedIds.includes(selectedNFT.id)}
          onClose={() => setSelectedNFT(null)}
          onLike={() => handleLike(selectedNFT.id)}
          onAcquire={() => handleAcquire(selectedNFT)}
        />
      )}
      {walletDrawerOpen && (
        <WalletDrawer
          onClose={() => setWalletDrawerOpen(false)}
          likedItems={likedItems} ownedIds={ownedIds}
          transactions={MOCK_TRANSACTIONS} allStrains={ALL_STRAINS}
          onViewNFT={nft => { setSelectedNFT(nft); setWalletDrawerOpen(false); }}
          walletAddress={address || ''}
          balance={displayBalance}
          onDisconnect={handleConnect}
        />
      )}

      <Header />

      {page === 'home' && <HomePage />}
      {page === 'collection' && <CollectionPage />}
    </div>
  );
}
