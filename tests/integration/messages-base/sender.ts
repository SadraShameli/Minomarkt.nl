import type { SystemService } from '@minomarkt/medusa/src/modules/system/service';
import { forgetSettings } from '@minomarkt/medusa/src/modules/system/settings/read';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

export async function saveSender(system: SystemService): Promise<void> {
    await system.changeSetting({
        change: (stored) => ({ ...stored, email: 'shop@example.test' }),
        encryptedKeys: {},
        group: SettingGroup.Company,
        person: 'staff_invented',
    });
    forgetSettings(SettingGroup.Company);
}
