import { type DrawingName, DRAWINGS } from '~/components/drawings';
import { MovingDrawing } from '~/components/drawings/moving-drawing';
import { cn } from '~/lib/utils';

export const DrawingShadow = {
    Large: '[&_svg]:drop-shadow-[0_22px_20px] [&_svg]:drop-shadow-primary-950/34',
    Small: '[&_svg]:drop-shadow-[0_10px_9px] [&_svg]:drop-shadow-primary-950/26',
} as const;

export type DrawingShadow = (typeof DrawingShadow)[keyof typeof DrawingShadow];

interface AccountDrawingProps {
    readonly className?: string;
    readonly name: DrawingName;
    readonly shadow?: DrawingShadow;
}

export function AccountDrawing({
    className,
    name,
    shadow,
}: AccountDrawingProps) {
    const { movement, Picture } = DRAWINGS[name];

    return (
        <span aria-hidden className={cn('block', shadow, className)}>
            {movement === null ? (
                <Picture />
            ) : (
                <MovingDrawing className="h-full" movement={movement}>
                    <Picture />
                </MovingDrawing>
            )}
        </span>
    );
}
