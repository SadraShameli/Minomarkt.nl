import type { ShopDetails } from '../define.ts';

export function withShopName(subject: string, { name }: ShopDetails): string {
    return `[${name}] ${subject}`;
}
