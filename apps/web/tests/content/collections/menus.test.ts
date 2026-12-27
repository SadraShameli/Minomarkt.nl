import type { Condition, Field, SelectField } from 'payload';
import { describe, expect, it, vi } from 'vitest';

import { MenuPlace, menus } from '~/content/collections/menus';
import { LinkKind } from '~/content/fields/link';

vi.mock('~/environment', () => ({ environment: {} }));

type Place = Extract<SelectField, { hasMany?: false }>;

function findField(fields: Field[], name: string): Field {
    const field = fields.find((one) => 'name' in one && one.name === name);
    if (field === undefined) {
        throw new Error(`There is no field ${name}.`);
    }
    return field;
}

function fieldsBelow(field: Field): Field[] {
    if (!('fields' in field)) {
        throw new Error('This field holds no fields.');
    }
    return field.fields;
}

const items = fieldsBelow(findField(menus.fields, 'items'));
const children = fieldsBelow(findField(items, 'children'));

function isShown(field: Field, place: MenuPlace, item: object = {}): boolean {
    const condition = field.admin?.condition as Condition | undefined;
    return (
        condition?.({ place } as object, item, {
            blockData: {},
            operation: 'update',
            path: [],
            user: null,
        }) ?? true
    );
}

async function choosePlace(
    place: unknown,
    others: number,
    id?: number,
): Promise<{ readonly answer: unknown; readonly where: unknown }> {
    const { validate } = findField(menus.fields, 'place') as Place;
    let where: unknown;
    const count = (question: { where: unknown }) => {
        where = question.where;
        return Promise.resolve({ totalDocs: others });
    };
    const options = { id, req: { payload: { count } } };
    const answer = await validate?.(
        place as string,
        options as unknown as Parameters<typeof validate>[1],
    );
    return { answer, where };
}

describe('the place of a menu', () => {
    it('is free for the first one', async () => {
        const { answer } = await choosePlace(MenuPlace.Main, 0);
        expect(answer).toBe(true);
    });

    it('is refused for a second main menu', async () => {
        const { answer } = await choosePlace(MenuPlace.Main, 1);
        expect(answer).toBe('Er is al een menu "Hoofdmenu". Pas dat aan.');
    });

    it('does not count the menu itself', async () => {
        const { where } = await choosePlace(MenuPlace.Legal, 0, 4);
        expect(where).toEqual({
            id: { not_equals: 4 },
            place: { equals: MenuPlace.Legal },
        });
    });

    it.each([undefined, null, 'mobile'])('is never %s', async (place) => {
        const { answer } = await choosePlace(place, 0);
        expect(answer).toBe('Kies waar dit menu staat.');
    });
});

describe('the fields of an item', () => {
    it.each([
        'photo',
        'description',
        'overviewText',
        'showPackages',
        'children',
    ])('show %s in the main menu only', (name) => {
        const field = findField(items, name);
        expect(isShown(field, MenuPlace.Main)).toBe(true);
        expect(isShown(field, MenuPlace.Footer)).toBe(false);
        expect(isShown(field, MenuPlace.Legal)).toBe(false);
    });

    it('offer menu sections only for a link to a page', () => {
        const field = findField(items, 'showMenuSections');
        const page = { kind: LinkKind.Page };
        const dish = { kind: LinkKind.Dish };
        expect(isShown(field, MenuPlace.Main, page)).toBe(true);
        expect(isShown(field, MenuPlace.Main, dish)).toBe(false);
        expect(isShown(field, MenuPlace.Footer, page)).toBe(false);
    });

    it('offer the place at the bottom only below another item', () => {
        const name = 'atBottom';
        expect(isShown(findField(children, name), MenuPlace.Main)).toBe(true);
        expect(() => findField(items, name)).toThrow();
    });

    it('go one level deep', () => {
        expect(() => findField(children, 'children')).toThrow();
    });
});
