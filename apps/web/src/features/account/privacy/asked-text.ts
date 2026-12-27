import type { PrivacyAsked } from '@minomarkt/shared/shapes/privacy';
import { PrivacyKind } from '@minomarkt/shared/values/people';

const COPY_ASKED =
    'Je ontvangt een e-mail met een link. Klik daarop om je kopie aan te vragen.';
const ERASE_ASKED =
    'Je ontvangt een e-mail met een link. Pas als je daarop klikt, verwijderen we je account.';
const WAITS_FOR_ORDER =
    'Er loopt nog een bestelling. We verwijderen je account zodra die klaar is.';

export function askedText({ kind, waitsForOrders }: PrivacyAsked): string {
    if (kind === PrivacyKind.Copy) {
        return COPY_ASKED;
    }
    return waitsForOrders ? `${ERASE_ASKED} ${WAITS_FOR_ORDER}` : ERASE_ASKED;
}
