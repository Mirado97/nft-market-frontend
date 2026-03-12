import { getDefaultConfig } from '@rainbow-me/rainbowkit';
import { mainnet, sepolia, polygon, arbitrum, base } from 'wagmi/chains';

export const config = getDefaultConfig({
    appName: 'GENESIS Protocol',
    projectId: '24db24f4fa7d50eaa0fe9e141330d3fd',
    chains: [mainnet, sepolia, polygon, arbitrum, base],
    ssr: false,
});
