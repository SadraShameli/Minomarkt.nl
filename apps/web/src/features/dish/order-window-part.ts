import { onDemand } from '~/lib/on-demand';

export const orderWindow = onDemand(
    async () => (await import('./order-window')).OrderWindow,
);
