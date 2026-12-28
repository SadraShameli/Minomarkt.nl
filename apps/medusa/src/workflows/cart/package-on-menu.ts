import type { MedusaContainer } from '@medusajs/framework/types';
import {
    ContainerRegistrationKeys,
    ProductStatus,
} from '@medusajs/framework/utils';
import { ProblemCode } from '@minomarkt/shared/problems';
import type {
    Package,
    PackageLine,
    PackagePrice,
} from '@minomarkt/shared/shapes/catalogue';
import type { ShopProblem } from '@minomarkt/shared/shapes/problem';
import { PriceRule } from '@minomarkt/shared/values/catalogue';
import { z } from 'zod';

import { takeTurns, type Turn } from '~/lib/do-each';
import { PACKAGES_MODULE } from '~/modules/packages/index';
import type { PackagesService } from '~/modules/packages/service';
import { toPackagePrice } from '~/workflows/menu/read-catalogue';

const NamedPackages = z.array(z.object({ id: z.string(), title: z.string() }));

type Contents = PackageLine['items'];

interface PackageOnMenu extends Pick<Package, 'id' | 'name' | 'price'> {
    readonly items: Contents;
}

export interface PackagesNow {
    readonly lostKeys: readonly string[];
    readonly prices: ReadonlyMap<string, PackagePrice>;
}

type OrderedCopy = Pick<PackageLine, 'items' | 'packageId' | 'price'>;

function contentsOf(items: Contents): string {
    return items
        .map(({ dishId, pieces }) => `${dishId}:${pieces}`)
        .toSorted()
        .join(',');
}

export function problemOfCopy(
    ordered: OrderedCopy,
    packages: readonly PackageOnMenu[],
): ShopProblem | null {
    const offered = packages.find(({ id }) => id === ordered.packageId);
    if (offered === undefined) {
        return { code: ProblemCode.PackageGone, values: {} };
    }
    const { id, items, name, price } = offered;
    const lostItsRule =
        price.rule === PriceRule.Sum && ordered.price.rule !== PriceRule.Sum;
    return lostItsRule || contentsOf(items) !== contentsOf(ordered.items)
        ? {
              code: ProblemCode.PackageIncomplete,
              values: { package: { id, name } },
          }
        : null;
}

export async function readPackagesNow(
    scope: MedusaContainer,
    copies: readonly PackageLine[],
    turn: Turn = takeTurns(),
): Promise<PackagesNow> {
    if (copies.length === 0) {
        return { lostKeys: [], prices: new Map() };
    }
    const ids = [...new Set(copies.map(({ packageId }) => packageId))];
    const service = scope.resolve<PackagesService>(PACKAGES_MODULE);
    const [{ data }, details, items] = await Promise.all([
        turn(() =>
            scope.resolve(ContainerRegistrationKeys.QUERY).graph({
                entity: 'product',
                fields: ['id', 'title'],
                filters: { id: ids, status: ProductStatus.PUBLISHED },
            }),
        ),
        turn(() => service.listPackageDetails({ product_id: ids })),
        turn(() => service.listPackageItems({ package_id: ids })),
    ]);
    const packages = NamedPackages.parse(data).map(
        ({ id, title }): PackageOnMenu => {
            const rule = details.find(({ product_id }) => product_id === id);
            return {
                id,
                items: items
                    .filter(({ package_id }) => package_id === id)
                    .map(({ amount, product_id }) => ({
                        dishId: product_id,
                        pieces: amount,
                    })),
                name: title,
                price: toPackagePrice(
                    rule?.price_rule ?? PriceRule.Sum,
                    rule?.value ?? 0,
                ),
            };
        },
    );
    return {
        lostKeys: [
            ...new Set(
                copies
                    .filter((copy) => problemOfCopy(copy, packages) !== null)
                    .map(({ key }) => key),
            ),
        ],
        prices: new Map(packages.map(({ id, price }) => [id, price])),
    };
}
