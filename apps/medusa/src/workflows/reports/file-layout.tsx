import {
    isNumber,
    type ReportCell,
    valueText,
} from '@minomarkt/emails/lib/report-value';
import { momentText } from '@minomarkt/print/receipt/texts';
import {
    type ReportBlock,
    ReportBlockKind,
    type ReportView,
} from '@minomarkt/shared/shapes/report';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const BAR_WIDTH = 100;
const CELL =
    'border-b border-dark-50 px-[2mm] py-[1.5mm] align-top wrap-break-word';
const HEADING = `${CELL} text-left text-[9pt] font-semibold text-dark-450`;
const NUMBER = 'text-right whitespace-nowrap tabular-nums';

export interface FileFrame {
    readonly brand: string;
    readonly madeBy: string;
    readonly warning: string | null;
}

type Block<Kind extends ReportBlockKind> = Extract<ReportBlock, { kind: Kind }>;

function Cell({ value }: { readonly value: ReportCell }) {
    return (
        <td className={isNumber(value) ? `${CELL} ${NUMBER}` : CELL}>
            {valueText(value)}
        </td>
    );
}

function Rows({
    columns,
    rows,
}: {
    readonly columns: readonly string[];
    readonly rows: readonly (readonly ReportCell[])[];
}) {
    return (
        <table className="w-full border-collapse">
            <thead className="table-header-group">
                <tr>
                    {columns.map((column, place) => (
                        <th
                            className={
                                rows.some((row) => isNumber(row[place] ?? null))
                                    ? `${HEADING} ${NUMBER}`
                                    : HEADING
                            }
                            key={place}
                        >
                            {column}
                        </th>
                    ))}
                </tr>
            </thead>
            <tbody>
                {rows.map((row, line) => (
                    <tr className="break-inside-avoid" key={line}>
                        {row.map((value, place) => (
                            <Cell key={place} value={value} />
                        ))}
                    </tr>
                ))}
            </tbody>
        </table>
    );
}

function Figures({
    figures,
}: Pick<Block<typeof ReportBlockKind.Figures>, 'figures'>) {
    return (
        <table className="w-full border-collapse">
            <tbody>
                {figures.map(({ earlier, label, value }, line) => (
                    <tr className="break-inside-avoid" key={line}>
                        <td className={CELL}>
                            {label}
                            {earlier.map((before, place) => (
                                <div
                                    className="text-[9pt] text-dark-450"
                                    key={place}
                                >
                                    {`${before.label}: ${valueText(before.value)}`}
                                </div>
                            ))}
                        </td>
                        <td className={`${CELL} ${NUMBER} font-semibold`}>
                            {valueText(value)}
                        </td>
                    </tr>
                ))}
            </tbody>
        </table>
    );
}

function Bars({ bars }: Pick<Block<typeof ReportBlockKind.Bars>, 'bars'>) {
    const amounts = bars.map(({ value: { value } }) =>
        typeof value === 'number' ? Math.max(0, value) : 0,
    );
    const most = amounts.reduce((high, amount) => Math.max(high, amount), 0);
    return (
        <table className="w-full border-collapse">
            <tbody>
                {bars.map(({ label, value }, line) => (
                    <tr className="break-inside-avoid" key={line}>
                        <td className={`${CELL} w-[50mm]`}>{label}</td>
                        <td className={CELL}>
                            <svg
                                aria-hidden="true"
                                className="block h-[3mm] w-full fill-primary-600"
                                preserveAspectRatio="none"
                                viewBox={`0 0 ${BAR_WIDTH} 1`}
                            >
                                <rect
                                    height="1"
                                    width={
                                        most === 0
                                            ? 0
                                            : ((amounts[line] ?? 0) / most) *
                                              BAR_WIDTH
                                    }
                                />
                            </svg>
                        </td>
                        <td className={`${CELL} ${NUMBER} w-[30mm]`}>
                            {valueText(value)}
                        </td>
                    </tr>
                ))}
            </tbody>
        </table>
    );
}

function contentOf(block: ReportBlock): ReactNode {
    switch (block.kind) {
        case ReportBlockKind.Figures: {
            return <Figures figures={block.figures} />;
        }
        case ReportBlockKind.Table: {
            return <Rows columns={block.columns} rows={block.rows} />;
        }
        case ReportBlockKind.Bars: {
            return <Bars bars={block.bars} />;
        }
        case ReportBlockKind.Text: {
            return <p>{block.text}</p>;
        }
    }
}

function ReportSheet({
    brand,
    madeBy,
    view,
    warning,
}: FileFrame & { readonly view: ReportView }) {
    return (
        <>
            <header className="mb-[6mm] border-b-2 border-black pb-[4mm]">
                <p className="text-[9pt] text-dark-450">{brand}</p>
                <h1 className="text-[18pt]/[1.2] font-bold">{view.title}</h1>
                <p className="mt-[2mm] font-semibold">{view.dateName}</p>
                <p className="text-[9pt] text-dark-450">{view.contents}</p>
                <p className="text-[9pt] text-dark-450">
                    {`Gemaakt op ${momentText(view.madeAt)} door ${madeBy}`}
                </p>
                {warning === null ? null : (
                    <p className="mt-[3mm] border-2 border-primary-700 p-[3mm] font-semibold text-primary-700">
                        {warning}
                    </p>
                )}
            </header>
            {view.blocks.map((block, place) => (
                <section className="mb-[7mm]" key={place}>
                    <h2 className="mb-[2mm] break-after-avoid text-[13pt] font-bold">
                        {block.title}
                    </h2>
                    {contentOf(block)}
                </section>
            ))}
        </>
    );
}

export function reportPage(view: ReportView, frame: FileFrame): string {
    const page = renderToStaticMarkup(
        <html lang="nl">
            <head>
                <meta charSet="utf-8" />
                <title>{view.title}</title>
            </head>
            <body className="font-sheet m-0 bg-white p-[14mm] text-[10pt]/[1.4] text-black print:p-0">
                <ReportSheet view={view} {...frame} />
            </body>
        </html>,
    );
    return `<!DOCTYPE html>${page}`;
}
