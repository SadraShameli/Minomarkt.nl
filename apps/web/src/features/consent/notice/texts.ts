import { conjunctionText } from '@minomarkt/shared/format';
import { ConsentKind } from '@minomarkt/shared/values/people';

import type { Choice } from '~/features/consent/choice';
import { startedAfterYes } from '~/features/consent/services';

export const CONSENT_OPENER_MARK = 'data-consent-open';

export const KIND_TITLES: Readonly<Record<ConsentKind, string>> = {
    [ConsentKind.Functional]: 'Functioneel',
    [ConsentKind.Statistics]: 'Statistieken',
    [ConsentKind.Marketing]: 'Marketing',
};

const STATISTICS_AFTER_YES = conjunctionText(
    startedAfterYes(ConsentKind.Statistics),
);

export const KIND_EXPLANATIONS: Readonly<Record<ConsentKind, string>> = {
    [ConsentKind.Functional]:
        'Nodig om de site te laten werken, zoals je winkelmandje.',
    [ConsentKind.Statistics]: `Google Analytics en de herkomst van bestellingen lopen tot je weigert. ${STATISTICS_AFTER_YES} starten pas als je ja zegt.`,
    [ConsentKind.Marketing]:
        'Maakt een profiel voor reclame, ook op andere sites, toont Google Maps en laat Google na je bestelling vragen om een beoordeling. Start pas als je ja zegt.',
};

export const NOTICE_TEXTS = {
    title: 'Wij gebruiken cookies',
    explanation:
        'Google Analytics en de herkomst van bestellingen lopen tot je weigert. Andere statistieken en marketing starten pas na je ja. Wijzigen kan altijd.',
    refuse: 'Weiger',
    accept: 'Accepteren',
    choosePerKind: 'Kies per soort',
    policy: 'Cookiebeleid',
    previous: 'Vorige',
    next: 'Verder',
    save: 'Keuze bewaren',
    close: 'Sluiten',
    on: 'Aan',
    off: 'Uit',
    alwaysOn: 'Altijd aan',
    chooseFirst: 'Kies eerst "Aan" of "Uit".',
    chosenTitle: 'Je keuze',
    open: 'Beheer toestemming',
} as const;

export const SWITCH_TEXTS = {
    saved: 'Opgeslagen',
    withoutScripts: 'Zonder JavaScript kun je hier geen keuze maken.',
} as const;

export const COOKIE_LIST_TEXTS = {
    use: 'Gebruik',
    sharing: 'Delen van gegevens',
    title: 'Cookies',
    name: 'Naam',
    period: 'Bewaartermijn',
    purpose: 'Functie',
    nothingStored: 'Deze dienst plaatst geen cookies op onze site.',
} as const;

function word(isOn: boolean): string {
    return isOn ? 'aan' : 'uit';
}

export function progressText(card: number, cards: number): string {
    return `${card} van ${cards}`;
}

export function chosenText({ marketing, statistics }: Choice): string {
    return `Statistieken staan ${word(statistics)}, marketing staat ${word(marketing)}. Wijzigen kan hier altijd.`;
}

export function savedText({ marketing, statistics }: Choice): string {
    return `Je keuze is bewaard. Statistieken ${word(statistics)}, marketing ${word(marketing)}. Wijzigen kan altijd bij Cookiebeleid.`;
}
