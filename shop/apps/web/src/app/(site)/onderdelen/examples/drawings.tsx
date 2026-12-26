import { DRAWINGS } from '~/components/drawings';
import { MovingDrawing } from '~/components/drawings/moving-drawing';

export function DrawingsExample() {
    return (
        <ul className="flex flex-wrap items-end gap-space-32">
            {Object.entries(DRAWINGS).map(
                ([name, { label, movement, Picture }]) => {
                    const picture = <Picture className="h-size-120 w-auto" />;

                    return (
                        <li
                            className="flex flex-col items-center gap-space-12 text-15"
                            key={name}
                        >
                            {movement === null ? (
                                picture
                            ) : (
                                <MovingDrawing movement={movement}>
                                    {picture}
                                </MovingDrawing>
                            )}
                            {label}
                        </li>
                    );
                },
            )}
        </ul>
    );
}
