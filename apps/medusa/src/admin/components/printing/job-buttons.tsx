import { Button, Text, toast } from '@medusajs/ui';
import type { PrintingSettings } from '@minomarkt/shared/settings/printing';
import { JobState } from '@minomarkt/shared/values/order';
import { useQueryClient } from '@tanstack/react-query';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';

import {
    type ConfirmedAction,
    useConfirmedAction,
} from '~/admin/components/access/use-confirmed-action';
import {
    explainPrintProblem,
    forgetRequest,
    PRINT_ADDRESSES,
    PRINT_KEYS,
    requestIdOf,
} from '~/admin/lib/printing/api';
import { buttonsOf, JobAction } from '~/admin/lib/printing/job-actions';
import type { PrintJobView } from '~/workflows/printing/read/board-shape';

interface JobButtonsProps {
    readonly job: PrintJobView;
    readonly settings: Pick<PrintingSettings, 'stationId'>;
}

export function usePrintWork() {
    const client = useQueryClient();
    const { t } = useTranslation('printing');
    const { isRunning, run } = useConfirmedAction();

    async function work(action: ConfirmedAction) {
        const outcome = await run({
            onRefused: (problem, isUnanswered) => {
                const { key, values } = explainPrintProblem(
                    problem,
                    isUnanswered,
                );
                toast.warning(t(key, values));
            },
            ...action,
        });
        await client.invalidateQueries({ queryKey: PRINT_KEYS.board });
        return outcome;
    }

    async function printAgain(orderId: string): Promise<void> {
        const outcome = await work({
            address: PRINT_ADDRESSES.jobs,
            body: { orderId, requestId: requestIdOf(orderId) },
            title: t('actions.print_again'),
        });
        if ('problem' in outcome && outcome.problem !== null) {
            forgetRequest(orderId);
        }
    }

    return { isRunning, printAgain, work };
}

export function JobButtons({ job, settings }: JobButtonsProps) {
    const { t } = useTranslation('printing');
    const reasonId = useId();
    const { isRunning, printAgain, work } = usePrintWork();
    const buttons = buttonsOf(job, settings);
    const reasons = new Set(buttons.flatMap(({ whyNot }) => whyNot ?? []));

    async function act(action: JobAction): Promise<void> {
        if (action === JobAction.PrintAgain) {
            await printAgain(job.orderId);
            return;
        }
        const isUncertain = job.state === JobState.Uncertain;
        await work({
            address: PRINT_ADDRESSES[action](job.id),
            confirmText: t(`actions.${action}`),
            title: t(isUncertain ? 'states.uncertain' : `actions.${action}`),
        });
    }

    return (
        <div className="flex flex-col items-start gap-y-1">
            <div className="flex flex-wrap gap-2">
                {buttons.map(({ action, whyNot }) => (
                    <Button
                        aria-describedby={whyNot ? reasonId : undefined}
                        disabled={whyNot !== null || isRunning}
                        key={action}
                        onClick={(event) => {
                            event.stopPropagation();
                            void act(action);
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
