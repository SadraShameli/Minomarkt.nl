import { model } from '@medusajs/framework/utils';
import { ReportFileState } from '@minomarkt/shared/values/staff-actions';

export const ReportFile = model
    .define('report_file', {
        id: model.id({ prefix: 'repfile' }).primaryKey(),
        kind: model.text(),
        name: model.text().nullable(),
        file_type: model.text().nullable(),
        content: model.text().nullable(),
        person: model.text(),
        state: model.enum(ReportFileState).default(ReportFileState.Working),
        made_at: model.dateTime().nullable(),
        ends_at: model.dateTime().nullable(),
    })
    .indexes([{ on: ['person'] }, { on: ['ends_at'] }]);
