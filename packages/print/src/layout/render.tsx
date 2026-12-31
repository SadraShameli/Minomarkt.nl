import { dayOf } from '@minomarkt/shared/dates';
import { momentText } from '@minomarkt/shared/format';
import type { Receipt } from '@minomarkt/shared/shapes/receipt';
import {
    DEFAULT_LOCALE,
    directionOf,
    type Locale,
} from '@minomarkt/shared/values/locale';
import { PaperLayout } from '@minomarkt/shared/values/order';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { documentName } from '../receipt/texts.ts';
import { receiptTextsIn } from '../texts/index.ts';
import { A4_BODY, A4Receipt, A4Test } from './a4.tsx';
import { THERMAL_BODY, ThermalReceipt, ThermalTest } from './thermal.tsx';

const HEAD_END = '</head>';

const PRINT_SCRIPT = `
addEventListener('load', async () => {
    await document.fonts.ready;
    if (document.body.dataset.paper === '${PaperLayout.Thermal}') {
        const page = [...document.querySelector('style').sheet.cssRules].find(
            (rule) => rule instanceof CSSPageRule,
        );
        const { height, width } = document.body.getBoundingClientRect();
        page.style.setProperty(
            'size',
            width + 'px ' + (Math.ceil(height) + 1) + 'px',
        );
    }
    print();
});
`;

const FILE_ENDS = {
    [PaperLayout.A4]: 'a4',
    [PaperLayout.Thermal]: '80mm',
} as const satisfies Readonly<Record<PaperLayout, string>>;

const BODIES = {
    [PaperLayout.A4]: A4_BODY,
    [PaperLayout.Thermal]: THERMAL_BODY,
} as const satisfies Readonly<Record<PaperLayout, string>>;

export interface TestReceipt {
    readonly brand: string;
    readonly madeOn: Date;
}

export function receiptFileName(
    { kind, orderedAt, orderNumber }: Receipt,
    paper: PaperLayout,
    locale: Locale = DEFAULT_LOCALE,
): string {
    const title = documentName(kind, locale).replace(/ \([^)]+\)$/, '');
    return [
        'minomarkt',
        title.toLocaleLowerCase(locale).replaceAll(' ', '-'),
        dayOf(new Date(orderedAt)),
        receiptTextsIn(locale).order.toLocaleLowerCase(locale),
        orderNumber,
        FILE_ENDS[paper],
    ].join('-');
}

export function testFileName(
    { madeOn }: TestReceipt,
    paper: PaperLayout,
): string {
    return `minomarkt-testbon-${dayOf(madeOn)}-${FILE_ENDS[paper]}`;
}

export function toPage(
    title: string,
    className: string,
    content: ReactNode,
    paper?: PaperLayout,
    locale: Locale = DEFAULT_LOCALE,
): string {
    const page = renderToStaticMarkup(
        <html dir={directionOf(locale)} lang={locale}>
            <head>
                <meta charSet="utf-8" />
                <meta
                    content="width=device-width, initial-scale=1"
                    name="viewport"
                />
                <title>{title}</title>
            </head>
            <body className={className} data-paper={paper}>
                {content}
            </body>
        </html>,
    );
    return `<!DOCTYPE html>${page}`;
}

export function receiptPage(
    receipt: Receipt,
    paper: PaperLayout,
    wanted: Locale = DEFAULT_LOCALE,
): string {
    const locale = paper === PaperLayout.Thermal ? DEFAULT_LOCALE : wanted;
    return toPage(
        receiptFileName(receipt, paper, locale),
        BODIES[paper],
        paper === PaperLayout.Thermal ? (
            <ThermalReceipt receipt={receipt} />
        ) : (
            <A4Receipt locale={locale} receipt={receipt} />
        ),
        paper,
        locale,
    );
}

export function testPage(test: TestReceipt, paper: PaperLayout): string {
    const content = {
        brand: test.brand,
        createdLabel: momentText(test.madeOn.toISOString()),
    };
    return toPage(
        testFileName(test, paper),
        BODIES[paper],
        paper === PaperLayout.Thermal ? (
            <ThermalTest {...content} />
        ) : (
            <A4Test {...content} />
        ),
        paper,
    );
}

export function withStylesheet(page: string, css: string): string {
    return page.replace(HEAD_END, () => `<style>${css}</style>${HEAD_END}`);
}

export function withPrintWindow(page: string): string {
    return page.replace(
        HEAD_END,
        () => `<script>${PRINT_SCRIPT}</script>${HEAD_END}`,
    );
}
