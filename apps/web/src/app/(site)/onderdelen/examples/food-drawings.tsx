import { DRAWINGS } from '~/components/drawings';
import { MovementName } from '~/components/drawings/motions';
import { MovingDrawing } from '~/components/drawings/moving-drawing';
import { Enter } from '~/components/motion/enter';
import type { MotionStyle } from '~/components/motion/timing';

const FOOD: readonly MovementName[] = [
    MovementName.Burger,
    MovementName.StackedBurger,
    MovementName.Pizza,
    MovementName.CutPizza,
    MovementName.HeartPizza,
    MovementName.Wrap,
    MovementName.Wheat,
    MovementName.Plate,
    MovementName.Platter,
    MovementName.RoundDish,
    MovementName.ServedDish,
    MovementName.Dinner,
    MovementName.Cloche,
    MovementName.Grill,
    MovementName.Butcher,
];

const SHOWN = FOOD.flatMap(
    (name) =>
        Object.values(DRAWINGS).find(({ movement }) => movement === name) ?? [],
);

const SLICES = [0, 1, 2, 3, 4, 5, 6, 7] as const;
const CARD =
    'flex flex-col items-center justify-end gap-space-12 rounded-corner-28 bg-primary-100 p-space-24 text-15';

function PointsPizza() {
    return (
        <svg
            aria-hidden
            className="h-size-120 w-auto"
            viewBox="-100 -100 200 200"
        >
            {SLICES.map((slice) => {
                const angle = ((slice + 0.5) * Math.PI) / 4;
                const place: MotionStyle = {
                    '--slice-x': `${(Math.cos(angle) * 60).toFixed(1)}px`,
                    '--slice-y': `${(Math.sin(angle) * 60).toFixed(1)}px`,
                };

                return (
                    <g data-part="slice" key={slice} style={place}>
                        <path
                            d="M0 0H92A92 92 0 0 1 65.05 65.05Z"
                            fill="var(--color-primary-400)"
                            stroke="var(--color-primary-100)"
                            strokeWidth="4"
                            transform={`rotate(${slice * 45})`}
                        />
                    </g>
                );
            })}
        </svg>
    );
}

export function FoodDrawingsExample() {
    return (
        <ul className="grid grid-cols-2 gap-space-24 desktop:grid-cols-5">
            {SHOWN.map(({ label, movement, Picture }) => (
                <Enter
                    className={CARD}
                    data-drawing-area=""
                    effect="card"
                    key={label}
                    render={<li />}
                >
                    {movement && (
                        <MovingDrawing
                            isRepeating={movement === MovementName.Grill}
                            movement={movement}
                        >
                            <Picture className="h-size-120 w-auto" />
                        </MovingDrawing>
                    )}
                    {label}
                </Enter>
            ))}
            <Enter
                className={CARD}
                data-drawing-area=""
                effect="card"
                render={<li />}
            >
                <MovingDrawing movement={MovementName.PointsPizza}>
                    <PointsPizza />
                </MovingDrawing>
                Pizza van punten
            </Enter>
        </ul>
    );
}
