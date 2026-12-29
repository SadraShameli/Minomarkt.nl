import type { Package } from '@minomarkt/shared/shapes/catalogue';

export type PricedPackage = Pick<
    Package,
    'dishesCents' | 'id' | 'priceCents' | 'requiredCents' | 'savingCents'
>;

export function pricedPackage({
    dishesCents,
    id,
    priceCents,
    requiredCents,
    savingCents,
}: PricedPackage): PricedPackage {
    return { dishesCents, id, priceCents, requiredCents, savingCents };
}
