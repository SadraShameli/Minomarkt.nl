import { model } from '@medusajs/framework/utils';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

export const SettingVersion = model
    .define('setting_version', {
        id: model.id({ prefix: 'setver' }).primaryKey(),
        group: model.enum(SettingGroup),
        content: model.json(),
        person: model.text().nullable(),
        reason: model.text().nullable(),
        time: model.dateTime(),
    })
    .indexes([{ on: ['group', 'time'] }]);
