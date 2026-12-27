import { createStep, StepResponse } from '@medusajs/framework/workflows-sdk';

import { refuseUsedNumbers, requireMember, staffOf } from './staff-rules.ts';

export interface SaveNumbersInput {
    readonly staffId: string;
    readonly telegramNumbers: readonly string[] | null;
}

export const saveNumbersStep = createStep(
    'save-staff-numbers',
    async ({ staffId, telegramNumbers }: SaveNumbersInput, { container }) => {
        if (telegramNumbers === null) {
            return new StepResponse({ fields: [] as string[] }, null);
        }
        await refuseUsedNumbers(container, telegramNumbers, staffId);
        const { accounts } = await requireMember(container, staffId);
        const staff = staffOf(container);
        const kept = new Set(
            accounts.map(({ telegram_user_id }) => telegram_user_id),
        );
        const gone = accounts.filter(
            ({ telegram_user_id }) =>
                !telegramNumbers.includes(telegram_user_id),
        );
        const added = await staff.createStaffAccounts(
            telegramNumbers
                .filter((number) => !kept.has(number))
                .map((number) => ({
                    staff_member_id: staffId,
                    telegram_user_id: number,
                })),
        );
        await staff.deleteStaffAccounts(gone.map(({ id }) => id));
        const hasChanged = added.length > 0 || gone.length > 0;
        return new StepResponse(
            { fields: hasChanged ? ['telegramNumbers'] : [] },
            {
                added: added.map(({ id }) => id),
                gone: gone.map(({ id, telegram_user_id }) => ({
                    id,
                    staff_member_id: staffId,
                    telegram_user_id,
                })),
            },
        );
    },
    async (done, { container }) => {
        if (done) {
            const staff = staffOf(container);
            await staff.deleteStaffAccounts(done.added);
            await staff.createStaffAccounts(done.gone);
        }
    },
);
