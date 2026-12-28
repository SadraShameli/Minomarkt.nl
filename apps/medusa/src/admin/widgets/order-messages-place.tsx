import { defineWidgetConfig } from '@medusajs/admin-sdk';
import type { AdminOrder, DetailWidgetProps } from '@medusajs/framework/types';
import {
    Button,
    Container,
    Drawer,
    Heading,
    Label,
    Select,
    Table,
    Text,
    Textarea,
    toast,
} from '@medusajs/ui';
import { fitsSms } from '@minomarkt/emails/lib/sms-text';
import { momentText } from '@minomarkt/shared/format';
import { LONGEST_NOTE } from '@minomarkt/shared/values/lengths';
import { MessageChannel } from '@minomarkt/shared/values/message-kinds';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { type ReactNode, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { AskingWindow } from '~/admin/components/access/asking-window';
import { readFromShop } from '~/admin/components/access/read-shop';
import { useConfirmedAction } from '~/admin/components/access/use-confirmed-action';
import { useLeaveQuestion } from '~/admin/components/access/use-leave-question';
import { NotRead } from '~/admin/components/not-read';
import { OldContent } from '~/admin/components/old-content';
import { ASKS_AGAIN, LIVE_QUERY } from '~/admin/lib/fresh';
import { OrderMessagesView } from '~/workflows/order-messages/shapes';

type Address = `/admin/shop/orders/${string}/messages`;

type Content = { readonly kind: string } | { readonly note: string };

interface PanelProps {
    readonly address: Address;
    readonly onSent: (view: OrderMessagesView) => void;
    readonly view: OrderMessagesView;
}

interface FormProps extends PanelProps {
    readonly actionKey: string;
}

function useSend({ actionKey, address, onSent }: FormProps) {
    const { isRunning, run } = useConfirmedAction();
    const { t } = useTranslation('messages');

    async function send(content: Content): Promise<void> {
        const sent = await run({
            address,
            body: { ...content, key: actionKey },
            title: t('title'),
        });
        if (sent.isDone) {
            toast.success(t('sent'));
            onSent(OrderMessagesView.parse(sent.answer));
        }
    }

    return { isRunning, send };
}

function KindForm(props: FormProps) {
    const { choices } = props.view;
    const possible = choices.filter(({ way }) => way !== null);
    const [chosen, setChosen] = useState('');
    const kind = possible.some((choice) => choice.kind === chosen)
        ? chosen
        : '';
    const { isRunning, send } = useSend(props);
    const id = useId();
    const { t } = useTranslation('messages');

    if (choices.length === 0) {
        return <Text>{t('send.nothing')}</Text>;
    }
    return (
        <div className="flex flex-col gap-y-4">
            <div className="flex flex-col gap-y-2">
                <Label htmlFor={id} size="small" weight="plus">
                    {t('send.label')}
                </Label>
                <Select onValueChange={setChosen} value={kind}>
                    <Select.Trigger id={id}>
                        <Select.Value placeholder={t('send.choose')} />
                    </Select.Trigger>
                    <Select.Content>
                        {choices.map(({ kind: value, label, way }) => (
                            <Select.Item
                                disabled={way === null}
                                key={value}
                                value={value}
                            >
                                {way === null
                                    ? t('send.noAddress', { label })
                                    : t('send.choice', {
                                          label,
                                          way: t(`ways.${way}`),
                                      })}
                            </Select.Item>
                        ))}
                    </Select.Content>
                </Select>
            </div>
            {possible.length === 0 && <Text size="small">{t('nobody')}</Text>}
            <Button
                className="self-start"
                disabled={kind === ''}
                isLoading={isRunning}
                onClick={() => void send({ kind })}
                type="button"
            >
                {t('send.send')}
            </Button>
        </div>
    );
}

function NoteForm(props: FormProps) {
    const { noteOpening, noteWay } = props.view;
    const [text, setText] = useState('');
    const { isRunning, send } = useSend(props);
    const id = useId();
    const { t } = useTranslation('messages');
    const note = text.trim();
    useLeaveQuestion(note !== '');
    const isTooLong =
        noteWay === MessageChannel.Sms && !fitsSms(`${noteOpening} ${note}`);

    if (noteWay === null) {
        return <Text>{t('nobody')}</Text>;
    }
    return (
        <div className="flex flex-col gap-y-4">
            <Text size="small">{t(`note.explanation.${noteWay}`)}</Text>
            <div className="flex flex-col gap-y-2">
                <Label htmlFor={id} size="small" weight="plus">
                    {t('note.label')}
                </Label>
                <Textarea
                    aria-describedby={isTooLong ? `${id}-warning` : undefined}
                    id={id}
                    maxLength={LONGEST_NOTE}
                    onChange={({ target }) => setText(target.value)}
                    rows={5}
                    value={text}
                />
                <Text id={`${id}-warning`} role="status" size="small">
                    {isTooLong && t('note.tooLong')}
                </Text>
            </div>
            <Button
                className="self-start"
                disabled={note === ''}
                isLoading={isRunning}
                onClick={() => void send({ note })}
                type="button"
            >
                {t('note.send')}
            </Button>
        </div>
    );
}

function Panel({
    description,
    form: Form,
    onSent,
    title,
    ...props
}: PanelProps & {
    readonly description?: ReactNode;
    readonly form: (props: FormProps) => ReactNode;
    readonly title: string;
}) {
    const [actionKey, setActionKey] = useState<string | null>(null);

    return (
        <AskingWindow
            onOpenChange={(isOpen) =>
                setActionKey(isOpen ? crypto.randomUUID() : null)
            }
            open={actionKey !== null}
        >
            <Drawer.Trigger asChild>
                <Button size="small" type="button" variant="secondary">
                    {title}
                </Button>
            </Drawer.Trigger>
            <Drawer.Content>
                <Drawer.Header>
                    <Drawer.Title>{title}</Drawer.Title>
                    {description && (
                        <Drawer.Description>{description}</Drawer.Description>
                    )}
                </Drawer.Header>
                <Drawer.Body className="overflow-y-auto">
                    {actionKey !== null && (
                        <Form
                            {...props}
                            actionKey={actionKey}
                            onSent={(view) => {
                                setActionKey(null);
                                onSent(view);
                            }}
                        />
                    )}
                </Drawer.Body>
            </Drawer.Content>
        </AskingWindow>
    );
}

function SentMessages({ sent }: Pick<OrderMessagesView, 'sent'>) {
    const { t } = useTranslation('messages');

    return sent.length === 0 ? (
        <Text className="px-6 py-4">{t('none')}</Text>
    ) : (
        <div className="overflow-x-auto">
            <Table>
                <Table.Header>
                    <Table.Row>
                        {(['label', 'channel', 'at', 'result'] as const).map(
                            (column) => (
                                <Table.HeaderCell key={column} scope="col">
                                    {t(`columns.${column}`)}
                                </Table.HeaderCell>
                            ),
                        )}
                    </Table.Row>
                </Table.Header>
                <Table.Body>
                    {sent.map(
                        ({ at, channel, hasAddress, id, label, state }) => (
                            <Table.Row key={id}>
                                <Table.Cell>{label}</Table.Cell>
                                <Table.Cell>
                                    {t(`channels.${channel}`)}
                                </Table.Cell>
                                <Table.Cell>{momentText(at)}</Table.Cell>
                                <Table.Cell>
                                    {t(
                                        `results.${hasAddress ? state : 'noAddress'}`,
                                    )}
                                </Table.Cell>
                            </Table.Row>
                        ),
                    )}
                </Table.Body>
            </Table>
        </div>
    );
}

export default function OrderMessages({
    data: { id: orderId },
}: DetailWidgetProps<AdminOrder>) {
    const address: Address = `/admin/shop/orders/${encodeURIComponent(orderId)}/messages`;
    const queryKey = ['shop', 'order-messages', orderId];
    const client = useQueryClient();
    const { t } = useTranslation('messages');
    const query = useQuery({
        queryFn: () => readFromShop(address, OrderMessagesView),
        queryKey,
        ...ASKS_AGAIN,
        ...LIVE_QUERY,
    });
    const { data: view } = query;

    const panel = {
        address,
        onSent: (sent: OrderMessagesView) =>
            client.setQueryData(queryKey, sent),
    };

    return (
        <Container className="divide-y p-0">
            <div className="flex flex-wrap items-center justify-between gap-2 px-6 py-4">
                <Heading level="h2">{t('title')}</Heading>
                {view && (
                    <div className="flex flex-wrap gap-2">
                        <Panel
                            {...panel}
                            description={t('send.explanation')}
                            form={KindForm}
                            title={t('send.open')}
                            view={view}
                        />
                        <Panel
                            {...panel}
                            form={NoteForm}
                            title={t('note.open')}
                            view={view}
                        />
                    </div>
                )}
            </div>
            <OldContent className="mx-6 my-4" query={query} />
            {view ? (
                <SentMessages sent={view.sent} />
            ) : (
                <NotRead className="px-6 py-4" query={query} />
            )}
        </Container>
    );
}

export const config = defineWidgetConfig({
    id: 'order-messages-place',
    zone: 'order.details',
});
