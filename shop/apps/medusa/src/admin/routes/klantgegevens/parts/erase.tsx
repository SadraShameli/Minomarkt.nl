import { Button, toast } from '@medusajs/ui';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { useConfirmedAction } from '../../../components/access/use-confirmed-action.tsx';
import {
    ERASE_ADDRESS,
    type PersonToHandle,
    PRIVACY_KEY,
} from '../../../lib/customers/data-api.ts';

const Asked = z.object({ waitsForOrders: z.boolean() });

interface ErasePersonProps {
    readonly isDisabled: boolean;
    readonly onDone: () => void;
    readonly person: PersonToHandle;
}

export function ErasePerson({ isDisabled, onDone, person }: ErasePersonProps) {
    const { t } = useTranslation('customers');
    const client = useQueryClient();
    const { isRunning, run } = useConfirmedAction();

    async function erase(): Promise<void> {
        const outcome = await run({
            address: ERASE_ADDRESS,
            body: { ...person },
            confirmText: t('data.erase.confirm'),
            title: t('data.erase.question'),
        });
        if (!outcome.isDone) {
            return;
        }
        const { waitsForOrders } = Asked.parse(outcome.answer);
        toast.success(
            t(waitsForOrders ? 'data.erase.waits' : 'data.erase.started'),
        );
        await client.invalidateQueries({ queryKey: PRIVACY_KEY });
        onDone();
    }

    return (
        <Button
            disabled={isDisabled}
            isLoading={isRunning}
            onClick={() => void erase()}
            size="small"
            variant="secondary"
        >
            {t('data.erase.button')}
        </Button>
    );
}
