import type { MedusaContainer } from '@medusajs/framework/types';
import { momentText as dutchMoment } from '@minomarkt/emails/lib/dutch';

export const ERASED_FIRST_NAME = 'Verwijderde';
export const ERASED_LAST_NAME = 'klant';

export interface PersonData {
    readonly customerIds: readonly string[];
    readonly emails: readonly string[];
    readonly orderIds: readonly string[];
    readonly ownEmails: readonly string[];
    readonly ownPhones: readonly string[];
    readonly phones: readonly string[];
}

export type ExportedValue = boolean | number | string | null;

export interface ExportedLine {
    readonly label: string;
    readonly value: ExportedValue;
}

export interface ExportedRecord {
    readonly lines: readonly ExportedLine[];
    readonly title: string;
}

export interface ExportedPart {
    readonly records: readonly ExportedRecord[];
    readonly title: string;
}

export interface ErasedPart {
    readonly erased: number;
    readonly isDone: boolean;
}

export const PersonSourceName = {
    Account: 'account',
    Brevo: 'brevo',
    Carts: 'carts',
    Coupons: 'coupons',
    Documents: 'documents',
    LooseAddresses: 'loose_addresses',
    Measuring: 'measuring',
    Messages: 'messages',
    OrderExtras: 'order_extras',
    Orders: 'orders',
    People: 'people',
    Points: 'points',
    Requests: 'requests',
    Reviews: 'reviews',
    Telegram: 'telegram',
    Traces: 'traces',
} as const;

export type PersonSourceName =
    (typeof PersonSourceName)[keyof typeof PersonSourceName];

export interface PersonSource {
    readonly erase: (
        scope: MedusaContainer,
        person: PersonData,
    ) => Promise<ErasedPart>;
    readonly export: (
        scope: MedusaContainer,
        person: PersonData,
    ) => Promise<readonly ExportedPart[]>;
    readonly name: PersonSourceName;
    readonly tables: readonly string[];
}

export function done(erased: number): ErasedPart {
    return { erased, isDone: true };
}

export function nothingToExport(): Promise<readonly ExportedPart[]> {
    return Promise.resolve([]);
}

export function momentText(moment: Date | string | null): string | null {
    return moment === null ? null : dutchMoment(new Date(moment).toISOString());
}

export function lines(
    values: Readonly<Record<string, ExportedValue | undefined>>,
): ExportedLine[] {
    return Object.entries(values).flatMap(([label, value]) =>
        value === undefined || value === null || value === ''
            ? []
            : [{ label, value }],
    );
}

export function part(
    title: string,
    records: readonly ExportedRecord[],
): ExportedPart[] {
    return records.length === 0 ? [] : [{ records, title }];
}
