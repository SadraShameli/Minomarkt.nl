import type { MenuSection, MenuSubsection } from '~/scripts/menu-book-tv/types';

import { ScreenFormat } from '~/scripts/menu-book-tv/format';
import { MenuItem } from '~/scripts/menu-book-tv/menu';

import type { ClassicConfig } from './ClassicConfig';

export const PADDING = 56;
export const FOOTER_GAP = 40;
export const FOOTER_H = 112;
export const GAP = 36;
export const COLUMNS = 3;
export const HEADER_H = 132;

export const COLUMN_WIDTH =
    (ScreenFormat.Tv.width - PADDING * 2 - GAP * (COLUMNS - 1)) / COLUMNS;

export const CATEGORY_GAP = 28;
export const SUBHEADER_GAP = 20;
export const PRODUCT_GAP = 12;
export const MAX_SCALE = 1.6;
const MIN_PRODUCTS_AFTER_HEADER = 2;

export function columnHeight(showHeader: boolean): number {
    return (
        ScreenFormat.Tv.height -
        PADDING -
        FOOTER_GAP -
        FOOTER_H -
        (showHeader ? HEADER_H + GAP : 0)
    );
}

export type FlowBlock =
    | { kind: 'category'; section: number }
    | { kind: 'subheader'; section: number; sub: number }
    | { kind: 'sizes'; section: number; sub: number }
    | { kind: 'continued'; section: number; sub: number }
    | { kind: 'product'; section: number; sub: number; product: number };

export function subsectionSizes(subsection: MenuSubsection): string[] {
    return MenuItem.sizeColumns(
        subsection.products.map((product) => new MenuItem(product)),
    );
}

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

            if (subsectionSizes(subsection).length > 0) {
                blocks.push({
                    kind: 'sizes',
                    section: sectionIndex,
                    sub: subIndex,
                });
            }

            subsection.products.forEach((_, productIndex) => {
                blocks.push({
                    kind: 'product',
                    section: sectionIndex,
                    sub: subIndex,
                    product: productIndex,
                });
            });
        });
    });

    return blocks;
}

function gapFor(kind: FlowBlock['kind']): number {
    if (kind === 'category') {
        return CATEGORY_GAP;
    }
    if (kind === 'subheader') {
        return SUBHEADER_GAP;
    }
    return PRODUCT_GAP;
}

function keepTogether(
    measured: MeasuredBlock[],
    start: number,
    scale: number,
): number {
    let height = 0;
    let products = 0;
    for (const item of measured.slice(start + 1)) {
        const { kind } = item.block;
        if (products > 0 && (kind === 'category' || kind === 'subheader')) {
            break;
        }
        if (kind === 'product') {
            products += 1;
        }
        height += gapFor(kind) * scale + item.height;
        if (products >= MIN_PRODUCTS_AFTER_HEADER) {
            break;
        }
    }
    return height;
}

export function continuedKey(section: number, sub: number): string {
    return `${section}-${sub}`;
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
        const midSection = block.kind === 'product' || block.kind === 'sizes';

        if (!midSection && !firstInCol) {
            const needed =
                gapFor(block.kind) * scale +
                item.height +
                keepTogether(measured, i, scale);
            if (used + needed > colHeight) {
                advance();
            }
        }

        if (firstInCol && midSection) {
            const continuedHeight = continuedHeights.get(
                continuedKey(block.section, block.sub),
            );
            if (continuedHeight) {
                page[col]?.push({
                    block: {
                        kind: 'continued',
                        section: block.section,
                        sub: block.sub,
                    },
                    marginTop: 0,
                });
                used += continuedHeight;
                firstInCol = false;
                if (block.kind === 'sizes') {
                    continue;
                }
            }
        }

        const gap = firstInCol ? 0 : gapFor(block.kind) * scale;
        if (firstInCol || used + gap + item.height <= colHeight) {
            page[col]?.push({ block, marginTop: gap });
            used += gap + item.height;
            firstInCol = false;
        } else {
            advance();
            i -= 1;
        }
    }

    return pages;
}
