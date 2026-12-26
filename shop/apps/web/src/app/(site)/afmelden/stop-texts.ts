import { RefusalKind } from '@minomarkt/shared/values/people';

import type { StopLink } from './stop-link';
import { StopState } from './stop-state';

interface StopText {
    readonly text: string;
    readonly title: string;
}

const STILL_SENT =
    'Berichten over je bestellingen blijf je gewoon ontvangen.';

const FAILED: StopText = {
    text: 'Deze afmeldlink werkt niet. Neem contact met ons op, dan melden we je voor je af.',
    title: 'Afmelden niet gelukt',
};

export const STOP_TEXTS: Readonly<
    Record<StopLink['kind'], Readonly<Record<StopState, StopText>>>
> = {
    [RefusalKind.Review]: {
        [StopState.Asking]: {
            text: `Wil je geen beoordelingsverzoeken van ons ontvangen? ${STILL_SENT}`,
            title: 'Afmelden\u00A0voor beoordelings\u00ADverzoeken',
        },
        [StopState.Done]: {
            text: `We sturen je geen beoordelingsverzoeken. ${STILL_SENT}`,
            title: 'Je bent afgemeld',
        },
        [StopState.Failed]: FAILED,
    },
    [RefusalKind.Reminder]: {
        [StopState.Asking]: {
            text: 'Wil je geen afhaalherinneringen van ons ontvangen? Andere berichten over je bestellingen blijf je gewoon ontvangen.',
            title: 'Afmelden\u00A0voor afhaal\u00ADherinneringen',
        },
        [StopState.Done]: {
            text: 'We sturen je geen afhaalherinneringen. Andere berichten over je bestellingen blijf je gewoon ontvangen.',
            title: 'Je bent afgemeld',
        },
        [StopState.Failed]: FAILED,
    },
};
