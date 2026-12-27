import { amountText } from '@minomarkt/shared/amounts';
import { defineCommand } from 'citty';
import { z } from 'zod';

import { ui } from '~/cli/ui';
import { changeWithoutPerson, CONFIRM_ARGS } from '~/cli/work';
import {
    afterRestore,
    NUMBERS_SKIPPED,
} from '~/workflows/running/after-restore';

const RestoreInput = z.object({
    restored: z.iso
        .datetime({ offset: true })
        .transform((moment) => new Date(moment))
        .refine((moment) => moment <= new Date())
        .transform((moment) => moment.toISOString()),
});

export const command = defineCommand({
    args: {
        ...CONFIRM_ARGS,
        restored: {
            description:
                'The moment that was put back, such as 2027-01-09T21:30:00+01:00. For the newest copy: the last moment at which the shop still worked. Earlier does no harm',
            required: true,
            type: 'string',
        },
    },
    meta: {
        description: 'The steps after a restore of the databases',
        name: 'after-restore',
    },
    run: ({ args }) =>
        changeWithoutPerson(args, {
            input: RestoreInput,
            preview: async (_scope, { restored }) =>
                ui.lines([
                    `Redis zou leeg worden, ${NUMBERS_SKIPPED} nummers van bestellingen, bonnen en facturen worden overgeslagen, de betalingen sinds ${restored} worden bij Mollie nagekeken en de programma's starten opnieuw.`,
                ]),
            run: async (scope, { restored }) => {
                const { result: missing } = await afterRestore(scope).run({
                    input: { restoredAt: restored },
                });
                ui.lines([
                    `Redis is leeg, ${NUMBERS_SKIPPED} nummers van bestellingen, bonnen en facturen zijn overgeslagen, de bekende betalingen zijn geboekt, de taken staan aan en de programma's starten opnieuw.`,
                ]);
                if (missing.length === 0) {
                    ui.lines([
                        'Elke betaling bij Mollie heeft een bestelling.',
                    ]);
                    return;
                }
                ui.lines([
                    'Deze betalingen bij Mollie hebben hier geen bestelling:',
                ]);
                ui.rows(
                    missing.map((payment) => ({
                        betaling: payment.id,
                        bedrag: amountText(payment.amountCents),
                        gemaakt: payment.createdAt,
                        omschrijving: payment.description,
                        staat: payment.status,
                    })),
                );
            },
        }),
});
