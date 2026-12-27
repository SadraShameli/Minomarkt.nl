import { toast } from '@medusajs/ui';
import { ProblemCode } from '@minomarkt/shared/problems';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import {
    type ConfirmedAction,
    useConfirmedAction,
} from '~/admin/components/access/use-confirmed-action';
import { CUSTOMERS_KEY } from '~/admin/lib/customers/api';

export function useCorrection() {
    const { t } = useTranslation('customers');
    const client = useQueryClient();
    const { isRunning, run } = useConfirmedAction();

    async function correct(action: ConfirmedAction): Promise<unknown> {
        const outcome = await run(action);
        if (!outcome.isDone) {
            if (
                'problem' in outcome &&
                outcome.problem?.code === ProblemCode.ChangedMeanwhile
            ) {
                await client.invalidateQueries({ queryKey: CUSTOMERS_KEY });
            }
            return null;
        }
        toast.success(t('account.saved'));
        await client.invalidateQueries({ queryKey: CUSTOMERS_KEY });
        return outcome.answer;
    }

    return { correct, isRunning };
}
