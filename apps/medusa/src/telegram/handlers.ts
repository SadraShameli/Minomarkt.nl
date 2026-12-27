import {
    type ButtonContent,
    ButtonKind,
    readButton,
    readOldButton,
    writeButton,
} from '@minomarkt/emails/chat/buttons';
import { italic } from '@minomarkt/emails/chat/markup';
import { Notice, Sign } from '@minomarkt/emails/chat/texts';
import { Channel } from '@minomarkt/shared/values/people';
import type { Middleware, MiddlewareFn } from 'grammy';

import { readProblem } from '../lib/problem.ts';
import { requireRole } from '../modules/staff/access/require-staff.ts';
import { AskedKind, requireLowestRole } from './access.ts';
import { HOME_BUTTON, textScreen } from './answer.ts';
import {
    findCommand,
    nearestCommand,
    type Parts,
    readParts,
} from './commands/index.ts';
import { cancelWork, confirmWork } from './confirm.ts';
import type { ShopContext } from './context.ts';
import { answerShort, closeMessage, deliver } from './deliver.ts';
import { reportFault } from './faults.ts';
import { formsMiddleware } from './forms/base.ts';
import type { Screen } from './screen.ts';
import { oldButtonScreen } from './screens/old-button.ts';

function unknownCommand(
    typed: string,
    { shop: { person } }: ShopContext,
    { commands }: Parts,
): Screen {
    const nearest = nearestCommand(typed, person.role);
    const screen =
        nearest?.usage === `/${nearest?.name}`
            ? commands.get(nearest.name)?.screen
            : undefined;
    return {
        back: [
            ...(nearest && screen
                ? [
                      {
                          data: writeButton({
                              code: screen,
                              kind: ButtonKind.Screen,
                          }),
                          text: `/${nearest.name}`,
                      },
                  ]
                : []),
            HOME_BUTTON,
        ],
        isPrivate: true,
        isProtected: false,
        sections: [
            {
                lines: [
                    [
                        `${Sign.Warning} Ik herken de opdracht /${typed} niet.`,
                        ...(nearest ? [` Bedoel je /${nearest.name}?`] : []),
                        ' Via het menu kun je verder met de knoppen.',
                    ],
                ],
            },
        ],
        title: '',
    };
}

async function orFailed(
    { shop: { bot } }: ShopContext,
    work: () => Promise<Screen | null>,
): Promise<Screen | null> {
    try {
        return await work();
    } catch (error) {
        if (readProblem(error) !== null) {
            throw error;
        }
        reportFault(error, bot);
        return textScreen(Notice.ScreenFailed);
    }
}

async function openCommand(
    typed: string,
    context: ShopContext,
    parts: Parts,
): Promise<Screen | null> {
    const found = findCommand(typed);
    if (found === null) {
        return unknownCommand(typed, context, parts);
    }
    const { about, oldName } = found;
    await requireLowestRole(context.shop, about.role, about.name);
    const command = parts.commands.get(about.name);
    if (command === undefined) {
        return textScreen(Notice.ButtonUnknown);
    }
    const screen = await orFailed(context, () => command.open(context));
    return screen === null || oldName === null
        ? screen
        : {
              ...screen,
              sections: [
                  ...screen.sections,
                  { lines: [[italic(`Gebruik voortaan /${about.name}.`)]] },
              ],
          };
}

async function press(
    button: ButtonContent,
    context: ShopContext,
    { actions, screens }: Parts,
): Promise<Screen | null> {
    switch (button.kind) {
        case ButtonKind.Close: {
            await closeMessage(context);
            return null;
        }
        case ButtonKind.Screen: {
            const handler = screens.get(button.code);
            if (handler === undefined) {
                return textScreen(Notice.ButtonUnknown);
            }
            await requireLowestRole(context.shop, handler.role, button.code);
            return orFailed(context, () => handler.open(context, button));
        }
        case ButtonKind.Cancel: {
            return cancelWork(context, button.subject);
        }
        case ButtonKind.Action:
        case ButtonKind.Confirm: {
            const handler = actions.get(button.code);
            if (handler === undefined) {
                return textScreen(Notice.ButtonUnknown);
            }
            if (button.kind !== ButtonKind.Action) {
                return confirmWork(context, handler, button.subject);
            }
            const { action } = handler;
            if (action !== undefined) {
                const { person, scope } = context.shop;
                await requireRole(scope, person, action, Channel.Telegram);
            }
            return handler.start(context, button);
        }
    }
}

function answerWith(parts: Parts): MiddlewareFn<ShopContext> {
    return async (context) => {
        const { asked } = context.shop;
        let screen: Screen | null = null;
        if (asked.kind === AskedKind.Command) {
            screen = await openCommand(asked.name, context, parts);
        } else if (asked.kind === AskedKind.Tap) {
            const button = readButton(asked.data);
            const old = button ? null : readOldButton(asked.data);
            if (button) {
                screen = await press(button, context, parts);
            } else if (old) {
                screen = await oldButtonScreen(context, old);
            } else {
                await answerShort(context, Notice.ButtonUnknown);
            }
        }
        if (screen !== null) {
            await deliver(context, screen);
        }
    };
}

export function workOfParts(parts: Parts): Middleware<ShopContext>[] {
    return [formsMiddleware(parts.forms), answerWith(parts)];
}

export async function makeWork(): Promise<Middleware<ShopContext>[]> {
    return workOfParts(await readParts());
}
