import {
    callOf,
    type PretendFetch,
    readBody,
} from '@minomarkt/medusa/tests/admin/pretend-shop';
import { ProblemCode } from '@minomarkt/shared/problems';
import { Settings } from '@minomarkt/shared/settings/groups';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
} from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { typedForms } from '~/admin/components/access/typed-forms';
import { NumberField, TextField } from '~/admin/components/fields';
import { KeyField } from '~/admin/components/settings/key-field';
import { ListField } from '~/admin/components/settings/list-field';
import { SettingsForm } from '~/admin/components/settings/settings-form';

const ask = vi.fn<PretendFetch>();

interface Stored {
    content?: object;
    keys?: object;
    version?: string;
}

function answerSettings(
    group: SettingGroup,
    { content = {}, keys = {}, version = 'setver_1' }: Stored = {},
) {
    ask.mockResolvedValueOnce(
        Response.json({
            content: Settings[group].parse(content),
            facts: {
                alertSwitches: [],
                brevoAddress: null,
                messageSwitches: [],
                mode: 'live',
                mollieKey: null,
                siteAddress: 'https://example.test',
                waitingMailbox: null,
                welcomeCoupons: [],
            },
            keys,
            version,
        }),
    );
}

function show(group: SettingGroup, fields: ReactNode) {
    render(
        <QueryClientProvider client={new QueryClient()}>
            <SettingsForm group={group}>{fields}</SettingsForm>
        </QueryClientProvider>,
    );
}

function save(name = 'form.save') {
    fireEvent.click(screen.getByRole('button', { name }));
}

function bodyOf(call: number): unknown {
    return readBody(callOf(ask, call)[1]);
}

const DAYS = 'fields.pickup.daysAhead.label';

beforeEach(() => {
    vi.resetAllMocks();
    vi.stubGlobal('fetch', ask);
});

afterEach(cleanup);

describe('a form of the settings', () => {
    it('sends only what changed, and reads the settings again', async () => {
        answerSettings(SettingGroup.Pickup);
        show(SettingGroup.Pickup, <NumberField name="daysAhead" />);
        const days = await screen.findByLabelText(DAYS);
        expect(typedForms.isAny()).toBe(false);
        fireEvent.change(days, { target: { value: '5' } });
        expect(typedForms.isAny()).toBe(true);
        ask.mockResolvedValueOnce(
            Response.json({ isFollowedUp: true, version: 'setver_2' }),
        );
        answerSettings(SettingGroup.Pickup, {
            content: { daysAhead: 5 },
            version: 'setver_3',
        });
        save();
        await waitFor(() => expect(ask).toHaveBeenCalledTimes(3));
        expect(typedForms.isAny()).toBe(false);
        expect(bodyOf(1)).toEqual({
            content: { daysAhead: 5 },
            keys: {},
            version: 'setver_1',
        });
    });

    it('refuses half a day, and does not make it a whole one', async () => {
        answerSettings(SettingGroup.Pickup);
        show(SettingGroup.Pickup, <NumberField name="daysAhead" />);
        const days = await screen.findByLabelText<HTMLInputElement>(DAYS);
        fireEvent.change(days, { target: { value: '2.5' } });
        expect(days.value).toBe('2.5');
        save();
        expect(await screen.findByRole('alert')).toBeDefined();
        expect(ask).toHaveBeenCalledOnce();
    });

    it('shows a wrong value at its field and sends nothing', async () => {
        answerSettings(SettingGroup.Pickup);
        show(SettingGroup.Pickup, <NumberField name="daysAhead" />);
        const days = await screen.findByLabelText(DAYS);
        fireEvent.change(days, { target: { value: '99' } });
        save();
        expect((await screen.findByRole('alert')).textContent).toBe(
            'faults.invalid',
        );
        expect(days.getAttribute('aria-invalid')).toBe('true');
        expect(ask).toHaveBeenCalledOnce();
    });

    it('shows a refusal of the server at its field', async () => {
        answerSettings(SettingGroup.Company, {
            content: { address: { city: 'Stad', street: 'Straat 1' } },
        });
        show(SettingGroup.Company, <TextField name="phone" />);
        fireEvent.change(
            await screen.findByLabelText('fields.company.phone.label'),
            { target: { value: '+31200001234' } },
        );
        ask.mockResolvedValueOnce(
            Response.json(
                {
                    code: ProblemCode.DetailsMissing,
                    values: { fields: [{ fault: 'invalid', field: 'phone' }] },
                },
                { status: 400 },
            ),
        );
        save();
        expect(await screen.findByRole('alert')).toBeTruthy();
    });

    it('keeps what was typed after somebody else saved', async () => {
        answerSettings(SettingGroup.Pickup);
        show(SettingGroup.Pickup, <NumberField name="daysAhead" />);
        fireEvent.change(await screen.findByLabelText(DAYS), {
            target: { value: '5' },
        });
        ask.mockResolvedValueOnce(
            Response.json(
                {
                    code: ProblemCode.ChangedMeanwhile,
                    values: {
                        at: null,
                        person: 'Invented',
                        start: null,
                        state: null,
                    },
                },
                { status: 409 },
            ),
        );
        save();
        await screen.findByText('form.loadNewest');
        expect(screen.getByLabelText<HTMLInputElement>(DAYS).value).toBe('5');
        answerSettings(SettingGroup.Pickup, { version: 'setver_2' });
        ask.mockResolvedValueOnce(
            Response.json({ isFollowedUp: true, version: 'setver_3' }),
        );
        answerSettings(SettingGroup.Pickup, { version: 'setver_3' });
        save('form.saveAnyway');
        await waitFor(() => expect(ask).toHaveBeenCalledTimes(5));
        expect(bodyOf(3)).toEqual({
            content: { daysAhead: 5 },
            keys: {},
            version: 'setver_2',
        });
    });
});

