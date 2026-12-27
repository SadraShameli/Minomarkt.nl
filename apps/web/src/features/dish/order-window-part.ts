import { onDemand } from '~/lib/on-demand';

export const orderWindow = onDemand(() => import('./order-window'));
