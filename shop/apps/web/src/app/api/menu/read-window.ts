import 'server-only';

import { ProblemCode, type ShopProblem } from '@minomarkt/shared/problems';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import type {
    Dish,
    Package,
    PackagePage,
} from '@minomarkt/shared/shapes/catalogue';

import {
    DishForWindow,
    PackageForWindow,
} from '~/features/dish/window-shapes';
import {
    readDish,
    readMenu,
    readPackage,
    readSettings,
} from '~/server/shop';

const NOT_FOUND: ShopProblem = { code: ProblemCode.NotFound, values: {} };

function hasReachedLimit(
    answer: object,
): answer is Extract<
    ShopProblem,
    { code: typeof ProblemCode.TooManyAttempts }
> {
    return isProblem(answer) && answer.code === ProblemCode.TooManyAttempts;
}

async function findDish(address: string): Promise<Dish | ShopProblem> {
    const page = await readDish(address);
    if (!hasReachedLimit(page)) {
        return isProblem(page) ? page : page.dish;
    }
    const menu = await readMenu();
    return isProblem(menu)
        ? menu
        : (menu.dishes.find((dish) => dish.address === address) ?? NOT_FOUND);
}

async function findPackage(
    address: string,
): Promise<Pick<PackagePage, 'dishes' | 'package'> | ShopProblem> {
    const page = await readPackage(address);
    if (!hasReachedLimit(page)) {
        return page;
    }
    const menu = await readMenu();
    if (isProblem(menu)) {
        return menu;
    }
    const found: Package | undefined = menu.packages.find(
        (offered) => offered.address === address,
    );
    return found
        ? {
              dishes: menu.dishes.filter(({ id }) =>
                  found.items.some(({ dishId }) => dishId === id),
              ),
              package: found,
          }
        : NOT_FOUND;
}

export async function readDishWindow(
    address: string,
): Promise<DishForWindow | ShopProblem> {
    const [dish, settings] = await Promise.all([
        findDish(address),
        readSettings(),
    ]);
    if (isProblem(dish)) {
        return dish;
    }
    return isProblem(settings)
        ? settings
        : DishForWindow.parse({
              depositMode: settings.ordering.depositMode,
              dish,
              hasStockAlert: settings.messages.stockAlertConfirm,
          });
}

export async function readPackageWindow(
    address: string,
): Promise<PackageForWindow | ShopProblem> {
    const [found, settings] = await Promise.all([
        findPackage(address),
        readSettings(),
    ]);
    if (isProblem(found)) {
        return found;
    }
    return isProblem(settings)
        ? settings
        : PackageForWindow.parse({
              dishes: found.dishes,
              maxItems: settings.ordering.maxItems,
              maxPerDish: settings.ordering.maxPerDish,
              offered: found.package,
          });
}
