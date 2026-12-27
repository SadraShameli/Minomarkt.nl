import { messages } from '@minomarkt/emails/messages/index';
import { type RenderedMail, renderMail } from '@minomarkt/emails/render';
import { samples } from '@minomarkt/emails/samples/index';
import { MessageChannel } from '@minomarkt/shared/values/message-kinds';
import { type ColorName, COLORS } from '@minomarkt/theme/colors';
import { describe, expect, it } from 'vitest';

import { shop } from '../shop.ts';

const LEAST_CONTRAST = 4.5;
const GMAIL_CUTS_AT = 100_000;

const mails = messages.flatMap((message) =>
    message.channel === MessageChannel.Email
        ? (samples[message.kind] ?? []).map(({ name, values }) => ({
              kind: message.kind,
              message,
              name,
              values,
          }))
        : [],
);

const LETTERS_ON_GROUND: readonly (readonly [ColorName, ColorName])[] = [
    ['primary-950', 'white'],
    ['primary-900', 'white'],
    ['primary-700', 'white'],
    ['white', 'primary-950'],
    ['primary-950', 'primary-100'],
    ['primary-900', 'primary-100'],
    ['primary-950', 'primary-200'],
    ['primary-900', 'primary-200'],
    ['white', 'primary-700'],
    ['primary-50', 'primary-950'],
    ['primary-300', 'primary-950'],
    ['primary-50', 'primary-900'],
    ['primary-300', 'primary-900'],
    ['primary-950', 'primary-50'],
];

function channelsOf(color: ColorName): readonly number[] {
    return [1, 3, 5].map((start) =>
        Number.parseInt(COLORS[color].slice(start, start + 2), 16),
    );
}

function luminance(color: ColorName): number {
    const [red = 0, green = 0, blue = 0] = channelsOf(color).map((channel) => {
        const share = channel / 255;
        return share <= 0.04045
            ? share / 12.92
            : ((share + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrast(one: ColorName, other: ColorName): number {
    const values = [luminance(one), luminance(other)];
    return (Math.max(...values) + 0.05) / (Math.min(...values) + 0.05);
}

function valuesOf(html: string, attribute: string): string[] {
    return [...html.matchAll(new RegExp(` ${attribute}="([^"]*)"`, 'g'))].map(
        ([, value = '']) => value.replaceAll('&amp;', '&'),
    );
}

const themeColors = new Set(
    Object.keys(COLORS).map(
        (name) => `rgb(${channelsOf(name as ColorName).join(',')})`,
    ),
);

function checkClasses({ html }: RenderedMail): void {
    const [head = '', body = ''] = html.split('</head>', 2);
    const left = valuesOf(body, 'class').flatMap((names) => names.split(' '));
    for (const name of left) {
        expect(head).toContain(`.${name}{`);
    }
    expect(html).not.toContain('var(--');
}

function checkColors({ html }: RenderedMail): void {
    const styles = [
        ...valuesOf(html, 'style'),
        ...[...html.matchAll(/<style>(.*?)<\/style>/gs)].map(
            ([, style = '']) => style,
        ),
    ].join(';');
    expect(styles).not.toMatch(/:\s*(?:#|red\b|oklch)/i);
    for (const color of styles.match(/rgba?\([^)]*\)/g) ?? []) {
        expect(themeColors).toContain(color);
    }
}

function checkPhotos({ html }: RenderedMail): void {
    for (const photo of html.match(/<img[^>]*>/g) ?? []) {
        expect(photo).toMatch(/ alt="/);
        expect(photo).toMatch(/ width="\d+"/);
    }
}

function checkPlainText({ html, text }: RenderedMail): void {
    for (const address of valuesOf(html, 'href')) {
        expect(text).toContain(address.replace(/^(?:mailto|tel):/, ''));
    }
}

describe('every finished mail', () => {
    it.each(mails)('$kind, $name', async ({ message, values }) => {
        const mail = await renderMail(message, values, shop);
        checkClasses(mail);
        checkColors(mail);
        checkPhotos(mail);
        checkPlainText(mail);
        expect(mail.html).toContain(' lang="nl"');
        expect(mail.html.length).toBeLessThan(GMAIL_CUTS_AT);
    });
});

describe('letters', () => {
    it.each(LETTERS_ON_GROUND)('%s can be read on %s', (letters, ground) => {
        expect(contrast(letters, ground)).toBeGreaterThanOrEqual(
            LEAST_CONTRAST,
        );
    });
});
