import { textIn } from '@minomarkt/emails/lib/text-in';
import { dayOf } from '@minomarkt/shared/dates';
import { dateText } from '@minomarkt/shared/format';
import { StoredLocale } from '@minomarkt/shared/shapes/locale';
import { directionOf, type Locale } from '@minomarkt/shared/values/locale';
import { z } from 'zod';

const ENTITIES: Readonly<Record<string, string>> = {
    '"': '&quot;',
    '&': '&amp;',
    "'": '&#39;',
    '<': '&lt;',
    '>': '&gt;',
};

const STYLE = `
body { font-family: sans-serif; line-height: 1.5; margin: 0 auto; max-width: 48rem; padding: 1.5rem; }
h1 { font-size: 1.75rem; }
h2 { border-bottom: 1px solid; font-size: 1.25rem; margin-top: 2.5rem; padding-bottom: .25rem; }
h3 { font-size: 1rem; margin-bottom: .25rem; }
dl { display: grid; gap: .25rem 1rem; grid-template-columns: minmax(8rem, 1fr) 2fr; margin: 0; }
dt { font-weight: bold; }
dd { margin: 0; overflow-wrap: anywhere; white-space: pre-wrap; }
`;

export const DataFileType = {
    Html: 'html',
    Json: 'json',
} as const;

export type DataFileType = (typeof DataFileType)[keyof typeof DataFileType];

export const CONTENT_TYPES = {
    [DataFileType.Html]: 'text/html; charset=utf-8',
    [DataFileType.Json]: 'application/json; charset=utf-8',
} as const satisfies Readonly<Record<DataFileType, string>>;

export const DataFile = z.object({
    language: StoredLocale,
    madeAt: z.iso.datetime(),
    parts: z.array(
        z.object({
            records: z.array(
                z.object({
                    lines: z.array(
                        z.object({
                            label: z.string(),
                            value: z.union([
                                z.boolean(),
                                z.number(),
                                z.string(),
                                z.null(),
                            ]),
                        }),
                    ),
                    title: z.string(),
                }),
            ),
            title: z.string(),
        }),
    ),
});

export type DataFile = z.infer<typeof DataFile>;

type DataPart = DataFile['parts'][number];
type DataLine = DataPart['records'][number]['lines'][number];

function escape(text: string): string {
    return text.replaceAll(/["&'<>]/g, (sign) => ENTITIES[sign] ?? '');
}

function valueText({ value }: DataLine, locale: Locale): string {
    if (typeof value === 'boolean') {
        return textIn(locale, 'privacy')(value ? 'file.yes' : 'file.no');
    }
    return String(value ?? '');
}

function writePart({ records, title }: DataPart, locale: Locale): string {
    const written = records.map(
        (record) =>
            `<h3>${escape(record.title)}</h3><dl>${record.lines
                .map(
                    (line) =>
                        `<dt>${escape(line.label)}</dt><dd dir="auto">${escape(valueText(line, locale))}</dd>`,
                )
                .join('')}</dl>`,
    );
    return `<section><h2>${escape(title)}</h2>${written.join('')}</section>`;
}

export function fileName(
    { language, madeAt }: Pick<DataFile, 'language' | 'madeAt'>,
    type: DataFileType,
): string {
    const name = textIn(
        language,
        'privacy',
    )('file.title')
        .toLocaleLowerCase(language)
        .replaceAll(' ', '-');
    return `${name}-${dayOf(new Date(madeAt))}.${type}`;
}

export function writeDataFile(
    { language, madeAt, parts }: DataFile,
    type: DataFileType,
): string {
    if (type === DataFileType.Json) {
        return JSON.stringify({ language, madeAt, parts }, null, 2);
    }
    const t = textIn(language, 'privacy');
    const title = escape(t('file.title'));
    const made = t('file.made', { date: dateText(madeAt, language) });
    const content =
        parts.length === 0
            ? `<p>${escape(t('file.nothing'))}</p>`
            : parts.map((part) => writePart(part, language)).join('');
    return [
        `<!doctype html><html dir="${directionOf(language)}" lang="${language}">`,
        '<head><meta charset="utf-8">',
        '<meta name="viewport" content="width=device-width, initial-scale=1">',
        '<meta name="robots" content="noindex">',
        '<meta http-equiv="Content-Security-Policy" ',
        "content=\"default-src 'none'; style-src 'unsafe-inline'\">",
        `<title>${title}</title><style>${STYLE}</style></head><body>`,
        `<h1>${title}</h1><p>${escape(made)}</p>`,
        `${content}</body></html>`,
    ].join('');
}
