import Image from 'next/image';

import type { MotionStyle } from '~/components/motion/timing';
import { SCREEN_FORMATS } from '~/features/menu-designs/format/screen-format';
import { BoardFooter } from '~/features/menu-designs/kit/board-footer';
import { Legend } from '~/features/menu-designs/kit/items/index';
import type { Business } from '~/features/menu-designs/menu/business';
import { cn } from '~/lib/utils';

import { BlockView, type ClassicValues } from './block-view';
import { COLUMNS, type ScreenColumns } from './flow';

const SIDE_ROOM = 56;
const TOP_ROOM = 56;
const BOTTOM_ROOM = 40;
const COLUMN_GAP = 36;
const FOOTER_HEIGHT = 112;

export const COLUMN_WIDTH =
    (SCREEN_FORMATS.tv.widthPx - SIDE_ROOM * 2 - COLUMN_GAP * (COLUMNS - 1)) /
    COLUMNS;

export const COLUMN_HEIGHT =
    SCREEN_FORMATS.tv.heightPx - TOP_ROOM - BOTTOM_ROOM - FOOTER_HEIGHT;

export const SCALED_SIDE_PRICE =
    '[--kit-side-size:calc(15px*var(--kit-scale,1))]';

interface ClassicScreenProps {
    readonly business: Business;
    readonly columns: ScreenColumns;
    readonly scale: number;
    readonly values: ClassicValues;
}

export function ClassicScreen({
    business,
    columns,
    scale,
    values,
}: ClassicScreenProps) {
    const picture = values.classic_background_image;
    const style: MotionStyle = {
        '--column-gap': `${COLUMN_GAP}px`,
        '--kit-scale': String(scale),
        '--screen-room': `${TOP_ROOM}px ${SIDE_ROOM}px ${BOTTOM_ROOM}px`,
    };

    return (
        <div className="relative isolate flex size-full flex-col bg-kit-ground">
            {picture && (
                <>
                    <Image
                        alt=""
                        className="object-cover mix-blend-screen in-data-[screen-theme=dark]:mix-blend-normal"
                        fill
                        loading="eager"
                        sizes={`${SCREEN_FORMATS.tv.widthPx}px`}
                        src={picture.address}
                    />
                    <div
                        aria-hidden
                        className="absolute inset-0 hidden bg-kit-ground opacity-94 in-data-[screen-theme=dark]:block"
                    />
                </>
            )}
            <div
                className={cn(
                    'relative flex min-h-0 flex-1 gap-(--column-gap) p-(--screen-room)',
                    SCALED_SIDE_PRICE,
                )}
                style={style}
            >
                {columns.map((column, place) => (
                    <div
                        className="flex min-w-0 flex-1 flex-col overflow-hidden"
                        data-slot="classic-column"
                        key={place}
                    >
                        {column.map(({ block, gap }, index) => (
                            <BlockView
                                block={block}
                                gap={gap}
                                key={index}
                                values={values}
                            />
                        ))}
                    </div>
                ))}
            </div>
            <BoardFooter business={business} className="relative">
                <Legend />
            </BoardFooter>
        </div>
    );
}
