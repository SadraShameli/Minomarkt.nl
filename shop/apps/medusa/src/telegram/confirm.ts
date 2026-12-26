import {
    type ActionCode,
    ButtonKind,
    writeButton,
} from '@minomarkt/emails/chat/buttons';
import { italic, type Section } from '@minomarkt/emails/chat/markup';
import { problemText } from '@minomarkt/emails/chat/problems';
import { ButtonText, Notice, Sign } from '@minomarkt/emails/chat/texts';
import { timeOf } from '@minomarkt/shared/dates';
import { ProblemCode, type ShopProblem } from '@minomarkt/shared/problems';
import { Channel } from '@minomarkt/shared/values/people';
import type { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { parseISO } from 'date-fns';

import { readProblem } from '../lib/problem.ts';
import { STAFF_ACTIONS } from '../modules/staff/access/actions.ts';
import {
    askConfirmation,
    type AskedQuestion,
    cancelConfirmation,
    type Question,
    readQuestion,
    useConfirmation,
} from '../modules/staff/access/confirm.ts';
import type { ShopContext } from './context.ts';
import { answerShort } from './deliver.ts';
import type { ActionHandler } from './part.ts';
import type { Screen, ScreenButton } from './screen.ts';

type NeedsConfirmation = Extract<
    ShopProblem,
    { code: typeof ProblemCode.NeedsConfirmation }
>['values'];

const GONE: ReadonlySet<ProblemCode> = new Set([
    ProblemCode.ConfirmationExpired,
    ProblemCode.ConfirmationUsed,
]);

export interface AskedWork extends Question {
    readonly action: StaffAction;
    readonly code: ActionCode;
    readonly content: Readonly<Record<string, unknown>>;
    readonly lines: readonly string[];
    readonly look?: QuestionLook;
}

export interface QuestionLook {
    readonly no?: string;
    readonly title?: string;
    readonly yes?: string;
}

const CLOSE_BUTTON: ScreenButton = {
    data: writeButton({ kind: ButtonKind.Close }),
    text: ButtonText.Close,
};

export function resultScreen(text: string, back?: ScreenButton): Screen {
    return {
        back: [...(back ? [back] : []), CLOSE_BUTTON],
        isPrivate: true,
        isProtected: false,
        sections: [{ lines: [text] }],
        title: '',
    };
}

export function questionScreen(
    { code: secret, expiresAt, lines }: NeedsConfirmation,
    { action, code, look = {} }: Pick<AskedWork, 'action' | 'code' | 'look'>,
): Screen {
    const {
        no = 'Annuleren',
        title = 'Wil je deze actie uitvoeren?',
        yes = 'Ja, uitvoeren',
    } = look;
    const until: Section = {
        lines: [
            [
                italic(
                    `Deze bevestiging verloopt om ${timeOf(parseISO(expiresAt))}.`,
                ),
            ],
        ],
    };
    return {
        isPrivate: true,
        isProtected: STAFF_ACTIONS[action].personalData,
        rows: [
            [
                {
                    data: writeButton({
                        code,
                        kind: ButtonKind.Cancel,
                        subject: secret,
                    }),
                    text: no,
                },
                {
                    data: writeButton({
                        code,
                        kind: ButtonKind.Confirm,
                        subject: secret,
                    }),
                    style: 'success',
                    text: yes,
                },
            ],
        ],
        sections: [{ lines }, until],
        sign: Sign.Warning,
        title,
    };
}

export async function orQuestion(
    about: Pick<AskedWork, 'action' | 'code' | 'look'>,
    work: () => Promise<Screen>,
): Promise<Screen> {
    try {
        return await work();
    } catch (error) {
        const problem = readProblem(error);
        if (problem?.code !== ProblemCode.NeedsConfirmation) {
            throw error;
        }
        return questionScreen(problem.values, about);
    }
}

export function showQuestion(
    ask: () => Promise<unknown>,
    about: Pick<AskedWork, 'action' | 'code' | 'look'>,
): Promise<Screen> {
    return orQuestion(about, async () => {
        await ask();
        throw new Error(`The action ${about.action} asked nothing`);
    });
}

export async function askFirst(
    { shop: { person, scope } }: ShopContext,
    work: AskedWork,
): Promise<Screen> {
    const { action, content, lines, orders, subject } = work;
    return orQuestion(work, () =>
        askConfirmation(scope, person, action, content, lines, {
            orders,
            subject,
        }),
    );
}

async function keepFirstAnswer(
    context: ShopContext,
    use: () => Promise<Screen>,
): Promise<Screen | null> {
    try {
        return await use();
    } catch (error) {
        const problem = readProblem(error);
        if (problem === null || !GONE.has(problem.code)) {
            throw error;
        }
        const text = problemText(problem);
        if (problem.code === ProblemCode.ConfirmationExpired) {
            return resultScreen(text);
        }
        await answerShort(context, text);
        return null;
    }
}

async function orRefusalScreen(
    work: () => Promise<Screen>,
): Promise<Screen> {
    try {
        return await work();
    } catch (error) {
        const problem = readProblem(error);
        if (problem === null || problem.code === ProblemCode.NotAllowed) {
            throw error;
        }
        return resultScreen(problemText(problem));
    }
}

function answerAgain(
    context: ShopContext,
    { action }: AskedQuestion,
    secret: string,
): Promise<Screen | null> {
    const { person, scope } = context.shop;
    return keepFirstAnswer(context, async () => {
        await useConfirmation(scope, person, secret, {
            action,
            channel: Channel.Telegram,
        });
        throw new Error('A question was answered twice');
    });
}

export async function confirmWork(
    context: ShopContext,
    { afterConfirming, code }: ActionHandler,
    secret: string,
): Promise<Screen | null> {
    if (afterConfirming === undefined) {
        throw new Error(`The button ${code} needs no confirmation`);
    }
    const { person, scope } = context.shop;
    const question = await readQuestion(scope, secret);
    if (question?.isAnswered && question.person === person.id) {
        return answerAgain(context, question, secret);
    }
    if ('confirm' in afterConfirming) {
        return orRefusalScreen(() =>
            afterConfirming.confirm(
                context,
                secret,
                question?.subject ?? null,
            ),
        );
    }
    const { action, carryOut } = afterConfirming;
    return keepFirstAnswer(context, async () => {
        const content = await useConfirmation(scope, person, secret, {
            action,
            channel: Channel.Telegram,
        });
        return orRefusalScreen(() => carryOut(context, content));
    });
}

export function cancelWork(
    context: ShopContext,
    secret: string,
): Promise<Screen | null> {
    const { person, scope } = context.shop;
    return keepFirstAnswer(context, async () => {
        await cancelConfirmation(scope, person, secret, Channel.Telegram);
        return resultScreen(Notice.Cancelled);
    });
}
