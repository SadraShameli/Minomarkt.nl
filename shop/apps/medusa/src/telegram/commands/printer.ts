import type { MedusaContainer } from '@medusajs/framework/types';
import { ScreenCode } from '@minomarkt/emails/chat/buttons';
import type { Line } from '@minomarkt/emails/chat/markup';
import {
    ButtonText,
    shortMomentText,
    Sign,
} from '@minomarkt/emails/chat/texts';
import { ProblemCode } from '@minomarkt/shared/problems';
import { Role } from '@minomarkt/shared/values/people';

import { readProblem } from '~/lib/problem';
import { isActive } from '~/modules/printing/job-machine';
import { printingOf } from '~/workflows/printing/print-settings';
import type {
    PrintBoard,
    PrintJobView,
    PrintStationView,
} from '~/workflows/printing/read/board-shape';
import { readBoard } from '~/workflows/printing/read/printing';
import { HOME_BUTTON } from '../answer.ts';
import { resultScreen } from '../confirm.ts';
import type { ShopContext } from '../context.ts';
import { readNumbered, toScreen, wordsOf } from '../order-list.ts';
import type { Pressed, TelegramPart } from '../part.ts';
import { pageOf, type Screen } from '../screen.ts';
import { orderNotFound } from '../screens/order.ts';
import {
    askPrint,
    jobText,
    receiptButton,
    showReceipt,
} from '../screens/receipt.ts';
import { usageScreen } from '../usage.ts';

const BETWEEN = ' · ';
const ASKED = /^(?:(status|opnieuw)\b\s*)?(.*)$/i;
const AGAIN = 'opnieuw';

function stationLine({ lastSeenAt, message, name }: PrintStationView): Line {
    return `${Sign.Printer} ${[
        name,
        lastSeenAt === null
            ? 'nog geen verbinding gezien'
            : `laatst gezien ${shortMomentText(lastSeenAt)}`,
        ...(message === '' ? [] : [message]),
    ].join(BETWEEN)}`;
}

function jobLine(job: PrintJobView): Line {
    return `${isActive(job) ? Sign.Open : Sign.Printer} ${
        job.order === null
            ? 'Bestelling niet te lezen'
            : `#${job.order.number}`
    }${BETWEEN}${jobText(job)}`;
}

export interface PrinterPage
    extends Pick<PrintBoard, 'jobs' | 'stations' | 'waiting'> {
    readonly page: number;
    readonly total: number;
}

export async function readPrinterPage(
    scope: MedusaContainer,
    wanted: number,
): Promise<PrinterPage> {
    const found = await printingOf(scope).listJobsForBoard();
    const { items, page, total } = pageOf(found.jobs, wanted);
    const board = await readBoard(
        scope,
        Promise.resolve({ ...found, jobs: items }),
    );
    return { ...board, page, total };
}

export function printerScreen({
    jobs,
    page,
    stations,
    total,
    waiting,
}: PrinterPage): Screen {
    const numbers = new Set(jobs.flatMap(({ order }) => order?.number ?? []));
    return {
        back: [
            toScreen(
                ScreenCode.Printer,
                `${Sign.Refresh} ${ButtonText.Refresh}`,
                '',
                page,
            ),
            HOME_BUTTON,
        ],
        isPrivate: true,
        isProtected: false,
        items: [...numbers].map((number) =>
            receiptButton(number, `${Sign.Printer} #${number}`, page),
        ),
        pages: { code: ScreenCode.Printer, page, subject: '', total },
        sections: [
            {
                heading: 'Printers',
                lines:
                    stations.length === 0
                        ? [`${Sign.Empty} Er is geen printer gekoppeld.`]
                        : stations.map(stationLine),
            },
            {
                heading: `Bonnen${BETWEEN}${waiting} open`,
                lines:
                    jobs.length === 0
                        ? [`${Sign.Empty} Er zijn geen bonnen.`]
                        : jobs.map(jobLine),
            },
        ],
        sign: Sign.Printer,
        title: 'Bonprinter',
    };
}

async function showPrinter(
    { shop: { scope } }: ShopContext,
    { page }: Pick<Pressed, 'page'>,
): Promise<Screen> {
    return printerScreen(await readPrinterPage(scope, page));
}

async function printByCommand(
    context: ShopContext,
    number: string,
): Promise<Screen> {
    try {
        return resultScreen(
            await askPrint(context, number),
            receiptButton(number, `Bon #${number}`),
        );
    } catch (error) {
        if (readProblem(error)?.code !== ProblemCode.NotFound) {
            throw error;
        }
        return orderNotFound(number);
    }
}

async function open(context: ShopContext): Promise<Screen> {
    const [, work = '', rest = ''] = ASKED.exec(wordsOf(context)) ?? [];
    const isAgain = work.toLowerCase() === AGAIN;
    if (rest === '' && !isAgain) {
        return showPrinter(context, { page: 1 });
    }
    const asked = readNumbered(rest);
    if (asked === null || asked.rest !== '') {
        return usageScreen(
            'Bekijk de bon van een bestelling met ‘status’, of druk de bon opnieuw af met ‘opnieuw’.',
            `/printer ${isAgain ? AGAIN : 'status'} 1652`,
        );
    }
    return isAgain
        ? printByCommand(context, asked.number)
        : showReceipt(context, asked.number);
}

const part: TelegramPart = {
    command: { name: 'printer', open, screen: ScreenCode.Printer },
    screens: [
        { code: ScreenCode.Printer, open: showPrinter, role: Role.Staff },
    ],
};

export default part;
