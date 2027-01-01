import { type DrawingName, DRAWINGS } from '~/components/drawings';
import { cn } from '~/lib/utils';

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
    return (
        <span
            className={cn('block [&>svg]:overflow-visible', shadow, className)}
        >
            {DRAWINGS[name].picture}
        </span>
    );
}
