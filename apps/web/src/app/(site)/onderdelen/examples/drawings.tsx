import { DRAWINGS } from '~/components/drawings';
import { AccountPizza } from '~/components/drawings/account-pizza';
import { BESIDE_PANEL } from '~/components/drawings/beside-panel';
import { MovementName } from '~/components/drawings/motions';
import { MovingDrawing } from '~/components/drawings/moving-drawing';
import { TurningDrawing } from '~/components/drawings/turning-drawing';

export function DrawingsExample() {
    return (
        <>
            <ul className="flex flex-wrap items-end gap-space-32">
                {Object.entries(DRAWINGS).map(
                    ([name, { label, movement, Picture }]) => {
                        const picture = (
                            <Picture className="h-size-120 w-auto" />
                        );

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
            <TurningDrawing className="w-size-320">
                <MovingDrawing movement={MovementName.Pizza}>
                    <AccountPizza />
                </MovingDrawing>
            </TurningDrawing>
            <div className={BESIDE_PANEL}>
                <TurningDrawing isBeside>
                    <AccountPizza />
                </TurningDrawing>
            </div>
        </>
    );
}
