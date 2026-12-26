import { cleanPhone } from '@minomarkt/shared/phone';
import { DetailFault, ProblemCode } from '@minomarkt/shared/problems';
import { Id } from '@minomarkt/shared/shapes/basics';
import { z } from 'zod';

import { throwProblem } from '../../lib/problem.ts';
import type { PersonQuestion } from './read/person-data.ts';

export const AskedPerson = z.object({
    contact: z.string().trim().min(1).max(200),
    isChecked: z.boolean().default(false),
    leaveOut: z.array(Id).max(1000).default([]),
});

export type AskedPerson = z.infer<typeof AskedPerson>;

function refuseContact(): never {
    return throwProblem(ProblemCode.DetailsMissing, {
        fields: [{ fault: DetailFault.Invalid, field: 'contact' }],
    });
}

export function questionOf({
    contact,
    leaveOut = [],
}: Pick<AskedPerson, 'contact'> &
    Partial<Pick<AskedPerson, 'leaveOut'>>): PersonQuestion {
    if (contact.includes('@')) {
        const email = z.email().safeParse(contact.trim().toLowerCase());
        return email.success
            ? { email: email.data, leaveOut }
            : refuseContact();
    }
    const phone = cleanPhone(contact);
    return phone === null
        ? refuseContact()
        : { leaveOut, provenPhone: phone };
}
