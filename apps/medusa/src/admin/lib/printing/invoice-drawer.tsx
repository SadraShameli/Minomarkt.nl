import { Button, Drawer, Input, Label, Text, toast } from '@medusajs/ui';
import { Buyer } from '@minomarkt/shared/shapes/receipt';
import { type SubmitEvent, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { AskingWindow } from '~/admin/components/access/asking-window';
import { useConfirmedAction } from '~/admin/components/access/use-confirmed-action';

import { explainPrintProblem, PRINT_ADDRESSES } from './api';

const MadeInvoice = z.object({ number: z.string() });

const FIELDS = [
    { isRequired: true, longest: 200, name: 'company' },
    { isRequired: true, longest: 200, name: 'street' },
    { isRequired: true, longest: 20, name: 'postcode' },
    { isRequired: true, longest: 100, name: 'city' },
    { isRequired: false, longest: 50, name: 'vat' },
    { isRequired: false, longest: 100, name: 'reference' },
] as const satisfies readonly {
    isRequired: boolean;
    longest: number;
    name: keyof Buyer;
}[];

function readBuyer(form: HTMLFormElement) {
    const typed = new FormData(form);
    return Buyer.safeParse(
        Object.fromEntries(
            FIELDS.map(({ isRequired, name }) => {
                const given = typed.get(name);
                const text = typeof given === 'string' ? given.trim() : '';
                return [name, text === '' && !isRequired ? null : text];
            }),
        ),
    );
}

export function InvoiceDrawer({
    onMade,
    orderId,
}: {
    readonly onMade: () => Promise<unknown>;
    readonly orderId: string;
}) {
    const { t } = useTranslation('printing');
    const formId = useId();
    const [isOpen, setIsOpen] = useState(false);
    const [isTyped, setIsTyped] = useState(false);
    const { isRunning, run } = useConfirmedAction();
    const [problem, setProblem] = useState<string | null>(null);

    async function make(event: SubmitEvent<HTMLFormElement>): Promise<void> {
        event.preventDefault();
        const buyer = readBuyer(event.currentTarget);
        if (!buyer.success) {
            setProblem(t('problems.details_missing'));
            return;
        }
        const made = await run({
            address: PRINT_ADDRESSES.invoice(orderId),
            body: { buyer: buyer.data },
            onRefused: (refused, isUnanswered) => {
                const { key, values } = explainPrintProblem(
                    refused,
                    isUnanswered,
                );
                setProblem(t(key, values));
            },
            title: t('invoice.title'),
        });
        if (!made.isDone) {
            return;
        }
        const { number } = MadeInvoice.parse(made.answer);
        toast.success(t('invoice.done', { number }));
        setIsOpen(false);
        await onMade();
    }

    return (
        <AskingWindow
            isTyped={isTyped}
            onOpenChange={(opens) => {
                setIsTyped(false);
                setProblem(null);
                setIsOpen(opens);
            }}
            open={isOpen}
        >
            <Drawer.Trigger asChild>
                <Button size="small" variant="secondary">
                    {t('invoice.open')}
                </Button>
            </Drawer.Trigger>
            <Drawer.Content aria-describedby={undefined}>
                <Drawer.Header>
                    <Drawer.Title>{t('invoice.title')}</Drawer.Title>
                </Drawer.Header>
                <Drawer.Body className="overflow-y-auto">
                    <form
                        className="flex flex-col gap-y-4"
                        id={formId}
                        onChange={() => setIsTyped(true)}
                        onSubmit={(event) => void make(event)}
                    >
                        {FIELDS.map(({ isRequired, longest, name }) => (
                            <div className="flex flex-col gap-y-2" key={name}>
                                <Label htmlFor={`${formId}-${name}`}>
                                    {t(`invoice.${name}`)}
                                </Label>
                                <Input
                                    id={`${formId}-${name}`}
                                    maxLength={longest}
                                    name={name}
                                    required={isRequired}
                                />
                            </div>
                        ))}
                        {problem !== null && (
                            <Text role="alert" size="small" weight="plus">
                                {problem}
                            </Text>
                        )}
                    </form>
                </Drawer.Body>
                <Drawer.Footer>
                    <Drawer.Close asChild>
                        <Button variant="secondary">{t('pair.close')}</Button>
                    </Drawer.Close>
                    <Button form={formId} isLoading={isRunning} type="submit">
                        {t('invoice.make')}
                    </Button>
                </Drawer.Footer>
            </Drawer.Content>
        </AskingWindow>
    );
}
