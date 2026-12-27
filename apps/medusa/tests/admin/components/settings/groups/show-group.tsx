import { showInDashboard } from '@minomarkt/medusa/tests/admin/components/orders/pretend-dashboard';
import {
    type PretendFetch,
    readBody,
} from '@minomarkt/medusa/tests/admin/pretend-shop';
import { Settings } from '@minomarkt/shared/settings/groups';
import type { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { expect, vi } from 'vitest';

import { GROUP_PAGES } from '~/admin/components/settings/groups/index';

export const ask = vi.fn<PretendFetch>();

interface Stored {
    readonly answers?: Readonly<Record<string, object>>;
    readonly content?: object;
    readonly facts?: object;
    readonly keys?: object;
}

export async function showGroup(
    group: SettingGroup,
    { answers = {}, content = {}, facts = {}, keys = {} }: Stored = {},
): Promise<void> {
    const Page = GROUP_PAGES[group];
    if (!Page) {
        throw new Error(`The group ${group} has no page`);
    }
    vi.stubGlobal('fetch', ask);
    ask.mockImplementation(async (address, { method }) =>
        Response.json(
            method === 'POST'
                ? { isFollowedUp: true, version: 'setver_2' }
                : (answers[address] ?? {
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
                          ...facts,
                      },
                      keys,
                      version: 'setver_1',
                      versions: [],
                  }),
        ),
    );
    showInDashboard(<Page />);
    await screen.findByRole('button', { name: 'form.save' });
}

export function fill(label: string, value: string): void {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

export function press(name: string): void {
    fireEvent.click(screen.getByRole('button', { name }));
}

function sentBodies(): unknown[] {
    return ask.mock.calls.flatMap(([, request]) =>
        request.method === 'POST' ? [readBody(request)] : [],
    );
}

export async function savedBody(): Promise<unknown> {
    press('form.save');
    await waitFor(() => expect(sentBodies()).toHaveLength(1));
    return sentBodies()[0];
}

export async function expectRefused(): Promise<void> {
    press('form.save');
    expect((await screen.findAllByRole('alert')).length).toBeGreaterThan(0);
    expect(sentBodies()).toEqual([]);
}
