'use client';

import { Envelope } from '~/components/drawings/envelope';
import { MovementName } from '~/components/drawings/motions';
import { MovingDrawing } from '~/components/drawings/moving-drawing';
import { LinkState } from '~/features/link-notice/link-answer';
import {
    LinkNotice,
    type LinkTexts,
    WrongLink,
} from '~/features/link-notice/link-notice';

import { answerStockAlert } from './actions';
import { AlertAct, type AlertLink } from './alert-link';

const PAGE = 'Voorraadmelding';

const ENVELOPE = (
    <MovingDrawing movement={MovementName.Envelope}>
        <Envelope />
    </MovingDrawing>
);

const DRAWINGS = {
    [LinkState.Asking]: ENVELOPE,
    [LinkState.Done]: ENVELOPE,
    [LinkState.Failed]: ENVELOPE,
} as const;

const TEXTS: Readonly<Record<AlertAct, LinkTexts>> = {
    [AlertAct.Confirm]: {
        [LinkState.Asking]: {
            text: 'Wil je een e-mail als dit gerecht er weer is?',
            title: 'Bevestig je voorraad\u00ADmelding',
        },
        [LinkState.Done]: {
            text: 'We sturen je een bericht zodra dit gerecht weer te bestellen is.',
            title: 'Je voorraad\u00ADmelding staat aan',
        },
        [LinkState.Failed]: {
            text: 'Deze link is verlopen of klopt niet. Vraag de melding opnieuw aan bij het gerecht.',
            title: 'Bevestigen niet gelukt',
        },
    },
    [AlertAct.Stop]: {
        [LinkState.Asking]: {
            text: 'Wil je geen e-mail meer als dit gerecht er weer is?',
            title: 'Afmelden\u00A0voor je voorraad\u00ADmelding',
        },
        [LinkState.Done]: {
            text: 'We sturen je geen bericht meer over dit gerecht.',
            title: 'Je bent afgemeld',
        },
        [LinkState.Failed]: {
            text: 'Deze afmeldlink werkt niet. Neem contact met ons op, dan melden we je voor je af.',
            title: 'Afmelden niet gelukt',
        },
    },
};

const BUTTONS: Readonly<Record<AlertAct, string>> = {
    [AlertAct.Confirm]: 'Bevestigen',
    [AlertAct.Stop]: 'Afmelden',
};

export function WrongAlertLink() {
    return (
        <WrongLink
            drawings={DRAWINGS}
            texts={TEXTS[AlertAct.Confirm]}
            trail={PAGE}
        />
    );
}

export function AlertNotice({
    link: { act, code },
}: {
    readonly link: AlertLink;
}) {
    return (
        <LinkNotice
            act={answerStockAlert}
            button={BUTTONS[act]}
            drawings={DRAWINGS}
            fields={{ [act]: code }}
            texts={TEXTS[act]}
            trail={PAGE}
        />
    );
}
