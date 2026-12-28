import { SHOP_NAME } from '@minomarkt/shared/shop-name';
import {
    sampleItem,
    sizes,
} from '@minomarkt/web/tests/features/menu-designs/menu/sample-item';
import { DUTCH_MENU } from '@minomarkt/web/tests/features/menu-designs/words-in';
import { describe, expect, it } from 'vitest';

import {
    BlockKind,
    buildBlocks,
    continuedKey,
    flowBlocks,
    largestFlow,
    type MeasuredMenu,
    type PlacedBlock,
} from '~/features/menu-designs/designs/classic/flow';
import {
    indexMenu,
    type MenuIndex,
} from '~/features/menu-designs/menu/menu-index';
import type { MenuItem } from '~/features/menu-designs/menu/menu-item';

const DISH = 40;
const HEADING = 30;
const ROW = 20;

function menuOf(
    dishes: Readonly<Record<string, readonly MenuItem[]>>,
): MenuIndex {
    return indexMenu(
        {
            business: {
                addressLine: '',
                deliveryService: '',
                deliveryUrl: '',
                email: '',
                locality: '',
                logo: null,
                name: SHOP_NAME,
                openingGroups: [],
                phone: '',
                siteHost: '',
                storePhoto: null,
                streetAndCity: '',
            },
            categories: Object.entries(dishes).map(([name, items]) => ({
                description: '',
                id: name,
                image: null,
                itemIds: items.map(({ id }) => id),
                name,
            })),
            items: Object.values(dishes).flat(),
        },
        DUTCH_MENU,
    );
}

function dishes(name: string, count: number): MenuItem[] {
    return Array.from({ length: count }, (_, index) =>
        sampleItem(`${name}${index + 1}`),
    );
}

function measure(menu: MenuIndex, scale = 1): MeasuredMenu {
    const blocks = buildBlocks(menu);
    const heightOf = (kind: BlockKind): number => {
        if (kind === BlockKind.Dish) {
            return DISH;
        }
        return kind === BlockKind.Heading ? HEADING : ROW;
    };
    return {
        blocks: blocks.map((block) => ({
            block,
            height: heightOf(block.kind) * scale,
        })),
        continuedHeights: new Map(
            blocks.flatMap((block) =>
                block.kind === BlockKind.Heading
                    ? []
                    : [[continuedKey(block), ROW * scale] as const],
            ),
        ),
    };
}

function nameOf({ block }: PlacedBlock): string {
    switch (block.kind) {
        case BlockKind.Heading: {
            return `# ${block.category.name}`;
        }
        case BlockKind.Dish: {
            return block.item.id;
        }
        case BlockKind.Continued:
        case BlockKind.Sizes: {
            return block.kind;
        }
    }
}

function columnsAt(menu: MenuIndex, height: number): string[][] {
    return flowBlocks(measure(menu), height, 1)
        .flat()
        .map((column) => column.map(nameOf))
        .filter((column) => column.length > 0);
}

describe('the columns of Classic', () => {
    it('take what fits exactly, and break one pixel lower', () => {
        const menu = menuOf({ Kapsalon: dishes('k', 3) });
        const height = HEADING + 3 * (12 + DISH);
        expect(columnsAt(menu, height)).toEqual([
            ['# Kapsalon', 'k1', 'k2', 'k3'],
        ]);
        expect(columnsAt(menu, height - 1)).toEqual([
            ['# Kapsalon', 'k1'],
            ['continued', 'k2', 'k3'],
        ]);
    });

    it('never leave a heading or one dish alone', () => {
        const menu = menuOf({
            Kapsalon: dishes('k', 2),
            Schotels: dishes('s', 4),
        });
        const first = HEADING + 2 * (12 + DISH);
        expect(columnsAt(menu, first + 20 + HEADING + 12 + DISH)).toEqual([
            ['# Kapsalon', 'k1', 'k2'],
            ['# Schotels', 's1', 's2'],
            ['continued', 's3', 's4'],
        ]);
    });

    it('repeat the sizes with the name of a category that goes on', () => {
        const pizzas = dishes('p', 6).map((item) => ({
            ...item,
            options: sizes('26 cm', '32 cm'),
        }));
        const columns = columnsAt(menuOf({ Pizza: pizzas }), 200);
        expect(columns).toEqual([
            ['# Pizza', 'sizes', 'p1', 'p2'],
            ['continued', 'p3', 'p4'],
            ['continued', 'p5', 'p6'],
        ]);
    });

    it('go on with a next screen after three', () => {
        const menu = menuOf({ Dranken: dishes('d', 8) });
        const screens = flowBlocks(measure(menu), HEADING + 2 * (12 + DISH), 1);
        expect(screens.map((columns) => columns.length)).toEqual([3, 3]);
        expect(screens[1]?.[0]?.map(nameOf)).toEqual(['continued', 'd7', 'd8']);
    });
});

describe('the letters of Classic', () => {
    it('grow as far as the menu keeps its number of screens', () => {
        const menu = menuOf({
            Burgers: dishes('b', 2),
            Kapsalon: dishes('k', 2),
            Schotels: dishes('s', 2),
        });
        const height = (HEADING + 2 * (12 + DISH)) * 1.25;
        const { scale, screens } = largestFlow(
            (tried) => measure(menu, tried),
            height,
        );
        expect(screens).toHaveLength(1);
        expect(scale).toBeGreaterThan(1.24);
        expect(scale).toBeLessThanOrEqual(1.25);
    });

    it('never grow above 1.6 times', () => {
        const menu = menuOf({ Kapsalon: dishes('k', 3) });
        const { scale } = largestFlow((tried) => measure(menu, tried), 5000);
        expect(scale).toBeGreaterThan(1.59);
        expect(scale).toBeLessThanOrEqual(1.6);
    });
});
