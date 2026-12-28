import { conjunctionText } from '@minomarkt/shared/format';
import type {
    Category,
    Dish,
    Menu,
    Package,
} from '@minomarkt/shared/shapes/catalogue';
import { CategoryKind } from '@minomarkt/shared/values/catalogue';
import type { Locale } from '@minomarkt/shared/values/locale';

import { DrawingName } from '~/components/drawings/names';
import { drawnDishes, packageToOrder, packedDishes } from '~/features/dish';
import { DISH_KINDS } from '~/features/menu/dish-kinds';
import { pricedPackage } from '~/features/menu/priced-package';
import type { Translator } from '~/lib/i18n/translator';
import { plainText } from '~/lib/plain-words';

import type {
    PackageChoice,
    PackagesBase,
    ShownPackage,
} from './packages-view';

const MOST_IN_BAG = 5;

const EVERYTHING_DRAWN: readonly DrawingName[] = [
    DrawingName.DishPizza,
    DrawingName.Kapsalon,
    DrawingName.Fries,
    DrawingName.TurkishPizza,
];

interface PackagesBaseWords {
    readonly kinds: Translator<'dish.kinds'>;
    readonly locale: Locale;
    readonly t: Translator<'menu'>;
}

function isBurger(dish: Dish, categories: readonly Category[]): boolean {
    return (
        dish.address.includes('burger') &&
        categories.some(
            ({ id, kind }) =>
                kind === CategoryKind.Burgers && dish.categoryIds.includes(id),
        )
    );
}

function drawingOf(kind: Category['kind'], hasBurger: boolean): DrawingName {
    if (kind === CategoryKind.Burgers && hasBurger) {
        return DrawingName.Burger;
    }
    const [first] = kind === null ? [] : DISH_KINDS[kind];
    return first?.drawing ?? DrawingName.DishPlatter;
}

function shownPackage(
    offered: Package,
    { categories, dishes }: Menu,
    { kinds, locale }: PackagesBaseWords,
): ShownPackage {
    const {
        address,
        description,
        id,
        localAddress,
        name,
        photo,
        squarePhoto,
        subtitle,
    } = offered;
    const packed = packedDishes(offered, dishes);
    const drawn = drawnDishes(packed, categories);
    const categoryIds = new Set(
        packed.flatMap(({ dish }) => dish.categoryIds),
    );
    return {
        address,
        categories: categories
            .filter((category) => categoryIds.has(category.id))
            .map((category) => category.address),
        dishNames: plainText(packed.map(({ dish }) => dish.name).join(' ')),
        drawn: drawn.map(({ drawing, pieces, word }) => ({
            drawing,
            pieces,
            word,
        })),
        holds: conjunctionText(
            drawn.map(({ count, word }) => kinds(word, { count })),
            locale,
        ),
        id,
        localAddress,
        name,
        ownWords: plainText(`${name} ${subtitle} ${description}`),
        photo,
        priced: pricedPackage(offered),
        squarePhoto,
        toOrder: packageToOrder(offered, dishes),
    };
}

function narrowingChoices(
    { categories, dishes, packages: offered }: Menu,
    packages: readonly ShownPackage[],
    { locale, t }: PackagesBaseWords,
): Omit<PackageChoice, 'packed'>[] {
    const hasBurger = offered.some((one) =>
        packedDishes(one, dishes).some(({ dish }) =>
            isBurger(dish, categories),
        ),
    );
    return categories
        .filter(({ address }) => {
            const holders = packages.filter((one) =>
                one.categories.includes(address),
            );
            return holders.length > 0 && holders.length < packages.length;
        })
        .map(({ address, kind, name }) => ({
            drawing: drawingOf(kind, hasBurger),
            label:
                kind === CategoryKind.Burgers && !hasBurger
                    ? t('packages.snacks')
                    : name,
            value: address,
        }))
        .toSorted((one, other) =>
            one.label.localeCompare(other.label, locale, {
                numeric: true,
                sensitivity: 'base',
            }),
        );
}

function inBag(names: readonly DrawingName[]): DrawingName[] {
    return [...new Set(names)].slice(0, MOST_IN_BAG);
}

function drawnIn(packages: readonly ShownPackage[]): DrawingName[] {
    return packages.flatMap(({ drawn }) =>
        drawn.map(({ drawing }) => drawing),
    );
}

export function packagesBase(
    menu: Menu,
    words: PackagesBaseWords,
): PackagesBase {
    const packages = menu.packages.map((one) => shownPackage(one, menu, words));
    const everything = drawnIn(packages);
    return {
        choices: [
            {
                drawing: DrawingName.Takeaway,
                label: words.t('catalogue.everything'),
                packed: inBag([
                    ...EVERYTHING_DRAWN.filter((name) =>
                        everything.includes(name),
                    ),
                    ...everything,
                ]),
                value: '',
            },
            ...narrowingChoices(menu, packages, words).map((choice) => ({
                ...choice,
                packed: inBag([
                    choice.drawing,
                    ...drawnIn(
                        packages.filter(({ categories }) =>
                            categories.includes(choice.value),
                        ),
                    ),
                ]),
            })),
        ],
        packages,
    };
}
