import type { MenuProduct, MenuSection } from '~/scripts/menu-book-tv/types';

import { ScreenFormat } from '~/scripts/menu-book-tv/format';
import { MenuItem } from '~/scripts/menu-book-tv/menu';

import type { ClassicConfig } from './ClassicConfig';

const PADDING = 56;
const FOOTER_GAP = 40;
const FOOTER_H = 112;
export const GAP = 36;
export const COLUMNS = 3;
const HEADER_H = 132;

export const COLUMN_WIDTH =
    (ScreenFormat.Tv.width - PADDING * 2 - GAP * (COLUMNS - 1)) / COLUMNS;

const CATEGORY_GAP = 28;
const SUBHEADER_GAP = 20;
const PRODUCT_GAP = 12;
const GROUP_GAP = 24;
export const MAX_SCALE = 1.6;
const MIN_PRODUCTS = 2;

export function columnHeight(showHeader: boolean): number {
    return (
        ScreenFormat.Tv.height -
        PADDING -
        FOOTER_GAP -
        FOOTER_H -
        (showHeader ? HEADER_H + GAP : 0)
    );
}

interface Place {
    readonly section: number;
    readonly sub: number;
}

interface SizedPlace extends Place {
    readonly columns: readonly string[];
    readonly startsGroup: boolean;
}

export type FlowBlock =
    | { kind: 'category'; section: number }
    | ({ kind: 'subheader' } & Place)
    | ({ kind: 'sizes' } & SizedPlace)
    | ({ kind: 'continued' } & SizedPlace)
    | ({ kind: 'product'; product: MenuProduct } & SizedPlace);

export interface MeasuredBlock {
    block: FlowBlock;
    height: number;
}

export interface PlacedBlock {
    block: FlowBlock;
    marginTop: number;
}

export function buildBlocks(
    sections: MenuSection[],
    config: ClassicConfig,
): FlowBlock[] {
    const blocks: FlowBlock[] = [];

    sections.forEach((section, sectionIndex) => {
        const hasProducts = section.subsections.some(
            (subsection) => subsection.products.length > 0,
        );
        if (!hasProducts) {
            return;
        }

        if (section.hasChildren && section.name) {
            blocks.push({ kind: 'category', section: sectionIndex });
        }

        section.subsections.forEach((subsection, subIndex) => {
            if (subsection.products.length === 0) {
                return;
            }

            const hasHeader =
                Boolean(subsection.name) ||
                (config.showImages && Boolean(subsection.image));

            if (hasHeader) {
                blocks.push({
                    kind: 'subheader',
                    section: sectionIndex,
                    sub: subIndex,
                });
            }

            const products = new Map(
                subsection.products.map((product) => [product.id, product]),
            );
            const groups = MenuItem.sizeGroups(
                subsection.products.map((product) => new MenuItem(product)),
            );
            groups.forEach(({ columns, items }, groupIndex) => {
                const place = { columns, section: sectionIndex, sub: subIndex };
                const isSized = columns.length > 0;
                if (isSized) {
                    blocks.push({
                        ...place,
                        kind: 'sizes',
                        startsGroup: groupIndex > 0,
                    });
                }
                items.forEach(({ id }, itemIndex) => {
                    const product = products.get(id);
                    if (product) {
                        blocks.push({
                            ...place,
                            kind: 'product',
                            product,
                            startsGroup:
                                !isSized && groupIndex > 0 && itemIndex === 0,
                        });
                    }
                });
            });
        });
    });

    return blocks;
}

function gapFor(block: FlowBlock): number {
    if (block.kind === 'category') {
        return CATEGORY_GAP;
    }
    if (block.kind === 'subheader') {
        return SUBHEADER_GAP;
    }
    return block.startsGroup ? GROUP_GAP : PRODUCT_GAP;
}

function startsKind({ block: { kind } }: MeasuredBlock): boolean {
    return kind === 'category' || kind === 'subheader';
}

function restOfKind(
    measured: readonly MeasuredBlock[],
    start: number,
): readonly MeasuredBlock[] {
    const rest = measured.slice(start);
    const end = rest.findIndex(
        (item, index) =>
            startsKind(item) &&
            rest.slice(0, index).some(({ block }) => block.kind === 'product'),
    );

    return end === -1 ? rest : rest.slice(0, end);
}

function productCount(blocks: readonly MeasuredBlock[]): number {
    return blocks.filter(({ block }) => block.kind === 'product').length;
}

function heightOfProducts(
    blocks: readonly MeasuredBlock[],
    count: number,
    scale: number,
): number {
    let height = 0;
    let products = 0;
    for (const { block, height: own } of blocks) {
        height += gapFor(block) * scale + own;
        if (block.kind === 'product') {
            products += 1;
            if (products === count) {
                break;
            }
        }
    }

    return height;
}

function keptTogether(
    measured: readonly MeasuredBlock[],
    index: number,
    scale: number,
): number {
    const rest = restOfKind(measured, index);
    const products = productCount(rest);
    const isProduct = measured[index]?.block.kind === 'product';
    if (isProduct && products !== MIN_PRODUCTS) {
        return heightOfProducts(rest, 1, scale);
    }

    return heightOfProducts(
        rest,
        products <= MIN_PRODUCTS + 1 ? products : MIN_PRODUCTS,
        scale,
    );
}

export function continuedKey(
    section: number,
    sub: number,
    columns: readonly string[],
): string {
    return [section, sub, ...columns].join('-');
}

export function flowBlocks(
    measured: MeasuredBlock[],
    colHeight: number,
    continuedHeights: ReadonlyMap<string, number>,
    scale = 1,
): PlacedBlock[][][] {
    const pages: PlacedBlock[][][] = [];
    let page: PlacedBlock[][] = [];
    let col = 0;
    let used = 0;
    let firstInCol = true;

    const pushPage = (): void => {
        page = Array.from({ length: COLUMNS }, (): PlacedBlock[] => []);
        pages.push(page);
        col = 0;
        used = 0;
        firstInCol = true;
    };

    const advance = (): void => {
        if (col >= COLUMNS - 1) {
            pushPage();
            return;
        }
        col += 1;
        used = 0;
        firstInCol = true;
    };

    pushPage();

    for (let i = 0; i < measured.length; i++) {
        const item = measured[i];
        if (!item) {
            continue;
        }
        const { block } = item;
        let gap = gapFor(block) * scale;
        if (
            !firstInCol &&
            used + keptTogether(measured, i, scale) > colHeight
        ) {
            advance();
        }

        if (
            firstInCol &&
            (block.kind === 'product' || block.kind === 'sizes')
        ) {
            const { columns, section, sub } = block;
            const continuedHeight = continuedHeights.get(
                continuedKey(section, sub, columns),
            );
            if (continuedHeight) {
                page[col]?.push({
                    block: { ...block, kind: 'continued', startsGroup: false },
                    marginTop: 0,
                });
                used += continuedHeight;
                firstInCol = false;
                gap = PRODUCT_GAP * scale;
                if (block.kind === 'sizes') {
                    continue;
                }
            }
        }

        if (firstInCol) {
            gap = 0;
        }
        page[col]?.push({ block, marginTop: gap });
        used += gap + item.height;
        firstInCol = false;
    }

    return pages;
}
