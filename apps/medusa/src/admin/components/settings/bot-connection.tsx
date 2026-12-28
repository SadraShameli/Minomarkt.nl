import { Button, toast } from '@medusajs/ui';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { useConfirmedAction } from '~/admin/components/access/use-confirmed-action';
import { BotState } from '~/admin/components/status/parts';
import {
    STATUS_KEY,
    useShopStatus,
} from '~/admin/components/status/read-status';

const Refreshed = z.object({
    bots: z.array(z.object({ fault: z.string().nullable() })),
});

export function BotConnection({ bot }: { readonly bot: string }) {
    const { data } = useShopStatus();
    const telegram = data?.status?.telegram;
    const found = telegram?.isRead
        ? telegram.content.bots.find(({ id }) => id === bot)
        : undefined;
    return found === undefined ? null : <BotState bot={found} />;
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
