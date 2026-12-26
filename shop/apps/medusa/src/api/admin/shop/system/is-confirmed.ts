import type { MedusaContainer } from '@medusajs/framework/types';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { Channel } from '@minomarkt/shared/values/people';
import type { StaffAction } from '@minomarkt/shared/values/staff-actions';
import * as z from 'zod';

import {
    askConfirmation,
    useConfirmation,
} from '../../../../modules/staff/access/confirm.ts';
import { readBody } from '../../../../workflows/settings/input.ts';

const MaybeConfirmed = z.strictObject({
    confirmation: z.string().min(1).max(200).optional(),
});

interface AskedAction {
    readonly action: StaffAction;
    readonly body: unknown;
    readonly lines: readonly string[];
    readonly person: StaffPerson;
    readonly scope: MedusaContainer;
}

export async function isConfirmed({
    action,
    body,
    lines,
    person,
    scope,
}: AskedAction): Promise<boolean> {
    const { confirmation } = readBody(MaybeConfirmed, body ?? {});
    if (confirmation === undefined) {
        await askConfirmation(scope, person, action, {}, lines, {
            subject: null,
        });
        return false;
    }
    await useConfirmation(scope, person, confirmation, {
        action,
        channel: Channel.Dashboard,
    });
    return true;
}
