import { readFile } from 'node:fs/promises';

import { PaperLayout } from '@minomarkt/shared/values/order';

export const STYLESHEETS = {
    [PaperLayout.A4]: 'receipt-a4.css',
    [PaperLayout.Thermal]: 'receipt-thermal.css',
} as const satisfies Readonly<Record<PaperLayout, string>>;

export const REPORT_STYLESHEET = 'report.css';

export const LETTERS_STYLESHEET = 'letters.css';

export const COMPILED = new URL('../../dist/', import.meta.url);

export function readStylesheet(paper: PaperLayout): Promise<string> {
    return readFile(new URL(STYLESHEETS[paper], COMPILED), 'utf8');
}

export function readLetters(): Promise<string> {
    return readFile(new URL(LETTERS_STYLESHEET, COMPILED), 'utf8');
}

export function readReportStylesheet(): Promise<string> {
    return readFile(new URL(REPORT_STYLESHEET, COMPILED), 'utf8');
}
