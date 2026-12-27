import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

import { beforeEach, describe, expect, it, vi } from 'vitest';

const CLOSED_PARTS = new Set([
    'auditLogs',
    'campaigns',
    'collections',
    'draftOrders',
    'events',
    'giftCards',
    'layout',
    'policies',
    'promotions',
    'propertyLabels',
    'refundReasons',
    'returnReasons',
    'roles',
    'translations',
    'views',
]);
const FORMAL = /\b(?:u|uw)\b/i;

type Texts = Readonly<Record<string, unknown>>;

function isTexts(value: unknown): value is Texts {
    return typeof value === 'object' && value !== null;
}

function formalIn(core: Texts, own: Texts, place = ''): string[] {
    return Object.entries(core).flatMap(([name, text]) => {
        const path = place + name;
        const ours = own[name];
        if (isTexts(text)) {
            return CLOSED_PARTS.has(path)
                ? []
                : formalIn(text, isTexts(ours) ? ours : {}, `${path}.`);
        }
        return FORMAL.test(String(ours ?? text)) ? [path] : [];
    });
}

async function loadTexts() {
    vi.resetModules();
    return (await import('~/admin/i18n/index')).default;
}

beforeEach(() => {
    localStorage.clear();
});

describe('the texts of the dashboard', () => {
    it('start in Dutch', async () => {
        await loadTexts();
        expect(localStorage.getItem('lng')).toBe('nl');
    });

    it('keep the language that a person chose', async () => {
        localStorage.setItem('lng', 'en');
        await loadTexts();
        expect(localStorage.getItem('lng')).toBe('en');
    });

    it("say je everywhere, also in Medusa's own pages", async () => {
        const folder = dirname(
            createRequire(__filename).resolve(
                '@medusajs/dashboard/package.json',
            ),
        );
        const dutch: Texts = JSON.parse(
            readFileSync(join(folder, 'src/i18n/translations/nl.json'), 'utf8'),
        );
        const { nl } = await loadTexts();
        expect(formalIn(dutch, nl.translation)).toEqual([]);
    });

    it('leave the words of Medusa alone in another language', async () => {
        const { en, nl } = await loadTexts();
        const { translation, ...parts } = nl;
        expect(en).toEqual(parts);
        expect(translation).toHaveProperty('login.mfa.description');
    });
});
