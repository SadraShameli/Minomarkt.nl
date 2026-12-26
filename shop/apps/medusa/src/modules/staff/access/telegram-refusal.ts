export const TelegramRefusal = {
    ChatOff: 'chat_off',
    NotLinked: 'not_linked',
} as const;

export type TelegramRefusal =
    (typeof TelegramRefusal)[keyof typeof TelegramRefusal];
