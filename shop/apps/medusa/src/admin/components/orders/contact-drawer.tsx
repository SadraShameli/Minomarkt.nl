import { Button, Drawer, toast } from '@medusajs/ui';
import type { OrderForStaff } from '@minomarkt/shared/shapes/order';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import {
    ORDER_ADDRESSES,
    type OrderRefusal,
    refusalOf,
} from '~/admin/lib/orders/api';
import { useOrderAnswer } from '~/admin/lib/orders/use-order-answer';

import { useConfirmedAction } from '../access/use-confirmed-action.tsx';
import {
    ContactFields,
    type ContactTexts,
    readContact,
} from './contact-fields.tsx';
import { Refusal } from './refund-modal/refusal.tsx';

interface ContactDrawerProps {
    readonly onClose: () => void;
    readonly order: Pick<OrderForStaff, 'contact' | 'id' | 'number' | 'state'>;
}

export function ContactDrawer({ onClose, order }: ContactDrawerProps) {
    const { contact, number, state } = order;
    const [texts, setTexts] = useState<ContactTexts>({
        ...contact,
        email: contact.email ?? '',
    });
    const [refusal, setRefusal] = useState<OrderRefusal | null>(null);
    const { isRunning, run } = useConfirmedAction();
    const { refresh, takeAnswer } = useOrderAnswer();
    const { t } = useTranslation('orders');
    const read = readContact(texts);

    async function save(): Promise<void> {
        setRefusal(null);
        const changed = await run({
            address: ORDER_ADDRESSES.change(order.id),
            body: { contact: read.contact, seenState: state, work: 'contact' },
            cancelText: t('cancel.back'),
            confirmText: t('contact.save'),
            onRefused: (problem, isUnanswered) => {
                setRefusal(refusalOf(problem, isUnanswered));
                refresh();
            },
            title: t('contact.title', { number }),
        });
        if (changed.isDone) {
            takeAnswer(changed.answer);
            toast.success(t('answers.contact'));
            onClose();
        }
    }

    return (
        <Drawer onOpenChange={(open) => !open && onClose()} open>
            <Drawer.Content>
                <Drawer.Header>
                    <Drawer.Title>
                        {t('contact.title', { number })}
                    </Drawer.Title>
                    <Drawer.Description>
                        {t('contact.explanation')}
                    </Drawer.Description>
                </Drawer.Header>
                <Drawer.Body className="flex flex-col gap-y-4">
                    <Refusal refusal={refusal} />
                    <ContactFields onChange={setTexts} texts={texts} />
                </Drawer.Body>
                <Drawer.Footer>
                    <Drawer.Close asChild>
                        <Button variant="secondary">{t('refund.back')}</Button>
                    </Drawer.Close>
                    <Button
                        disabled={read.contact === undefined}
                        isLoading={isRunning}
                        onClick={() => void save()}
                    >
                        {t('contact.save')}
                    </Button>
                </Drawer.Footer>
            </Drawer.Content>
        </Drawer>
    );
}
