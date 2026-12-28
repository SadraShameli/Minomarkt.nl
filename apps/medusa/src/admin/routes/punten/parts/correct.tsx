import { Button, Drawer, Input, Label, Text, toast } from '@medusajs/ui';
import { ProblemCode } from '@minomarkt/shared/problems';
import { LONGEST_SHORT_REASON } from '@minomarkt/shared/values/lengths';
import { useQueryClient } from '@tanstack/react-query';
import { type SubmitEvent, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { AskingWindow } from '~/admin/components/access/asking-window';
import { OwnerOnly } from '~/admin/components/access/owner-only';
import { useConfirmedAction } from '~/admin/components/access/use-confirmed-action';
import { useLeaveQuestion } from '~/admin/components/access/use-leave-question';
import { CALM_WHEN_WRONG } from '~/admin/components/settings/field-frame';
import { CUSTOMER_ADDRESSES, CUSTOMERS_KEY } from '~/admin/lib/customers/api';

const EMPTY = { expiresOn: '', order: '', points: '', reason: '' };

const WHOLE_NUMBER = /^[+-]?\d{1,6}$/;

type Field = keyof typeof EMPTY;

const Corrected = z.object({ balance: z.int() });

interface CorrectPointsProps {
    readonly customerId: string;
    readonly name: string;
}

function CorrectPointsForm({
    customerId,
    onDone,
}: {
    readonly customerId: string;
    readonly onDone: () => void;
}) {
    const { t } = useTranslation('customers');
    const client = useQueryClient();
    const form = useId();
    const { isRunning, run } = useConfirmedAction();
    const [key, setKey] = useState(() => crypto.randomUUID());
    const [values, setValues] = useState(EMPTY);
    const [faults, setFaults] = useState<readonly string[]>([]);
    useLeaveQuestion(values.reason.trim() !== '');
    const points = WHOLE_NUMBER.test(values.points.trim())
        ? Number(values.points)
        : 0;

    async function correct(event: SubmitEvent): Promise<void> {
        event.preventDefault();
        const missing = [
            ...(points === 0 ? ['points'] : []),
            ...(values.reason.trim() === '' ? ['reason'] : []),
        ];
        setFaults(missing);
        if (missing.length > 0) {
            return;
        }
        const expiresOn = points > 0 ? values.expiresOn : '';
        const outcome = await run({
            address: CUSTOMER_ADDRESSES.points(customerId),
            body: {
                expiresOn: expiresOn || null,
                key,
                order: values.order.trim() || null,
                points,
                reason: values.reason,
            },
            confirmText: t('correct.confirm', { count: points }),
            title: t('correct.question'),
        });
        if (outcome.isDone) {
            const { balance } = Corrected.parse(outcome.answer);
            toast.success(t('correct.done', { count: balance }));
            await client.invalidateQueries({ queryKey: CUSTOMERS_KEY });
            onDone();
        } else if (
            'problem' in outcome &&
            outcome.problem?.code === ProblemCode.DetailsMissing
        ) {
            setFaults(outcome.problem.values.fields.map(({ field }) => field));
        } else if (
            'problem' in outcome &&
            outcome.problem?.code === ProblemCode.PointsTooFew
        ) {
            setFaults(['tooFew']);
        }
    }

    function field(name: Field, input: Record<string, unknown> = {}) {
        const id = `${form}-${name}`;
        const isWrong = faults.includes(name);
        return (
            <div className="flex flex-col gap-y-2">
                <Label htmlFor={id} size="small">
                    {t(`correct.fields.${name}`)}
                </Label>
                <Input
                    aria-describedby={`${id}-hint`}
                    aria-invalid={isWrong}
                    className={CALM_WHEN_WRONG}
                    id={id}
                    onChange={({ target }) => {
                        setKey(crypto.randomUUID());
                        setValues({ ...values, [name]: target.value });
                    }}
                    value={values[name]}
                    {...input}
                />
                <Text
                    className="text-ui-fg-subtle"
                    id={`${id}-hint`}
                    role={isWrong ? 'alert' : undefined}
                    size="small"
                >
                    {t(`correct.${isWrong ? 'faults' : 'hints'}.${name}`)}
                </Text>
            </div>
        );
    }

    return (
        <form
            className="flex flex-1 flex-col overflow-hidden"
            onSubmit={(event) => void correct(event)}
        >
            <Drawer.Body className="flex flex-1 flex-col gap-y-6 overflow-auto">
                {field('points', { inputMode: 'text' })}
                {field('reason', { maxLength: LONGEST_SHORT_REASON })}
                {field('order')}
                {points > 0 && field('expiresOn', { type: 'date' })}
                {faults.includes('tooFew') && (
                    <Text role="alert" size="small">
                        {t('correct.faults.tooFew')}
                    </Text>
                )}
            </Drawer.Body>
            <Drawer.Footer>
                <Drawer.Close asChild>
                    <Button type="button" variant="secondary">
                        {t('correct.cancel')}
                    </Button>
                </Drawer.Close>
                <Button isLoading={isRunning} type="submit">
                    {t('correct.next')}
                </Button>
            </Drawer.Footer>
        </form>
    );
}

export function CorrectPoints({ customerId, name }: CorrectPointsProps) {
    const { t } = useTranslation('customers');
    const [isOpen, setIsOpen] = useState(false);
    return (
        <OwnerOnly>
            <AskingWindow onOpenChange={setIsOpen} open={isOpen}>
                <Drawer.Trigger asChild>
                    <Button size="small" variant="secondary">
                        {t('correct.open')}
                    </Button>
                </Drawer.Trigger>
                <Drawer.Content>
                    <Drawer.Header>
                        <Drawer.Title>{t('correct.title')}</Drawer.Title>
                        <Drawer.Description>
                            <bdi>{name}</bdi>
                        </Drawer.Description>
                    </Drawer.Header>
                    <CorrectPointsForm
                        customerId={customerId}
                        onDone={() => setIsOpen(false)}
                    />
                </Drawer.Content>
            </AskingWindow>
        </OwnerOnly>
    );
}
