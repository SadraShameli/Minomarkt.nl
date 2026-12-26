import { ReportView } from '@minomarkt/shared/shapes/report';
import { ChatTopic, ReportKind } from '@minomarkt/shared/values/message-kinds';

import {
    ChatAudience,
    type ChatButton,
    type ChatMessage,
    defineChatMessage,
} from '../define.ts';
import { always } from '../lib/useful.ts';
import { ButtonKind, ScreenCode, writeButton } from './buttons.ts';
import { bold, writeHtml } from './markup.ts';
import { reportSections } from './report.ts';
import { Sign } from './texts.ts';

export const REPORT_ROWS = 8;

interface Place {
    readonly code: ScreenCode;
    readonly subject?: string;
}

interface Report {
    readonly audience?: ChatAudience;
    readonly buttons: readonly ChatButton[];
    readonly label: string;
    readonly place: Place;
    readonly sign: Sign;
}

function toScreen(
    text: string,
    { code, subject }: Place,
    page = 1,
): ChatButton {
    return {
        data: writeButton({ code, kind: ButtonKind.Screen, page, subject }),
        text,
    };
}

export const MORNING_BUTTONS: readonly ChatButton[] = [
    toScreen(`${Sign.Today} Nu afhandelen`, {
        code: ScreenCode.Open,
        subject: 'now',
    }),
    toScreen(`${Sign.On} Voorraad`, { code: ScreenCode.Stock }),
];

export const EVENING_BUTTONS: readonly ChatButton[] = [
    toScreen(`${Sign.Stats} Cijfers`, { code: ScreenCode.Figures }),
    toScreen(`${Sign.Open} Openstaande bestellingen`, {
        code: ScreenCode.Open,
    }),
];

function defineReport(
    kind: ReportKind,
    {
        audience = ChatAudience.Everyone,
        buttons,
        label,
        place,
        sign,
    }: Report,
): ChatMessage {
    const firstPage = (view: ReportView) =>
        reportSections(view, 1, REPORT_ROWS);
    return defineChatMessage({
        audience,
        buttons: (view) => [
            ...(firstPage(view).total > 1
                ? [[toScreen('Volgende ›', place, 2)]]
                : []),
            ...(buttons.length === 0 ? [] : [buttons]),
        ],
        isProtected: false,
        isSilent: true,
        isStillUseful: always,
        kind,
        label,
        startsOn: true,
        text: (view) =>
            writeHtml([
                { lines: [[`${sign} `, bold(view.title)]] },
                ...firstPage(view).sections,
            ]),
        topic: ChatTopic.Reports,
        values: ReportView,
    });
}

function defineOwnerReport(
    kind: ReportKind,
    label: string,
    subject: string,
): ChatMessage {
    const place = { code: ScreenCode.Analysis, subject };
    return defineReport(kind, {
        audience: ChatAudience.Owners,
        buttons: [toScreen(`${Sign.Stats} Analyse`, place)],
        label,
        place,
        sign: Sign.Stats,
    });
}

export const reportMessages: readonly ChatMessage[] = [
    defineReport(ReportKind.Morning, {
        buttons: MORNING_BUTTONS,
        label: 'Ochtendrapport',
        place: { code: ScreenCode.Morning },
        sign: Sign.Morning,
    }),
    defineReport(ReportKind.Evening, {
        buttons: EVENING_BUTTONS,
        label: 'Dagrapport',
        place: { code: ScreenCode.Evening },
        sign: Sign.Evening,
    }),
    defineOwnerReport(ReportKind.GoogleDay, 'Analyse van de dag', 'day'),
    defineOwnerReport(ReportKind.GoogleWeek, 'Analyse van de week', 'week'),
    defineOwnerReport(ReportKind.GoogleMonth, 'Analyse van de maand', 'month'),
];
