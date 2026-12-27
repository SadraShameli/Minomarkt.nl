import { type Field, ValidationError } from 'payload';
import { describe, expect, it, vi } from 'vitest';

import {
    cleanAddress,
    cleanName,
    findRefusal,
    nameAddress,
    pageAddress,
} from '~/content/fields/address';

type TextHooks = NonNullable<Extract<Field, { type: 'text' }>['hooks']>;
type Step = 'beforeChange' | 'beforeDuplicate' | 'beforeValidate';

const TAKEN: Readonly<Record<string, { id: number; title: string }>> = {
    catering: { id: 1, title: 'Catering' },
    'catering-kopie': { id: 2, title: 'Catering' },
    'home-kopie': { id: 3, title: 'Home' },
};

function run(
    hooks: TextHooks | undefined,
    step: Step,
    value: unknown,
    more: object = {},
): Promise<unknown> {
    const [hook] = hooks?.[step] ?? [];
    if (hook === undefined) {
        throw new Error(`There is no hook ${step}.`);
    }
    const find = vi.fn(
        ({
            where,
        }: {
            where: {
                address: { equals: string };
                id?: { not_equals: number };
            };
        }) => {
            const owner = TAKEN[where.address.equals];
            const isOther =
                owner !== undefined && owner.id !== where.id?.not_equals;
            return Promise.resolve({ docs: isOther ? [owner] : [] });
        },
    );
    const args = {
        collection: { admin: { useAsTitle: 'title' }, slug: 'pages' },
        data: {},
        path: ['address'],
        req: { payload: { find }, t: (key: string) => key },
        siblingData: {},
        value,
        ...more,
    } as unknown as Parameters<typeof hook>[0];
    return Promise.try((): unknown => hook(args));
}

describe('cleanAddress', () => {
    it.each([
        ['Over ons', 'over-ons'],
        ['/Over-Ons/', 'over-ons'],
        ['Crème & Brûlée', 'creme-brulee'],
        ['  Straße  naar huis ', 'strasse-naar-huis'],
        ['over-ons/het team', 'over-ons/het-team'],
        ['a//b', 'a/b'],
        ['menu.html', 'menu-html'],
        ['../admin', 'admin'],
        ['/', '/'],
        ['', ''],
        ['???', ''],
    ])('makes %o into %o', (typed, address) => {
        expect(cleanAddress(typed)).toBe(address);
    });

    it('leaves no slash in an address that comes from a name', () => {
        expect(cleanName('Kip/kalf')).toBe('kip-kalf');
    });
});

describe('findRefusal', () => {
    it.each([
        'cart',
        'account',
        'product',
        'product/pizza',
        'afrekenen',
        'pakketten',
        'product-category',
        'zoeken',
        'admin',
        'api',
        'internal',
        'mail',
        'voorbeeld',
    ])('refuses %s for a page', (address) => {
        expect(findRefusal(address, [])).toContain('De webshop gebruikt');
    });

    it.each([
        ['cart', 'cart'],
        ['afrekenen', 'checkout'],
        ['account', 'account-dashboard'],
    ])('leaves %s to the page with the block %s', (address, blockType) => {
        expect(findRefusal(address, [{ blockType }])).toBeNull();
        expect(findRefusal(`${address}/x`, [{ blockType }])).not.toBeNull();
        expect(findRefusal(address, [{ blockType: 'counter' }])).not.toBeNull();
    });

    it('asks the home page for its block', () => {
        expect(findRefusal('/', [{ blockType: 'home' }])).toBeNull();
        expect(findRefusal('/', [{ blockType: 'counter' }])).toContain(
            'heeft het blok "Homepage" nodig',
        );
    });

    it('keeps the addresses below the articles for articles', () => {
        expect(findRefusal('kennisbank', [])).toBeNull();
        expect(findRefusal('kennisbank/kebab', [])).toContain('artikelen');
    });

    it.each(['over-ons', 'producten', 'cartoon', 'over-ons/cart'])(
        'allows %s',
        (address) => {
            expect(findRefusal(address, undefined)).toBeNull();
        },
    );
});

describe('the field of a page', () => {
    const { hooks } = pageAddress();

    it('takes the title when nothing is typed', async () => {
        const siblingData = { title: 'Eten voor een groep' };
        await expect(
            run(hooks, 'beforeValidate', '', { siblingData }),
        ).resolves.toBe('eten-voor-een-groep');
        await expect(run(hooks, 'beforeValidate', '')).resolves.toBeNull();
    });

    it('names the page that has the address', async () => {
        const refusal = await run(hooks, 'beforeChange', 'catering').catch(
            (error: unknown) => error,
        );
        expect(refusal).toBeInstanceOf(ValidationError);
        expect(refusal).toMatchObject({
            data: {
                errors: [
                    {
                        message:
                            '"Catering" heeft dit adres al. Kies een ander adres.',
                        path: 'address',
                    },
                ],
            },
        });
    });

    it('lets a page keep its own address', async () => {
        await expect(
            run(hooks, 'beforeChange', 'catering', { originalDoc: { id: 1 } }),
        ).resolves.toBe('catering');
    });

    it('refuses an address of the shop', async () => {
        await expect(run(hooks, 'beforeChange', 'cart')).rejects.toThrow(
            ValidationError,
        );
    });

    it.each([
        ['contact', 'contact-kopie'],
        ['catering', 'catering-kopie-2'],
        ['/', 'home-kopie-2'],
    ])('gives a copy of %s the address %s', async (address, copy) => {
        await expect(run(hooks, 'beforeDuplicate', address)).resolves.toBe(
            copy,
        );
    });
});

describe('the field of an article', () => {
    it('may use a word that the shop uses for pages', async () => {
        const collection = {
            admin: { useAsTitle: 'title' },
            slug: 'articles',
        };
        await expect(
            run(nameAddress('title').hooks, 'beforeChange', 'cart', {
                collection,
            }),
        ).resolves.toBe('cart');
    });
});
