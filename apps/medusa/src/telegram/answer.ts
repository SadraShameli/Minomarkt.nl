import {
    ButtonKind,
    ScreenCode,
    writeButton,
} from '@minomarkt/emails/chat/buttons';
import { ButtonText, Sign } from '@minomarkt/emails/chat/texts';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { Context } from 'grammy';

import { readProblem } from '../lib/problem.ts';
import type { Screen, ScreenButton } from './screen.ts';

export const HOME_BUTTON: ScreenButton = {
    data: writeButton({ code: ScreenCode.Home, kind: ButtonKind.Screen }),
    text: ButtonText.Home,
};

export async function orMissing<Answer>(
    work: () => Promise<Answer>,
    missing: () => Answer,
): Promise<Answer> {
    try {
        return await work();
    } catch (error) {
        if (readProblem(error)?.code !== ProblemCode.NotFound) {
            throw error;
        }
        return missing();
    }
}

export function isOwnChat({ chat }: Pick<Context, 'chat'>): boolean {
    return chat?.type === 'private';
}

export function withNotice(screen: Screen, notice: string | null): Screen {
    return notice === null
        ? screen
        : {
              ...screen,
              sections: [
                  { lines: [`${Sign.Warning} ${notice}`] },
                  ...screen.sections,
              ],
          };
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
