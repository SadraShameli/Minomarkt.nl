import { Button, Text, toast } from '@medusajs/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { askShop } from '../access/ask-shop.ts';
import { useConfirmedAction } from '../access/use-confirmed-action.tsx';

export const BOTS_KEY = ['shop', 'bots'] as const;

const STATUS_KEY = [...BOTS_KEY, 'status'] as const;

const Bots = z.object({
    status: z.object({
        telegram: z.discriminatedUnion('isRead', [
            z.object({
                content: z.object({
                    bots: z.array(
                        z.object({
                            connection: z.enum([
                                'connected',
                                'disconnected',
                                'no_key',
                                'off',
                                'unknown',
                            ]),
                            id: z.string(),
                            lastError: z.string().nullable(),
                            name: z.string().nullable(),
                            waiting: z.number().nullable(),
                        }),
                    ),
                }),
                isRead: z.literal(true),
            }),
            z.object({ isRead: z.literal(false) }),
        ]),
    }),
});

const Refreshed = z.object({
    bots: z.array(z.object({ fault: z.string().nullable() })),
});

async function readBots() {
    const asked = await askShop('/admin/shop/status');
    if (!asked.isDone) {
        throw new Error('The status could not be read');
    }
    const { telegram } = Bots.parse(asked.answer).status;
    return telegram.isRead ? telegram.content.bots : [];
}

export function BotConnection({ bot }: { readonly bot: string }) {
    const { t } = useTranslation('settings');
    const { data = [] } = useQuery({
        queryFn: readBots,
        queryKey: STATUS_KEY,
    });
    const found = data.find(({ id }) => id === bot);
    if (!found) {
        return null;
    }
    const { connection, lastError, name, waiting } = found;
    return (
        <div className="flex flex-col gap-y-1">
            {name !== null && (
                <Text size="small">{t('notices.telegram.name', { name })}</Text>
            )}
            <Text size="small">
                {t('notices.telegram.connection', {
                    state: t(`notices.telegram.${connection}`),
                })}
            </Text>
            {waiting !== null && waiting > 0 && (
                <Text size="small">
                    {t('notices.telegram.waiting', { number: waiting })}
                </Text>
            )}
            {lastError !== null && (
                <Text size="small">
                    {t('notices.telegram.lastError', { error: lastError })}
                </Text>
            )}
        </div>
    );
}

export function BotButtons() {
    const { t } = useTranslation('settings');
    const { isRunning, run } = useConfirmedAction();
    const client = useQueryClient();

    async function refresh(work: 'commands' | 'connect', title: string) {
        const done = await run({
            address: `/admin/shop/telegram/${work}`,
            title,
        });
        if (done.isDone) {
            const isGood = Refreshed.safeParse(done.answer).data?.bots.every(
                ({ fault }) => fault === null,
            );
            if (isGood === false) {
                toast.warning(t('notices.telegram.refreshFailed'));
            } else {
                toast.success(t('notices.telegram.refreshed'));
            }
            await client.invalidateQueries({ queryKey: STATUS_KEY });
        }
    }

    const names = {
        commands: t('notices.telegram.refreshCommands'),
        connect: t('notices.telegram.refreshConnection'),
    };
    return (
        <div className="flex flex-wrap gap-2">
            {(['connect', 'commands'] as const).map((work) => (
                <Button
                    isLoading={isRunning}
                    key={work}
                    onClick={() => void refresh(work, names[work])}
                    size="small"
                    type="button"
                    variant="secondary"
                >
                    {names[work]}
                </Button>
            ))}
        </div>
    );
}
