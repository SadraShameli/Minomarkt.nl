import { createHash } from 'node:crypto';

import {
    ActionCode,
    ButtonKind,
    ScreenCode,
    writeButton,
} from '@minomarkt/emails/chat/buttons';
import type { Line } from '@minomarkt/emails/chat/markup';
import { problemText } from '@minomarkt/emails/chat/problems';
import {
    ButtonText,
    shortMomentText,
    Sign,
} from '@minomarkt/emails/chat/texts';
import {
    DashboardPage,
    inDashboard,
} from '@minomarkt/emails/lib/addresses';
import { PRINT_TEXTS } from '@minomarkt/emails/lib/order-texts';
import { ProblemCode, type ShopProblem } from '@minomarkt/shared/problems';
import type { OrderInShort } from '@minomarkt/shared/shapes/order';
import { JobState, OrderState } from '@minomarkt/shared/values/order';
import { Channel, Role } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { readProblem, throwProblem } from '../../lib/problem.ts';
import { mayPrint } from '../../modules/printing/job-machine.ts';
import { PrintRefusal } from '../../modules/printing/refusals.ts';
import { actorOf } from '../../modules/staff/access/log.ts';
import {
    downloadReceipt,
    FileKind,
    type PrintedFile,
} from '../../workflows/documents/render-document.ts';
import { readShopDetails } from '../../workflows/messages/shop-details.ts';
import { printAgain } from '../../workflows/printing/print-receipt.ts';
import { readPrintSettings } from '../../workflows/printing/print-settings.ts';
import type { PrintJobView } from '../../workflows/printing/read/board-shape.ts';
import { readPrinting } from '../../workflows/printing/read/printing.ts';
import { findRecord } from '../../workflows/staff-orders/read/find-record.ts';
import { readInShort } from '../../workflows/staff-orders/read/order-in-short.ts';
import { openPersonal } from '../access.ts';
import { HOME_BUTTON } from '../answer.ts';
import type { ShopContext } from '../context.ts';
import {
    answerFirst,
    answerShort,
    deliverFile,
    isOnScreen,
} from '../deliver.ts';
import { orderListLine, toScreen } from '../order-list.ts';
import type { Pressed, TelegramPart } from '../part.ts';
import type { Screen, ScreenButton } from '../screen.ts';
import { keyOfUpdate } from './order-actions.ts';
import { orderNotFound } from './order.ts';

const SHOWN_JOBS = 4;
const BETWEEN = ' · ';
const UUID_PARTS = /^(.{8})(.{4}).(.{3}).(.{3})(.{12}).*$/;

const BEFORE_RECEIVED: readonly OrderState[] = [
    OrderState.WaitingForPayment,
    OrderState.PaymentExpired,
];

const FileSubject = z.tuple([
    z.string().regex(/^\d{1,9}$/),
    z.enum([FileKind.Pdf, FileKind.Png]),
]);

export const REFUSAL_TEXTS = {
    [PrintRefusal.ContentChanged]:
        'De bestelling is intussen veranderd. Probeer het opnieuw.',
    [PrintRefusal.JobActive]:
        'Deze bestelling heeft al een actieve printtaak. Kijk op de pagina ‘Bonnen’.',
    [PrintRefusal.JobUncertain]:
        'Het is niet zeker of deze bon is afgedrukt. Kijk eerst bij de printer en ga verder op de pagina ‘Bonnen’.',
    [PrintRefusal.NoStation]:
        'Er is geen printer gekozen bij de printerinstellingen.',
    [PrintRefusal.NotReceived]: 'Deze bestelling is nog niet ontvangen.',
    [PrintRefusal.OrderNotPrintable]:
        'Van deze bestelling kan geen bon worden afgedrukt.',
    [PrintRefusal.RenderFailed]:
        'Het bestand kon niet worden gemaakt. Probeer het zo opnieuw.',
} as const satisfies Readonly<Partial<Record<PrintRefusal, string>>>;

const NAMED_REFUSALS: ReadonlyMap<string, string> = new Map(
    Object.entries(REFUSAL_TEXTS),
);

export function receiptButton(
    number: string,
    text: string,
    page = 1,
): ScreenButton {
    return toScreen(ScreenCode.Receipt, text, number, page);
}

export function printButton(number: string, text: string): ScreenButton {
    return {
        data: writeButton({
            code: ActionCode.PrintAgain,
            kind: ButtonKind.Action,
            subject: number,
        }),
        text,
    };
}

function fileButton(number: string, kind: FileKind): ScreenButton {
    return {
        data: writeButton({
            code: ActionCode.ReceiptFile,
            kind: ButtonKind.Action,
            subject: `${number}.${kind}`,
        }),
        text: `Download ${kind.toUpperCase()}`,
    };
}

export function jobText({
    changedAt,
    state,
}: Pick<PrintJobView, 'changedAt' | 'state'>): string {
    return `${PRINT_TEXTS[state]}${BETWEEN}${shortMomentText(changedAt)}`;
}

function printProblemText(problem: ShopProblem): string {
    const named =
        problem.code === ProblemCode.NotPossibleNow &&
        problem.values.state !== null
            ? NAMED_REFUSALS.get(problem.values.state)
            : undefined;
    return named ?? problemText(problem);
}

