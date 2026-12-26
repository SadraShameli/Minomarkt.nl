import { RefusalKind } from '@minomarkt/shared/values/people';

import { LinkState } from '~/features/link-notice/link-answer';
import type {
    LinkText,
    LinkTexts,
} from '~/features/link-notice/link-notice';

import type { StopLink } from './stop-link';

const STILL_SENT =
    'Berichten over je bestellingen blijf je gewoon ontvangen.';

const FAILED: LinkText = {
    text: 'Deze afmeldlink werkt niet. Neem contact met ons op, dan melden we je voor je af.',
    title: 'Afmelden niet gelukt',
};

export const STOP_TEXTS: Readonly<Record<StopLink['kind'], LinkTexts>> = {
    [RefusalKind.Review]: {
        [LinkState.Asking]: {
            text: `Wil je geen beoordelingsverzoeken van ons ontvangen? ${STILL_SENT}`,
            title: 'Afmelden\u00A0voor beoordelings\u00ADverzoeken',
        },
        [LinkState.Done]: {
            text: `We sturen je geen beoordelingsverzoeken. ${STILL_SENT}`,
            title: 'Je bent afgemeld',
        },
        [LinkState.Failed]: FAILED,
    },
    [RefusalKind.Reminder]: {
        [LinkState.Asking]: {
            text: 'Wil je geen afhaalherinneringen van ons ontvangen? Andere berichten over je bestellingen blijf je gewoon ontvangen.',
            title: 'Afmelden\u00A0voor afhaal\u00ADherinneringen',
        },
        [LinkState.Done]: {
            text: 'We sturen je geen afhaalherinneringen. Andere berichten over je bestellingen blijf je gewoon ontvangen.',
            title: 'Je bent afgemeld',
        },
        [LinkState.Failed]: FAILED,
    },
};
