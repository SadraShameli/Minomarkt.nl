import { OutsideCopyService } from '@minomarkt/shared/values/staff-actions';

import { SYSTEM_MODULE } from '../../../modules/system/index.ts';
import type { SystemService } from '../../../modules/system/service.ts';
import { forgetMeasuring } from '../../measuring/forget.ts';
import { forgetContact } from '../../newsletter/forget-contact.ts';
import {
    done,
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
        if (orderIds.length > 0) {
            await forgetMeasuring(scope, orderIds);
        }
        return done(orderIds.length);
    },
    export: nothingToExport,
    name: PersonSourceName.Measuring,
    tables: [],
};
