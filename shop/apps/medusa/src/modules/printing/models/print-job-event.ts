import { model } from '@medusajs/framework/utils';
import { JobState } from '@minomarkt/shared/values/order';
import { PrintJob } from './print-job';

export const PrintJobEvent = model
    .define('print_job_event', {
        id: model.id({ prefix: 'printev' }).primaryKey(),
        job: model.belongsTo(() => PrintJob, { mappedBy: 'events' }),
        state: model.enum(JobState),
        attempt: model.number(),
        time: model.dateTime(),
        message: model.text().nullable(),
        person: model.text().nullable(),
    })
    .indexes([{ on: ['job_id', 'time'] }]);
