import type { ScreenCode } from '@minomarkt/emails/chat/buttons';
import { reportSections } from '@minomarkt/emails/chat/report';
import { REPORT_ROWS } from '@minomarkt/emails/chat/report-message';
import { ButtonText, Sign } from '@minomarkt/emails/chat/texts';
import type { ReportView } from '@minomarkt/shared/shapes/report';

import {
    type AskedView,
    readAskedReport,
} from '../../workflows/reports/asked-report.ts';
import { HOME_BUTTON } from '../answer.ts';
import type { ShopContext } from '../context.ts';
import { toScreen } from '../order-list.ts';
import type { Screen } from '../screen.ts';

export interface ReportLook {
    readonly code: ScreenCode;
    readonly page: number;
    readonly rows: NonNullable<Screen['rows']>;
    readonly sign: Sign;
    readonly subject?: string;
}

export function reportScreen(
    view: ReportView,
    { code, page: wanted, rows, sign, subject = '' }: ReportLook,
): Screen {
    const { page, sections, total } = reportSections(
        view,
        wanted,
        REPORT_ROWS,
    );
    return {
        back: [
            toScreen(
                code,
                `${Sign.Refresh} ${ButtonText.Refresh}`,
                subject,
                page,
            ),
            HOME_BUTTON,
        ],
        isPrivate: true,
        isProtected: false,
        pages: { code, page, subject, total },
        rows,
        sections,
        sign,
        title: view.title,
    };
}

export async function showReport(
    { shop: { scope } }: ShopContext,
    asked: AskedView,
    look: ReportLook,
): Promise<Screen> {
    const { view } = await readAskedReport(scope, asked, new Date());
    return reportScreen(view, look);
}
