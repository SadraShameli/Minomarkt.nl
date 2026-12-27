import { Trash } from '@medusajs/icons';
import {
    Button,
    Checkbox,
    Container,
    Heading,
    IconButton,
    Input,
    Label,
    Select,
    Switch,
    Text,
    toast,
} from '@medusajs/ui';
import { ProblemCode } from '@minomarkt/shared/problems';
import { TelegramSettings } from '@minomarkt/shared/settings/telegram';
import { ChatEvent } from '@minomarkt/shared/values/message-kinds';
import { FormKind } from '@minomarkt/shared/values/requests';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { useQuery } from '@tanstack/react-query';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { askShop } from '../access/ask-shop.ts';
import { useConfirmedAction } from '../access/use-confirmed-action.tsx';
import { BOTS_KEY } from './bot-connection.tsx';
import { FieldFrame } from './field-frame.tsx';
import { readSettings } from './read-settings.ts';

const CHATS = '/admin/shop/telegram/chats';
const TEXTS = 'fields.telegram.chats';

const Chat = z.object({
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

async function readChats(): Promise<Chats> {
    const asked = await askShop(CHATS);
    if (!asked.isDone) {
        throw new Error('The chats could not be read');
    }
    return Chats.parse(asked.answer);
}

async function readBotIds(): Promise<readonly string[]> {
    const { content } = await readSettings(SettingGroup.Telegram);
    return TelegramSettings.parse(content).bots.map(({ id }) => id);
}

interface ManyProps<Choice extends string> {
    readonly choices: readonly Choice[];
    readonly chosen: readonly Choice[];
    readonly name: 'events' | 'forms';
    readonly onChange: (chosen: Choice[]) => void;
}

function Many<Choice extends string>({
    choices,
    chosen,
    name,
    onChange,
}: ManyProps<Choice>) {
    const id = useId();
    const { t } = useTranslation('settings');
    const labelOf = (choice: string): string =>
        t(`${TEXTS}.${name}.choices.${choice}`);
    return (
        <fieldset className="flex flex-col gap-y-2">
            <Text asChild size="small" weight="plus">
                <legend>{t(`${TEXTS}.${name}.label`)}</legend>
            </Text>
            {choices.map((choice) => (
                <div className="flex items-center gap-x-2" key={choice}>
                    <Checkbox
                        checked={chosen.includes(choice)}
                        id={`${id}-${choice}`}
                        onCheckedChange={(isOn) =>
                            onChange(
                                choices.filter((one) =>
                                    one === choice
                                        ? isOn === true
                                        : chosen.includes(one),
                                ),
                            )
                        }
                    />
                    <Label htmlFor={`${id}-${choice}`} size="small">
                        {labelOf(choice)}
                    </Label>
                </div>
            ))}
            {name === 'forms' && (
                <Text className="text-ui-fg-subtle" size="small">
                    {t(`${TEXTS}.forms.hint`)}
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
                name="events"
                onChange={(events) => onChange({ events })}
            />
            <Many
                choices={Object.values(FormKind)}
                chosen={chat.forms}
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
    const [wrong, setWrong] = useState<readonly string[]>([]);
    const { isRunning, run } = useConfirmedAction();
    const { t } = useTranslation('settings');

    function add(): void {
        setChats([
            ...chats,
            {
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
        queryFn: readChats,
        queryKey: ['shop', 'chats'],
        staleTime: Number.POSITIVE_INFINITY,
    });
    const { data: bots } = useQuery({
        queryFn: readBotIds,
        queryKey: [...BOTS_KEY, 'ids'],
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
