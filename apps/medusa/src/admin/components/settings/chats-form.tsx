import { Trash } from '@medusajs/icons';
import {
    Button,
    Container,
    Heading,
    IconButton,
    Input,
    Select,
    Switch,
    Text,
    toast,
} from '@medusajs/ui';
import { ProblemCode } from '@minomarkt/shared/problems';
import { TelegramSettings } from '@minomarkt/shared/settings/telegram';
import {
    AlertGroup,
    ChatEvent,
    GROUPS_OF_NEW_CHAT,
} from '@minomarkt/shared/values/message-kinds';
import { FormKind } from '@minomarkt/shared/values/requests';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { readFromShop } from '~/admin/components/access/read-shop';
import { useConfirmedAction } from '~/admin/components/access/use-confirmed-action';
import { useLeaveQuestion } from '~/admin/components/access/use-leave-question';
import { Ticks } from '~/admin/components/fields';

import { FieldFrame } from './field-frame';
import { readSettings } from './read-settings';

export const BOT_IDS_KEY = ['shop', 'bot-ids'] as const;

const CHATS = '/admin/shop/telegram/chats';
const TEXTS = 'fields.telegram.chats';

const Chat = z.object({
    alerts: z.array(z.enum(AlertGroup)),
    bot: z.string(),
    chatId: z.string(),
    events: z.array(z.enum(ChatEvent)),
    forms: z.array(z.enum(FormKind)),
    id: z.string().nullable(),
    label: z.string(),
    on: z.boolean(),
    silent: z.boolean(),
    topics: z.number(),
});

type Chat = z.infer<typeof Chat>;

const Chats = z.object({ chats: z.array(Chat), savedState: z.string() });

type Chats = z.infer<typeof Chats>;
const Saved = z.object({ isFollowedUp: z.boolean() });

async function readBotIds(): Promise<readonly string[]> {
    const { content } = await readSettings(SettingGroup.Telegram);
    return TelegramSettings.parse(content).bots.map(({ id }) => id);
}

interface ManyProps<Choice extends string> {
    readonly choices: readonly Choice[];
    readonly chosen: readonly Choice[];
    readonly labelOf: (choice: Choice) => string;
    readonly name: 'alerts' | 'events' | 'forms';
    readonly onChange: (chosen: Choice[]) => void;
}

function Many<Choice extends string>({
    choices,
    chosen,
    labelOf,
    name,
    onChange,
}: ManyProps<Choice>) {
    const { t } = useTranslation('settings');
    return (
        <fieldset className="flex flex-col gap-y-2">
            <Text asChild size="small" weight="plus">
                <legend>{t(`${TEXTS}.${name}.label`)}</legend>
            </Text>
            <Ticks
                choices={choices}
                chosen={chosen}
                labelOf={labelOf}
                onChange={onChange}
            />
            {name !== 'events' && (
                <Text className="text-ui-fg-subtle" size="small">
                    {t(`${TEXTS}.${name}.hint`)}
                </Text>
            )}
        </fieldset>
    );
}

interface ChatFieldsProps {
    readonly bots: readonly string[];
    readonly chat: Chat;
    readonly isWrong: (field: string) => boolean;
    readonly onChange: (change: Partial<Chat>) => void;
    readonly onRemove: () => void;
}

function ChatFields({
    bots,
    chat,
    isWrong,
    onChange,
    onRemove,
}: ChatFieldsProps) {
    const { t } = useTranslation('settings');
    return (
        <div className="flex flex-col gap-y-3 border-b pb-6">
            {(['label', 'chatId'] as const).map((name) => (
                <FieldFrame
                    isEmpty={chat[name] === ''}
                    isWrong={isWrong(name)}
                    key={name}
                    textKey={`${TEXTS}.${name}`}
                >
                    {(control) => (
                        <Input
                            {...control}
                            onChange={({ target }) =>
                                onChange({ [name]: target.value })
                            }
                            value={chat[name]}
                        />
                    )}
                </FieldFrame>
            ))}
            {bots.length > 1 && (
                <FieldFrame
                    isEmpty={false}
                    isWrong={isWrong('bot')}
                    textKey={`${TEXTS}.bot`}
                >
                    {(control) => (
                        <Select
                            onValueChange={(bot) => onChange({ bot })}
                            value={chat.bot}
                        >
                            <Select.Trigger {...control}>
                                <Select.Value />
                            </Select.Trigger>
                            <Select.Content>
                                {bots.map((bot) => (
                                    <Select.Item key={bot} value={bot}>
                                        {bot}
                                    </Select.Item>
                                ))}
                            </Select.Content>
                        </Select>
                    )}
                </FieldFrame>
            )}
            {(['on', 'silent'] as const).map((name) => (
                <FieldFrame
                    isBeside
                    isEmpty={false}
                    isWrong={false}
                    key={name}
                    textKey={`${TEXTS}.${name}`}
                >
                    {(control) => (
                        <Switch
                            {...control}
                            checked={chat[name]}
                            onCheckedChange={(isOn) =>
                                onChange({ [name]: isOn })
                            }
                        />
                    )}
                </FieldFrame>
            ))}
            <Many
                choices={Object.values(ChatEvent)}
                chosen={chat.events}
                labelOf={(event) => t(`${TEXTS}.events.choices.${event}`)}
                name="events"
                onChange={(events) => onChange({ events })}
            />
            <Many
                choices={Object.values(AlertGroup)}
                chosen={chat.alerts}
                labelOf={(group) => t(`${TEXTS}.alerts.choices.${group}`)}
                name="alerts"
                onChange={(alerts) => onChange({ alerts })}
            />
            <Many
                choices={Object.values(FormKind)}
                chosen={chat.forms}
                labelOf={(form) => t(`${TEXTS}.forms.choices.${form}`)}
                name="forms"
                onChange={(forms) => onChange({ forms })}
            />
            {chat.topics > 0 && (
                <Text size="small">
                    {t('notices.telegram.topics', { number: chat.topics })}
                </Text>
            )}
            <IconButton
                aria-label={t('form.remove')}
                onClick={onRemove}
                type="button"
                variant="transparent"
            >
                <Trash />
            </IconButton>
        </div>
    );
}

