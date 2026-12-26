import { createMedusaContainer } from '@medusajs/framework/utils';
import { ActorKind, Channel, Role } from '@minomarkt/shared/values/people';
import { ActionResult } from '@minomarkt/shared/values/staff-actions';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { refreshSite } from '../../../src/workflows/system/refresh-site.ts';

const { ask, logged } = vi.hoisted(() => ({ ask: vi.fn(), logged: vi.fn() }));

vi.mock('../../../src/environment.ts', () => ({
    readEnvironment: () => ({
        SITE_KEY: 'invented',
        SITE_URL: 'http://site.example.test',
    }),
}));
vi.mock('../../../src/workflows/access/log-action.ts', async () => {
    const sdk = await import('@medusajs/framework/workflows-sdk');
    return {
        logAction: sdk.createStep('log-action', async (line: unknown) => {
            logged(line);
            return new sdk.StepResponse(null);
        }),
    };
});

async function refresh() {
    const container = createMedusaContainer();
    container.register({
        logger: { resolve: () => ({ error: vi.fn() }) } as never,
    });
    const { result } = await refreshSite(container).run({
        input: {
            actor: {
                kind: ActorKind.Staff,
                name: 'Invented Owner',
                role: Role.Owner,
                staffId: 'staff_1',
            },
            channel: Channel.Dashboard,
            key: 'invented-key',
        },
    });
    return result;
}

beforeEach(() => {
    vi.resetAllMocks();
    vi.stubGlobal('fetch', ask);
});

afterEach(() => {
    vi.unstubAllGlobals();
});

describe('emptying the caches', () => {
    it('asks the site for all names at once', async () => {
        ask.mockResolvedValue(new Response(null, { status: 204 }));
        expect(await refresh()).toEqual({
            emptied: ['site'],
            unanswered: [],
        });
        const [address, request] = ask.mock.calls[0] ?? [];
        expect(String(address)).toBe(
            'http://site.example.test/internal/refresh',
        );
        expect(JSON.parse(request.body)).toEqual({ all: true });
        expect(logged).toHaveBeenCalledWith(
            expect.objectContaining({
                details: { emptied: 1, unanswered: 0 },
                result: ActionResult.Done,
            }),
        );
    });

    it.each([
        ['refuses', () => Promise.resolve(new Response(null, { status: 500 }))],
        ['is away', () => Promise.reject(new Error('private words'))],
    ])('names the site when it %s', async (_, answer) => {
        ask.mockImplementation(answer);
        expect(await refresh()).toEqual({
            emptied: [],
            unanswered: ['site'],
        });
        expect(logged).toHaveBeenCalledWith(
            expect.objectContaining({ result: ActionResult.Failed }),
        );
    });
});
