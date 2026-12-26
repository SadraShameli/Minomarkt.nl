import {
    ButtonKind,
    ScreenCode,
    writeButton,
} from '@minomarkt/emails/chat/buttons';
import { ButtonText } from '@minomarkt/emails/chat/texts';
import type { Context } from 'grammy';

import type { Screen, ScreenButton } from './screen.ts';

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
