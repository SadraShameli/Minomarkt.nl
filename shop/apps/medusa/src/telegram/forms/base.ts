import {
    type Conversation,
    createConversation,
} from '@grammyjs/conversations';
import {
    bold,
    italic,
    type Section,
    writeHtml,
} from '@minomarkt/emails/chat/markup';
import { problemText } from '@minomarkt/emails/chat/problems';
import { Notice, Sign } from '@minomarkt/emails/chat/texts';
import type { Context, MiddlewareFn } from 'grammy';

import { readProblem } from '../../lib/problem.ts';
import { AskedKind } from '../access.ts';
import { isOwnChat } from '../answer.ts';
import { resultScreen } from '../confirm.ts';
import type { ShopContext } from '../context.ts';
import { answerShort, deliver } from '../deliver.ts';
import { isRefused, reportFault } from '../faults.ts';
import type { Screen } from '../screen.ts';
import {
    FORM_WORKS_FOR_IN_MS,
    removeOldForm,
} from '../session-store.ts';
import {
    type AskedField,
    type FieldKind,
    type FieldValue,
    type FieldValues,
    hintOf,
    isStopWord,
    readAnswer,
} from './values.ts';

const FORM = 'form';
const MOST_FIELDS = 5;
const LONGEST_EXAMPLE = 64;

export type Answers = Readonly<Record<string, FieldValue | null>>;

export interface FormField extends AskedField {
    readonly check?: (
        context: ShopContext,
        value: FieldValue,
        earlier: Answers,
    ) => Promise<string | null>;
    readonly example: string;
    readonly key: string;
    readonly label: string;
}

export interface Form {
    readonly fields: readonly FormField[];
    readonly finish: (
        context: ShopContext,
        answers: Answers,
        subject: string,
    ) => Promise<Screen>;
    readonly name: string;
    readonly title: string;
}

type Talk = Conversation<ShopContext, Context>;

const Heard = {
    Command: 'command',
    Stop: 'stop',
    Text: 'text',
} as const;

type Heard =
    | { readonly kind: typeof Heard.Command | typeof Heard.Stop }
    | { readonly kind: typeof Heard.Text; readonly text: string };

export function answerOf<Kind extends FieldKind>(
    answers: Answers,
    { key }: FormField & { readonly kind: Kind },
): FieldValues[Kind] | null {
    return (answers[key] ?? null) as FieldValues[Kind] | null;
}

export function questionSections(
    { fields, title }: Pick<Form, 'fields' | 'title'>,
    step: number,
    fault: string | null,
): Section[] {
    const field = fields[step];
    if (field === undefined) {
        throw new Error(`The form ${title} has no question ${step + 1}`);
    }
    return [
        {
            lines: [
                [bold(title), ` · stap ${step + 1} van ${fields.length}`],
                ...(fault === null ? [] : [`${Sign.Warning} ${fault}`]),
            ],
        },
        {
            lines: [
                [bold(field.label)],
                field.example,
                ...(field.isOptional
                    ? [
                          'Dit veld is optioneel. Antwoord met een streepje (-) om het over te slaan.',
                      ]
                    : []),
            ],
        },
        {
            lines: [
                [
                    italic(
                        'Antwoord op dit bericht om verder te gaan. Stuur stop om het formulier te annuleren.',
                    ),
                ],
            ],
        },
    ];
}

export function questionText(
    form: Pick<Form, 'fields' | 'title'>,
    step: number,
    fault: string | null,
): string {
    return writeHtml(questionSections(form, step, fault));
}

async function sendQuestion(
    context: ShopContext,
    form: Form,
    step: number,
    fault: string | null,
): Promise<boolean> {
    const userId = context.from?.id;
    if (userId === undefined) {
        return false;
    }
    try {
        await context.api.sendMessage(
            userId,
            questionText(form, step, fault),
            {
                link_preview_options: { is_disabled: true },
                parse_mode: 'HTML',
                reply_markup: {
                    force_reply: true,
                    input_field_placeholder: form.fields[step]?.example.slice(
                        0,
                        LONGEST_EXAMPLE,
                    ),
                },
            },
        );
        return true;
    } catch (error) {
        if (isRefused(error)) {
            return false;
        }
        throw error;
    }
}

