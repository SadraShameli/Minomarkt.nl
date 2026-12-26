import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { SYSTEM_MODULE } from '../../apps/medusa/src/modules/system/index.ts';
import type { SystemService } from '../../apps/medusa/src/modules/system/service.ts';
import { encryptText } from '../../apps/medusa/src/modules/system/settings/cipher.ts';
import { forgetSettings } from '../../apps/medusa/src/modules/system/settings/read.ts';
import { startShop } from '../integration/start.ts';
import {
    PretendMollie,
    RealMollie,
    requireTestKey,
    type TestMollie,
} from './mollie.ts';
import { MoneyShop } from './shop.ts';

async function open<Mollie extends TestMollie>(
    mollie: Mollie,
): Promise<MoneyShop<Mollie>> {
    const stops = [mollie.stop];
    try {
        const started = await startShop({
            mode: mollie.mode,
            settings: mollie.settings,
        });
        stops.unshift(started.stop);
        await started.scope
            .resolve<SystemService>(SYSTEM_MODULE)
            .changeSetting({
                change: (stored) => stored,
                encryptedKeys: {
                    mollieKey: encryptText(requireTestKey(mollie.key)),
                },
                group: SettingGroup.Keys,
                person: null,
            });
        forgetSettings(SettingGroup.Keys);
        return new MoneyShop(started, mollie);
    } catch (error) {
        await Promise.allSettled(stops.map((stop) => stop()));
        throw error;
    }
}

export async function startMoneyShop(): Promise<MoneyShop<RealMollie>> {
    return open(await RealMollie.start());
}

export async function startPretendMoneyShop(): Promise<
    MoneyShop<PretendMollie>
> {
    return open(await PretendMollie.start());
}
