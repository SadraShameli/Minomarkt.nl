import {
    ActionCode,
    ButtonKind,
    ScreenCode,
    writeButton,
} from '@minomarkt/emails/chat/buttons';
import { Notice, Sign } from '@minomarkt/emails/chat/texts';
import { ProblemCode } from '@minomarkt/shared/problems';
import { Channel, Role } from '@minomarkt/shared/values/people';
import { ReportFileType } from '@minomarkt/shared/values/staff-actions';

import { readProblem } from '~/lib/problem';
import { actorOf } from '~/modules/staff/access/log';
import { requireRole } from '~/modules/staff/access/require-staff';
import {
    actionFor,
    type AskedView,
    kindOf,
    ReportName,
} from '~/workflows/reports/asked-report';
import {
    type FileAnswer,
    FileRefusal,
    makeReport,
} from '~/workflows/reports/make-report';
import {
    periodAllowed,
    PeriodChoice,
    PeriodQuestion,
} from '~/workflows/reports/read/period';
import { FiguresBlock } from '~/workflows/reports/read/staff-figures';
import { withNotice } from '../answer.ts';
import type { ShopContext } from '../context.ts';
import { answerFirst, answerShort, deliverFile } from '../deliver.ts';
import { toScreen } from '../order-list.ts';
import type { Pressed, TelegramPart } from '../part.ts';
import type { Screen, ScreenButton } from '../screen.ts';
import { showReport } from './report.ts';

export const ONLY_TODAY =
    'Alleen de eigenaar kan een andere periode bekijken. Je ziet de cijfers van vandaag.';

const PIECE = '.';
const TODAY: PeriodQuestion = { choice: PeriodChoice.Today };

const TABS = [
    { choice: PeriodChoice.Today, text: 'Vandaag' },
    { choice: PeriodChoice.Days7, text: '7 dagen' },
    { choice: PeriodChoice.Days30, text: '30 dagen' },
    { choice: PeriodChoice.Total, text: 'Totaal' },
] as const;

const FILES = [
    { text: 'PDF', type: ReportFileType.Pdf },
    { text: 'PNG', type: ReportFileType.Png },
    { text: 'Tabel', type: ReportFileType.Csv },
] as const;

const REFUSAL_TEXTS: ReadonlyMap<string | null, string> = new Map([
    [
        FileRefusal.ChoosePdf,
        'Dit overzicht is te lang voor een afbeelding. Kies PDF.',
    ],
    [
        FileRefusal.RenderFailed,
        'Het bestand kon niet worden gemaakt. Probeer het over een minuut opnieuw.',
    ],
]);

const DETAILS = {
    blocks: new Set([
        FiguresBlock.Outcome,
        FiguresBlock.Origins,
        FiguresBlock.Ways,
    ]),
    title: 'Meer verkoopdetails',
} as const;

export const FILL_IN_DAYS: ScreenButton = {
    data: writeButton({
        code: ActionCode.FiguresPeriod,
        kind: ButtonKind.Action,
    }),
    text: 'Periode…',
};

function subjectOf(question: PeriodQuestion): string {
    return question.choice === PeriodChoice.Own
        ? [question.choice, question.from, question.to].join(PIECE)
        : question.choice;
}

function questionOf([choice, from, to]: readonly string[]): PeriodQuestion {
    return PeriodQuestion.safeParse({ choice, from, to }).data ?? TODAY;
}

function askedOf(question: PeriodQuestion): AskedView {
    return { question, report: ReportName.Figures };
}

function tabs(chosen: PeriodQuestion): ScreenButton[] {
    const isOwn = chosen.choice === PeriodChoice.Own;
    return [
        ...TABS.map(({ choice, text }): ScreenButton => ({
            ...toScreen(ScreenCode.Figures, text, choice),
            ...(choice === chosen.choice && { style: 'primary' }),
        })),
        { ...FILL_IN_DAYS, ...(isOwn && { style: 'primary' }) },
    ];
}

function fileButtons(subject: string): ScreenButton[] {
    return FILES.map(({ text, type }) => ({
        data: writeButton({
            code: ActionCode.FiguresFile,
            kind: ButtonKind.Action,
            subject: [type, subject].join(PIECE),
        }),
        text,
    }));
}

export async function showFigures(
    context: ShopContext,
    wanted: PeriodQuestion,
    page = 1,
): Promise<Screen> {
    const { role } = context.shop.person;
    const isOwner = role === Role.Owner;
    const isAllowed = periodAllowed(role, wanted);
    const question = isAllowed ? wanted : TODAY;
    const subject = subjectOf(question);
    const screen = await showReport(context, askedOf(question), {
        code: ScreenCode.Figures,
        folded: DETAILS,
        page,
        rows: [
            ...(isOwner ? [tabs(question)] : []),
            [
                toScreen(
                    ScreenCode.Morning,
                    `${Sign.Morning} Ochtendrapport`,
                ),
                toScreen(ScreenCode.Evening, `${Sign.Evening} Dagrapport`),
                toScreen(
                    ScreenCode.Reviews,
                    `${Sign.Review} Beoordelingen`,
                ),
            ],
            [
                ...(isOwner
                    ? [
                          toScreen(ScreenCode.PointsFigures, 'Mino Punten'),
                          toScreen(ScreenCode.Analysis, 'Analyse'),
                      ]
                    : []),
                ...fileButtons(subject),
            ],
        ],
        sign: Sign.Stats,
        subject,
    });
    return withNotice(screen, isAllowed ? null : ONLY_TODAY);
}

async function makeFile(
    { shop: { person, scope } }: ShopContext,
    asked: AskedView,
    type: ReportFileType,
): Promise<FileAnswer | string> {
    try {
        return await makeReport(scope, {
            actor: actorOf(person),
            asked,
            channel: Channel.Telegram,
            type,
        });
    } catch (error) {
        const problem = readProblem(error);
        const text =
            problem?.code === ProblemCode.NotPossibleNow
                ? REFUSAL_TEXTS.get(problem.values.state)
                : undefined;
        if (text === undefined) {
            throw error;
        }
        return text;
    }
}

async function sendFile(
    context: ShopContext,
    { subject }: Pressed,
): Promise<null> {
    const { person, scope } = context.shop;
    const [wantedType, ...pieces] = subject.split(PIECE);
    const file = FILES.find(({ type }) => type === wantedType);
    if (file === undefined) {
        await answerShort(context, Notice.ButtonUnknown);
        return null;
    }
    const asked = askedOf(questionOf(pieces));
    await requireRole(
        scope,
        person,
        actionFor(kindOf(asked)),
        Channel.Telegram,
    );
    await answerFirst(context, 'Het bestand wordt gemaakt…');
    const answer = await makeFile(context, asked, file.type);
    if (typeof answer === 'string') {
        await answerShort(context, answer);
    } else if ('id' in answer) {
        await answerShort(
            context,
            'Dit bestand is groot en wordt nog gemaakt. Haal het straks op in het dashboard.',
        );
    } else {
        const { content, name } = answer.file;
        await deliverFile(context, {
            bytes: content,
            isProtected: false,
            name,
        });
    }
    return null;
}

const part: TelegramPart = {
    actions: [{ code: ActionCode.FiguresFile, start: sendFile }],
    screens: [
        {
            code: ScreenCode.Figures,
            open: (context, { page, subject }) =>
                showFigures(context, questionOf(subject.split(PIECE)), page),
            role: Role.Staff,
        },
    ],
};

export default part;
