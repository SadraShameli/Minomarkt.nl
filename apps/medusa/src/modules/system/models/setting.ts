import { model } from '@medusajs/framework/utils';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

export const Setting = model.define('setting', {
    id: model.id({ prefix: 'set' }).primaryKey(),
    group: model.enum(SettingGroup).unique(),
    content: model.json(),
    encrypted_keys: model.json().nullable(),
});
