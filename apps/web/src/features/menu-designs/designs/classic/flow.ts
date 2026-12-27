import type { MenuCategory } from '~/features/menu-designs/menu/menu-data';
import type { MenuIndex } from '~/features/menu-designs/menu/menu-index';
import {
    type MenuItem,
    sizeGroups,
} from '~/features/menu-designs/menu/menu-item';

export const COLUMNS = 3;
const LARGEST_SCALE = 1.6;

const LEAST_TOGETHER = 2;
const SEARCH_STEPS = 8;

const HEADING_GAP = 20;
const GROUP_GAP = 24;
const DISH_GAP = 12;

export const BlockKind = {
    Continued: 'continued',
    Dish: 'dish',
    Heading: 'heading',
    Sizes: 'sizes',
} as const;

export type BlockKind = (typeof BlockKind)[keyof typeof BlockKind];

interface GroupPlace {
    readonly category: MenuCategory;
    readonly columns: readonly string[];
    readonly startsGroup: boolean;
}

export type FlowBlock =
    | (GroupPlace & {
          readonly item: MenuItem;
          readonly kind: typeof BlockKind.Dish;
      })
    | (GroupPlace & {
          readonly kind: typeof BlockKind.Continued | typeof BlockKind.Sizes;
      })
    | {
          readonly category: MenuCategory;
          readonly kind: typeof BlockKind.Heading;
      };

export interface MeasuredBlock {
    readonly block: FlowBlock;
    readonly height: number;
}

export interface PlacedBlock {
    readonly block: FlowBlock;
    readonly gap: number;
}

export type ScreenColumns = readonly (readonly PlacedBlock[])[];

export interface MeasuredMenu {
    readonly blocks: readonly MeasuredBlock[];
    readonly continuedHeights: ReadonlyMap<string, number>;
}

export interface FlowedMenu {
    readonly scale: number;
    readonly screens: readonly ScreenColumns[];
}

export function continuedKey({
    category,
    columns,
}: Pick<GroupPlace, 'category' | 'columns'>): string {
    return [category.id, ...columns].join('|');
}

export function buildBlocks(menu: MenuIndex): FlowBlock[] {
    return menu.categories.flatMap((category): FlowBlock[] => [
        { category, kind: BlockKind.Heading },
        ...sizeGroups(menu.items([category.id])).flatMap(
            ({ columns, items }, group): FlowBlock[] => {
                const hasSizes = columns.length > 0;
                const isLater = group > 0;
                return [
                    ...(hasSizes
                        ? [
                              {
                                  category,
                                  columns,
                                  kind: BlockKind.Sizes,
                                  startsGroup: isLater,
                              },
                          ]
                        : []),
                    ...items.map((item, index) => ({
                        category,
                        columns,
                        item,
                        kind: BlockKind.Dish,
                        startsGroup: !hasSizes && isLater && index === 0,
                    })),
                ];
            },
        ),
    ]);
}

function gapBefore(block: FlowBlock): number {
    if (block.kind === BlockKind.Heading) {
        return HEADING_GAP;
    }
    return block.startsGroup ? GROUP_GAP : DISH_GAP;
}

function restOfCategory(
    blocks: readonly MeasuredBlock[],
    start: number,
): readonly MeasuredBlock[] {
    const next = blocks.findIndex(
        ({ block }, index) => index > start && block.kind === BlockKind.Heading,
    );
    return blocks.slice(start, next === -1 ? undefined : next);
}

function heightToDish(
    blocks: readonly MeasuredBlock[],
    count: number,
    scale: number,
): number {
    let dishes = 0;
    let height = 0;
    for (const measured of blocks) {
        height += gapBefore(measured.block) * scale + measured.height;
        if (measured.block.kind === BlockKind.Dish) {
            dishes += 1;
        }
        if (dishes === count) {
            break;
        }
    }
    return height;
}

function heightTogether(
    blocks: readonly MeasuredBlock[],
    index: number,
    scale: number,
): number {
    const rest = restOfCategory(blocks, index);
    const dishes = rest.filter(
        ({ block }) => block.kind === BlockKind.Dish,
    ).length;
    const isDish = blocks[index]?.block.kind === BlockKind.Dish;
    if (isDish && dishes !== LEAST_TOGETHER) {
        return heightToDish(rest, 1, scale);
    }
    return heightToDish(
        rest,
        dishes <= LEAST_TOGETHER + 1 ? dishes : LEAST_TOGETHER,
        scale,
    );
}

export function flowBlocks(
    { blocks, continuedHeights }: MeasuredMenu,
    columnHeight: number,
    scale: number,
): ScreenColumns[] {
    const columns: PlacedBlock[][] = [[]];
    let used = 0;

    for (const [index, { block, height }] of blocks.entries()) {
        let column = columns.at(-1) ?? [];
        const place = (placed: FlowBlock, gap: number, own: number): void => {
            column.push({ block: placed, gap });
            used += gap + own;
        };

        if (
            column.length > 0 &&
            used + heightTogether(blocks, index, scale) > columnHeight
        ) {
            column = [];
            columns.push(column);
            used = 0;
        }
        if (column.length === 0 && block.kind !== BlockKind.Heading) {
            place(
                {
                    category: block.category,
                    columns: block.columns,
                    kind: BlockKind.Continued,
                    startsGroup: false,
                },
                0,
                continuedHeights.get(continuedKey(block)) ?? 0,
            );
            if (block.kind === BlockKind.Dish) {
                place(block, DISH_GAP * scale, height);
            }
            continue;
        }
        place(
            block,
            column.length === 0 ? 0 : gapBefore(block) * scale,
            height,
        );
    }

    return Array.from(
        { length: Math.ceil(columns.length / COLUMNS) },
        (_, screen) =>
            Array.from(
                { length: COLUMNS },
                (_column, place) => columns[screen * COLUMNS + place] ?? [],
            ),
    );
}

export function largestFlow(
    measureAt: (scale: number) => MeasuredMenu,
    columnHeight: number,
): FlowedMenu {
    const flowAt = (scale: number): FlowedMenu => ({
        scale,
        screens: flowBlocks(measureAt(scale), columnHeight, scale),
    });
    let best = flowAt(1);
    const target = best.screens.length;
    let tooLarge = LARGEST_SCALE;
    for (let step = 0; step < SEARCH_STEPS; step += 1) {
        const middle = flowAt((best.scale + tooLarge) / 2);
        if (middle.screens.length <= target) {
            best = middle;
        } else {
            tooLarge = middle.scale;
        }
    }
    return best;
}
