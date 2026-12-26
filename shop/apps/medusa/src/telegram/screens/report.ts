import type { ScreenCode } from '@minomarkt/emails/chat/buttons';
import { bold, type Section } from '@minomarkt/emails/chat/markup';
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
    readonly folded?: {
        readonly blocks: ReadonlySet<string>;
        readonly title: string;
    };
    readonly page: number;
    readonly rows: NonNullable<Screen['rows']>;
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
    { code, folded, page: wanted, rows, sign, subject = '' }: ReportLook,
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
