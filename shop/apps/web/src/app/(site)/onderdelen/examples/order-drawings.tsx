import { DRAWINGS } from '~/components/drawings';
import { MovementName } from '~/components/drawings/motions';
import { MovingDrawing } from '~/components/drawings/moving-drawing';
import { Enter } from '~/components/motion/enter';

const ORDERING: readonly MovementName[] = [
    MovementName.Bag,
    MovementName.Takeaway,
    MovementName.Parcel,
    MovementName.Groceries,
    MovementName.Coin,
    MovementName.Coins,
    MovementName.Card,
    MovementName.Clock,
    MovementName.Calendar,
    MovementName.Cookie,
    MovementName.MenuScreen,
];

const SHOWN = ORDERING.flatMap(
    (name) =>
        Object.values(DRAWINGS).find(({ movement }) => movement === name) ?? [],
);

export function OrderDrawingsExample() {
    return (
        <ul className="grid grid-cols-2 gap-space-24 desktop:grid-cols-4">
            {SHOWN.map(({ label, movement, Picture }) => (
                <Enter
                    className="flex flex-col items-center justify-end gap-space-12 rounded-corner-28 bg-primary-100 p-space-24 text-15"
                    data-drawing-area=""
                    effect="card"
                    key={label}
                    render={<li />}
                >
                    {movement && (
                        <MovingDrawing movement={movement}>
                            <Picture className="h-size-120 w-auto" />
                        </MovingDrawing>
                    )}
                    {label}
                </Enter>
            ))}
        </ul>
    );
}
