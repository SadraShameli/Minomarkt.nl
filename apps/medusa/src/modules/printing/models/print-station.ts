import { model } from '@medusajs/framework/utils';
import { PaperLayout } from '@minomarkt/shared/values/order';

import { PrintJob } from './print-job';

export const PrintStation = model.define('print_station', {
    id: model.text().primaryKey(),
    name: model.text(),
    paper: model.enum(PaperLayout),
    key_hash: model.text(),
    last_seen_at: model.dateTime().nullable(),
    on: model.boolean().default(true),
    message: model.text().nullable(),
    jobs: model.hasMany(() => PrintJob, { mappedBy: 'station' }),
});