interface LoadedChatsProps {
    readonly bots: readonly string[];
    readonly onSaved: () => Promise<unknown>;
    readonly stored: Chats;
}

function LoadedChats({ bots, onSaved, stored }: LoadedChatsProps) {
    const [chats, setChats] = useState<readonly Chat[]>(stored.chats);
    const letGo = useLeaveQuestion(chats !== stored.chats);
    const [wrong, setWrong] = useState<readonly string[]>([]);
    const { isRunning, run } = useConfirmedAction();
    const { t } = useTranslation('settings');

    function add(): void {
        setChats([
            ...chats,
            {
                alerts: [...GROUPS_OF_NEW_CHAT],
                bot: bots[0] ?? '',
                chatId: '',
                events: Object.values(ChatEvent),
                forms: Object.values(FormKind),
                id: null,
                label: '',
                on: true,
                silent: false,
                topics: 0,
            },
        ]);
    }

    async function save(): Promise<void> {
        setWrong([]);
        const saved = await run({
            address: CHATS,
            body: {
                chats: chats.map(({ topics: _topics, ...chat }) => chat),
                seen: stored.savedState,
            },
            title: t('notices.telegram.saveChats'),
        });
        if (saved.isDone) {
            letGo();
            if (Saved.parse(saved.answer).isFollowedUp) {
                toast.success(t('form.saved'));
            } else {
                toast.warning(t('form.savedInPart'));
            }
            await onSaved();
            return;
        }
        if (
            !('isCancelled' in saved) &&
            saved.problem?.code === ProblemCode.DetailsMissing
        ) {
            setWrong(
                saved.problem.values.fields.map(({ field }) =>
                    field.replace(/^chats\./, ''),
                ),
            );
        }
    }

    return (
        <Container className="flex flex-col gap-y-6">
            <Heading level="h2">{t('blocks.telegram.chats')}</Heading>
            {wrong.includes('chats') && (
                <Text role="alert" size="small" weight="plus">
                    {t(`${TEXTS}.fault`)}
                </Text>
            )}
            {chats.map((chat, index) => (
                <ChatFields
                    bots={bots}
                    chat={chat}
                    isWrong={(field) => wrong.includes(`${index}.${field}`)}
                    key={chat.id ?? `new-${index}`}
                    onChange={(change) =>
                        setChats(
                            chats.map((one, place) =>
                                place === index ? { ...one, ...change } : one,
                            ),
                        )
                    }
                    onRemove={() =>
                        setChats(chats.filter((_, place) => place !== index))
                    }
                />
            ))}
            <div className="flex justify-between">
                <Button
                    disabled={bots.length === 0}
                    onClick={add}
                    type="button"
                    variant="secondary"
                >
                    {t(`${TEXTS}.add`)}
                </Button>
                <Button
                    isLoading={isRunning}
                    onClick={() => void save()}
                    type="button"
                >
                    {t('notices.telegram.saveChats')}
                </Button>
            </div>
        </Container>
    );
}

export function ChatsForm() {
    const { data, dataUpdatedAt, refetch } = useQuery({
        gcTime: 0,
        queryFn: () => readFromShop(CHATS, Chats),
        queryKey: ['shop', 'chats'],
        staleTime: Infinity,
    });
    const { data: bots } = useQuery({
        queryFn: readBotIds,
        queryKey: BOT_IDS_KEY,
    });
    return data === undefined || bots === undefined ? null : (
        <LoadedChats
            bots={bots}
            key={dataUpdatedAt}
            onSaved={refetch}
            stored={data}
        />
    );
}
