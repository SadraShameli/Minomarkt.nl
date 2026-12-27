import type { Condition, Field } from 'payload';
import { describe, expect, it, vi } from 'vitest';

import { button } from '~/content/fields/button';
import { LinkKind } from '~/content/fields/link';
import { editedPageOf, isShopPart } from '~/content/hooks/edited-page';
import {
    ANCHOR,
    EditedPage,
    type EditedPage as Page,
} from '~/content/page-field-rules';
import { forPages } from '~/content/page-fields';
import { PageLink } from '~/content/page-link-list';

type Named = Field & { fields?: Field[]; name: string };

function text(name: string, admin: object = {}): Field {
    return { admin, name, type: 'text' };
}

const HERO: Field[] = [
    text(ANCHOR),
    text('eyebrow'),
    text('title', { description: 'De kop.' }),
    text('text'),
    text('dishes'),
    { fields: [button()], name: 'buttons', type: 'array' },
    text('photo'),
];

const FORM: Field[] = [
    text('title'),
    text('text'),
    {
        fields: [
            text('amountsTitle'),
            text('portions', { condition: () => false }),
            text('amountsArticle'),
        ],
        label: 'Hoeveel eten',
        type: 'collapsible',
    },
];

function fieldAt(fields: readonly Field[], path: string): Named {
    const [name = '', ...rest] = path.split('.');
    for (const field of fields) {
        if ('name' in field && field.name === name) {
            return rest.length === 0
                ? field
                : fieldAt((field as Named).fields ?? [], rest.join('.'));
        }
        if (!('name' in field) && 'fields' in field) {
            const inside = field.fields.some(
                (candidate) => 'name' in candidate && candidate.name === name,
            );
            if (inside) {
                return fieldAt(field.fields, path);
            }
        }
    }
    throw new Error(`No field ${path}`);
}

function isShown(
    block: string,
    fields: Field[],
    path: string,
    page: Page | null,
): boolean {
    const condition = fieldAt(forPages(block, fields), path).admin
        ?.condition as Condition | undefined;
    const blockData = page === null ? {} : { editedPage: page };
    return (
        condition?.(
            { blocks: [blockData] },
            { kind: LinkKind.Page },
            {
                blockData,
                operation: 'update',
                path: [],
                user: null,
            },
        ) ?? true
    );
}

describe('fields per page', () => {
    it.each([
        ['text', EditedPage.Home, false],
        ['text', EditedPage.Catering, true],
        ['buttons', EditedPage.Home, false],
        ['buttons', EditedPage.Shop, true],
        ['buttons.button.look', EditedPage.Contact, false],
        ['buttons.button.look', EditedPage.Shop, true],
        ['dishes', EditedPage.Menu, true],
        ['dishes', EditedPage.Shop, false],
        [ANCHOR, EditedPage.About, false],
        [ANCHOR, EditedPage.Privacy, true],
    ])('shows %s on %s: %s', (path, page, shown) => {
        expect(isShown('shop-hero', HERO, path, page)).toBe(shown);
    });

    it('shows every field on a page that is not known', () => {
        for (const path of ['eyebrow', 'text', 'dishes', 'buttons', ANCHOR]) {
            expect(isShown('shop-hero', HERO, path, null)).toBe(true);
        }
    });

    it('finds fields in a fold and keeps their own condition', () => {
        const { Catering, Contact } = EditedPage;
        expect(isShown('form', FORM, 'amountsTitle', Catering)).toBe(true);
        expect(isShown('form', FORM, 'amountsTitle', Contact)).toBe(false);
        expect(isShown('form', FORM, 'portions', Catering)).toBe(false);
    });

    it('takes the page of the other blocks for a new block', () => {
        const { admin } = fieldAt(forPages('shop-hero', HERO), 'eyebrow');
        const data = { blocks: [{}, { editedPage: EditedPage.Home }] };
        const about: Parameters<Condition>[2] = {
            blockData: {},
            operation: 'update',
            path: [],
            user: null,
        };
        expect(admin?.condition?.(data, {}, about)).toBe(false);
    });

    it('gives a text only for the page where it counts', () => {
        const { admin } = fieldAt(forPages('shop-hero', HERO), 'title');
        expect(admin).toMatchObject({
            components: {
                Description: {
                    serverProps: {
                        notes: {
                            home: expect.stringContaining('Niet zichtbaar'),
                        },
                    },
                },
            },
            description: 'De kop.',
        });
    });

    it('leaves a block without rules as it is', () => {
        const fields = [text(ANCHOR)];
        expect(forPages('cookie-list', fields)).toBe(fields);
    });

    it('stops when a block misses a field of the rules', () => {
        expect(() => forPages('shop-hero', HERO.slice(1))).toThrow(ANCHOR);
    });
});

describe('the page that is edited', () => {
    const linked = new Map([[PageLink.Shop, 7]]);

    it.each([
        ['/', 1, EditedPage.Home],
        ['bezoek', 7, EditedPage.Shop],
        ['winkel', 8, null],
        ['contact', 9, EditedPage.Contact],
        ['iets-anders', 10, null],
        [null, 11, null],
    ])('at %s with number %i is %s', (address, id, page) => {
        expect(editedPageOf({ address, id }, linked)).toBe(page);
    });

    it.each([
        [{ kind: 'page', page: 3 }, false],
        [{ kind: 'page', page: { id: 3 } }, false],
        [{ kind: 'page', page: 4 }, true],
        [{ kind: 'own_address' }, true],
        [{ kind: 'page', page: null }, false],
        [{}, false],
    ])('knows the part about the shop by its button %j', (link, isPart) => {
        const block = { blockType: 'split-content', button: link };
        const isCatering = vi.fn((page) => page === 3);
        expect(isShopPart(block, isCatering)).toBe(isPart);
    });
});
