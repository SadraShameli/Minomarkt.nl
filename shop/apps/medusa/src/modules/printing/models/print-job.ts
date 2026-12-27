import { model } from '@medusajs/framework/utils';
import { JobState } from '@minomarkt/shared/values/order';

import { PrintJobEvent } from './print-job-event';
import { PrintStation } from './print-station';

export const PrintJob = model
    .define('print_job', {
        id: model.text().primaryKey(),
        request_id: model.text().unique(),
        order_id: model.text(),
        station: model
            .belongsTo(() => PrintStation, { mappedBy: 'jobs' })
            .nullable(),
        state: model.enum(JobState),
        attempt: model.number().default(0),
        lease_hash: model.text().nullable(),
        lease_until: model.dateTime().nullable(),
        receipt: model.json().nullable(),
        fingerprint: model.text().nullable(),
        message: model.text().nullable(),
        printer_number: model.text().nullable(),
        events: model.hasMany(() => PrintJobEvent, { mappedBy: 'job' }),
    })
    .cascades({ delete: ['events'] })
    .indexes([
        {
            name: 'IDX_print_job_in_hand_unique',
            on: ['station_id'],
            unique: true,
            where: `state IN ('${JobState.Claimed}', '${JobState.Submitting}')`,
        },
        { on: ['order_id'] },
        { on: ['state', 'created_at'] },
        {
            name: 'IDX_print_job_last_done',
            on: ['updated_at'],
            where: "state IN ('submitted', 'cancelled')",
        },
    ]);
