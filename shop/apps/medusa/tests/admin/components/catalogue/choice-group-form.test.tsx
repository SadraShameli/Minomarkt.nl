import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useChoiceGroup } from '../../../../src/admin/components/catalogue/choice-group-client.ts';
import { ChoiceGroupForm } from '../../../../src/admin/components/catalogue/choice-group-form.tsx';
import type { ChoiceGroupForOwner } from '../../../../src/workflows/catalogue/read/read-choice-groups.ts';
import { showWithShop } from '../coupons/show.tsx';
import { group } from './invent-group.ts';

vi.mock('@medusajs/dashboard/components', () => ({ Combobox: () => null }));

const ADDRESS = '/admin/shop/choice-groups/chgroup_1';
const EACH = 'catalogue:fields.choices.each';

const send = vi.fn();
const stored: { group: ChoiceGroupForOwner } = { group };

function answer(address: string, { body, method }: RequestInit): unknown {
    if (method === 'POST') {
        return send(address, JSON.parse(String(body)));
    }
    if (address === ADDRESS) {
        return stored.group;
    }
    return address.endsWith('/terms') ? { terms: [] } : { groups: [] };
}

function Stored() {
    const { data } = useChoiceGroup('chgroup_1');
    return data ? <ChoiceGroupForm group={data} /> : null;
}

function refuse(field: string): Response {
    return Response.json(
        {
            code: 'details_missing',
            values: { fields: [{ fault: 'required', field }] },
        },
        { status: 400 },
    );
}

function press(name: string): void {
    fireEvent.click(screen.getByRole('button', { name }));
}

function field(name: string): HTMLInputElement {
    return screen.getByLabelText<HTMLInputElement>(`${name}.label`);
}

function type(name: string, value: string): void {
    fireEvent.change(field(name), { target: { value } });
}

function rows(): HTMLElement[] {
    return within(
        screen.getByRole('list', { name: 'fields.choices.label' }),
    ).getAllByRole('listitem');
}

function openRow(index: number): void {
    const row = rows()[index];
    if (!row) {
        throw new Error('There is no such choice.');
    }
    fireEvent.click(within(row).getByRole('button', { name: 'groups.open' }));
}

async function show(): Promise<void> {
    showWithShop(<Stored />, answer);
    await screen.findByText('Kaas');
}

function sentGroup(call: number) {
    return send.mock.calls[call]?.[1].group;
}

beforeEach(() => {
    stored.group = group;
    send.mockReset().mockReturnValue({ fields: [], groupId: 'chgroup_1' });
});

describe('the form of a choice group', () => {
    it('changes a choice and sends the version that was seen', async () => {
        await show();
        openRow(1);
        type(`${EACH}.label`, 'Zwarte olijven');
        type(`${EACH}.price_cents`, '1.25');
        press('form.save');
        await waitFor(() => expect(send).toHaveBeenCalledTimes(1));
        expect(send.mock.calls[0]?.[0]).toBe(ADDRESS);
        expect(send.mock.calls[0]?.[1].state).toBe('state_1');
        expect(sentGroup(0).choices[1]).toMatchObject({
            id: 'choice_2',
            label: 'Zwarte olijven',
            price_cents: 125,
        });
    });

    it('keeps what was typed when a choice moves', async () => {
        await show();
        openRow(1);
        type(`${EACH}.label`, 'Zwarte olijven');
        const up = screen.getAllByRole('button', { name: 'order.up' })[1];
        if (!up) {
            throw new Error('The second choice cannot move.');
        }
        fireEvent.click(up);
        expect(field(`${EACH}.label`).value).toBe('Zwarte olijven');
        press('form.save');
        await waitFor(() => expect(send).toHaveBeenCalledTimes(1));
        expect(
            sentGroup(0).choices.map(({ label }: { label: string }) => label),
        ).toEqual(['Zwarte olijven', 'Kaas']);
    });

    it('knows a new choice by its own id after the first save', async () => {
        send.mockImplementation(() => {
            const [first] = group.choices;
            if (first) {
                stored.group = {
                    ...group,
                    choices: [
                        ...group.choices,
                        {
                            ...first,
                            id: 'choice_3',
                            label: 'Ui',
                            variant_id: 'variant_3',
                        },
                    ],
                    state: 'state_2',
                };
            }
            return { fields: ['choices'], groupId: 'chgroup_1' };
        });
        await show();
        press('groups.addChoice');
        type(`${EACH}.label`, 'Ui');
        press('form.save');
        await waitFor(() =>
            expect(screen.queryByRole('button', { name: 'form.save' })).toBeNull(),
        );
        expect(sentGroup(0).choices[2].id).toBeNull();
        type('catalogue:fields.title', 'Toppings');
        press('form.save');
        await waitFor(() => expect(send).toHaveBeenCalledTimes(2));
        expect(send.mock.calls[1]?.[1].state).toBe('state_2');
        expect(sentGroup(1).choices[2].id).toBe('choice_3');
    });

    it('opens the choice with a mistake and marks its field', async () => {
        send.mockReturnValue(refuse('group.choices.1.label'));
        await show();
        type('catalogue:fields.title', 'Toppings');
        press('form.save');
        await waitFor(() =>
            expect(field(`${EACH}.label`).getAttribute('aria-invalid')).toBe(
                'true',
            ),
        );
        expect(field(`${EACH}.label`).value).toBe('Olijven');
        expect(field('catalogue:fields.title').value).toBe('Toppings');
    });

    it.each([
        ['group.choices', 'fields.choices.fault'],
        ['choices.preselected', 'fields.choices.preselected.fault'],
    ])('explains a mistake in %s under the list', async (name, text) => {
        send.mockReturnValue(refuse(name));
        await show();
        type('catalogue:fields.title', 'Toppings');
        press('form.save');
        expect(await screen.findByText(text)).toBeTruthy();
    });

    it('makes a new group and tells its id', async () => {
        const onSaved = vi.fn();
        showWithShop(
            <ChoiceGroupForm group={null} onSaved={onSaved} />,
            answer,
        );
        type('catalogue:fields.staff_name', 'Maten');
        type('catalogue:fields.title', 'Maat');
        press('groups.addChoice');
        type(`${EACH}.label`, 'Klein');
        press('form.save');
        await waitFor(() => expect(onSaved).toHaveBeenCalledWith('chgroup_1'));
        expect(send).toHaveBeenCalledWith(
            '/admin/shop/choice-groups',
            expect.objectContaining({ maximum: 1, staff_name: 'Maten' }),
        );
    });

    it('asks a maximum only when customers may choose more', () => {
        showWithShop(<ChoiceGroupForm group={null} />, answer);
        expect(
            screen.queryByLabelText('catalogue:fields.maximum.label'),
        ).toBeNull();
    });
});
