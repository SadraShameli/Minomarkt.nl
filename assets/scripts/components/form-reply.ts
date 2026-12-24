import * as z from 'zod/mini';

import { ToastType } from '~/scripts/types';
import { Patience, requestJson } from '~/scripts/utils';

import { writeTokens } from './form-tokens';

export enum FormReplyStatus {
    Sent = 'sent',
    Rejected = 'rejected',
    Expired = 'expired',
    Elsewhere = 'elsewhere',
}

const replySchema = z.object({
    html: z.string(),
    status: z.enum(FormReplyStatus),
    toast: z.nullable(
        z.object({
            link: z.optional(z.string()),
            message: z.string(),
            type: z.enum(ToastType),
        }),
    ),
    tokens: z.record(z.string(), z.string()),
    url: z.string(),
});

export type FormReply = z.infer<typeof replySchema>;

async function post(
    form: HTMLFormElement,
    submitter: HTMLElement | null,
): Promise<FormReply> {
    const address = new URL(
        submitter?.getAttribute('formaction') ??
            form.getAttribute('action') ??
            '',
        window.location.href,
    );
    address.hash = '';
    const body = new FormData(form);
    if (submitter instanceof HTMLButtonElement && submitter.name !== '') {
        body.append(submitter.name, submitter.value);
    }

    const { payload } = await requestJson(address, {
        body,
        headers: { Accept: 'application/json' },
        method: 'POST',
        patience: Patience.Form,
    });

    return replySchema.parse(payload);
}

export async function sendForm(
    form: HTMLFormElement,
    submitter: HTMLElement | null,
): Promise<FormReply> {
    const reply = await post(form, submitter);
    if (reply.status !== FormReplyStatus.Expired) {
        return reply;
    }

    writeTokens(form, reply.tokens);
    const second = await post(form, submitter);
    if (second.status === FormReplyStatus.Expired) {
        throw new Error('The renewed form was refused');
    }

    return second;
}
