import type { MotionStyle } from '~/components/motion/timing';
import { cn } from '~/lib/utils';

import { SCREEN_FORMATS } from '../../format/screen-format';
import { BoardFooter } from '../../kit/board-footer';
import { Legend } from '../../kit/items';
import type { Business } from '../../menu/business';
import { BlockView, type ClassicValues } from './block-view';
import { COLUMNS, continuedKey, type ScreenColumns } from './flow';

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
    const style: MotionStyle = { '--kit-scale': String(scale) };

    return (
        <div
            className="relative flex size-full flex-col bg-kit-ground bg-cover bg-center bg-blend-screen in-data-[screen-theme=dark]:bg-blend-normal in-data-[screen-theme=dark]:before:absolute in-data-[screen-theme=dark]:before:inset-0 in-data-[screen-theme=dark]:before:bg-kit-ground in-data-[screen-theme=dark]:before:opacity-94"
            style={{
                backgroundImage: picture
                    ? `url("${encodeURI(picture.address)}")`
                    : undefined,
            }}
        >
            <div
                className={cn(
                    'relative flex min-h-0 flex-1',
                    SCALED_SIDE_PRICE,
                )}
                style={{
                    ...style,
                    gap: COLUMN_GAP,
                    padding: `${TOP_ROOM}px ${SIDE_ROOM}px ${BOTTOM_ROOM}px`,
                }}
            >
                {columns.map((column, place) => (
                    <div
                        className="flex min-w-0 flex-1 flex-col overflow-hidden"
                        data-slot="classic-column"
                        key={place}
                    >
                        {column.map(({ block, gap }) => (
                            <BlockView
                                block={block}
                                gap={gap}
                                key={
                                    'item' in block
                                        ? `${block.category.id}|${block.item.id}`
                                        : `${block.kind}|${'columns' in block ? continuedKey(block) : block.category.id}`
                                }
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
