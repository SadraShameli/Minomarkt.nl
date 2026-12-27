import { defineWidgetConfig } from '@medusajs/admin-sdk';
import type { AdminOrder, DetailWidgetProps } from '@medusajs/framework/types';
import { Button, Label, Text, Textarea } from '@medusajs/ui';
import { momentText } from '@minomarkt/shared/format';
import { OrderForStaff } from '@minomarkt/shared/shapes/order';
import { LONGEST_NOTE } from '@minomarkt/shared/values/lengths';
import { type SubmitEvent, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useLeaveQuestion } from '~/admin/components/access/use-leave-question';
import { OrderSection } from '~/admin/components/orders/order-section';
import { askOrders, ORDER_ADDRESSES } from '~/admin/lib/orders/api';
import { useOrderAnswer } from '~/admin/lib/orders/use-order-answer';

function AddNote({ orderId }: { readonly orderId: string }) {
    const id = useId();
    const key = useRef(crypto.randomUUID());
    const [isRunning, setIsRunning] = useState(false);
    const [text, setText] = useState('');
    useLeaveQuestion(text.trim() !== '');
    const { show, take } = useOrderAnswer();
    const { t } = useTranslation('orders');

    async function add(event: SubmitEvent): Promise<void> {
        event.preventDefault();
        setIsRunning(true);
        const asked = await askOrders(
            ORDER_ADDRESSES.notes(orderId),
            OrderForStaff,
            { body: { key: key.current, text: text.trim() } },
        );
        setIsRunning(false);
        if (asked.outcome === 'answered') {
            key.current = crypto.randomUUID();
            setText('');
            take(asked.answer);
        } else if (asked.outcome === 'refused') {
            show(asked.refusal);
        }
    }

    return (
        <form
            className="flex flex-col gap-y-2"
            onSubmit={(event) => void add(event)}
        >
            <Label htmlFor={id} size="small" weight="plus">
                {t('order.note')}
            </Label>
            <Textarea
                aria-describedby={`${id}-hint`}
                id={id}
                maxLength={LONGEST_NOTE}
                onChange={({ target }) => setText(target.value)}
                value={text}
            />
            <Text id={`${id}-hint`} size="small">
                {t('order.noteHint')}
            </Text>
            <Button
                className="self-start"
                disabled={text.trim() === ''}
                isLoading={isRunning}
                size="small"
                type="submit"
                variant="secondary"
            >
                {t('order.addNote')}
            </Button>
        </form>
    );
}

function Notes({ notes }: Pick<OrderForStaff, 'notes'>) {
    const { t } = useTranslation('orders');
    return notes.length === 0 ? (
        <Text size="small">{t('empty.notes')}</Text>
    ) : (
        <ul className="flex flex-col gap-y-3">
            {notes.map((note) => (
                <li key={note.id}>
                    <Text
                        className="whitespace-pre-wrap"
                        dir="auto"
                        size="small"
                        weight={note.fromCustomer ? 'plus' : 'regular'}
                    >
                        {note.text}
                    </Text>
                    <Text className="text-ui-fg-subtle" size="small">
                        {[
                            note.fromCustomer
                                ? t('order.customerNote')
                                : (note.person?.name ?? t('order.system')),
                            momentText(note.at),
                        ].join(' · ')}
                    </Text>
                    {note.visibleToCustomer && !note.fromCustomer && (
                        <Text size="small">{t('order.customerSees')}</Text>
                    )}
                </li>
            ))}
        </ul>
    );
}

export default function OrderNotes({
    data: { id },
}: DetailWidgetProps<AdminOrder>) {
    return (
        <OrderSection orderId={id} title="notes">
            {({ notes }) => (
                <>
                    <Notes notes={notes} />
                    <AddNote orderId={id} />
                </>
            )}
        </OrderSection>
    );
}

export const config = defineWidgetConfig({
    id: 'order-notes',
    zone: 'order.details.side',
});
