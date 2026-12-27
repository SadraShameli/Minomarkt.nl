import { isolated } from '@minomarkt/shared/isolated';
import type { Locale } from '@minomarkt/shared/values/locale';
import type { ReactNode } from 'react';

import type { DesignSettings } from '~/features/menu-designs/design-fields';
import {
    type Design,
    DesignPurpose,
    type DesignScreen,
    type DesignSize,
    type DesignSource,
} from '~/features/menu-designs/designs/design';
import type { ScreenFormat } from '~/features/menu-designs/format/screen-format';
import type { LoadedDesign } from '~/features/menu-designs/menu/load-designs';
import { withDots } from '~/features/menu-designs/words';

export interface DesignFacts {
    readonly address: string;
    readonly format: ScreenFormat;
    readonly name: string;
    readonly onlyKinds: readonly string[];
    readonly purpose: DesignPurpose;
    readonly size: DesignSize;
}

export interface BoardScreen {
    readonly content: ReactNode;
    readonly design: DesignFacts;
    readonly id: string;
    readonly key: string;
    readonly name: string;
    readonly place: string;
    readonly position: number;
    readonly title: string;
    readonly total: number;
}

export interface BoardDesign extends DesignFacts {
    readonly screens: readonly BoardScreen[];
}

export interface DesignGroup {
    readonly designs: readonly BoardDesign[];
    readonly purpose: DesignPurpose;
}

export interface ChosenDesign {
    readonly design: BoardDesign;
    readonly screens: readonly BoardScreen[];
}

export interface Board {
    readonly chosen: readonly BoardScreen[];
    readonly chosenDesigns: readonly ChosenDesign[];
    readonly chosenIds: ReadonlySet<string>;
    readonly designs: readonly BoardDesign[];
    readonly groups: readonly DesignGroup[];
    readonly screens: readonly BoardScreen[];
}

interface CardRoom {
    readonly count: number;
    readonly purpose: DesignPurpose;
    readonly width: number;
}

const WIDE = 820;
const LARGE_PAIR_UP_TO = 4;

export const MIDDLE_WIDTH = 560;

export function isForTv({ format }: Pick<DesignFacts, 'format'>): boolean {
    return format.page === null;
}

export function isWide({ heightPx, widthPx }: ScreenFormat): boolean {
    return widthPx > heightPx;
}

export function toBoardDesign(
    { address, name }: Pick<LoadedDesign, 'address' | 'name'>,
    { format, onlyKinds, purpose, size }: Design,
    source: DesignSource<DesignSettings>,
    drafts: readonly DesignScreen[],
    locale: Locale,
): BoardDesign {
    const design: DesignFacts = {
        address,
        format,
        name,
        onlyKinds: onlyKinds?.(source) ?? [],
        purpose,
        size,
    };
    const total = drafts.length;

    return {
        ...design,
        screens: drafts.map(({ content, key, title }, index) => {
            const position = index + 1;
            const place = `${position}/${total}`;

            return {
                content,
                design,
                id: `${address}:${key}`,
                key,
                name: withDots([isolated(`${name} ${place}`, locale), title]),
                place,
                position,
                title,
                total,
            };
        }),
    };
}

export function toBoard(
    designs: readonly BoardDesign[],
    selection: readonly string[],
): Board {
    const wanted = new Set(selection);
    const chosenDesigns = designs
        .map((design) => ({
            design,
            screens: design.screens.filter(({ id }) => wanted.has(id)),
        }))
        .filter(({ screens }) => screens.length > 0);
    const chosen = chosenDesigns.flatMap(({ screens }) => screens);

    return {
        chosen,
        chosenDesigns,
        chosenIds: new Set(chosen.map(({ id }) => id)),
        designs,
        groups: Object.values(DesignPurpose)
            .map((purpose) => ({
                designs: designs.filter((design) => design.purpose === purpose),
                purpose,
            }))
            .filter((group) => group.designs.length > 0),
        screens: designs.flatMap(({ screens }) => screens),
    };
}

export function cardsPerRow({ count, purpose, width }: CardRoom): number {
    const isTvGroup = purpose === DesignPurpose.Tv;
    if (width >= WIDE) {
        return isTvGroup && count <= LARGE_PAIR_UP_TO ? 2 : 3;
    }
    if (width >= MIDDLE_WIDTH) {
        return isTvGroup ? 2 : 3;
    }

    return 1;
}

export function evenRows<Card>(
    cards: readonly Card[],
    perRow: number,
): Card[][] {
    const count = Math.ceil(cards.length / perRow);
    const size = Math.floor(cards.length / count);
    const larger = cards.length % count;

    return Array.from({ length: count }, (_, row) => {
        const start = row * size + Math.min(row, larger);

        return cards.slice(start, start + size + (row < larger ? 1 : 0));
    });
}
