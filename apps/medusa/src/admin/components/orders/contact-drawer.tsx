import { toast } from '@medusajs/ui';
import type { OrderForStaff } from '@minomarkt/shared/shapes/order';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useConfirmedAction } from '~/admin/components/access/use-confirmed-action';
import { Refusal } from '~/admin/components/problem-text/orders';
import {
    ORDER_ADDRESSES,
    type OrderRefusal,
    refusalOf,
} from '~/admin/lib/orders/api';
import { useOrderAnswer } from '~/admin/lib/orders/use-order-answer';

import {
    ContactFields,
    type ContactTexts,
    isOtherContact,
    readContact,
} from './contact-fields';
import { FormDrawer } from './form-drawer';

interface ContactDrawerProps {
    readonly onClose: () => void;
    readonly order: Pick<OrderForStaff, 'contact' | 'id' | 'number' | 'state'>;
}

export function ContactDrawer({ onClose, order }: ContactDrawerProps) {
    const { contact, number, state } = order;
    const stored: ContactTexts = { ...contact, email: contact.email ?? '' };
    const [texts, setTexts] = useState(stored);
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
        <FormDrawer
            description={t('contact.explanation')}
            isReady={read.contact !== undefined}
            isRunning={isRunning}
            isTyped={isOtherContact(texts, stored)}
            onClose={onClose}
            onSave={save}
            saveText={t('contact.save')}
            title={t('contact.title', { number })}
        >
            <Refusal refusal={refusal} />
            <ContactFields onChange={setTexts} texts={texts} />
        </FormDrawer>
    );
}