describe('a key', () => {
    it.each(['set', 'missing', 'unreadable'])(
        'says that it is %s',
        async (state) => {
            answerSettings(SettingGroup.Search, { keys: { writeKey: state } });
            show(SettingGroup.Search, <KeyField name="writeKey" />);
            expect(await screen.findByText(`keyStates.${state}`)).toBeTruthy();
        },
    );

    it('is not sent when it stays empty', async () => {
        answerSettings(SettingGroup.Search);
        show(
            SettingGroup.Search,
            <>
                <TextField name="appId" />
                <KeyField name="writeKey" />
            </>,
        );
        fireEvent.change(
            await screen.findByLabelText('fields.search.appId.label'),
            { target: { value: 'APP' } },
        );
        ask.mockResolvedValueOnce(
            Response.json({ isFollowedUp: true, version: 'setver_2' }),
        );
        answerSettings(SettingGroup.Search);
        save();
        await waitFor(() => expect(ask).toHaveBeenCalledTimes(3));
        expect(bodyOf(1)).toMatchObject({
            content: { appId: 'APP' },
            keys: {},
        });
    });
});

describe('a list', () => {
    it('gets, moves and loses items', async () => {
        answerSettings(SettingGroup.Restaurant, {
            content: { cuisines: ['een', 'twee'] },
        });
        show(
            SettingGroup.Restaurant,
            <ListField makeItem={() => ''} name="cuisines">
                {(name) => <TextField name={name} />}
            </ListField>,
        );
        const values = () =>
            screen
                .getAllByRole<HTMLInputElement>('textbox')
                .map(({ value }) => value);
        await screen.findAllByRole('textbox');
        fireEvent.click(
            screen.getAllByRole('button', { name: 'form.down' })[0] as Element,
        );
        expect(values()).toEqual(['twee', 'een']);
        fireEvent.click(
            screen.getAllByRole('button', {
                name: 'form.remove',
            })[0] as Element,
        );
        expect(values()).toEqual(['een']);
        fireEvent.click(screen.getByRole('button', { name: 'form.add' }));
        expect(values()).toEqual(['een', '']);
    });
});
