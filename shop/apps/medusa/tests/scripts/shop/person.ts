import type { MedusaContainer } from '@medusajs/framework/types';
import { Role } from '@minomarkt/shared/values/people';

import type {
    CommandAnswer,
    CommandContext,
    CommandWork,
} from '../../../src/scripts/shop-runner/define-command.ts';

export function contextWith(scope: object = {}): CommandContext {
    return {
        page: 1,
        person: {
            email: 'owner@example.test',
            id: 'staff_owner',
            name: 'Invented Owner',
            role: Role.Owner,
            secondStepDone: true,
            telegramNumbers: [],
            userId: 'user_owner',
        },
        scope: scope as MedusaContainer,
    };
}

export function onlyLook(
    work: CommandWork | undefined,
    context: CommandContext,
    input: object,
): Promise<CommandAnswer> {
    if (!work?.changes) {
        throw new Error('This command changes something.');
    }
    return work.test({ ...context, person: null }, input);
}
