import { Button, Drawer, Input, Label, Text, toast } from '@medusajs/ui';
import { Buyer } from '@minomarkt/shared/shapes/receipt';
import { type SubmitEvent, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { makeInvoice } from './api.ts';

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
    const [isBusy, setIsBusy] = useState(false);
    const [problem, setProblem] = useState<string | null>(null);

    async function make(event: SubmitEvent<HTMLFormElement>): Promise<void> {
        event.preventDefault();
        const buyer = readBuyer(event.currentTarget);
        if (!buyer.success) {
            setProblem(t('problems.details_missing'));
            return;
        }
        setIsBusy(true);
        const made = await makeInvoice(orderId, buyer.data);
        setIsBusy(false);
        if (!made.isDone) {
            setProblem(t(made.problem.key, made.problem.values));
            return;
        }
        toast.success(t('invoice.done', { number: made.answer.number }));
        setIsOpen(false);
        await onMade();
    }

    return (
        <Drawer
            onOpenChange={(opens) => {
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
                    <Button form={formId} isLoading={isBusy} type="submit">
                        {t('invoice.make')}
                    </Button>
                </Drawer.Footer>
            </Drawer.Content>
        </Drawer>
    );
}
