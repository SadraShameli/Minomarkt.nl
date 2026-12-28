import type { MedusaContainer } from '@medusajs/framework/types';
import { DetailFault, ProblemCode } from '@minomarkt/shared/problems';
import type { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { throwProblem } from '~/lib/problem';
import { readSettings } from '~/modules/system/settings/read';

import { readUsable } from './person-message';

export async function requireMailOn(kind: MessageKind): Promise<void> {
    const { kinds } = await readSettings(SettingGroup.Messages);
    const isMailOn = kinds[kind];
    if (!isMailOn) {
        throwProblem(ProblemCode.MessageOff, { kind });
    }
}

export async function requireUsableEmail(
    scope: MedusaContainer,
    typed: string | null,
): Promise<void> {
    const { email } = await readUsable(scope, { email: typed });
    if (email === null) {
        throwProblem(ProblemCode.DetailsMissing, {
            fields: [{ fault: DetailFault.Required, field: 'email' }],
        });
    }
}
