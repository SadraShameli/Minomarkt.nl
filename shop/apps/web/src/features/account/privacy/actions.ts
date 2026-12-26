'use server';

import { ProblemCode } from '@minomarkt/shared/problems';
import type { Refusal } from '@minomarkt/shared/shapes/answers';
import { Id } from '@minomarkt/shared/shapes/basics';
import {
    type PrivacyAsked,
    PrivacyInput,
} from '@minomarkt/shared/shapes/privacy';
import type * as z from 'zod';

import { askPrivacy } from '~/server/shop';

import type { AnotherCustomer } from '../form-answer';
import { forOwnerOfForm } from '../server/own-form';

const PrivacyForm = PrivacyInput.extend({ customerId: Id });
type PrivacyForm = z.infer<typeof PrivacyForm>;

export async function submitPrivacy(
    form: PrivacyForm,
): Promise<AnotherCustomer | PrivacyAsked | Refusal> {
    const input = PrivacyForm.safeParse(form);
    if (!input.success) {
        return { code: ProblemCode.Busy, values: {} };
    }
    const { customerId, kind } = input.data;
    return forOwnerOfForm(customerId, () => askPrivacy({ kind }));
}
