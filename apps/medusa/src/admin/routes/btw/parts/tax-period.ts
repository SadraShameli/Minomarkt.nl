import { CalendarUnit } from '~/workflows/reports/read/period';

export const TaxPeriod = {
    Day: CalendarUnit.Day,
    Month: CalendarUnit.Month,
    Quarter: CalendarUnit.Quarter,
    Own: 'own',
} as const;

export type TaxPeriod = (typeof TaxPeriod)[keyof typeof TaxPeriod];
