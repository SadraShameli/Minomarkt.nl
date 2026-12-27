import type { MedusaContainer } from '@medusajs/framework/types';
import { textIn } from '@minomarkt/emails/lib/text-in';
import { type Texts, textsIn } from '@minomarkt/emails/texts/index';
import { momentText as writtenMoment } from '@minomarkt/shared/format';
import type { Locale } from '@minomarkt/shared/values/locale';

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

type FileTexts = Texts['privacy']['file'];

export interface ExportWords {
    readonly locale: Locale;
    readonly t: ReturnType<typeof textIn<'privacy'>>;
}

export function exportWords(locale: Locale): ExportWords {
    return { locale, t: textIn(locale, 'privacy') };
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
        words: ExportWords,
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

export function momentText(
    { locale }: ExportWords,
    moment: Date | string | null,
): string | null {
    return moment === null ? null : writtenMoment(moment, locale);
}

export function lines(
    { locale }: ExportWords,
    values: Readonly<
        Partial<Record<keyof FileTexts['labels'], ExportedValue | undefined>>
    >,
): ExportedLine[] {
    const labels: Readonly<Record<string, string>> =
        textsIn(locale).privacy.file.labels;
    return Object.entries(values).flatMap(([name, found]) => {
        const value = found ?? '';
        return value === '' ? [] : [{ label: labels[name] ?? name, value }];
    });
}

export function part(
    title: string,
    records: readonly ExportedRecord[],
): ExportedPart[] {
    return records.length === 0 ? [] : [{ records, title }];
}
