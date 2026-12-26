import { DRAWINGS } from '~/components/drawings';
import { MovementName } from '~/components/drawings/motions';
import { MovingDrawing } from '~/components/drawings/moving-drawing';
import { Enter } from '~/components/motion/enter';

const PEOPLE: readonly MovementName[] = [
    MovementName.Envelope,
    MovementName.Phone,
    MovementName.Receiver,
    MovementName.Chat,
    MovementName.Route,
    MovementName.Lock,
    MovementName.House,
    MovementName.Heart,
    MovementName.Birthday,
    MovementName.Gathering,
    MovementName.Review,
];

const SHOWN = PEOPLE.flatMap(
    (name) =>
        Object.values(DRAWINGS).find(({ movement }) => movement === name) ?? [],
);

export function PeopleDrawingsExample() {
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
