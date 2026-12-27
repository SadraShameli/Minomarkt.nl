import { Button, Container, Heading, Text } from '@medusajs/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { LIVE_QUERY } from '~/admin/lib/fresh';
import { askShop } from '../access/ask-shop.ts';
import { useConfirmedAction } from '../access/use-confirmed-action.tsx';

const RESTART_ADDRESS = '/admin/shop/system/restart';
const RESTART_KEY = ['shop', 'restart'] as const;
const TIME_BETWEEN_LOOKS = 5000;

const Refreshed = z.object({ unanswered: z.array(z.string()) });
const Programs = z.array(z.enum(['worker', 'web', 'medusa']));
const Progress = z.object({
    restart: z
        .object({
            back: Programs,
            isReady: z.boolean(),
            missing: Programs,
            waiting: Programs,
        })
        .nullable(),
});

type Progress = z.infer<typeof Progress>['restart'];

async function readProgress(): Promise<Progress> {
    const read = await askShop(RESTART_ADDRESS, { isOwnRefresh: true });
    if (!read.isDone) {
        throw new Error('The restart cannot be read now');
    }
    return Progress.parse(read.answer).restart;
}

function isRunning(progress: Progress | undefined): boolean {
    return progress != null && !progress.isReady;
}

export function RestartProgress() {
    const { t } = useTranslation('settings');
    const { data, isError } = useQuery({
        queryFn: readProgress,
        queryKey: RESTART_KEY,
        refetchInterval: ({ state }) =>
            isRunning(state.data) || state.status === 'error'
                ? TIME_BETWEEN_LOOKS
                : false,
        ...LIVE_QUERY,
    });
    if (data == null) {
        return isError ? <Text size="small">{t('system.away')}</Text> : null;
    }
    const states = [
        ['back', data.back],
        ['waiting', data.waiting],
        ['missing', data.missing],
    ] as const;
    return (
        <div className="flex flex-col gap-y-1" role="status">
            {isError && <Text size="small">{t('system.away')}</Text>}
            {data.isReady ? (
                <Text size="small">{t('system.ready')}</Text>
            ) : (
                states.flatMap(([state, programs]) =>
                    programs.map((program) => (
                        <Text key={program} size="small">
                            {t(`system.${state}`, {
                                program: t(`system.programs.${program}`),
                            })}
                        </Text>
                    )),
                )
            )}
        </div>
    );
}

export function RestartAction() {
    const { t } = useTranslation('settings');
    const client = useQueryClient();
    const { isRunning: isAsking, run } = useConfirmedAction();

    async function start(): Promise<void> {
        await run({ address: RESTART_ADDRESS, title: t('system.restart') });
        await client.invalidateQueries({ queryKey: RESTART_KEY });
    }

    return (
        <div className="flex flex-col items-start gap-y-2">
            <Text size="small">{t('system.restartExplanation')}</Text>
            <Button
                isLoading={isAsking}
                onClick={() => void start()}
                type="button"
                variant="secondary"
            >
                {t('system.restart')}
            </Button>
            <RestartProgress />
        </div>
    );
}

function RefreshAction() {
    const { t } = useTranslation('settings');
    const [isEmptied, setIsEmptied] = useState<boolean | null>(null);
    const { isRunning: isAsking, run } = useConfirmedAction();

    async function start(): Promise<void> {
        setIsEmptied(null);
        const done = await run({
            address: '/admin/shop/system/refresh',
            title: t('system.refresh'),
        });
        if (done.isDone) {
            const { unanswered } = Refreshed.parse(done.answer);
            setIsEmptied(unanswered.length === 0);
        }
    }

    return (
        <div className="flex flex-col items-start gap-y-2">
            <Text size="small">{t('system.refreshExplanation')}</Text>
            <Button
                isLoading={isAsking}
                onClick={() => void start()}
                type="button"
                variant="secondary"
            >
                {t('system.refresh')}
            </Button>
            {isEmptied !== null && (
                <Text role="status" size="small">
                    {t(isEmptied ? 'system.emptied' : 'system.unanswered')}
                </Text>
            )}
        </div>
    );
}

export function SystemActions() {
    const { t } = useTranslation('settings');
    return (
        <Container className="flex flex-col gap-y-6">
            <Heading level="h2">{t('system.title')}</Heading>
            <RefreshAction />
            <RestartAction />
        </Container>
    );
}
