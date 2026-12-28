import { Button, Checkbox, Text } from '@medusajs/ui';
import type { OrderInShort } from '@minomarkt/shared/shapes/order';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

const MOST_ORDERS = 50;

export function useSelection(listed: readonly OrderInShort[]) {
    const [ids, setIds] = useState<ReadonlySet<string>>(new Set());
    const chosen = listed.filter(({ id }) => ids.has(id)).slice(0, MOST_ORDERS);
    return {
        chosen,
        choose: (wanted: readonly string[]) => setIds(new Set(wanted)),
        clear: () => setIds(new Set()),
        isChosen: (id: string) => ids.has(id),
        isFull: chosen.length >= MOST_ORDERS,
        toggle: (id: string) =>
            setIds(
                (before) =>
                    new Set(
                        before.has(id)
                            ? [...before].filter((other) => other !== id)
                            : [...before, id],
                    ),
            ),
    };
}

export type Selection = ReturnType<typeof useSelection>;

export function Tick({
    order: { id, number },
    selection: { isChosen, isFull, toggle },
}: {
    readonly order: Pick<OrderInShort, 'id' | 'number'>;
    readonly selection: Selection;
}) {
    const { t } = useTranslation('orders');
    return (
        <Checkbox
            aria-label={t('board.choose', { number })}
            checked={isChosen(id)}
            disabled={isFull && !isChosen(id)}
            onCheckedChange={() => toggle(id)}
        />
    );
}

export function ChooseReady({
    ready,
    selection,
}: {
    readonly ready: readonly string[];
    readonly selection: Selection;
}) {
    const { t } = useTranslation('orders');
    return (
        <div className="flex flex-wrap items-center gap-2">
            {ready.length === 0 ? (
                <Text size="small">{t('empty.handOver')}</Text>
            ) : (
                <Button
                    onClick={() =>
                        selection.choose(ready.slice(0, MOST_ORDERS))
                    }
                    size="small"
                    variant="secondary"
                >
                    {t('board.chooseReady', { count: ready.length })}
                </Button>
            )}
            {selection.chosen.length > 0 && (
                <Button
                    onClick={selection.clear}
                    size="small"
                    variant="transparent"
                >
                    {t('board.clear')}
                </Button>
            )}
        </div>
    );
}
