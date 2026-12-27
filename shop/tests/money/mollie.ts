import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { toCents, toEuros } from '@minomarkt/money';
import { ShopMode, TEST_KEY_PREFIX } from '@minomarkt/shared/mode';
import { createMollieClient } from '@mollie/api-client';
import { type Browser, chromium } from '@playwright/test';

import { PageAction } from '@minomarkt/infra/local/mollie/page';
import { startMollie } from '@minomarkt/infra/local/mollie/server';
import type {
    PaymentChoice,
    RefundAnswer,
} from '@minomarkt/infra/local/mollie/store';
import { MolliePage } from '../e2e/fixtures/mollie.ts';
import { findFreePort } from '../integration/places.ts';
import type { Settings } from '../integration/run-command.ts';

const KEY_SETTING = 'MOLLIE_TEST_KEY';
const PRETEND_KEY = `${TEST_KEY_PREFIX}pretend_mollie_of_the_money_checks`;
const ADDRESS_THAT_EXISTS = 'https://example.com';
const CURRENCY = 'EUR';

export interface SeenAtMollie {
    readonly amountCents: number;
    readonly refundedCents: number;
    readonly status: string;
}

export interface TestMollie {
    readonly answer: (
        payAddress: string,
        choice: PaymentChoice,
    ) => Promise<void>;
    readonly key: string;
    readonly mode: ShopMode;
    readonly refundOutside: (
        mollieId: string,
        amountCents: number,
    ) => Promise<void>;
    readonly settings: Settings;
    readonly stop: () => Promise<void>;
}

export function requireTestKey(key: string | undefined): string {
    if (!key?.startsWith(TEST_KEY_PREFIX)) {
        throw new Error(
            `${KEY_SETTING} must hold a test key of Mollie, which starts with "${TEST_KEY_PREFIX}". Another key is never used.`,
        );
    }
    return key;
}

async function readAtMollie(
    options: Parameters<typeof createMollieClient>[0],
    mollieId: string,
): Promise<SeenAtMollie> {
    const client = createMollieClient(options);
    const [payment, refunds] = await Promise.all([
        client.payments.get(mollieId),
        client.paymentRefunds.page({ paymentId: mollieId }),
    ]);
    return {
        amountCents: toCents(payment.amount.value),
        refundedCents: refunds.reduce(
            (sum, { amount }) => sum + toCents(amount.value),
            0,
        ),
        status: payment.status,
    };
}

export class RealMollie implements TestMollie {
    public readonly mode = ShopMode.Test;
    public readonly settings = { SITE_ADDRESS: ADDRESS_THAT_EXISTS };

    private constructor(
        public readonly key: string,
        private readonly browser: Browser,
    ) {}

    public static async start(): Promise<RealMollie> {
        const key = requireTestKey(process.env[KEY_SETTING]);
        return new RealMollie(key, await chromium.launch());
    }

    public readonly answer = async (
        payAddress: string,
        choice: PaymentChoice,
    ): Promise<void> => {
        const page = await this.browser.newPage();
        try {
            await page.route(`${ADDRESS_THAT_EXISTS}/**`, (route) =>
                route.fulfill({ body: 'Terug in de winkel' }),
            );
            await page.goto(payAddress);
            await new MolliePage(page).answer(choice);
        } finally {
            await page.close();
        }
    };

    public readonly refundOutside = async (
        mollieId: string,
        amountCents: number,
    ): Promise<void> => {
        await createMollieClient({ apiKey: this.key }).paymentRefunds.create({
            amount: { currency: CURRENCY, value: toEuros(amountCents) },
            paymentId: mollieId,
        });
    };

    public read(mollieId: string): Promise<SeenAtMollie> {
        return readAtMollie({ apiKey: this.key }, mollieId);
    }

    public readonly stop = (): Promise<void> => this.browser.close();
}

export class PretendMollie implements TestMollie {
    public readonly key = PRETEND_KEY;
    public readonly mode = ShopMode.Local;
    public readonly settings: Settings;

    private constructor(
        private readonly server: ReturnType<typeof startMollie>,
        private readonly folder: string,
    ) {
        this.settings = { MOLLIE_API_ENDPOINT: `${server.address}/v2/` };
    }

    public static async start(): Promise<PretendMollie> {
        const folder = await mkdtemp(join(tmpdir(), 'pretend-mollie-'));
        const server = startMollie({
            file: join(folder, 'state.json'),
            port: await findFreePort(),
        });
        return new PretendMollie(server, folder);
    }

    public readonly answer = (
        payAddress: string,
        choice: PaymentChoice,
    ): Promise<void> => this.press(new URL(payAddress).pathname, { choice });

    public readonly refundOutside = (
        mollieId: string,
        amountCents: number,
    ): Promise<void> =>
        this.act(mollieId, PageAction.Refund, {
            amount: toEuros(amountCents),
        });

    public read(mollieId: string): Promise<SeenAtMollie> {
        return readAtMollie(
            {
                apiEndpoint: this.settings['MOLLIE_API_ENDPOINT'],
                apiKey: this.key,
            },
            mollieId,
        );
    }

    public answerRefunds(
        mollieId: string,
        answer: RefundAnswer,
    ): Promise<void> {
        return this.act(mollieId, PageAction.RefundAnswer, { answer });
    }

    public finishRefund(
        mollieId: string,
        refundId: string,
        isPaidBack: boolean,
    ): Promise<void> {
        const action = isPaidBack
            ? PageAction.FinishRefund
            : PageAction.FailRefund;
        return this.act(mollieId, action, { id: refundId });
    }

    public chargeBack(mollieId: string, amountCents: number): Promise<void> {
        return this.act(mollieId, PageAction.ChargeBack, {
            amount: toEuros(amountCents),
        });
    }

    public reverseChargeback(
        mollieId: string,
        chargebackId: string,
    ): Promise<void> {
        return this.act(mollieId, PageAction.ReverseChargeback, {
            id: chargebackId,
        });
    }

    public keepSilent(mollieId: string, isSilent: boolean): Promise<void> {
        return this.act(
            mollieId,
            isSilent ? PageAction.Silence : PageAction.Speak,
        );
    }

    public readonly stop = async (): Promise<void> => {
        await this.server.stop();
        await rm(this.folder, { force: true, recursive: true });
    };

    private act(
        mollieId: string,
        action: PageAction,
        fields: Readonly<Record<string, string>> = {},
    ): Promise<void> {
        return this.press(`/pay/${mollieId}/actions`, { action, ...fields });
    }

    private async press(
        path: string,
        fields: Readonly<Record<string, string>>,
    ): Promise<void> {
        const answer = await fetch(new URL(path, this.server.address), {
            body: new URLSearchParams(fields),
            method: 'POST',
            redirect: 'manual',
        });
        if (answer.status >= 400) {
            throw new Error(`The pretend Mollie refuses: ${answer.status}.`);
        }
    }
}
