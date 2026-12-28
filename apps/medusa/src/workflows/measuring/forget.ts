import type { MedusaContainer } from '@medusajs/framework/types';
import { mayLeave, OutsideService } from '@minomarkt/shared/mode';
import { MeasuringChoice } from '@minomarkt/shared/values/people';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { insightsClient } from 'algoliasearch';
import { z } from 'zod';

import { mapTogether } from '~/lib/do-each';
import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';
import { readKey, readSettings } from '~/modules/system/settings/read';

import { type OrderRecordRow, readKeptMeasuring } from './measured-orders';
import { INSIGHTS_TIMES, VISITOR_TOKEN } from './send-algolia-order';

const NOT_KNOWN = 404;

const AlgoliaFault = z.object({ status: z.number() });

type Insights = ReturnType<typeof insightsClient>;

export interface ForgottenMeasuring {
    readonly isForgotten: boolean;
    readonly status: number | null;
}

const FORGOTTEN: ForgottenMeasuring = { isForgotten: true, status: null };
const NOT_FORGOTTEN: ForgottenMeasuring = { isForgotten: false, status: null };

function tokensOf(records: readonly OrderRecordRow[]): string[] {
    const tokens = records.flatMap((record) => {
        const measuring = readKeptMeasuring(record);
        const token =
            measuring?.statistics === MeasuringChoice.Yes
                ? measuring.algoliaToken
                : null;
        return token !== null && VISITOR_TOKEN.test(token) ? [token] : [];
    });
    return [...new Set(tokens)];
}

async function openInsights(): Promise<Insights | null> {
    const [{ appId }, key] = await Promise.all([
        readSettings(SettingGroup.Search),
        readKey(SettingGroup.Search, 'writeKey'),
    ]);
    return appId === '' || !key.ok
        ? null
        : insightsClient(appId, key.value, undefined, {
              timeouts: INSIGHTS_TIMES,
          });
}

async function forgetTokens(
    insights: Insights,
    tokens: readonly string[],
): Promise<ForgottenMeasuring> {
    const answers = await mapTogether(
        tokens,
        async (userToken): Promise<ForgottenMeasuring> => {
            try {
                await insights.deleteUserToken({ userToken });
                return FORGOTTEN;
            } catch (error) {
                const fault = AlgoliaFault.safeParse(error);
                const status = fault.success ? fault.data.status : null;
                return status === NOT_KNOWN
                    ? FORGOTTEN
                    : { isForgotten: false, status };
            }
        },
    );
    return answers.find(({ isForgotten }) => !isForgotten) ?? FORGOTTEN;
}

export async function forgetMeasuring(
    scope: MedusaContainer,
    orderIds: readonly string[],
): Promise<ForgottenMeasuring> {
    if (orderIds.length === 0) {
        return FORGOTTEN;
    }
    const orders = scope.resolve<OrdersService>(ORDERS_MODULE);
    const records = await orders.listOrderRecords({
        measuring: { $ne: null },
        order_id: [...orderIds],
    });
    if (records.length === 0) {
        return FORGOTTEN;
    }
    const removeValues = () =>
        orders.updateOrderRecords({
            data: { measuring: null },
            selector: { id: records.map(({ id }) => id) },
        });
    const tokens = tokensOf(records);
    if (tokens.length === 0) {
        await removeValues();
        return FORGOTTEN;
    }
    if (!mayLeave(OutsideService.Statistics)) {
        await removeValues();
        return NOT_FORGOTTEN;
    }
    const insights = await openInsights();
    if (insights === null) {
        return NOT_FORGOTTEN;
    }
    const answer = await forgetTokens(insights, tokens);
    if (answer.isForgotten) {
        await removeValues();
    }
    return answer;
}
