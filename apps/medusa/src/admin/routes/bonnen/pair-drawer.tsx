import { Alert, Button, Code, Drawer, Input, Label, Text } from '@medusajs/ui';
import { PaperLayout } from '@minomarkt/shared/values/order';
import { type SubmitEvent, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { AskingWindow } from '~/admin/components/access/asking-window';
import { useConfirmedAction } from '~/admin/components/access/use-confirmed-action';
import { useLeaveQuestion } from '~/admin/components/access/use-leave-question';
import { PairedStation, PRINT_ADDRESSES } from '~/admin/lib/printing/api';

import { PaperSelect } from './receipt-preview';

const LONGEST_NAME = 80;

const Copied = {
    No: 'no',
    Yes: 'yes',
    Failed: 'failed',
} as const;

type Copied = (typeof Copied)[keyof typeof Copied];

function StationKey({ paired }: { readonly paired: PairedStation }) {
    const { t } = useTranslation('printing');
    const keyId = useId();
    const [isShown, setIsShown] = useState(false);
    const [copied, setCopied] = useState<Copied>(Copied.No);
    useLeaveQuestion(copied !== Copied.Yes);

    async function copy(): Promise<void> {
        try {
            await navigator.clipboard.writeText(paired.key);
            setCopied(Copied.Yes);
        } catch {
            setIsShown(true);
            setCopied(Copied.Failed);
        }
    }

    return (
        <div aria-live="polite" className="flex flex-col gap-y-4">
            <Text size="small">
                {t('pair.stationId')}: <Code>{paired.station.id}</Code>
            </Text>
            <Label htmlFor={keyId}>{t('pair.stationKey')}</Label>
            <Input
                id={keyId}
                onCopy={isShown ? () => setCopied(Copied.Yes) : undefined}
                onFocus={({ target }) => target.select()}
                readOnly
                type={isShown ? 'text' : 'password'}
                value={paired.key}
            />
            <div className="flex flex-wrap gap-2">
                <Button onClick={() => void copy()} type="button">
                    {copied === Copied.Yes
                        ? `${t('pair.copy')}: ${t('pair.copied')}`
                        : t('pair.copy')}
                </Button>
                <Button
                    onClick={() => setIsShown(!isShown)}
                    type="button"
                    variant="secondary"
                >
                    {t(isShown ? 'pair.hideKey' : 'pair.revealKey')}
                </Button>
            </div>
            {copied === Copied.Failed && (
                <Alert role="alert" variant="warning">
                    {t('pair.copyFailed')}
                </Alert>
            )}
        </div>
    );
}

export function PairDrawer({
    onPaired,
}: {
    readonly onPaired: () => Promise<unknown>;
}) {
    const { t } = useTranslation('printing');
    const ids = { form: useId(), name: useId(), paper: useId() };
    const { isRunning, run } = useConfirmedAction();
    const [isOpen, setIsOpen] = useState(false);
    const [name, setName] = useState('');
    const [paper, setPaper] = useState<PaperLayout>(PaperLayout.Thermal);
    const [paired, setPaired] = useState<PairedStation | null>(null);

    async function pair(event: SubmitEvent): Promise<void> {
        event.preventDefault();
        const outcome = await run({
            address: PRINT_ADDRESSES.stations,
            body: { name, paper },
            confirmText: t('pair.title'),
            title: t('pair.title'),
        });
        if (outcome.isDone) {
            setPaired(PairedStation.parse(outcome.answer));
            setName('');
            await onPaired();
        }
    }

    function change(opens: boolean): void {
        setIsOpen(opens);
        if (!opens) {
            setPaired(null);
        }
    }

    return (
        <AskingWindow onOpenChange={change} open={isOpen}>
            <Drawer.Trigger asChild>
                <Button size="small" variant="secondary">
                    {t('pair.title')}
                </Button>
            </Drawer.Trigger>
            <Drawer.Content aria-describedby={undefined}>
                <Drawer.Header>
                    <Drawer.Title>{t('pair.title')}</Drawer.Title>
                </Drawer.Header>
                <Drawer.Body>
                    {paired ? (
                        <StationKey paired={paired} />
                    ) : (
                        <form
                            className="flex flex-col gap-y-4"
                            id={ids.form}
                            onSubmit={(event) => void pair(event)}
                        >
                            <Label htmlFor={ids.name}>{t('pair.name')}</Label>
                            <Input
                                id={ids.name}
                                maxLength={LONGEST_NAME}
                                onChange={({ target }) => setName(target.value)}
                                required
                                value={name}
                            />
                            <Label htmlFor={ids.paper}>{t('pair.paper')}</Label>
                            <PaperSelect
                                id={ids.paper}
                                onChoose={setPaper}
                                value={paper}
                            />
                        </form>
                    )}
                </Drawer.Body>
                <Drawer.Footer>
                    <Drawer.Close asChild>
                        <Button variant="secondary">{t('pair.close')}</Button>
                    </Drawer.Close>
                    {!paired && (
                        <Button
                            form={ids.form}
                            isLoading={isRunning}
                            type="submit"
                        >
                            {t('pair.title')}
                        </Button>
                    )}
                </Drawer.Footer>
            </Drawer.Content>
        </AskingWindow>
    );
}
