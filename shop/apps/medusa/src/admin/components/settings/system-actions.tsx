import { Button, Text, toast } from '@medusajs/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { askShop } from '../access/ask-shop.ts';
import { useConfirmedAction } from '../access/use-confirmed-action.tsx';

const RESTART = '/admin/shop/system/restart';
const RESTART_KEY = ['shop', 'restart'] as const;
const LOOK_EVERY_MS = 5000;

const Progress = z.object({
    isBusy: z.boolean(),
    programs: z.array(
        z.object({
            name: z.enum(['worker', 'web', 'medusa']),
            state: z.enum(['away', 'back', 'waiting']),
        }),
    ),
});

const Refreshed = z.object({ unanswered: z.array(z.enum(['shop', 'site'])) });

async function readProgress() {
    const asked = await askShop(RESTART);
    if (!asked.isDone) {
        throw new Error('The restart could not be read');
    }
    return Progress.parse(asked.answer);
}

export function RestartButton() {
    const { t } = useTranslation('settings');
    const { isRunning, run } = useConfirmedAction();
    const client = useQueryClient();
    const { data } = useQuery({
        queryFn: readProgress,
        queryKey: RESTART_KEY,
        refetchInterval: ({ state }) =>
            state.data?.isBusy === true ? LOOK_EVERY_MS : false,
        retry: false,
    });

    async function restart(): Promise<void> {
        const started = await run({
            address: RESTART,
            title: t('system.restart'),
        });
        if (started.isDone) {
            client.setQueryData(RESTART_KEY, Progress.parse(started.answer));
        }
    }

    return (
        <div className="flex flex-col items-start gap-y-3">
            <Button
                disabled={data?.isBusy === true}
                isLoading={isRunning}
                onClick={() => void restart()}
                type="button"
                variant="secondary"
            >
                {t('system.restart')}
            </Button>
            {data !== undefined && data.programs.length > 0 && (
                <ul aria-live="polite" className="flex flex-col gap-y-1">
                    {data.programs.map(({ name, state }) => (
                        <li key={name}>
                            <Text size="small">
                                {t(`system.${name}`)}: {t(`system.${state}`)}
                            </Text>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}

export function RefreshButton() {
    const { t } = useTranslation('settings');
    const { isRunning, run } = useConfirmedAction();

    async function refresh(): Promise<void> {
        const done = await run({
            address: '/admin/shop/system/refresh',
            title: t('system.refresh'),
        });
        if (!done.isDone) {
            return;
        }
        const { unanswered } = Refreshed.parse(done.answer);
        if (unanswered.length === 0) {
            toast.success(t('system.refreshed'));
            return;
        }
        const places = unanswered
            .map((place) => t(`system.${place}`))
            .join(', ');
        toast.warning(t('system.refreshedInPart', { places }));
    }

    return (
        <Button
            isLoading={isRunning}
            onClick={() => void refresh()}
            type="button"
            variant="secondary"
        >
            {t('system.refresh')}
        </Button>
    );
}
