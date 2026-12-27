import { ScreenCode } from '@minomarkt/emails/chat/buttons';
import {
    EVENING_BUTTONS,
    MORNING_BUTTONS,
} from '@minomarkt/emails/chat/report-message';
import { ButtonText, Sign } from '@minomarkt/emails/chat/texts';
import { DashboardPage, inDashboard } from '@minomarkt/emails/lib/addresses';
import { Role } from '@minomarkt/shared/values/people';

import { readShopDetails } from '~/workflows/messages/shop-details';
import { ReportName } from '~/workflows/reports/asked-report';
import { ClosedKind } from '~/workflows/reports/read/period';
import { readPreorders } from '~/workflows/reports/read/preorders';

import type { CommandName } from '../command-list.ts';
import { toScreen } from '../order-list.ts';
import type { ScreenHandler, TelegramPart } from '../part.ts';
import type { ScreenButton } from '../screen.ts';
import { reportScreen, showReport } from '../screens/report.ts';

const TAB_TEXTS = {
    [ClosedKind.Day]: 'Dag',
    [ClosedKind.Week]: 'Week',
    [ClosedKind.Month]: 'Maand',
} as const satisfies Readonly<Record<ClosedKind, string>>;

const KINDS = Object.values(ClosedKind);

function tabs(chosen: ClosedKind): ScreenButton[] {
    return KINDS.map((kind): ScreenButton => ({
        ...toScreen(ScreenCode.Analysis, TAB_TEXTS[kind], kind),
        ...(kind === chosen && { style: 'primary' }),
    }));
}

function reportCommand(
    name: CommandName,
    screen: ScreenHandler,
): TelegramPart {
    return {
        command: {
            name,
            open: (context) => screen.open(context, { page: 1, subject: '' }),
            screen: screen.code,
        },
        screens: [screen],
    };
}

const parts: readonly TelegramPart[] = [
    reportCommand('ochtend', {
        code: ScreenCode.Morning,
        open: (context, { page }) =>
            showReport(
                context,
                { report: ReportName.Morning },
                {
                    code: ScreenCode.Morning,
                    page,
                    rows: [MORNING_BUTTONS],
                    sign: Sign.Morning,
                },
            ),
        role: Role.Staff,
    }),
    reportCommand('avond', {
        code: ScreenCode.Evening,
        open: (context, { page }) =>
            showReport(
                context,
                { report: ReportName.Evening },
                {
                    code: ScreenCode.Evening,
                    page,
                    rows: [EVENING_BUTTONS],
                    sign: Sign.Evening,
                },
            ),
        role: Role.Staff,
    }),
    reportCommand('analyse', {
        code: ScreenCode.Analysis,
        open: (context, { page, subject }) => {
            const kind =
                KINDS.find((one) => one === subject) ?? ClosedKind.Day;
            return showReport(
                context,
                { question: { kind }, report: ReportName.Owner },
                {
                    code: ScreenCode.Analysis,
                    page,
                    rows: [tabs(kind)],
                    sign: Sign.Stats,
                    subject: kind,
                },
            );
        },
        role: Role.Owner,
    }),
    reportCommand('reviews', {
        code: ScreenCode.Reviews,
        open: async (context, { page }) => {
            const url = inDashboard(
                DashboardPage.Reviews,
                await readShopDetails(),
            );
            const text = `${Sign.Link} Te controleren in het dashboard`;
            return showReport(
                context,
                { question: { period: null }, report: ReportName.Reviews },
                {
                    code: ScreenCode.Reviews,
                    page,
                    rows: [[{ text, url }]],
                    sign: Sign.Review,
                },
            );
        },
        role: Role.Staff,
    }),
    reportCommand('preorders', {
        code: ScreenCode.Preorders,
        open: async ({ shop: { scope } }, { page }) =>
            reportScreen(await readPreorders(scope), {
                back: toScreen(ScreenCode.PickupDay, ButtonText.Back),
                code: ScreenCode.Preorders,
                isProtected: true,
                page,
                sign: Sign.Preorder,
            }),
        role: Role.Staff,
    }),
];

export default parts;
