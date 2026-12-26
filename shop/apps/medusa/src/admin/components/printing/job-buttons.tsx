import { Button, Text, toast } from '@medusajs/ui';
import type { PrintingSettings } from '@minomarkt/shared/settings/printing';
import { JobState } from '@minomarkt/shared/values/order';
import { useQueryClient } from '@tanstack/react-query';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import type { PrintJobView } from '../../../workflows/printing/read/board-shape.ts';
import {
    askPrinting,
    PRINT_ADDRESSES,
    PRINT_KEYS,
    type PrintAnswer,
    printAgain,
} from '../../lib/printing/api.ts';
import { buttonsOf, JobAction } from '../../lib/printing/job-actions.ts';
import { useConfirmedAction } from '../access/use-confirmed-action.tsx';

const Changed = z.object({ id: z.string() });

interface JobButtonsProps {
    readonly job: PrintJobView;
    readonly settings: Pick<PrintingSettings, 'stationId'>;
}

export function usePrintWork() {
    const client = useQueryClient();
    const { t } = useTranslation('printing');
    const [isBusy, setIsBusy] = useState(false);

    async function work(
        ask: () => Promise<PrintAnswer<unknown>>,
    ): Promise<boolean> {
        setIsBusy(true);
        try {
            const asked = await ask();
            if (!asked.isDone) {
                toast.warning(t(asked.problem.key, asked.problem.values));
            }
            await client.invalidateQueries({ queryKey: PRINT_KEYS.board });
            return asked.isDone;
        } finally {
            setIsBusy(false);
        }
    }

    return { isBusy, work };
}

export function JobButtons({ job, settings }: JobButtonsProps) {
    const { t } = useTranslation('printing');
    const client = useQueryClient();
    const reasonId = useId();
    const { isBusy, work } = usePrintWork();
    const { isRunning, run } = useConfirmedAction();
    const buttons = buttonsOf(job, settings);
    const reasons = new Set(buttons.flatMap(({ whyNot }) => whyNot ?? []));

    async function retryUncertain(): Promise<void> {
        await run({
            address: PRINT_ADDRESSES.retry(job.id),
            confirmText: t('actions.retry'),
            title: t('states.uncertain'),
        });
        await client.invalidateQueries({ queryKey: PRINT_KEYS.board });
    }

    function act(action: JobAction): void {
        if (action === JobAction.PrintAgain) {
            void work(() => printAgain(job.orderId));
            return;
        }
        if (action === JobAction.Retry && job.state === JobState.Uncertain) {
            void retryUncertain();
            return;
        }
        void work(() =>
            askPrinting(PRINT_ADDRESSES[action](job.id), Changed, {}),
        );
    }

    return (
        <div className="flex flex-col items-start gap-y-1">
            <div className="flex flex-wrap gap-2">
                {buttons.map(({ action, whyNot }) => (
                    <Button
                        aria-describedby={whyNot ? reasonId : undefined}
                        disabled={whyNot !== null || isBusy || isRunning}
                        key={action}
                        onClick={(event) => {
                            event.stopPropagation();
                            act(action);
                        }}
                        size="small"
                        variant={
                            action === JobAction.Cancel
                                ? 'secondary'
                                : 'primary'
                        }
                    >
                        {t(`actions.${action}`)}
                    </Button>
                ))}
            </div>
            {reasons.size > 0 && (
                <Text id={reasonId} size="xsmall">
                    {[...reasons]
                        .map((reason) => t(`reasons.${reason}`))
                        .join(' ')}
                </Text>
            )}
        </div>
    );
}
