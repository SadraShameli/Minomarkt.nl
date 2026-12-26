import { type DrawingName, DRAWINGS } from '~/components/drawings';
import { MovingDrawing } from '~/components/drawings/moving-drawing';

export function OrderDrawing({
    className,
    name,
}: {
    readonly className: string;
    readonly name: DrawingName;
}) {
    const { movement, Picture } = DRAWINGS[name];
    const picture = <Picture className={className} />;
    return movement === null ? (
        picture
    ) : (
        <MovingDrawing movement={movement}>{picture}</MovingDrawing>
    );
}
