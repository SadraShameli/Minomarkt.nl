import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import type { MenuDesign, MenuIndex } from '~/scripts/menu-book-tv/menu';
import type { ScreensListener } from '~/scripts/menu-book-tv/variants/MenuVariant';

import { MenuItem } from '~/scripts/menu-book-tv/menu';

import type { MeasuredBlock, PlacedBlock } from './layout';

import { BlockView, ContinuedHeader } from './CategoryCard';
import { ClassicConfig } from './ClassicConfig';
import {
    buildBlocks,
    COLUMN_WIDTH,
    columnHeight,
    continuedKey,
    flowBlocks,
    MAX_SCALE,
} from './layout';
import { Screen } from './Screen';

export function ClassicScreens({
    design,
    menu,
    onScreens,
}: {
    design: MenuDesign;
    menu: MenuIndex;
    onScreens: ScreensListener;
}) {
    const config = useMemo(() => new ClassicConfig(design.values), [design]);
    const sections = menu.payload.sections;
    const blocks = useMemo(
        () => buildBlocks(sections, config),
        [sections, config],
    );
    const measureRef = useRef<HTMLDivElement>(null);
    const [isMeasured, setIsMeasured] = useState(false);

    useLayoutEffect(() => {
        const container = measureRef.current;
        if (!container) {
            return;
        }
        const nodes = Array.from(
            container.querySelectorAll<HTMLElement>('[data-mino-tv-measure]'),
        );
        const continuedNodes = Array.from(
            container.querySelectorAll<HTMLElement>(
                '[data-mino-tv-measure-continued]',
            ),
        );
        const colHeight = columnHeight(false);

        const pagesAt = (value: number): PlacedBlock[][][] => {
            container.style.setProperty('--mino-tv-scale', String(value));
            const measured: MeasuredBlock[] = blocks.map((block, index) => ({
                block,
                height: nodes[index]?.getBoundingClientRect().height ?? 0,
            }));
            const continuedHeights = new Map(
                continuedNodes.map((node) => [
                    node.dataset.minoTvMeasureContinued ?? '',
                    node.getBoundingClientRect().height,
                ]),
            );
            return flowBlocks(measured, colHeight, continuedHeights, value);
        };

        const target = pagesAt(1).length;
        let low = 1;
        let high = MAX_SCALE;
        let best = 1;
        let bestPages = pagesAt(1);

        for (let iteration = 0; iteration < 8; iteration++) {
            const mid = (low + high) / 2;
            const candidate = pagesAt(mid);
            if (candidate.length <= target) {
                best = mid;
                bestPages = candidate;
                low = mid;
            } else {
                high = mid;
            }
        }

        setIsMeasured(true);
        onScreens(
            bestPages.map((columns, index) => ({
                content: (
                    <Screen
                        columns={columns}
                        config={config}
                        scale={best}
                        sections={sections}
                        settings={menu.settings}
                    />
                ),
                key: String(index + 1),
                title: '',
            })),
        );
    }, [blocks, config, menu, onScreens, sections]);

    if (isMeasured) {
        return null;
    }

    return createPortal(
        <div
            aria-hidden="true"
            className="mino-tv-surface mino-tv__measure"
            ref={measureRef}
            style={{ width: COLUMN_WIDTH }}
        >
            {blocks.map((block, index) => (
                <div data-mino-tv-measure key={index}>
                    <BlockView
                        block={block}
                        config={config}
                        sections={sections}
                    />
                </div>
            ))}
            {sections.flatMap((section, sectionIndex) =>
                section.subsections.flatMap((subsection, subIndex) =>
                    MenuItem.sizeGroups(
                        subsection.products.map(
                            (product) => new MenuItem(product),
                        ),
                    ).map(({ columns }) => {
                        const key = continuedKey(
                            sectionIndex,
                            subIndex,
                            columns,
                        );
                        return (
                            <div data-mino-tv-measure-continued={key} key={key}>
                                <ContinuedHeader
                                    columns={columns}
                                    subsection={subsection}
                                />
                            </div>
                        );
                    }),
                ),
            )}
        </div>,
        document.body,
    );
}
