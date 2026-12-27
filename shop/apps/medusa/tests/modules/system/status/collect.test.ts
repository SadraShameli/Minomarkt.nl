import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import type { MedusaContainer } from '@medusajs/framework/types';
import { Settings } from '@minomarkt/shared/settings/groups';
import { Role } from '@minomarkt/shared/values/people';
import type { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { GET } from '../../../../src/api/admin/shop/status/route.ts';
import {
    forgetStatus,
    readStatus,
} from '../../../../src/modules/system/status/collect.ts';

const calls = vi.hoisted(() => ({
    ask: vi.fn(),
    connectionState: vi.fn(),
    readJobs: vi.fn(),
    readKey: vi.fn(),
    readMessages: vi.fn(),
    readPrinterStatus: vi.fn(),
    readSettings: vi.fn(),
    readTelegramStatus: vi.fn(),
    requireStaff: vi.fn(),
}));

vi.mock('../../../../src/lib/google/connection.ts', () => ({
    connectionState: calls.connectionState,
}));
vi.mock('../../../../src/modules/staff/access/require-staff.ts', () => ({
    requireStaff: calls.requireStaff,
}));
vi.mock('../../../../src/modules/system/settings/read.ts', () => ({
    readKey: calls.readKey,
    readSettings: calls.readSettings,
}));
vi.mock('../../../../src/modules/system/status/chats.ts', () => ({
    BotConnection: { Disconnected: 'disconnected', NoKey: 'no_key' },
    readTelegramStatus: calls.readTelegramStatus,
}));
vi.mock('../../../../src/modules/system/status/printers.ts', () => ({
    readPrinterStatus: calls.readPrinterStatus,
}));
vi.mock('../../../../src/workflows/messages/message-overview.ts', () => ({
    readJobs: calls.readJobs,
    readMessages: calls.readMessages,
}));
vi.mock('../../../../src/workflows/messages/raise-alert.ts', () => ({
    AlertPlace: { Dashboard: 'dashboard' },
}));
vi.mock('../../../../src/workflows/settings/ask-service.ts', () => ({
    askAlgoliaSearchKey: calls.ask,
    askBird: calls.ask,
    askBrevoKey: calls.ask,
    askLettermintKey: calls.ask,
    askPostcode: calls.ask,
    ServiceAnswer: { Refused: 'refused', Unknown: 'unknown' },
}));

const system = {
    listAndCountMessages: async () => [[], 0],
    listAndCountOutsideCopies: async () => [[], 0],
    listMessages: async () => [],
    listOutsideCopies: async () => [],
};
const scope = { resolve: () => system } as unknown as MedusaContainer;
const FAILED = { id: 'message_1', label: 'Invented mail' };

beforeEach(() => {
    vi.resetAllMocks();
    forgetStatus();
    calls.ask.mockResolvedValue('good');
    calls.connectionState.mockResolvedValue({
        hasClient: true,
        permissions: {
            analytics: 'works',
            business_profile: 'works',
            merchant_center: 'missing',
            search_console: 'works',
        },
        returnAddress: 'https://dashboard.example.test/back',
    });
    calls.readJobs.mockResolvedValue([]);
    calls.readKey.mockResolvedValue({ ok: true, value: 'invented' });
    calls.readMessages.mockResolvedValue({ counts: [], messages: [] });
    calls.readPrinterStatus.mockResolvedValue([]);
    calls.readSettings.mockImplementation(async (group: SettingGroup) =>
        Settings[group].parse(
            group === 'company'
                ? { legalName: 'Invented', vat: 'NL000000000B00' }
                : group === 'search'
                  ? { appId: 'APP', searchKey: 'key' }
                  : group === 'errors'
                    ? { serverDsn: 'https://errors.example.test/1' }
                    : group === 'keys'
                      ? { smsEnabled: true }
                      : {},
        ),
    );
    calls.readTelegramStatus.mockResolvedValue({ bots: [], chats: [] });
});

function keyIs(name: string, reason: string) {
    calls.readKey.mockImplementation(async (_: string, asked: string) =>
        asked === name
            ? { ok: false, reason }
            : { ok: true, value: 'invented' },
    );
}

describe('the status of the shop', () => {
    it('tells about the one permission of Google that is missing', async () => {
        const { attention } = await readStatus(scope);
        expect(attention).toEqual([
            { concern: 'google_permission', subject: 'merchant_center' },
        ]);
    });

    it.each([
        [
            'lettermintKey',
            'missing',
            { concern: 'key_missing', subject: 'lettermint' },
        ],
        [
            'birdKey',
            'unreadable',
            { concern: 'key_unreadable', subject: 'bird' },
        ],
        [
            'brevoKey',
            'unreadable',
            { concern: 'key_unreadable', subject: 'brevo' },
        ],
    ])('tells that %s is %s', async (name, reason, told) => {
        keyIs(name, reason);
        expect((await readStatus(scope)).attention).toContainEqual(told);
    });

    it.each([
        ['birdKey', 'bird'],
        ['postcodeKey', 'postcode'],
        ['postcodeSecret', 'postcode'],
    ])('is quiet without %s: that part is off', async (name, wanted) => {
        keyIs(name, 'missing');
        const { attention, connections } = await readStatus(scope);
        expect(attention.map(({ subject }) => subject)).not.toContain(wanted);
        expect(
            connections.isRead &&
                connections.content.services.find(
                    ({ service }) => service === wanted,
                )?.isOn,
        ).toBe(false);
    });

    it('waits 3 seconds for a service that does not answer', async () => {
        calls.ask.mockReturnValue(new Promise(() => {}));
        const { connections } = await readStatus(scope);
        expect(connections.isRead).toBe(true);
        expect(
            connections.isRead &&
                connections.content.services.find(
                    ({ service }) => service === 'brevo',
                )?.answer,
        ).toBe('unknown');
    }, 10_000);

    it('shows the other blocks when one cannot be read', async () => {
        calls.readPrinterStatus.mockRejectedValue(new Error('no table'));
        const status = await readStatus(scope);
        expect(status.printers).toEqual({ isRead: false });
        expect(status.messages.isRead).toBe(true);
    });

    it('puts stopped jobs on top', async () => {
        calls.readSettings.mockImplementation(async (group: SettingGroup) =>
            Settings[group].parse(
                group === 'running' ? { jobsStopped: true } : {},
            ),
        );
        const { attention, isStopped } = await readStatus(scope);
        expect(isStopped).toBe(true);
        expect(attention[0]?.concern).toBe('jobs_stopped');
    });

    it('is asked once in 30 seconds', async () => {
        await Promise.all([readStatus(scope), readStatus(scope)]);
        expect(calls.readPrinterStatus).toHaveBeenCalledOnce();
    });
});

describe('who sees what', () => {
    async function read(role: Role) {
        calls.requireStaff.mockResolvedValue({ role });
        calls.readMessages.mockResolvedValue({
            counts: [],
            messages: [FAILED],
        });
        const json = vi.fn();
        await GET(
            { scope } as unknown as AuthenticatedMedusaRequest,
            { json } as unknown as MedusaResponse,
        );
        return json.mock.calls[0]?.[0];
    }

    it('gives staff only the messages that keep failing', async () => {
        expect(await read(Role.Staff)).toEqual({
            failed: [FAILED],
            status: null,
        });
        expect(calls.readPrinterStatus).not.toHaveBeenCalled();
    });

    it('gives the owner everything', async () => {
        expect((await read(Role.Owner)).status.isStopped).toBe(false);
    });
});
