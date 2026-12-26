import { OutsideCopyService } from '@minomarkt/shared/values/staff-actions';
import { subMinutes } from 'date-fns';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import {
    defineOutsideCopy,
    SendResult,
    sendOutsideCopy,
} from '../../../apps/medusa/src/lib/outside-copy.ts';
import { SYSTEM_MODULE } from '../../../apps/medusa/src/modules/system/index.ts';
import {
    CopyClaim,
    type SystemService,
} from '../../../apps/medusa/src/modules/system/service.ts';
import { type StartedShop, startShop } from '../start.ts';

const service = OutsideCopyService.Merchant;

let shop: StartedShop;
let system: SystemService;

beforeAll(async () => {
    shop = await startShop();
    system = shop.scope.resolve<SystemService>(SYSTEM_MODULE);
});

afterAll(() => shop.stop());

async function addWaiting(subject: string): Promise<void> {
    await system.addOutsideCopies({
        nextAttemptAt: subMinutes(new Date(), 1),
        service,
        subjects: [subject],
    });
}

async function rowOf(subject: string) {
    const [row] = await system.listOutsideCopies({ service, subject });
    return row;
}

describe('a copy in the real database', () => {
    it('that waits can be taken by one sender', async () => {
        const copy = { service, subject: 'invented-1' };
        await addWaiting(copy.subject);
        expect(await system.claimOutsideCopy(copy)).toBe(CopyClaim.Known);
        expect(await system.claimOutsideCopy(copy)).toBe(CopyClaim.Busy);
        const goesOn = { mayGoOn: true, removesEmpty: false };
        expect(await system.releaseOutsideCopy(copy, goesOn)).toBe(true);
        expect(await system.releaseOutsideCopy(copy, goesOn)).toBe(false);
        expect(await system.claimOutsideCopy(copy)).toBe(CopyClaim.Known);
    });

    it('is sent, fails and is sent again', async () => {
        const subject = 'invented-2';
        let isDown = true;
        const sender = defineOutsideCopy({
            maximumAge: null,
            send: async () => {
                if (isDown) {
                    throw new TypeError('Down');
                }
                return { fingerprint: 'invented' };
            },
            service,
            waits: [{ minutes: 5 }],
        });
        await addWaiting(subject);
        expect(await sendOutsideCopy(shop.scope, sender, subject)).toBe(
            SendResult.Waiting,
        );
        expect(await rowOf(subject)).toMatchObject({
            attempts: 1,
            error: 'TypeError',
            lease_until: null,
        });
        isDown = false;
        expect(await sendOutsideCopy(shop.scope, sender, subject)).toBe(
            SendResult.Done,
        );
        expect(await rowOf(subject)).toMatchObject({
            error: null,
            fingerprint: 'invented',
            next_attempt_at: null,
        });
    });
});
