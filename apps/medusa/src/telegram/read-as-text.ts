import type { MedusaContainer } from '@medusajs/framework/types';
import { writePlain } from '@minomarkt/emails/chat/markup';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { Api, Context } from 'grammy';
import type { BotFullInfo } from 'grammy/types';
import { z } from 'zod';

import { AskedKind, requireLowestRole } from './access.ts';
import type { CommandName } from './command-list.ts';
import {
    type CommandAbout,
    findCommand,
    type Parts,
    readParts,
} from './commands/index.ts';
import type { ShopContext } from './context.ts';
import { type Form, questionSections } from './forms/base.ts';
import { toText } from './screen-text.ts';
import type { Screen } from './screen.ts';

const NOBODY = 'server';
const NO_TOKEN = '0:nothing-goes-out';

const BOT_INFO: BotFullInfo = {
    allows_users_to_create_topics: false,
    can_connect_to_business: false,
    can_join_groups: false,
    can_manage_bots: false,
    can_read_all_group_messages: false,
    first_name: NOBODY,
    has_main_web_app: false,
    has_topic_sidebar: false,
    has_topics_enabled: false,
    id: 0,
    is_bot: true,
    needs_inline_query_location: false,
    supports_guest_queries: false,
    supports_inline_queries: false,
    supports_join_request_queries: false,
};

export interface AskedScreen {
    readonly name: CommandName;
    readonly page: number;
    readonly person: StaffPerson;
    readonly words: string;
}

interface Reader {
    readonly context: ShopContext;
    readonly openedForm: () => string | null;
}

function closedApi(): Api {
    const api = new Api(NO_TOKEN);
    api.config.use(() => {
        throw new Error('A screen as text sends nothing to Telegram');
    });
    return api;
}

function activeForms(): Record<string, number>;
function activeForms(name: string): number;
function activeForms(name?: string): Record<string, number> | number {
    return name === undefined ? {} : 0;
}

function makeReader(
    scope: MedusaContainer,
    { name, person, words }: AskedScreen,
): Reader {
    let form: string | null = null;
    const conversation: ShopContext['conversation'] = {
        active: activeForms,
        enter: async (_conversation, ...[opened]) => {
            form = z.string().parse(opened);
        },
        exit: async () => undefined,
        exitAll: async () => undefined,
        exitOne: async () => undefined,
    };
    const context = new Context({ update_id: 0 }, closedApi(), BOT_INFO);
    return {
        context: Object.assign(context, {
            conversation,
            shop: {
                asked: { kind: AskedKind.Command, name, words },
                bot: NOBODY,
                person,
                scope,
            },
        }),
        openedForm: () => form,
    };
}

async function onPage(
    { screens }: Parts,
    context: ShopContext,
    screen: Screen,
    page: number,
): Promise<Screen> {
    const { pages } = screen;
    const handler = pages && screens.get(pages.code);
    return page === 1 || !handler
        ? screen
        : handler.open(context, { page, subject: pages.subject });
}

function firstQuestion(forms: readonly Form[], name: string | null): string {
    const form = forms.find((one) => one.name === name);
    if (form === undefined) {
        throw new Error('The command showed no screen and no form');
    }
    return writePlain(questionSections(form, 0, null));
}

export function findAsked(typed: string): CommandAbout | null {
    return findCommand(typed.replace(/^\//, '').toLowerCase())?.about ?? null;
}

export async function readAsText(
    scope: MedusaContainer,
    asked: AskedScreen,
): Promise<string> {
    const { name, page, person } = asked;
    const about = findAsked(name);
    const parts = await readParts();
    const command = parts.commands.get(name);
    if (about === null || command === undefined) {
        throw new Error(`The bot has no command /${name}`);
    }
    await requireLowestRole({ person, scope }, about.role, name);
    const { context, openedForm } = makeReader(scope, asked);
    const { open, preview = open } = command;
    const screen = await preview(context);
    return screen === null
        ? firstQuestion(parts.forms, openedForm())
        : toText(await onPage(parts, context, screen, page));
}
