import { useLayoutEffect, useMemo, useRef, useState } from 'react';

import type { ScreenFormat } from '~/scripts/menu-book-tv/format';
import type { MenuDesign, MenuIndex } from '~/scripts/menu-book-tv/menu';

import { ScreenFrame } from '~/scripts/menu-book-tv/board';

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
    format,
    menu,
}: {
    design: MenuDesign;
    format: ScreenFormat;
    menu: MenuIndex;
}) {
    const config = useMemo(() => new ClassicConfig(design.values), [design]);
    const sections = menu.payload.sections;
    const blocks = useMemo(
        () => buildBlocks(sections, config),
        [sections, config],
    );
    const measureRef = useRef<HTMLDivElement>(null);
    const [pages, setPages] = useState<PlacedBlock[][][] | null>(null);
    const [scale, setScale] = useState(1);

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

        setScale(best);
        setPages(bestPages);
    }, [blocks]);

    if (pages === null) {
        return (
            <div
                aria-hidden="true"
                className="mino-tv__measure"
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
                    section.subsections.map((subsection, subIndex) => {
                        const key = continuedKey(sectionIndex, subIndex);
                        return (
                            <div data-mino-tv-measure-continued={key} key={key}>
                                <ContinuedHeader subsection={subsection} />
                            </div>
                        );
                    }),
                )}
            </div>
        );
    }

    return pages.map((columns, index) => (
        <ScreenFrame
            design={design}
            format={format}
            key={index}
            screenKey={String(index + 1)}
            title={`${design.title} ${index + 1}/${pages.length}`}
        >
            <Screen
                columns={columns}
                config={config}
                scale={scale}
                sections={sections}
                settings={menu.settings}
            />
        </ScreenFrame>
    ));
}
