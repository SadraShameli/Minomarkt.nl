import type { InferTypeOf } from '@medusajs/framework/types';
import type { MailRequest } from '@minomarkt/emails/lib/values';
import { RequestForms } from '@minomarkt/shared/shapes/requests';
import type { FormKind } from '@minomarkt/shared/values/requests';
import { z } from 'zod';

import type { FormRequest } from '~/modules/requests/models/form-request';

const Answer = z.coerce.string();

export type RequestRow = Omit<InferTypeOf<typeof FormRequest>, 'events'>;

function shownAnswers(form: FormKind, answers: RequestRow['answers']) {
    const { fields, oldFields } = RequestForms[form];
    return [
        ...fields.map(({ label, name }) => ({ label, value: answers[name] })),
        ...oldFields.map(({ label, oldNumber }) => ({
            label,
            value: answers[oldNumber],
        })),
    ].flatMap(({ label, value }) =>
        value === undefined || value === null || value === ''
            ? []
            : [{ label, value: Answer.parse(value) }],
    );
}

export function showRequest({
    answers,
    box,
    created_at: sentAt,
    email,
    form,
    id,
    name,
    page,
    phone,
}: RequestRow): MailRequest {
    return {
        answers: shownAnswers(form, answers),
        box,
        email,
        form,
        id,
        name: name ?? '',
        page: page ?? '',
        phone,
        sentAt: new Date(sentAt).toISOString(),
    };
}
