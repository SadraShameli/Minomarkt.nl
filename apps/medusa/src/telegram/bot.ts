import { conversations } from '@grammyjs/conversations';
import type { MedusaContainer } from '@medusajs/framework/types';
import { problemText } from '@minomarkt/emails/chat/problems';
import { Notice } from '@minomarkt/emails/chat/texts';
import { Bot, type Middleware, type MiddlewareFn } from 'grammy';

import { readProblem } from '../lib/problem.ts';
import { admit, limitWork } from './access.ts';
import { textScreen } from './answer.ts';
import { connectBot, type Connection } from './connection.ts';
import type { ShopContext } from './context.ts';
import { answerShort, deliver } from './deliver.ts';
import { isRefused, reportFault } from './faults.ts';
import { endOldForm } from './forms/base.ts';
import { makeWork } from './handlers.ts';
import { refuseLate } from './late.ts';
import { followChats } from './membership.ts';
import { formStorage } from './session-store.ts';

interface OpenBot {
    readonly bot: Bot<ShopContext>;
    readonly token: string;
}

const openBots = new Map<string, OpenBot>();

const answerEveryTap: MiddlewareFn<ShopContext> = async (context, next) => {
    let isAnswered = !context.callbackQuery;
    context.api.config.use((call, method, payload, signal) => {
        isAnswered ||= method === 'answerCallbackQuery';
        return call(method, payload, signal);
    });
    await next();
    if (isAnswered) {
        return;
    }
    try {
        await context.answerCallbackQuery();
    } catch (error) {
        if (!isRefused(error)) {
            throw error;
        }
    }
};

const showFaults: MiddlewareFn<ShopContext> = async (context, next) => {
    try {
        await next();
    } catch (error) {
        const problem = readProblem(error);
        try {
            if (problem === null) {
                reportFault(error, context.shop.bot);
                await deliver(context, textScreen(Notice.Failed));
            } else {
                await answerShort(context, problemText(problem));
            }
        } catch (error) {
            reportFault(error, context.shop.bot);
        }
    }
};

export async function makeBot(
    scope: MedusaContainer,
    { api, bot: id, client, token }: Connection,
    ...work: readonly Middleware<ShopContext>[]
): Promise<Bot<ShopContext>> {
    const bot = new Bot<ShopContext>(token, {
        botInfo: await api.getMe(),
        client,
    });
    bot.api.config.use(...api.config.installedTransformers());
    bot.use(
        answerEveryTap,
        followChats(scope, id),
        admit(scope, id),
        showFaults,
        refuseLate,
        limitWork,
        endOldForm,
        conversations({ storage: formStorage<ShopContext>(scope, id) }),
        ...work,
    );
    return bot;
}

export async function openBot(
    scope: MedusaContainer,
    id: string,
): Promise<Bot<ShopContext> | null> {
    const connection = await connectBot(id);
    if (connection === null) {
        openBots.delete(id);
        return null;
    }
    const open = openBots.get(id);
    if (open?.token === connection.token) {
        return open.bot;
    }
    const bot = await makeBot(scope, connection, ...(await makeWork()));
    openBots.set(id, { bot, token: connection.token });
    return bot;
}
