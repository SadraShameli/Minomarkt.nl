import { Look, mailInLook } from '@minomarkt/emails/lib/look';
import { describe, expect, it } from 'vitest';

import { smsLength } from '../../../../infra/local/mails/page.ts';

describe('smsLength', () => {
    it.each([
        ['a'.repeat(160), 160, 1, false],
        ['a'.repeat(161), 161, 2, false],
        ['a'.repeat(306), 306, 2, false],
        ['a'.repeat(307), 307, 3, false],
        ['€'.repeat(80), 160, 1, false],
        ['€'.repeat(81), 162, 2, false],
        ['ë'.repeat(70), 70, 1, true],
        ['ë'.repeat(71), 71, 2, true],
        ['😀', 2, 1, true],
    ])('counts %s', (text, characters, messages, isUnicode) => {
        expect(smsLength(text)).toEqual({ characters, messages, isUnicode });
    });
});

describe('mailInLook', () => {
    const html =
        '<html><head><style>@media (prefers-color-scheme: dark){p{margin:0}}</style></head><body></body></html>';

    it('switches the dark part on and off', () => {
        expect(mailInLook(html, Look.Dark)).toContain('@media (min-width:0)');
        expect(mailInLook(html, Look.Light)).toContain('@media (max-width:0)');
    });

    it('opens links in a new tab, also without a head', () => {
        expect(mailInLook(html, Look.Light)).toContain(
            '<head><base target="_blank">',
        );
        expect(mailInLook('<p>Dag</p>', Look.Light)).toContain(
            '<base target="_blank">',
        );
    });
});
