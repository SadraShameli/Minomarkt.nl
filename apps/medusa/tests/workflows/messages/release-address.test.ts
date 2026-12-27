import { asValue } from '@medusajs/framework/awilix';
import type { MedusaContainer } from '@medusajs/framework/types';
import { createMedusaContainer } from '@medusajs/framework/utils';
import { ActorKind, Channel, Role } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { PEOPLE_MODULE } from '~/modules/people/index';
import {
    releaseAddress,
    type ReleaseAddressInput,
} from '~/workflows/messages/release-address';

import { pretendEnvironment } from './pretend-settings';

const { log, releaseAtLettermint } = vi.hoisted(() => ({
    log: vi.fn(),
    releaseAtLettermint: vi.fn(),
}));

vi.mock('~/environment', () => ({
    readEnvironment: () => pretendEnvironment,
}));
vi.mock('~/modules/lettermint/service', () => ({
    releaseAtLettermint,
    ReleaseResult: {
        HeldBack: 'held_back',
        InReview: 'in_review',
        Released: 'released',
    },
}));
vi.mock('~/workflows/access/log-action', async () => {
    const sdk = await import('@medusajs/framework/workflows-sdk');
    return {
        logAction: sdk.createStep('log-action', async (entry: object) => {
            log(entry);
            return new sdk.StepResponse(undefined);
        }),
    };
});

const input: ReleaseAddressInput = {
    action: StaffAction.CustomerCorrect,
    actor: {
        kind: ActorKind.Staff,
        name: 'Invented Person',
        role: Role.Owner,
        staffId: 'staff_1',
    },
    channel: Channel.Dashboard,
    email: 'anna@example.test',
    key: 'invented-key',
    subject: 'cus_1',
};

let block: { id: string; released_by: string | null };
let scope: MedusaContainer;

async function release(more: Partial<ReleaseAddressInput> = {}) {
    const { result } = await releaseAddress(scope).run({
        input: { ...input, ...more },
    });
    return result;
}

beforeEach(() => {
    vi.resetAllMocks();
    releaseAtLettermint.mockResolvedValue('released');
    block = { id: 'blocked_1', released_by: null };
    scope = createMedusaContainer();
    scope.register(
        PEOPLE_MODULE,
        asValue({
            listBlockedAddresses: async () => [block],
            updateBlockedAddresses: async (
                changes: { released_by: string | null }[],
            ) => {
                Object.assign(block, changes[0]);
            },
        }),
    );
});

describe('releasing an address', () => {
    it('frees it here and at Lettermint and writes the log', async () => {
        expect(await release()).toBe('released');
        expect(releaseAtLettermint).toHaveBeenCalledWith('anna@example.test');
        expect(block.released_by).toBe('staff_1');
        expect(log).toHaveBeenCalledOnce();
        expect(JSON.stringify(log.mock.calls)).not.toContain('anna');
    });

    it('writes a release for staff at that person', async () => {
        await release({ action: StaffAction.StaffChange, subject: 'staff_2' });
        expect(log).toHaveBeenCalledExactlyOnceWith(
            expect.objectContaining({
                action: StaffAction.StaffChange,
                subject: 'staff_2',
            }),
        );
    });

    it('waits here as long as Lettermint looks at it', async () => {
        releaseAtLettermint.mockResolvedValue('in_review');
        expect(await release()).toBe('in_review');
        expect(block.released_by).toBeNull();
    });

    it('changes nothing when Lettermint does not answer', async () => {
        releaseAtLettermint.mockRejectedValue(new Error('invented fault'));
        await expect(release()).rejects.toBeDefined();
        expect(block.released_by).toBeNull();
        expect(log).not.toHaveBeenCalled();
    });

    it('is only for the owner', async () => {
        await expect(
            release({
                actor: {
                    kind: ActorKind.Staff,
                    name: 'Invented Person',
                    role: Role.Staff,
                    staffId: 'staff_2',
                },
            }),
        ).rejects.toMatchObject({ code: 'shop:not_allowed' });
        expect(releaseAtLettermint).not.toHaveBeenCalled();
    });

    it('is blocked again when the log cannot be written', async () => {
        log.mockImplementation(() => {
            throw new Error('invented fault');
        });
        await expect(release()).rejects.toBeDefined();
        expect(block.released_by).toBeNull();
    });
});
