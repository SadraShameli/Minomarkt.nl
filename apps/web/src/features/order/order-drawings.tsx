import { Clock } from '~/components/drawings/clock';
import { Coin } from '~/components/drawings/coin';
import { FilledBag } from '~/components/drawings/filled-bag';
import { MovementName } from '~/components/drawings/motions';
import { MovingDrawing } from '~/components/drawings/moving-drawing';
import { DrawingName } from '~/components/drawings/names';
import { cn } from '~/lib/utils';

import type { ShownOrder } from './shown-order';

const PICTURE =
    'block [&>svg]:h-[62px] [&>svg]:w-auto desktop:[&>svg]:h-auto desktop:[&>svg]:w-[clamp(150px,min(19vw,32svh),280px)]';

const COIN_SHADOW =
    '[&_svg]:drop-shadow-[0_10px_9px] [&_svg]:drop-shadow-primary-950/26';

export function OpeningDrawing({
    name,
}: {
    readonly name: ShownOrder['drawing'];
}) {
    return name === DrawingName.Clock ? (
        <MovingDrawing className={PICTURE} movement={MovementName.Clock}>
            <Clock />
        </MovingDrawing>
    ) : (
        <MovingDrawing className={PICTURE} movement={MovementName.Takeaway}>
            <FilledBag />
        </MovingDrawing>
    );
}

export function CoinDrawing({ className }: { readonly className: string }) {
    return (
        <MovingDrawing
            className={cn('block', COIN_SHADOW, className)}
            movement={MovementName.Coin}
        >
            <Coin />
        </MovingDrawing>
    );
}
