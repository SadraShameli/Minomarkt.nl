import { Settings } from '@minomarkt/shared/settings/groups';
import type { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { expect, vi } from 'vitest';

import { GROUP_PAGES } from '~/admin/components/settings/groups/index';

export const ask = vi.fn();

interface Stored {
    readonly content?: object;
    readonly facts?: object;
    readonly keys?: object;
}

export async function showGroup(
    group: SettingGroup,
    { content = {}, facts = {}, keys = {} }: Stored = {},
): Promise<void> {
    const Page = GROUP_PAGES[group];
    if (!Page) {
        throw new Error(`The group ${group} has no page`);
    }
    vi.stubGlobal('fetch', ask);
    ask.mockImplementation(async (_: string, init?: RequestInit) =>
        Response.json(
            init?.method === 'POST'
                ? { isFollowedUp: true, version: 'setver_2' }
                : {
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
                  },
        ),
    );
    render(
        <QueryClientProvider
            client={
                new QueryClient({
                    defaultOptions: { queries: { retry: false } },
                })
            }
        >
            <MemoryRouter>
                <Page />
            </MemoryRouter>
        </QueryClientProvider>,
    );
    await screen.findByRole('button', { name: 'form.save' });
}

export function fill(label: string, value: string): void {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

export function press(name: string): void {
    fireEvent.click(screen.getByRole('button', { name }));
}

function sentBodies(): unknown[] {
    return ask.mock.calls.flatMap(([, init]) =>
        init?.method === 'POST' ? [JSON.parse(init.body)] : [],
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
