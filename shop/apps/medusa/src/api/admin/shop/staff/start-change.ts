import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import * as z from 'zod';

import { requireStaff } from '../../../../modules/staff/access/require-staff.ts';
import { readBody } from '../../../../workflows/settings/input.ts';
import {
    askStaffChange,
    confirmStaffChange,
    type StaffAnswer,
    type StaffChange,
    type StaffWork,
} from '../../../../workflows/staff/change-staff.ts';

const Confirmed = z.strictObject({ confirmation: z.string().min(1).max(200) });

export const NoDetails = z.strictObject({});

export async function startStaffChange<Details extends z.ZodType>(
    { auth_context: auth, body, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<StaffAnswer>,
    expected: { readonly staffId?: string; readonly work: StaffWork },
    details: Details,
    changeOf: (given: z.output<Details>) => StaffChange,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.StaffChange);
    const confirmed = Confirmed.safeParse(body);
    const answer = confirmed.success
        ? await confirmStaffChange(
              scope,
              person,
              confirmed.data.confirmation,
              expected,
          )
        : await askStaffChange(
              scope,
              person,
              changeOf(readBody(details, body ?? {})),
          );
    response.set('cache-control', 'no-store').json(answer);
}
