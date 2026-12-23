import { type CSSProperties, useLayoutEffect, useRef, useState } from 'react';

import { ScreenPurpose } from '~/scripts/menu-book-tv/format';
import { MenuLabel, useLabels } from '~/scripts/menu-book-tv/menu';
import { MOTION_QUERY } from '~/scripts/utils';

import type { DesignScreens } from './DesignScreens';

import { useBoard } from './BoardContext';
import { BoardWords } from './BoardWords';
import { DesignCard } from './DesignCard';

const WIDE = 820;
const MIDDLE = 560;
const LARGE_PAIR_UP_TO = 4;
const JUMPS_FROM = 9;

function cardsPerRow(
    width: number,
    purpose: ScreenPurpose,
    count: number,
): number {
    const isForTv = purpose === ScreenPurpose.Tv;
    if (width >= WIDE) {
        return isForTv && count <= LARGE_PAIR_UP_TO ? 2 : 3;
    }
    if (width >= MIDDLE) {
        return isForTv ? 2 : 3;
    }

    return 1;
}

function evenRows(
    designs: readonly DesignScreens[],
    perRow: number,
): DesignScreens[][] {
    const count = Math.ceil(designs.length / perRow);
    const size = Math.floor(designs.length / count);
    const larger = designs.length % count;
    const rows: DesignScreens[][] = [];
    let start = 0;
    for (let row = 0; row < count; row++) {
        const end = start + size + (row < larger ? 1 : 0);
        rows.push(designs.slice(start, end));
        start = end;
    }

    return rows;
}

export function DesignGroups() {
    const labels = useLabels();
    const words = new BoardWords(labels);
    const { board } = useBoard();
    const rootRef = useRef<HTMLDivElement>(null);
    const [width, setWidth] = useState(0);
    const { groups } = board;

    useLayoutEffect(() => {
        const root = rootRef.current;
        if (!root) {
            return;
        }
        const update = (): void => setWidth(root.clientWidth);
        update();
        const observer = new ResizeObserver(update);
        observer.observe(root);

        return () => observer.disconnect();
    }, []);

    const jump = (purpose: ScreenPurpose): void => {
        const group = rootRef.current?.querySelector<HTMLElement>(
            `[data-mino-purpose="${purpose}"]`,
        );
        group?.scrollIntoView({
            behavior: window.matchMedia(MOTION_QUERY).matches
                ? 'smooth'
                : 'instant',
        });
        group?.querySelector('button')?.focus({ preventScroll: true });
    };

    return (
        <div className="mino-design-groups" ref={rootRef}>
            {board.designs.length >= JUMPS_FROM && (
                <nav
                    aria-label={labels.text(MenuLabel.BoardJump)}
                    className="mino-design-groups__jumps"
                >
                    {groups.map(({ designs, purpose }) => (
                        <button
                            className="mino-design-groups__jump"
                            key={purpose}
                            onClick={() => jump(purpose)}
                            type="button"
                        >
                            {words.group(purpose)}
                            <span className="mino-design-groups__count">
                                {designs.length}
                            </span>
                        </button>
                    ))}
                </nav>
            )}
            {width > 0 &&
                groups.map(({ designs, purpose }) => (
                    <section
                        className="mino-design-groups__group"
                        data-mino-purpose={purpose}
                        key={purpose}
                    >
                        <h2
                            className="mino-design-groups__title"
                            data-mino-enter="heading"
                        >
                            {words.group(purpose)}
                        </h2>
                        {evenRows(
                            designs,
                            cardsPerRow(width, purpose, designs.length),
                        ).map((row) => (
                            <div
                                className="mino-design-groups__row"
                                key={row.map(({ key }) => key).join()}
                                style={
                                    {
                                        '--row-cards': row.length,
                                    } as CSSProperties
                                }
                            >
                                {row.map((design) => (
                                    <DesignCard
                                        design={design}
                                        isLying={
                                            row.length === 1 &&
                                            width >= MIDDLE &&
                                            !design.isForTv
                                        }
                                        key={design.key}
                                    />
                                ))}
                            </div>
                        ))}
                    </section>
                ))}
        </div>
    );
}
