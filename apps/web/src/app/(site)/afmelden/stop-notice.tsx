'use client';

import { RefusalKind } from '@minomarkt/shared/values/people';
import type { ReactNode } from 'react';

import { MovementName } from '~/components/drawings/motions';
import { MovingDrawing } from '~/components/drawings/moving-drawing';
import { Review } from '~/components/drawings/review';
import { ReviewDone } from '~/components/drawings/review-done';
import { ReviewFailed } from '~/components/drawings/review-failed';
import { LinkState } from '~/features/link-notice/link-answer';
import {
    LinkNotice,
    type LinkText,
    type LinkTexts,
    WrongLink,
} from '~/features/link-notice/link-notice';

import { stopMessages } from './actions';
import type { StopLink } from './stop-link';

const STILL_SENT = 'Berichten over je bestellingen blijf je gewoon ontvangen.';

const FAILED: LinkText = {
    text: 'Deze afmeldlink werkt niet. Neem contact met ons op, dan melden we je voor je af.',
    title: 'Afmelden niet gelukt',
};

const STOP_TEXTS: Readonly<Record<StopLink['kind'], LinkTexts>> = {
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

const PAGE = 'Afmelden';

function moving(picture: ReactNode) {
    return (
        <MovingDrawing movement={MovementName.Review}>{picture}</MovingDrawing>
    );
}

const DRAWINGS = {
    [LinkState.Asking]: moving(<Review />),
    [LinkState.Done]: moving(<ReviewDone />),
    [LinkState.Failed]: moving(<ReviewFailed />),
} as const;

export function WrongStopLink() {
    return (
        <WrongLink
            drawings={DRAWINGS}
            texts={STOP_TEXTS[RefusalKind.Review]}
            trail={PAGE}
        />
    );
}

export function StopNotice({
    link: { key, kind },
}: {
    readonly link: StopLink;
}) {
    return (
        <LinkNotice
            act={stopMessages}
            button="Afmelden"
            drawings={DRAWINGS}
            fields={{ key, kind }}
            texts={STOP_TEXTS[kind]}
            trail={PAGE}
        />
    );
}
