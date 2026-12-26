import { type DrawingName, DRAWINGS } from '~/components/drawings';
import { MovingDrawing } from '~/components/drawings/moving-drawing';
import { cn } from '~/lib/utils';

export function NamedDrawing({
    className,
    name,
}: {
    readonly className?: string;
    readonly name: DrawingName;
}) {
    const { movement, Picture } = DRAWINGS[name];
    const look = cn('block', className);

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
