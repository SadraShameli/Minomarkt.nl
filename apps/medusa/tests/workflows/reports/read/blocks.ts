import type {
    ReportBlock,
    ReportValue,
    ReportView,
} from '@minomarkt/shared/shapes/report';
import { ReportBlockKind } from '@minomarkt/shared/shapes/report';

type Plain = ReportValue['value'] | null;

type Blocks = Pick<ReportView, 'blocks'>;

export function blockOf(report: Blocks, title: string): ReportBlock {
    const block = report.blocks.find((found) => found.title === title);
    if (block === undefined) {
        throw new Error(`The report has no block "${title}".`);
    }
    return block;
}

export function titlesOf({ blocks }: ReportView): string[] {
    return blocks.map(({ title }) => title);
}

export function figuresOf(
    report: ReportView,
    title: string,
): Record<string, Plain> {
    const block = blockOf(report, title);
    if (block.kind !== ReportBlockKind.Figures) {
        throw new Error(`"${title}" holds no figures.`);
    }
    return Object.fromEntries(
        block.figures.map(({ label, value }) => [label, value?.value ?? null]),
    );
}

export function rowsOf(report: Blocks, title: string): Plain[][] {
    const block = blockOf(report, title);
    if (block.kind !== ReportBlockKind.Table) {
        throw new Error(`"${title}" is no table.`);
    }
    return block.rows.map((row) => row.map((cell) => cell?.value ?? null));
}

export function barsOf(report: ReportView, title: string): [string, Plain][] {
    const block = blockOf(report, title);
    if (block.kind !== ReportBlockKind.Bars) {
        throw new Error(`"${title}" holds no bars.`);
    }
    return block.bars.map(({ label, value }) => [label, value.value]);
}

export function textOf(report: ReportView, title: string): string {
    const block = blockOf(report, title);
    if (block.kind !== ReportBlockKind.Text) {
        throw new Error(`"${title}" is no text.`);
    }
    return block.text;
}

export const NAMES_WHAT_COUNTS = [
    /onbetaalde/i,
    /geannuleerde/i,
    /terugbetaling/i,
];
