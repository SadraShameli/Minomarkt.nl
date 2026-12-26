import type { MedusaContainer } from '@medusajs/framework/types';
import {
    ContainerRegistrationKeys,
    ProductStatus,
} from '@medusajs/framework/utils';
import { ProblemCode, type ShopProblem } from '@minomarkt/shared/problems';
import type { Package, PackageLine } from '@minomarkt/shared/shapes/catalogue';
import { PriceRule } from '@minomarkt/shared/values/catalogue';

import { PACKAGES_MODULE } from '../../modules/packages/index.ts';
import type { PackagesService } from '../../modules/packages/service.ts';

type Contents = PackageLine['items'];

interface PackageOnMenu extends Pick<Package, 'id' | 'name'> {
    readonly items: Contents;
    readonly rule: PriceRule;
}

type OrderedCopy = Pick<PackageLine, 'items' | 'packageId' | 'price'>;

function contentsOf(items: Contents): string {
    return items
        .map(({ dishId, pieces }) => `${dishId}:${pieces}`)
        .toSorted()
        .join();
}

export function problemOfCopy(
    ordered: OrderedCopy,
    packages: readonly PackageOnMenu[],
): ShopProblem | null {
    const offered = packages.find(({ id }) => id === ordered.packageId);
    if (offered === undefined) {
        return { code: ProblemCode.PackageGone, values: {} };
    }
    const { id, items, name, rule } = offered;
    const lostItsRule =
        rule === PriceRule.Sum && ordered.price.rule !== PriceRule.Sum;
    return lostItsRule || contentsOf(items) !== contentsOf(ordered.items)
        ? {
              code: ProblemCode.PackageIncomplete,
              values: { package: { id, name } },
          }
        : null;
}

export async function readLostPackageKeys(
    scope: MedusaContainer,
    copies: readonly PackageLine[],
): Promise<string[]> {
    if (copies.length === 0) {
        return [];
    }
    const ids = [...new Set(copies.map(({ packageId }) => packageId))];
    const service = scope.resolve<PackagesService>(PACKAGES_MODULE);
    const [{ data }, details, items] = await Promise.all([
        scope.resolve(ContainerRegistrationKeys.QUERY).graph({
            entity: 'product',
            fields: ['id', 'title'],
            filters: { id: ids, status: ProductStatus.PUBLISHED },
        }),
        service.listPackageDetails({ product_id: ids }),
        service.listPackageItems({ package_id: ids }),
    ]);
    const packages = data.map(({ id, title }): PackageOnMenu => ({
        id,
        items: items
            .filter(({ package_id }) => package_id === id)
            .map(({ amount, product_id }) => ({
                dishId: product_id,
                pieces: amount,
            })),
        name: title,
        rule:
            details.find(({ product_id }) => product_id === id)?.price_rule ??
            PriceRule.Sum,
    }));
    return [
        ...new Set(
            copies
                .filter((copy) => problemOfCopy(copy, packages) !== null)
                .map(({ key }) => key),
        ),
    ];
}
