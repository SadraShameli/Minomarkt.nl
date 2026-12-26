import { OutsideCopyService } from '@minomarkt/shared/values/staff-actions';

import { SYSTEM_MODULE } from '../../../modules/system/index.ts';
import type { SystemService } from '../../../modules/system/service.ts';
import { forgetMeasuring } from '../../measuring/forget.ts';
import { forgetContact } from '../../newsletter/forget-contact.ts';
import {
    nothingToExport,
    type PersonSource,
    PersonSourceName,
} from './source.ts';

export const brevo: PersonSource = {
    erase: async (scope, { customerIds, emails }) => {
        const answers = [];
        for (const email of emails) {
            answers.push(await forgetContact(scope, email));
        }
        if (customerIds.length > 0) {
            await scope
                .resolve<SystemService>(SYSTEM_MODULE)
                .deleteOutsideCopies({
                    $or: customerIds.map((id) => ({
                        subject: { $like: `%${id}` },
                    })),
                    service: OutsideCopyService.Brevo,
                });
        }
        const forgotten = answers.filter(({ isForgotten }) => isForgotten);
        return {
            erased: forgotten.length,
            isDone: forgotten.length === answers.length,
        };
    },
    export: nothingToExport,
    name: PersonSourceName.Brevo,
    tables: ['outside_copy'],
};

export const measuring: PersonSource = {
    erase: async (scope, { orderIds }) => {
        const { isForgotten } = await forgetMeasuring(scope, orderIds);
        return { erased: orderIds.length, isDone: isForgotten };
    },
    export: nothingToExport,
    name: PersonSourceName.Measuring,
    tables: [],
};
