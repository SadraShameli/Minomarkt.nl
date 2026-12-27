import { RequestForms } from '@minomarkt/shared/shapes/requests';
import { FormKind, RequestBox } from '@minomarkt/shared/values/requests';

import {
    ACTION_LABELS,
    RequestView,
    SIGNUP_LABELS,
} from '~/workflows/requests/request-views';

export const requests = {
    menu: 'Aanvragen',
    title: 'Aanvragen',
    unread: '{{count}} ongelezen',
    unreadMark: 'Ongelezen',
    empty: 'Er zijn geen aanvragen in dit overzicht.',
    gone: 'Deze aanvraag bestaat niet meer.',
    back: 'Alle aanvragen',
    views: {
        [RequestView.Inbox]: 'Inbox',
        [RequestView.Unread]: 'Ongelezen',
        [RequestView.Closed]: 'Afgehandeld',
        [RequestView.Doubtful]: 'Te controleren',
        [RequestView.Spam]: 'Spam',
        [RequestView.Trash]: 'Prullenbak',
    },
    boxes: {
        [RequestBox.Active]: 'Inbox',
        [RequestBox.Doubtful]: 'Te controleren',
        [RequestBox.Spam]: 'Spam',
        [RequestBox.Trash]: 'Prullenbak',
    },
    forms: {
        [FormKind.Catering]: RequestForms[FormKind.Catering].title,
        [FormKind.Contact]: RequestForms[FormKind.Contact].title,
        [FormKind.Newsletter]: RequestForms[FormKind.Newsletter].title,
    },
    filters: {
        form: 'Formulier',
        allForms: 'Alle formulieren',
        period: 'Periode',
        allDays: 'Hele periode',
        days: 'Afgelopen {{count}} dagen',
    },
    columns: {
        sender: 'Afzender',
        form: 'Formulier',
        message: 'Bericht',
        status: 'Status',
        assignedTo: 'Toegewezen aan',
        sentAt: 'Ingestuurd',
    },
    status: {
        open: 'Nog af te handelen',
        closed: 'Afgehandeld',
        ...SIGNUP_LABELS,
    },
    actions: ACTION_LABELS,
    sure: 'Weet je het zeker?',
    assignTo: 'Toewijzen aan',
    select: 'Kies de aanvraag van {{sender}}',
    selectAll: 'Kies alle aanvragen op deze pagina',
    selected: '{{count}} gekozen',
    changed: '{{count}} gewijzigd.',
    skipped: 'Niet gewijzigd: {{names}}.',
    unknownSender: 'Onbekende afzender',
    one: {
        answers: 'Antwoorden',
        history: 'Geschiedenis',
        page: 'Pagina',
        sentAt: 'Ingestuurd',
        closedAt: 'Afgehandeld op',
        nobody: 'Niemand',
        mail: 'Beantwoorden per e-mail',
        call: 'Bellen',
        by: '{{text}} door {{person}}',
    },
};
