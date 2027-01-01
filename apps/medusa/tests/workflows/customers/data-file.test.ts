import { textsIn } from '@minomarkt/emails/texts/index';
import { directionOf, Locale, LOCALES } from '@minomarkt/shared/values/locale';
import { describe, expect, it } from 'vitest';

import {
    DataFileType,
    fileName,
    writeDataFile,
} from '~/workflows/customers/data-file';
import { exportWords, lines } from '~/workflows/customers/erase/source';

const FILE = {
    language: Locale.Dutch,
    madeAt: '2027-01-09T12:00:00.000Z',
    parts: [
        {
            records: [
                {
                    lines: [
                        { label: 'Notitie', value: '<script>"x"</script>' },
                        { label: 'Nieuwsbrief', value: false },
                    ],
                    title: "Bestelling '1001' & meer",
                },
            ],
            title: 'Bestellingen',
        },
    ],
};

describe('the data file', () => {
    it.each([
        ['2027-01-09T23:30:00.000Z', '2027-01-10'],
        ['2027-06-09T22:30:00.000Z', '2027-06-10'],
    ])('names the export by the Amsterdam day of %s', (madeAt, day) => {
        const file = { language: Locale.Persian, madeAt };
        expect(fileName(file, DataFileType.Json)).toBe(
            `اطلاعات-من-${day}.json`,
        );
    });

    it('shows what a person wrote as plain text', () => {
        const html = writeDataFile(FILE, DataFileType.Html);
        expect(html).not.toContain('<script');
        expect(html).toContain('&lt;script&gt;&quot;x&quot;&lt;/script&gt;');
        expect(html).toContain('Bestelling &#39;1001&#39; &amp; meer');
        expect(html).toContain('<dd dir="auto">Nee</dd>');
    });

    it('needs no other file', () => {
        const html = writeDataFile(FILE, DataFileType.Html);
        expect(html).not.toMatch(/\b(?:href|src)=/);
        expect(html).toContain("default-src 'none'");
    });

    it('has the same content for a machine', () => {
        expect(JSON.parse(writeDataFile(FILE, DataFileType.Json))).toEqual(
            FILE,
        );
    });

    it('says so when nothing was found', () => {
        expect(
            writeDataFile({ ...FILE, parts: [] }, DataFileType.Html),
        ).toContain('geen gegevens');
    });

    it.each(LOCALES)('is written in %s', (language) => {
        const { file } = textsIn(language).privacy;
        const html = writeDataFile({ ...FILE, language }, DataFileType.Html);
        expect(html).toContain(
            `<html dir="${directionOf(language)}" lang="${language}">`,
        );
        expect(html).toContain(`<h1>${file.title}</h1>`);
        expect(html).toContain(`<dd dir="auto">${file.no}</dd>`);
        expect(
            writeDataFile({ ...FILE, language, parts: [] }, DataFileType.Html),
        ).toContain(file.nothing);
    });
});

describe('the lines of the data file', () => {
    it.each(LOCALES)('keep every value and its order in %s', (locale) => {
        const { labels } = textsIn(locale).privacy.file;
        expect(
            lines(exportWords(locale), {
                firstName: 'Sam',
                lastName: null,
                newsletterConsent: false,
                usedOn: '',
            }),
        ).toEqual([
            { label: labels.firstName, value: 'Sam' },
            { label: labels.newsletterConsent, value: false },
        ]);
    });
});
