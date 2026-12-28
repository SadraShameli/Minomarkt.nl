import { Button, Drawer, Input, Label, Text, toast } from '@medusajs/ui';
import { ProblemCode } from '@minomarkt/shared/problems';
import { LONGEST_NAME } from '@minomarkt/shared/values/lengths';
import { useQueryClient } from '@tanstack/react-query';
import { type ReactNode, type SubmitEvent, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { AskingWindow } from '~/admin/components/access/asking-window';
import {
    type ConfirmedAction,
    useConfirmedAction,
} from '~/admin/components/access/use-confirmed-action';
import { useLeaveQuestion } from '~/admin/components/access/use-leave-question';
import { CALM_WHEN_WRONG } from '~/admin/components/settings/field-frame';
import { CUSTOMERS_KEY } from '~/admin/lib/customers/api';

type Values = Readonly<Record<string, string>>;

interface CorrectionDrawerProps {
    readonly children: ReactNode;
    readonly initial: Values;
    readonly send: (
        values: Values,
    ) => Pick<ConfirmedAction, 'address' | 'body'>;
    readonly title: string;
}

interface CorrectionFormProps extends Omit<CorrectionDrawerProps, 'children'> {
    readonly onDone: () => void;
}

const INPUTS: Readonly<Record<string, Readonly<Record<string, string>>>> = {
    email: { autoComplete: 'off', type: 'email' },
    phone: { autoComplete: 'off', type: 'tel' },
};

function CorrectionForm({ initial, onDone, send, title }: CorrectionFormProps) {
    const { t } = useTranslation('customers');
    const client = useQueryClient();
    const form = useId();
    const { isRunning, run } = useConfirmedAction();
    const [values, setValues] = useState(initial);
    const [faults, setFaults] = useState<readonly string[]>([]);
    const names = Object.keys(initial);
    useLeaveQuestion(
        names.length > 1 &&
            names.some((name) => values[name] !== initial[name]),
    );

    async function save(event: SubmitEvent): Promise<void> {
        event.preventDefault();
        setFaults([]);
        const outcome = await run({ ...send(values), title });
        if (outcome.isDone) {
            toast.success(t('account.saved'));
            await client.invalidateQueries({ queryKey: CUSTOMERS_KEY });
            onDone();
        } else if (
            'problem' in outcome &&
            outcome.problem?.code === ProblemCode.DetailsMissing
        ) {
            setFaults(
                outcome.problem.values.fields.map(
                    ({ field }) => field.split('.').at(-1) ?? field,
                ),
            );
        } else if (
            'problem' in outcome &&
            outcome.problem?.code === ProblemCode.ChangedMeanwhile
        ) {
            await client.invalidateQueries({ queryKey: CUSTOMERS_KEY });
        }
    }

    return (
        <form
            className="flex flex-1 flex-col overflow-hidden"
            onSubmit={(event) => void save(event)}
        >
            <Drawer.Body className="flex flex-1 flex-col gap-y-6 overflow-auto">
                {Object.entries(values).map(([name, value]) => {
                    const id = `${form}-${name}`;
                    const isWrong = faults.includes(name);
                    return (
                        <div className="flex flex-col gap-y-2" key={name}>
                            <Label htmlFor={id} size="small">
                                {t(`account.fields.${name}`)}
                            </Label>
                            <Input
                                aria-describedby={
                                    isWrong ? `${id}-fault` : undefined
                                }
                                aria-invalid={isWrong}
                                className={CALM_WHEN_WRONG}
                                id={id}
                                maxLength={LONGEST_NAME}
                                onChange={({ target }) =>
                                    setValues({
                                        ...values,
                                        [name]: target.value,
                                    })
                                }
                                value={value}
                                {...INPUTS[name]}
                            />
                            {isWrong && (
                                <Text
                                    id={`${id}-fault`}
                                    role="alert"
                                    size="small"
                                >
                                    {t(`account.faults.${name}`, {
                                        defaultValue: t('account.faults.other'),
                                    })}
                                </Text>
                            )}
                        </div>
                    );
                })}
            </Drawer.Body>
            <Drawer.Footer>
                <Drawer.Close asChild>
                    <Button type="button" variant="secondary">
                        {t('account.cancel')}
                    </Button>
                </Drawer.Close>
                <Button isLoading={isRunning} type="submit">
                    {t('account.next')}
                </Button>
            </Drawer.Footer>
        </form>
    );
}

export function CorrectionDrawer({
    children,
    initial,
    send,
    title,
}: CorrectionDrawerProps) {
    const [isOpen, setIsOpen] = useState(false);
    return (
        <AskingWindow onOpenChange={setIsOpen} open={isOpen}>
            <Drawer.Trigger asChild>{children}</Drawer.Trigger>
            <Drawer.Content>
                <Drawer.Header>
                    <Drawer.Title>{title}</Drawer.Title>
                </Drawer.Header>
                <CorrectionForm
                    initial={initial}
                    onDone={() => setIsOpen(false)}
                    send={send}
                    title={title}
                />
            </Drawer.Content>
        </AskingWindow>
    );
}