async function hear(talk: Talk): Promise<Heard> {
    const context = await talk.wait();
    const text = context.message?.text;
    if (text === undefined || !isOwnChat(context)) {
        return talk.skip({ next: true });
    }
    if (text.startsWith('/')) {
        return { kind: Heard.Command };
    }
    return isStopWord(text)
        ? { kind: Heard.Stop }
        : { kind: Heard.Text, text };
}

function invalidText(field: FormField): string {
    return `Je antwoord bij ‘${field.label}’ is niet geldig. Stuur ${hintOf(field)}.`;
}

async function askOne(
    talk: Talk,
    form: Form,
    step: number,
    earlier: Answers,
): Promise<Exclude<Heard['kind'], 'text'> | { value: FieldValue | null }> {
    const field = form.fields[step];
    if (field === undefined) {
        throw new Error(`The form ${form.name} has no question ${step + 1}`);
    }
    for (;;) {
        const heard = await hear(talk);
        if (heard.kind !== Heard.Text) {
            return heard.kind;
        }
        const now = new Date(await talk.now());
        const answer = readAnswer(field, heard.text, now);
        let fault: string | null = null;
        if (!answer.isValid) {
            fault = invalidText(field);
        } else if (answer.value !== null && field.check) {
            const { check } = field;
            const { value } = answer;
            fault = await talk.external((context) =>
                check(context, value, earlier),
            );
        }
        if (answer.isValid && fault === null) {
            return { value: answer.value };
        }
        await talk.external((context) =>
            sendQuestion(context, form, step, fault),
        );
    }
}

async function finish(
    context: ShopContext,
    form: Form,
    answers: Answers,
    subject: string,
): Promise<void> {
    try {
        await deliver(context, await form.finish(context, answers, subject));
    } catch (error) {
        const problem = readProblem(error);
        if (problem === null) {
            reportFault(error, context.shop.bot);
        }
        await deliver(
            context,
            resultScreen(
                problem === null ? Notice.Failed : problemText(problem),
            ),
        );
    }
}

async function start(context: ShopContext, form: Form): Promise<boolean> {
    if (!(await sendQuestion(context, form, 0, null))) {
        await answerShort(context, Notice.OpenOwnChat);
        return false;
    }
    if (!isOwnChat(context)) {
        await answerShort(context, Notice.FormInOwnChat);
    }
    return true;
}

export function formsMiddleware(
    forms: readonly Form[],
): MiddlewareFn<ShopContext> {
    const byName = new Map(forms.map((form) => [form.name, form]));
    for (const { fields, name } of forms) {
        if (fields.length === 0 || fields.length > MOST_FIELDS) {
            throw new Error(`The form ${name} needs 1 to 5 questions`);
        }
    }
    return createConversation<ShopContext, Context>(
        async (talk, _context, name: string, subject: string) => {
            const form = byName.get(name);
            if (form === undefined) {
                throw new Error(`No form is called ${name}`);
            }
            if (!(await talk.external((context) => start(context, form)))) {
                return;
            }
            const answers: Record<string, FieldValue | null> = {};
            for (const [step, { key }] of form.fields.entries()) {
                if (step > 0) {
                    await talk.external((context) =>
                        sendQuestion(context, form, step, null),
                    );
                }
                const answer = await askOne(talk, form, step, answers);
                if (typeof answer === 'string') {
                    await talk.external((context) =>
                        deliver(context, resultScreen(Notice.Cancelled)),
                    );
                    if (answer === Heard.Command) {
                        await talk.halt({ next: true });
                    }
                    return;
                }
                answers[key] = answer.value;
            }
            await talk.external((context) =>
                finish(context, form, answers, subject),
            );
        },
        { id: FORM, maxMillisecondsToWait: FORM_WORKS_FOR_IN_MS },
    );
}

export async function openForm(
    context: ShopContext,
    form: Form,
    subject = '',
): Promise<null> {
    await context.conversation.exitAll();
    await context.conversation.enter(FORM, form.name, subject);
    return null;
}

export const endOldForm: MiddlewareFn<ShopContext> = async (
    context,
    next,
) => {
    const { asked, bot, scope } = context.shop;
    if (
        asked.kind === AskedKind.Text &&
        (await removeOldForm(scope, bot, context))
    ) {
        await deliver(context, resultScreen(Notice.FormOutdated));
        return;
    }
    await next();
};
