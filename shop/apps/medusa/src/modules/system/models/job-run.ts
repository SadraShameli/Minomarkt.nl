import { model } from '@medusajs/framework/utils';

export const JobRun = model
    .define('job_run', {
        id: model.id({ prefix: 'jobrun' }).primaryKey(),
        job: model.text(),
        turn: model.text(),
        started_at: model.dateTime(),
        finished_at: model.dateTime().nullable(),
        complete: model.boolean().default(false),
        result: model.json().nullable(),
        error: model.text().nullable(),
    })
    .indexes([
        { on: ['job', 'turn'], unique: true },
        { on: ['job', 'complete', 'started_at'] },
    ]);
