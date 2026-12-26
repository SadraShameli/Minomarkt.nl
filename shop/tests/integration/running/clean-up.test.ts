import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import { FormKind, RequestBox } from '@minomarkt/shared/values/requests';
import { subYears } from 'date-fns';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { REQUESTS_MODULE } from '../../../apps/medusa/src/modules/requests/index.ts';
import type { RequestsService } from '../../../apps/medusa/src/modules/requests/service.ts';
import { SYSTEM_MODULE } from '../../../apps/medusa/src/modules/system/index.ts';
import type { SystemService } from '../../../apps/medusa/src/modules/system/service.ts';
import { cleanUp } from '../../../apps/medusa/src/workflows/running/clean-up/index.ts';
import { type StartedShop, startShop } from '../start.ts';

const LONG_AGO = new Date(subYears(new Date(), 1).getTime() - 60_000);

let shop: StartedShop;
let requests: RequestsService;

async function cleanUpWithoutSite(): Promise<void> {
    await expect(cleanUp(shop.scope)).rejects.toThrow('Not every kind');
}

beforeAll(async () => {
    shop = await startShop();
    requests = shop.scope.resolve<RequestsService>(REQUESTS_MODULE);
});

afterAll(() => shop.stop());

describe('the one clean-up', () => {
    it('closes an untouched request and removes it a year later', async () => {
        const { id } = await requests.createFormRequests({
            answers: {},
            box: RequestBox.Active,
            form: FormKind.Contact,
            last_touched_at: LONG_AGO,
            name: 'Verzonnen Klant',
        });
        await cleanUpWithoutSite();
        const [closed] = await requests.listFormRequests({ id });
        expect(closed?.closed_at).not.toBeNull();
        await requests.updateFormRequests({ closed_at: LONG_AGO, id });
        await cleanUpWithoutSite();
        expect(await requests.listFormRequests({ id })).toEqual([]);
    });

    it('tells staff once a day which part failed', async () => {
        await cleanUpWithoutSite();
        await cleanUpWithoutSite();
        const alerts = await shop.scope
            .resolve<SystemService>(SYSTEM_MODULE)
            .listMessages({
                key: { $like: `alert:${AlertKind.JobFailed}:%:dashboard` },
            });
        expect(alerts.map(({ key }) => key)).toEqual([
            expect.stringContaining('clean-up:site:'),
        ]);
    });
});
