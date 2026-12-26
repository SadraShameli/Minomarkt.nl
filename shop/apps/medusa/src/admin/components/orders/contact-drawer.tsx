import { Button, Drawer, Input, Label, Text, toast } from '@medusajs/ui';
import { cleanPhone } from '@minomarkt/shared/phone';
import type { OrderForStaff } from '@minomarkt/shared/shapes/order';
import { ContactInput } from '@minomarkt/shared/shapes/people';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';

import {
    ORDER_ADDRESSES,
    type OrderRefusal,
    refusalOf,
} from '../../lib/orders/api.ts';
import { useOrderAnswer } from '../../lib/orders/use-order-answer.ts';
import { useConfirmedAction } from '../access/use-confirmed-action.tsx';
import { CALM_WHEN_WRONG } from '../settings/field-frame.tsx';
import { Refusal } from './refund-modal/refusal.tsx';

interface ContactDrawerProps {
    readonly onClose: () => void;
    readonly order: Pick<OrderForStaff, 'contact' | 'id' | 'number' | 'state'>;
}

const FIELDS = [
    { field: 'firstName', type: 'text' },
    { field: 'lastName', type: 'text' },
    { field: 'phone', type: 'tel' },
    { field: 'email', type: 'email' },
] as const;

type Field = (typeof FIELDS)[number]['field'];

function readContact(texts: Readonly<Record<Field, string>>) {
    const read = ContactInput.safeParse({
        ...texts,
        email: texts.email.trim() === '' ? null : texts.email,
    });
    const wrong = new Set<string>(
        read.success ? [] : read.error.issues.map(({ path }) => `${path[0]}`),
    );
    if (cleanPhone(texts.phone) === null) {
        wrong.add('phone');
    }
    return { contact: wrong.size === 0 ? read.data : undefined, wrong };
}

export function ContactDrawer({ onClose, order }: ContactDrawerProps) {
    const id = useId();
    const { contact, number, state } = order;
    const [texts, setTexts] = useState<Record<Field, string>>({
        ...contact,
        email: contact.email ?? '',
    });
    const [refusal, setRefusal] = useState<OrderRefusal | null>(null);
    const [touched, setTouched] = useState<ReadonlySet<Field>>(new Set());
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
            onRefused: (problem) => {
                setRefusal(refusalOf(problem));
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
                    {FIELDS.map(({ field, type }) => {
                        const isWrong =
                            touched.has(field) && read.wrong.has(field);
                        return (
                            <div className="flex flex-col gap-y-2" key={field}>
                                <Label
                                    htmlFor={`${id}-${field}`}
                                    size="small"
                                    weight="plus"
                                >
                                    {t(`contact.${field}`)}
                                </Label>
                                <Input
                                    aria-describedby={
                                        isWrong
                                            ? `${id}-${field}-fault`
                                            : undefined
                                    }
                                    aria-invalid={isWrong}
                                    className={CALM_WHEN_WRONG}
                                    id={`${id}-${field}`}
                                    onBlur={() =>
                                        setTouched(
                                            (before) =>
                                                new Set([...before, field]),
                                        )
                                    }
                                    onChange={({ target }) =>
                                        setTexts((before) => ({
                                            ...before,
                                            [field]: target.value,
                                        }))
                                    }
                                    type={type}
                                    value={texts[field]}
                                />
                                {isWrong && (
                                    <Text
                                        id={`${id}-${field}-fault`}
                                        role="alert"
                                        size="small"
                                        weight="plus"
                                    >
                                        {t('contact.wrong')}
                                    </Text>
                                )}
                            </div>
                        );
                    })}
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
