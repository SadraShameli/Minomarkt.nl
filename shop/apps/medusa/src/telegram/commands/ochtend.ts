import { ScreenCode } from '@minomarkt/emails/chat/buttons';
import { MORNING_BUTTONS } from '@minomarkt/emails/chat/report-message';
import { Sign } from '@minomarkt/emails/chat/texts';
import { Role } from '@minomarkt/shared/values/people';

import { ReportName } from '../../workflows/reports/asked-report.ts';
import type { ShopContext } from '../context.ts';
import type { Pressed, TelegramPart } from '../part.ts';
import type { Screen } from '../screen.ts';
import { showReport } from '../screens/report.ts';

function show(
    context: ShopContext,
    { page }: Pick<Pressed, 'page'>,
): Promise<Screen> {
    return showReport(
        context,
        { report: ReportName.Morning },
        {
            code: ScreenCode.Morning,
            page,
            rows: [MORNING_BUTTONS],
            sign: Sign.Morning,
        },
    );
}

const part: TelegramPart = {
    command: {
        name: 'ochtend',
        open: (context) => show(context, { page: 1 }),
        screen: ScreenCode.Morning,
    },
    screens: [{ code: ScreenCode.Morning, open: show, role: Role.Staff }],
};

export default part;
