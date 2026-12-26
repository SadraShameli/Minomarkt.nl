import { describe, expect, it } from 'vitest';

import {
    DataFileType,
    writeDataFile,
} from '../../../src/workflows/customers/data-file.ts';

const FILE = {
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
    it('shows what a person wrote as plain text', () => {
        const html = writeDataFile(FILE, DataFileType.Html);
        expect(html).not.toContain('<script');
        expect(html).toContain('&lt;script&gt;&quot;x&quot;&lt;/script&gt;');
        expect(html).toContain('Bestelling &#39;1001&#39; &amp; meer');
        expect(html).toContain('<dd>Nee</dd>');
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
});
