import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

import { assert, beforeEach, describe, expect, it, vi } from 'vitest';

import texts from '~/admin/i18n/index';

const CLOSED_PARTS = new Set([
    'apiKeyManagement',
    'auditLogs',
    'campaigns',
    'collections',
    'customerGroups',
    'customers.export',
    'customers.groups',
    'draftOrders',
    'events',
    'giftCards',
    'inventory.export',
    'layout',
    'locations',
    'orders.allocateItems',
    'orders.cancelWarning',
    'orders.claims',
    'orders.edits',
    'orders.exchanges',
    'orders.export',
    'orders.fulfillment',
    'orders.refund',
    'orders.returns',
    'policies',
    'priceLists.fields.customerAvailability',
    'priceLists.fields.type',
    'productOptions',
    'productTypes',
    'products.create',
    'products.export',
    'products.import',
    'promotions',
    'propertyLabels',
    'refundReasons',
    'regions',
    'returnReasons',
    'roles',
    'salesChannels',
    'shippingOptionTypes',
    'shippingProfile',
    'stockLocations',
    'store',
    'taxRegions',
    'taxes',
    'translations',
    'users',
    'views',
    'workflowExecutions',
]);
const FORMAL = /\b(?:u|uw)\b/i;

type Texts = Readonly<Record<string, unknown>>;

function isTexts(value: unknown): value is Texts {
    return typeof value === 'object' && value !== null;
}

function formalIn(core: Texts, own: Texts, place = ''): string[] {
    return Object.entries(core).flatMap(([name, text]) => {
        const address = place + name;
        if (CLOSED_PARTS.has(address)) {
            return [];
        }
        const ours = own[name];
        if (isTexts(text)) {
            return formalIn(text, isTexts(ours) ? ours : {}, `${address}.`);
        }
        return FORMAL.test(String(ours ?? text)) ? [address] : [];
    });
}

async function openDashboard(): Promise<void> {
    vi.resetModules();
    await import('~/admin/i18n/index');
}

beforeEach(() => {
    localStorage.clear();
});

describe('the texts of the dashboard', () => {
    it('start in Dutch', async () => {
        await openDashboard();
        expect(localStorage.getItem('lng')).toBe('nl');
    });

    it('keep the language that a person chose', async () => {
        localStorage.setItem('lng', 'en');
        await openDashboard();
        expect(localStorage.getItem('lng')).toBe('en');
    });

    it("say je everywhere, also in Medusa's own pages", () => {
        const folder = path.dirname(
            createRequire(__filename).resolve(
                '@medusajs/dashboard/package.json',
            ),
        );
        const dutch: unknown = JSON.parse(
            readFileSync(
                path.join(folder, 'src/i18n/translations/nl.json'),
                'utf8',
            ),
        );
        assert(isTexts(dutch));
        expect(formalIn(dutch, texts.nl.translation)).toEqual([]);
    });

    it('leave the words of Medusa alone in another language', () => {
        const { en, nl } = texts;
        const { translation, ...parts } = nl;
        expect(en).toEqual(parts);
        expect(translation).toHaveProperty('login.mfa.description');
    });
});
