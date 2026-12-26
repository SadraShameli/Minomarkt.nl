import {
    ButtonKind,
    ScreenCode,
    writeButton,
} from '@minomarkt/emails/chat/buttons';
import { ButtonText } from '@minomarkt/emails/chat/texts';
import type { Context } from 'grammy';

import { type Screen, type ScreenButton, toMessage } from './screen.ts';

const LONGEST_ALERT = 200;

export const HOME_BUTTON: ScreenButton = {
    data: writeButton({ code: ScreenCode.Home, kind: ButtonKind.Screen }),
    text: ButtonText.Home,
};

export function isOwnChat({ chat }: Pick<Context, 'chat'>): boolean {
    return chat?.type === 'private';
}

export function textScreen(text: string): Screen {
    return {
        back: [HOME_BUTTON],
        isPrivate: true,
        isProtected: false,
        sections: [{ lines: [text] }],
        title: '',
    };
}

export async function sendPrivately(
    context: Context,
    screen: Screen,
): Promise<void> {
    const { callbackQuery, chat, from, msg } = context;
    if (!chat || !from) {
        return;
    }
    const { content, isProtected } = toMessage(screen);
    const { text, ...look } = content;
    await context.api.sendMessage(chat.id, text, {
        ...look,
        protect_content: isProtected,
        ...(isOwnChat(context)
            ? {}
            : {
                  ephemeral_message_parameters: {
                      receiver_user_id: from.id,
                      ...(callbackQuery
                          ? { callback_query_id: callbackQuery.id }
                          : {}),
                  },
                  ...(msg?.is_topic_message
                      ? { message_thread_id: msg.message_thread_id }
                      : {}),
              }),
    });
}

export async function answerShort(
    context: Context,
    text: string,
): Promise<void> {
    if (context.callbackQuery && text.length <= LONGEST_ALERT) {
        await context.answerCallbackQuery({ show_alert: true, text });
    } else {
        await sendPrivately(context, textScreen(text));
    }
}
