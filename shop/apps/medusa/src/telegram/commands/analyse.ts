import { ScreenCode } from '@minomarkt/emails/chat/buttons';
import { Sign } from '@minomarkt/emails/chat/texts';
import { Role } from '@minomarkt/shared/values/people';

import { ReportName } from '../../workflows/reports/asked-report.ts';
import { ClosedKind } from '../../workflows/reports/read/period.ts';
import type { ShopContext } from '../context.ts';
import { toScreen } from '../order-list.ts';
import type { Pressed, TelegramPart } from '../part.ts';
import type { Screen, ScreenButton } from '../screen.ts';
import { showReport } from '../screens/report.ts';

const TAB_TEXTS = {
    [ClosedKind.Day]: 'Dag',
    [ClosedKind.Week]: 'Week',
    [ClosedKind.Month]: 'Maand',
} as const satisfies Readonly<Record<ClosedKind, string>>;

const KINDS = Object.values(ClosedKind);

function show(
    context: ShopContext,
    { page, subject }: Pressed,
): Promise<Screen> {
    const kind = KINDS.find((one) => one === subject) ?? ClosedKind.Day;
    return showReport(
        context,
        { question: { kind }, report: ReportName.Owner },
        {
            code: ScreenCode.Analysis,
            page,
            rows: [
                KINDS.map((one): ScreenButton => ({
                    ...toScreen(ScreenCode.Analysis, TAB_TEXTS[one], one),
                    ...(one === kind && { style: 'primary' }),
                })),
            ],
            sign: Sign.Stats,
            subject: kind,
        },
    );
}

const part: TelegramPart = {
    command: {
        name: 'analyse',
        open: (context) => show(context, { page: 1, subject: '' }),
        screen: ScreenCode.Analysis,
    },
    screens: [{ code: ScreenCode.Analysis, open: show, role: Role.Owner }],
};

export default part;
