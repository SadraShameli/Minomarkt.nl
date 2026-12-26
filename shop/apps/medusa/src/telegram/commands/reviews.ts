import { ScreenCode } from '@minomarkt/emails/chat/buttons';
import { Sign } from '@minomarkt/emails/chat/texts';
import { DashboardPage, inDashboard } from '@minomarkt/emails/lib/addresses';
import { Role } from '@minomarkt/shared/values/people';

import { readShopDetails } from '../../workflows/messages/shop-details.ts';
import { ReportName } from '../../workflows/reports/asked-report.ts';
import type { ShopContext } from '../context.ts';
import type { Pressed, TelegramPart } from '../part.ts';
import type { Screen } from '../screen.ts';
import { showReport } from '../screens/report.ts';

async function show(
    context: ShopContext,
    { page }: Pick<Pressed, 'page'>,
): Promise<Screen> {
    return showReport(
        context,
        { question: { period: null }, report: ReportName.Reviews },
        {
            code: ScreenCode.Reviews,
            page,
            rows: [
                [
                    {
                        text: `${Sign.Link} Te controleren in het dashboard`,
                        url: inDashboard(
                            DashboardPage.Reviews,
                            await readShopDetails(),
                        ),
                    },
                ],
            ],
            sign: Sign.Review,
        },
    );
}

const part: TelegramPart = {
    command: {
        name: 'reviews',
        open: (context) => show(context, { page: 1 }),
        screen: ScreenCode.Reviews,
    },
    screens: [{ code: ScreenCode.Reviews, open: show, role: Role.Staff }],
};

export default part;
