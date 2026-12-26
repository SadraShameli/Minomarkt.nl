import { model } from '@medusajs/framework/utils';
import { FormRequest } from './form-request';

export const FormRequestEvent = model
    .define('form_request_event', {
        id: model.id({ prefix: 'formev' }).primaryKey(),
        request: model.belongsTo(() => FormRequest, { mappedBy: 'events' }),
        action: model.text(),
        person: model.text().nullable(),
        time: model.dateTime(),
    })
    .indexes([{ on: ['request_id', 'time'] }]);
