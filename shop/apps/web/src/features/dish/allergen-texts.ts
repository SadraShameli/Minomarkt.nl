import { ProblemCode } from '@minomarkt/shared/problems';
import type { Refusal } from '@minomarkt/shared/shapes/answers';

import { GENERAL_FAULT } from '~/components/problem-text/general';

export const CONSENT_QUESTION =
    'Ja, bewaar mijn allergenen. Dit zijn gezondheidsgegevens. We gebruiken ze alleen om je te waarschuwen bij gerechten en bestellingen.';
export const CONSENT_NOTE =
    'Je kunt dit altijd intrekken. Dan verwijderen we je lijst meteen.';

export const CONSENT_MISSING =
    'Geef eerst toestemming, anders mogen we je allergenen niet bewaren.';
export const SAVED = 'Je allergenen zijn opgeslagen.';
export const WITHDRAWN =
    'Je allergenen zijn verwijderd. We waarschuwen je niet meer.';

const SIGNED_OUT =
    'Je bent niet meer ingelogd. Log opnieuw in en probeer het nog een keer.';

export function refusalText({ code }: Refusal): string {
    return code === ProblemCode.NotAllowed ? SIGNED_OUT : GENERAL_FAULT;
}
