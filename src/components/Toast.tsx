import { useEffect } from 'react';
import { Check } from 'lucide-react';

interface ToastProps {
    msg: string;
    onClose: () => void;
}

export default function Toast({ msg, onClose }: ToastProps) {
    useEffect(() => {
        const t = setTimeout(onClose, 3000);
        return () => clearTimeout(t);
    }, [onClose]);

    return (
        <div
            className="fixed bottom-6 right-6 z-[200] flex items-center gap-3 px-5 py-3.5 rounded-2xl border border-neon-green/30 bg-bio-navy/95 backdrop-blur-xl mono text-sm text-white"
            style={{ boxShadow: '0 0 30px rgba(0,255,157,0.15)', animation: 'fadeInUp 0.3s ease' }}
        >
            <Check size={15} className="text-neon-green flex-shrink-0" />
            {msg}
        </div>
    );
}
