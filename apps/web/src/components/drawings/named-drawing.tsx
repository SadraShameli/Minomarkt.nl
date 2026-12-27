import { type DrawingName, DRAWINGS } from '~/components/drawings';
import { cn } from '~/lib/utils';

import { MovingDrawing } from './moving-drawing';

export const DrawingShadow = {
    Large: '[&_svg]:drop-shadow-[0_22px_20px] [&_svg]:drop-shadow-primary-950/34',
    Small: '[&_svg]:drop-shadow-[0_10px_9px] [&_svg]:drop-shadow-primary-950/26',
} as const;

export type DrawingShadow = (typeof DrawingShadow)[keyof typeof DrawingShadow];

export function NamedDrawing({
    className,
    name,
    shadow,
}: {
    readonly className?: string;
    readonly name: DrawingName;
    readonly shadow?: DrawingShadow;
}) {
    const { movement, Picture } = DRAWINGS[name];
    const look = cn('block', shadow, className);

    return movement === null ? (
        <span className={look}>
            <Picture />
        </span>
    ) : (
        <MovingDrawing className={look} movement={movement}>
            <Picture />
        </MovingDrawing>
    );
}
