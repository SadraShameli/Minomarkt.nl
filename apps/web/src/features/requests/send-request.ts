'use server';

import { cleanPhone } from '@minomarkt/shared/phone';
import { DetailFault, ProblemCode } from '@minomarkt/shared/problems';
import { requestFaults } from '@minomarkt/shared/request-faults';
import { RequestForms } from '@minomarkt/shared/request-forms';
import { RequestInput } from '@minomarkt/shared/shapes/requests';
import { FormKind } from '@minomarkt/shared/values/requests';
import { headers } from 'next/headers';
import * as z from 'zod';

import { checkHuman, HumanState } from '~/server/human-check';
import { sendRequest, signUpForNewsletter } from '~/server/shop';

import { FORM_FIELD, type FormState, TRAP_FIELD } from './form-names';
import type { RequestAnswer } from './texts';

const SentForm = z.object({
    answers: z.record(z.string(), z.string()),
    form: z.enum(FormKind),
    proof: z.string().nullable(),
    trap: z.string(),
});

export type SentForm = z.infer<typeof SentForm>;

function refuse(field: string): RequestAnswer {
    return {
        code: ProblemCode.DetailsMissing,
        values: { fields: [{ fault: DetailFault.Invalid, field }] },
    };
}

async function readPage(): Promise<string> {
    const page = (await headers()).get('referer') ?? '';
    return URL.canParse(page) ? new URL(page).pathname : '';
}

export async function submitRequest(sent: SentForm): Promise<RequestAnswer> {
    const parsed = SentForm.safeParse(sent);
    if (!parsed.success) {
        return refuse('form');
    }
    const faults = requestFaults(
        parsed.data.form,
        parsed.data.answers,
        cleanPhone,
    );
    if (faults.length > 0) {
        return {
            code: ProblemCode.DetailsMissing,
            values: { fields: faults },
        };
    }
    const { proof, ...filled } = parsed.data;
    const input = RequestInput.safeParse({
        ...filled,
        isProven: false,
        page: await readPage(),
    });
    if (!input.success) {
        return refuse('form');
    }
    const state = await checkHuman(proof, filled.form);
    input.data.isProven =
        state === HumanState.NotAsked || state === HumanState.Passed;
    return input.data.form === FormKind.Newsletter
        ? signUpForNewsletter(input.data)
        : sendRequest(input.data);
}

export async function submitWithoutScripts(
    _earlier: FormState,
    data: FormData,
): Promise<FormState> {
    const form = z.enum(FormKind).safeParse(data.get(FORM_FIELD));
    if (!form.success) {
        return { answer: refuse(FORM_FIELD), answers: {} };
    }
    const read = (name: string): string => {
        const value = data.get(name);
        return typeof value === 'string' ? value : '';
    };
    const answers = Object.fromEntries(
        RequestForms[form.data].fields.map(({ name }) => [name, read(name)]),
    );
    return {
        answer: await submitRequest({
            answers,
            form: form.data,
            proof: null,
            trap: read(TRAP_FIELD),
        }),
        answers,
    };
}
