import type { ScreenCode } from '@minomarkt/emails/chat/buttons';
import { bold, type Section } from '@minomarkt/emails/chat/markup';
import { reportSections } from '@minomarkt/emails/chat/report';
import { REPORT_ROWS } from '@minomarkt/emails/chat/report-message';
import type { Sign } from '@minomarkt/emails/chat/texts';
import type { ReportView } from '@minomarkt/shared/shapes/report';

import { HOME_BUTTON } from '~/telegram/answer';
import type { ShopContext } from '~/telegram/context';
import { refreshButton } from '~/telegram/order-list';
import type { Screen, ScreenButton } from '~/telegram/screen';
import {
    type AskedView,
    readAskedReport,
} from '~/workflows/reports/asked-report';

export interface ReportLook {
    readonly back?: ScreenButton;
    readonly code: ScreenCode;
    readonly folded?: {
        readonly blocks: ReadonlySet<string>;
        readonly title: string;
    };
    readonly isProtected?: boolean;
    readonly page: number;
    readonly rows?: Screen['rows'];
    readonly sign: Sign;
    readonly subject?: string;
}

function foldSome(
    sections: readonly Section[],
    folded: ReportLook['folded'],
): readonly Section[] {
    const isFolded = ({ heading }: Section) =>
        heading !== undefined && folded?.blocks.has(heading) === true;
    const details = sections.filter(isFolded);
    if (folded === undefined || details.length === 0) {
        return sections;
    }
    const others = sections.filter((section) => !isFolded(section));
    return [
        ...others.slice(0, -1),
        {
            foldsOut: true,
            heading: folded.title,
            lines: details.flatMap(({ heading = '', lines }) => [
                [bold(heading)],
                ...lines,
            ]),
        },
        ...others.slice(-1),
    ];
}

export function reportScreen(
    view: ReportView,
    {
        back,
        code,
        folded,
        isProtected = false,
        page: wanted,
        rows,
        sign,
        subject = '',
    }: ReportLook,
): Screen {
    const { page, sections, total } = reportSections(view, wanted, REPORT_ROWS);
    const refresh = refreshButton(code, subject, page);
    return {
        back: back ? [back, refresh] : [refresh, HOME_BUTTON],
        isPrivate: true,
        isProtected,
        pages: { code, page, subject, total },
        rows,
        sections: foldSome(sections, folded),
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
