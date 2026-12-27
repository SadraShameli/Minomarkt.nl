import type { ChosenTime } from '@minomarkt/shared/shapes/pickup';

import { pickupClockText } from '~/lib/dutch';

export function PickupClock({ pickup }: { readonly pickup: ChosenTime }) {
    return <span dir="ltr">{pickupClockText(pickup)}</span>;
}