export function receiptScreen(
    order: OrderInShort,
    jobs: readonly Pick<PrintJobView, 'changedAt' | 'state'>[],
    receiptsPage: string,
    page = 1,
): Screen {
    const { number, state } = order;
    const isUncertain = jobs.some(
        (job) => job.state === JobState.Uncertain,
    );
    const lines: Line[] =
        jobs.length === 0
            ? [`${Sign.Empty} Van deze bestelling is nog geen bon afgedrukt.`]
            : jobs
                  .slice(0, SHOWN_JOBS)
                  .map((job) => `${Sign.Printer} ${jobText(job)}`);
    const print: ScreenButton[] = isUncertain
        ? [
              {
                  text: `${Sign.Link} Controleer op de pagina ‘Bonnen’`,
                  url: receiptsPage,
              },
          ]
        : mayPrint(state)
          ? [printButton(number, `${Sign.Printer} Opnieuw afdrukken`)]
          : [];
    return {
        back: [
            toScreen(ScreenCode.Printer, ButtonText.Back, '', page),
            receiptButton(
                number,
                `${Sign.Refresh} ${ButtonText.Refresh}`,
                page,
            ),
            HOME_BUTTON,
        ],
        isPrivate: true,
        isProtected: true,
        rows: [
            print,
            BEFORE_RECEIVED.includes(state)
                ? []
                : [
                      fileButton(number, FileKind.Pdf),
                      fileButton(number, FileKind.Png),
                  ],
        ],
        sections: [{ lines: [orderListLine(order)] }, { lines }],
        sign: Sign.Printer,
        title: `Bon #${number}`,
    };
}

export async function showReceipt(
    { shop }: ShopContext,
    number: string,
    page = 1,
): Promise<Screen> {
    const { scope } = shop;
    try {
        const [order] = await readInShort(scope, [
            await findRecord(scope, number),
        ]);
        if (order === undefined) {
            return orderNotFound(number);
        }
        await openPersonal(shop, ScreenCode.Receipt, order.id);
        const [{ jobs }, details] = await Promise.all([
            readPrinting(scope, order.id),
            readShopDetails(),
        ]);
        return receiptScreen(
            order,
            jobs,
            inDashboard(DashboardPage.Receipts, details),
            page,
        );
    } catch (error) {
        if (readProblem(error)?.code !== ProblemCode.NotFound) {
            throw error;
        }
        return orderNotFound(number);
    }
}

export function requestIdOf(key: string): string {
    return createHash('sha256')
        .update(key)
        .digest('hex')
        .replace(UUID_PARTS, '$1-$2-8$3-8$4-$5');
}

export function textIfRefused(error: unknown): string {
    const problem = readProblem(error);
    if (problem === null || problem.code === ProblemCode.NotAllowed) {
        throw error;
    }
    return printProblemText(problem);
}

export async function askPrint(
    context: ShopContext,
    number: string,
): Promise<string> {
    const { person, scope } = context.shop;
    const { order_id: orderId } = await findRecord(scope, number);
    const key = keyOfUpdate(context);
    let made: { readonly id: string };
    try {
        made = await printAgain(scope, {
            actor: actorOf(person),
            channel: Channel.Telegram,
            key,
            orderId,
            requestId: requestIdOf(key),
        });
    } catch (error) {
        return textIfRefused(error);
    }
    const { jobs } = await readPrinting(scope, orderId);
    const job = jobs.find(({ id }) => id === made.id);
    return job === undefined
        ? `De bon van bestelling #${number} gaat naar de printer.`
        : `Bon #${number}${BETWEEN}${PRINT_TEXTS[job.state]}`;
}

async function pressPrint(
    context: ShopContext,
    { subject: number }: Pressed,
): Promise<Screen | null> {
    await answerShort(context, await askPrint(context, number));
    return (await isOnScreen(context)) ? showReceipt(context, number) : null;
}

async function sendFile(
    context: ShopContext,
    { subject }: Pressed,
): Promise<null> {
    const asked = FileSubject.safeParse(subject.split('.'));
    if (!asked.success) {
        return throwProblem(ProblemCode.NotFound, {});
    }
    const [number, kind] = asked.data;
    const { person, scope } = context.shop;
    await answerFirst(context, 'De bon wordt gemaakt…');
    const { paper } = await readPrintSettings(scope);
    let file: PrintedFile;
    try {
        file = await downloadReceipt(
            scope,
            { actor: actorOf(person), channel: Channel.Telegram },
            number,
            { kind, paper, print: false },
        );
    } catch (error) {
        await answerShort(context, textIfRefused(error));
        return null;
    }
    await deliverFile(context, {
        bytes: Buffer.from(file.content),
        isProtected: true,
        name: file.name,
    });
    return null;
}

const part: TelegramPart = {
    actions: [
        {
            action: StaffAction.PrintAgain,
            code: ActionCode.PrintAgain,
            start: pressPrint,
        },
        {
            action: StaffAction.ReceiptDownload,
            code: ActionCode.ReceiptFile,
            start: sendFile,
        },
    ],
    screens: [
        {
            code: ScreenCode.Receipt,
            open: (context, { page, subject }) =>
                showReceipt(context, subject, page),
            role: Role.Staff,
        },
    ],
};

export default part;
