'use client';

import { useEffectEvent, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

import type { MotionStyle } from '~/components/motion/timing';
import type { classicSettings } from '~/content/designs/classic';
import type { MeasuredScreensProps } from '~/features/menu-designs/designs/design';
import {
    SCREEN_FORMATS,
    ScreenTheme,
} from '~/features/menu-designs/format/screen-format';
import { Surface } from '~/features/menu-designs/kit/surface';
import { cn } from '~/lib/utils';

import { BlockView } from './block-view';
import {
    ClassicScreen,
    COLUMN_HEIGHT,
    COLUMN_WIDTH,
    SCALED_SIDE_PRICE,
} from './classic-screen';
import {
    BlockKind,
    buildBlocks,
    continuedKey,
    type FlowBlock,
    largestFlow,
    type MeasuredMenu,
} from './flow';

const FONTS_LOADED = 'loadingdone';
const COLUMN_STYLE: MotionStyle = { '--column-width': `${COLUMN_WIDTH}px` };

function continuedBlocks(blocks: readonly FlowBlock[]): FlowBlock[] {
    const found = new Map<string, FlowBlock>();
    for (const block of blocks) {
        if (block.kind !== BlockKind.Heading) {
            const { category, columns } = block;
            found.set(continuedKey(block), {
                category,
                columns,
                kind: BlockKind.Continued,
                startsGroup: false,
            });
        }
    }
    return [...found.values()];
}

function heightsIn(list: Element | null): number[] {
    return [...(list?.children ?? [])].map(
        (element) => element.getBoundingClientRect().height,
    );
}

export function MeasuredScreens({
    onScreens,
    source: { menu, values },
}: MeasuredScreensProps<typeof classicSettings>) {
    const ruler = useRef<HTMLDivElement>(null);
    const blocks = buildBlocks(menu);
    const continued = continuedBlocks(blocks);

    const measure = useEffectEvent((): void => {
        const element = ruler.current;
        if (!element) {
            return;
        }
        const measureAt = (scale: number): MeasuredMenu => {
            element.style.setProperty('--kit-scale', String(scale));
            const heights = heightsIn(element.firstElementChild);
            const continuedHeights = heightsIn(element.lastElementChild);
            return {
                blocks: blocks.map((block, index) => ({
                    block,
                    height: heights[index] ?? 0,
                })),
                continuedHeights: new Map(
                    continued.map((block, index) => [
                        'columns' in block ? continuedKey(block) : '',
                        continuedHeights[index] ?? 0,
                    ]),
                ),
            };
        };
        const { scale, screens } = largestFlow(measureAt, COLUMN_HEIGHT);
        onScreens(
            screens.map((columns, index) => ({
                content: (
                    <ClassicScreen
                        business={menu.business}
                        columns={columns}
                        scale={scale}
                        values={values}
                    />
                ),
                key: String(index + 1),
                title: '',
            })),
        );
    });

    useLayoutEffect(() => {
        const measureAgain = (): void => {
            measure();
        };
        measureAgain();
        document.fonts.addEventListener(FONTS_LOADED, measureAgain);
        return () => {
            document.fonts.removeEventListener(FONTS_LOADED, measureAgain);
        };
    }, [menu, values]);

    return createPortal(
        <div
            aria-hidden
            className="invisible fixed top-0 left-[-99999px]"
            inert
        >
            <Surface format={SCREEN_FORMATS.tv} theme={ScreenTheme.Light}>
                <div
                    className={cn('w-(--column-width)', SCALED_SIDE_PRICE)}
                    ref={ruler}
                    style={COLUMN_STYLE}
                >
                    {[blocks, continued].map((list, place) => (
                        <div key={place}>
                            {list.map((block, index) => (
                                <BlockView
                                    block={block}
                                    key={index}
                                    values={values}
                                />
                            ))}
                        </div>
                    ))}
                </div>
            </Surface>
        </div>,
        document.body,
    );
}
