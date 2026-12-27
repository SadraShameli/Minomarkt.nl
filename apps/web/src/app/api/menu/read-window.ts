import 'server-only';

import { ProblemCode } from '@minomarkt/shared/problems';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { ShopProblem } from '@minomarkt/shared/shapes/problem';

import { DishForWindow, PackageForWindow } from '~/features/dish/window-shapes';
import { readMenu, readSettings } from '~/server/shop';

const NOT_FOUND: ShopProblem = { code: ProblemCode.NotFound, values: {} };

export async function readDishWindow(
    address: string,
): Promise<DishForWindow | ShopProblem> {
    const [menu, settings] = await Promise.all([readMenu(), readSettings()]);
    if (isProblem(menu)) {
        return menu;
    }
    if (isProblem(settings)) {
        return settings;
    }
    const dish = menu.dishes.find((one) => one.address === address);
    return dish
        ? DishForWindow.parse({
              depositMode: settings.ordering.depositMode,
              dish,
              hasStockAlert: settings.messages.stockAlertConfirm,
          })
        : NOT_FOUND;
}

export async function readPackageWindow(
    address: string,
): Promise<PackageForWindow | ShopProblem> {
    const [menu, settings] = await Promise.all([readMenu(), readSettings()]);
    if (isProblem(menu)) {
        return menu;
    }
    if (isProblem(settings)) {
        return settings;
    }
    const offered = menu.packages.find((one) => one.address === address);
    return offered
        ? PackageForWindow.parse({
              dishes: menu.dishes.filter(({ id }) =>
                  offered.items.some(({ dishId }) => dishId === id),
              ),
              maxItems: settings.ordering.maxItems,
              maxPerDish: settings.ordering.maxPerDish,
              offered,
          })
        : NOT_FOUND;
}
