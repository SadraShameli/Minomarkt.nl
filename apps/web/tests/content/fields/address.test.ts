import { type Field, ValidationError } from 'payload';
import { describe, expect, it, vi } from 'vitest';

import {
    articleAddress,
    cleanAddress,
    cleanName,
    findRefusal,
    pageAddress,
} from '~/content/fields/address';

type TextHooks = NonNullable<Extract<Field, { type: 'text' }>['hooks']>;
type Step = 'beforeChange' | 'beforeDuplicate' | 'beforeValidate';

const TAKEN: Readonly<Record<string, { id: number; title: { nl: string } }>> = {
    catering: { id: 1, title: { nl: 'Catering' } },
    'catering-kopie': { id: 2, title: { nl: 'Catering' } },
    'home-kopie': { id: 3, title: { nl: 'Home' } },
};

interface More {
    readonly [name: string]: unknown;
    readonly dutch?: string;
    readonly locale?: string;
}

function run(
    hooks: TextHooks | undefined,
    step: Step,
    value: unknown,
    { dutch = '', locale = 'nl', ...more }: More = {},
): Promise<unknown> {
    const [hook] = hooks?.[step] ?? [];
    if (hook === undefined) {
        throw new Error(`There is no hook ${step}.`);
    }
    const find = vi.fn(
        ({
            req,
            where,
        }: {
            req: { locale: string };
            where: {
                address: { equals: string };
                id?: { not_equals: number };
            };
        }) => {
            expect(req.locale).toBe('all');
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
        req: {
            locale,
            payload: {
                find,
                findByID: ({ req }: { req: { locale: string } }) => {
                    expect(req.locale).toBe('nl');
                    return Promise.resolve({ address: dutch });
                },
            },
            t: (key: string) => key,
        },
        siblingData: {},
        value,
        ...more,
    } as unknown as Parameters<typeof hook>[0];
    return Promise.try((): unknown => hook(args)).finally(() => {
        expect(args.req.locale).toBe(locale);
    });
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
        'winkelmandje',
        'account',
        'gerecht',
        'gerecht/pizza',
        'afrekenen',
        'pakketten',
        'categorie',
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
        ['winkelmandje', 'cart'],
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

    it.each([
        ['cart', '/winkelmandje/'],
        ['koszyk', '/winkelmandje/'],
        ['kontakt', '/contact/'],
        ['cookie-policy', '/cookiebeleid/'],
    ])('refuses %s, the word of another language', (address, page) => {
        expect(findRefusal(address, [])).toContain(page);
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
        await expect(
            run(hooks, 'beforeChange', 'winkelmandje'),
        ).rejects.toThrow(ValidationError);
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

describe('the field of a page in another language', () => {
    const { hooks } = pageAddress();
    const own = { locale: 'pl', originalDoc: { id: 4 } };

    it('stays empty, so the Dutch address counts', async () => {
        await expect(
            run(hooks, 'beforeValidate', '', {
                ...own,
                siblingData: { title: 'Nasz zespół' },
            }),
        ).resolves.toBeNull();
        await expect(
            run(hooks, 'beforeValidate', 'Nasz zespół', own),
        ).resolves.toBe('nasz-zespol');
    });

    it.each([
        ['team', 'nasz-zespol', true],
        ['contact', 'kontakt', true],
        ['contact', 'koszyk', false],
        ['winkelmandje', 'moj-koszyk', false],
        ['kennisbank', 'artykuly', false],
        ['/', 'start', false],
        ['team', 'catering', false],
    ])('of the page %s may be %s: %s', async (dutch, address, isAllowed) => {
        const saved = run(hooks, 'beforeChange', address, { ...own, dutch });
        await (isAllowed
            ? expect(saved).resolves.toBe(address)
            : expect(saved).rejects.toThrow(ValidationError));
    });
});

describe('the field of an article', () => {
    it('may use a word that the shop uses for pages', async () => {
        const collection = {
            admin: { useAsTitle: 'title' },
            slug: 'articles',
        };
        await expect(
            run(articleAddress().hooks, 'beforeChange', 'cart', {
                collection,
            }),
        ).resolves.toBe('cart');
    });
});

describe('a block that fills a whole page', () => {
    const on = (...slugs: string[]) =>
        slugs.map((blockType) => ({ blockType }));

    it.each([
        ['winkelmandje', 'cart'],
        ['account', 'account-dashboard'],
        ['afrekenen', 'checkout'],
    ])('may stand on /%s/ and nowhere else', (address, slug) => {
        expect(findRefusal(address, on(slug))).toBeNull();
        expect(findRefusal('over-ons', on(slug))).toContain(`/${address}/`);
    });

    it('stands alone', () => {
        expect(findRefusal('eten', on('product-overview'))).toBeNull();
        expect(
            findRefusal('eten', on('product-overview', 'welcome-offer')),
        ).toContain('twee blokken');
    });
});
