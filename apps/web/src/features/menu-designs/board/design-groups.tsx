'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';

import { EntranceEffect } from '~/components/motion/effects';
import { hasReducedMotion } from '~/components/motion/reduced';
import { SplitTitle } from '~/components/motion/split-title';
import type { MotionStyle } from '~/components/motion/timing';
import { Button } from '~/components/ui/button';
import type { DesignPurpose } from '~/features/menu-designs/designs/design';
import { word } from '~/features/menu-designs/words';

import { useBoard } from './board-context';
import { groupName } from './board-words';
import { DesignCard } from './design-card';
import { cardsPerRow, evenRows, isForTv, MIDDLE_WIDTH } from './screens';

const JUMPS_FROM = 9;

function columnsOf(count: number): MotionStyle {
    return { '--design-columns': `repeat(${count}, minmax(0, 1fr))` };
}

export function DesignGroups() {
    const { board, isComplete, wantedDesign } = useBoard();
    const root = useRef<HTMLDivElement>(null);
    const [width, setWidth] = useState(0);
    const isDrawn = isComplete && width > 0;

    useLayoutEffect(() => {
        const element = root.current;
        if (!element) {
            return;
        }
        const measure = (): void => setWidth(element.clientWidth);
        measure();
        const sizes = new ResizeObserver(measure);
        sizes.observe(element);

        return () => sizes.disconnect();
    }, []);

    useEffect(() => {
        if (isDrawn && wantedDesign !== null) {
            root.current
                ?.querySelector(`[data-design="${CSS.escape(wantedDesign)}"]`)
                ?.scrollIntoView({ behavior: 'instant', block: 'center' });
        }
    }, [isDrawn, wantedDesign]);

    const jump = (purpose: DesignPurpose): void => {
        const group = root.current?.querySelector(
            `[data-purpose="${purpose}"]`,
        );
        group?.scrollIntoView({
            behavior: hasReducedMotion() ? 'instant' : 'smooth',
        });
        group
            ?.querySelector<HTMLElement>('button:not([tabindex="-1"])')
            ?.focus({ preventScroll: true });
    };

    return (
        <div className="grid gap-[26px] desktop:gap-11" ref={root}>
            {board.designs.length >= JUMPS_FROM && (
                <nav
                    aria-label={word('board_jump')}
                    className="-mx-gutter -mb-2 no-scrollbar flex gap-1.5 overflow-x-auto overscroll-x-contain px-gutter py-1 desktop:mx-0 desktop:-mb-3 desktop:flex-wrap desktop:gap-2 desktop:overflow-visible desktop:p-0"
                >
                    {board.groups.map(({ designs, purpose }) => (
                        <Button
                            className="gap-space-8-9 bg-primary-100 px-space-16-18 hover:bg-primary-200"
                            key={purpose}
                            onClick={() => jump(purpose)}
                            size="sm"
                            variant="secondary"
                        >
                            {groupName(purpose)}
                            <span className="font-semibold tabular-nums">
                                {designs.length}
                            </span>
                        </Button>
                    ))}
                </nav>
            )}
            {width > 0 &&
                board.groups.map(({ designs, purpose }) => (
                    <section
                        className="scroll-mt-[81px] desktop:scroll-mt-29"
                        data-purpose={purpose}
                        key={purpose}
                    >
                        <SplitTitle
                            className="mb-[11px] text-[24px] leading-none font-extrabold tracking-[-0.03em] desktop:mb-4 desktop:text-[30px]"
                            effect={EntranceEffect.Heading}
                        >
                            {groupName(purpose)}
                        </SplitTitle>
                        <div className="grid gap-[9px] desktop:gap-4">
                            {evenRows(
                                designs,
                                cardsPerRow({
                                    count: designs.length,
                                    purpose,
                                    width,
                                }),
                            ).map((row) => (
                                <div
                                    className="grid grid-cols-(--design-columns) gap-[9px] desktop:gap-4"
                                    key={row
                                        .map(({ address }) => address)
                                        .join(',')}
                                    style={columnsOf(row.length)}
                                >
                                    {row.map((design) => (
                                        <DesignCard
                                            design={design}
                                            isLying={
                                                row.length === 1 &&
                                                width >= MIDDLE_WIDTH &&
                                                !isForTv(design)
                                            }
                                            key={design.address}
                                        />
                                    ))}
                                </div>
                            ))}
                        </div>
                    </section>
                ))}
        </div>
    );
}
