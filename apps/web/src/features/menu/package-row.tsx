import type { Package } from '@minomarkt/shared/shapes/catalogue';

import { packageCardFacts, type PackedDish } from './package-card-facts';
import { PackageCardRow, type PackageCardRowProps } from './package-card-row';

interface PackageRowProps extends Omit<PackageCardRowProps, 'cards'> {
    readonly dishes: readonly PackedDish[];
    readonly packages: readonly Package[];
}

export function PackageRow({ dishes, packages, ...row }: PackageRowProps) {
    return (
        <PackageCardRow
            {...row}
            cards={packages.map((offered) => packageCardFacts(offered, dishes))}
        />
    );
}
