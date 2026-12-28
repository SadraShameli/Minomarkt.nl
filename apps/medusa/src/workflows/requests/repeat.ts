import type {
    Context,
    InferTypeOf,
    MedusaContainer,
} from '@medusajs/framework/types';
import { ProblemCode } from '@minomarkt/shared/problems';
import { RequestForms } from '@minomarkt/shared/request-forms';
import type { RequestInput } from '@minomarkt/shared/shapes/requests';
import {
    FormKind,
    RequestBox,
    RequestFieldKind,
} from '@minomarkt/shared/values/requests';
import { subHours } from 'date-fns';

import { personKeys } from '~/lib/person-key';
import { throwProblem } from '~/lib/problem';
import { REQUESTS_MODULE } from '~/modules/requests/index';
import type { FormRequest } from '~/modules/requests/models/form-request';
import type { RequestsService } from '~/modules/requests/service';

const REPEAT_HOURS = 24;

const CONTACT_KINDS: ReadonlySet<RequestFieldKind> = new Set([
    RequestFieldKind.Email,
    RequestFieldKind.Phone,
]);

export type EarlierRequest = Pick<
    InferTypeOf<typeof FormRequest>,
    'answers' | 'box' | 'created_at' | 'id'
>;

export interface SentRequest {
    readonly box: RequestBox;
    readonly input: RequestInput;
    readonly sentAt: Date;
}

export interface Repeat {
    readonly earlier: EarlierRequest;
    readonly movesToInbox: boolean;
}

export function senderKeyOf(input: RequestInput): string {
    if (input.form === FormKind.Catering) {
        const { phoneKey } = personKeys({ phone: input.answers.phone });
        return phoneKey ?? throwProblem(ProblemCode.InvalidPhone, {});
    }
    const { emailKey } = personKeys({ email: input.answers.email });
    return emailKey ?? throwProblem(ProblemCode.InvalidEmail, {});
}

function textOf(answer: unknown): string {
    return typeof answer === 'string' || typeof answer === 'number'
        ? String(answer).trim()
        : '';
}

function hasSameAnswers(
    { answers, form }: RequestInput,
    earlier: EarlierRequest['answers'],
): boolean {
    const sent: Readonly<Record<string, unknown>> = answers;
    return RequestForms[form].fields
        .filter(({ kind }) => !CONTACT_KINDS.has(kind))
        .every(({ name }) => textOf(sent[name]) === textOf(earlier[name]));
}

function isRepeatOf(
    { box, input, sentAt }: SentRequest,
    earlier: EarlierRequest,
): boolean {
    const isThrownAway =
        earlier.box === RequestBox.Spam || earlier.box === RequestBox.Trash;
    if (box === RequestBox.Active && isThrownAway) {
        return false;
    }
    return (
        input.form === FormKind.Newsletter ||
        (earlier.created_at >= subHours(sentAt, REPEAT_HOURS) &&
            hasSameAnswers(input, earlier.answers))
    );
}

export function chooseRepeat(
    sent: SentRequest,
    earlier: readonly EarlierRequest[],
): Repeat | null {
    const matches = earlier
        .filter((request) => isRepeatOf(sent, request))
        .toSorted(
            (one, other) =>
                other.created_at.getTime() - one.created_at.getTime(),
        );
    const match =
        matches.find(({ box }) => box === RequestBox.Active) ?? matches[0];
    return match === undefined
        ? null
        : {
              earlier: match,
              movesToInbox:
                  sent.box === RequestBox.Active &&
                  match.box === RequestBox.Doubtful,
          };
}

export async function findRepeat(
    scope: MedusaContainer,
    sent: SentRequest,
    context: Context,
): Promise<Repeat | null> {
    const earlier = await scope
        .resolve<RequestsService>(REQUESTS_MODULE)
        .listFormRequests(
            { form: sent.input.form, repeat_key: senderKeyOf(sent.input) },
            {},
            context,
        );
    return chooseRepeat(sent, earlier);
}
