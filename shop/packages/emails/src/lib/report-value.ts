import { amountText } from '@minomarkt/shared/amounts';
import {
    type ReportValue,
    ReportValueKind,
} from '@minomarkt/shared/shapes/report';

import { shortDayText } from '../chat/texts.ts';

export type ReportCell = ReportValue | null;

const NOTHING = '–';

const numbers = new Intl.NumberFormat('nl-NL');

export function valueText(value: ReportCell): string {
    switch (value?.kind) {
        case ReportValueKind.Cents: {
            return amountText(value.value);
        }
        case ReportValueKind.Count: {
            return numbers.format(value.value);
        }
        case ReportValueKind.Percent: {
            return `${numbers.format(value.value)}%`;
        }
        case ReportValueKind.Day: {
            return shortDayText(value.value);
        }
        case ReportValueKind.Text: {
            return value.value;
        }
        case undefined: {
            return NOTHING;
        }
    }
}

export function isNumber(value: ReportCell): boolean {
    return (
        value?.kind === ReportValueKind.Cents ||
        value?.kind === ReportValueKind.Count ||
        value?.kind === ReportValueKind.Percent
    );
}
