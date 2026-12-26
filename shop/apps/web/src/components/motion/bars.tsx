import type { MotionStyle } from './timing';

function barStyle(place: number): MotionStyle {
    return { '--bar-order': String(place) };
}

export interface BarsProps {
    readonly filled: number;
    readonly total: number;
}

export function Bars({ filled, total }: BarsProps) {
    return (
        <span
            aria-hidden="true"
            className="grid auto-cols-fr grid-flow-col gap-1.5 desktop:gap-2"
        >
            {Array.from({ length: total }, (_, place) => (
                <span
                    className="h-2 overflow-hidden rounded-pill bg-primary-800 desktop:h-2.5"
                    key={place}
                >
                    {place < filled && (
                        <span
                            className="in-entering:animate-enter-bar block h-full rounded-pill bg-primary-300"
                            style={barStyle(place)}
                        />
                    )}
                </span>
            ))}
        </span>
    );
}
