import type { MedusaContainer } from '@medusajs/framework/types';
import { ProblemCode } from '@minomarkt/shared/problems';
import { OrderState } from '@minomarkt/shared/values/order';
import { Channel, Role } from '@minomarkt/shared/values/people';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { throwProblem } from '../../../src/lib/problem.ts';
import notitie from '../../../src/telegram/commands/notitie.ts';
import { notesScreen } from '../../../src/telegram/commands/notities.ts';
import type { ShopContext } from '../../../src/telegram/context.ts';
import { openForm } from '../../../src/telegram/forms/base.ts';
import { noteForm, saveNote } from '../../../src/telegram/forms/note.ts';
import { toText } from '../../../src/telegram/screen-text.ts';
import { writeNote } from '../../../src/workflows/staff-orders/add-note.ts';
import { findRecord } from '../../../src/workflows/staff-orders/read/find-record.ts';
import { assembleOrder } from '../../../src/workflows/staff-orders/read/read-order.ts';
import {
    at,
    inventChange,
    inventFacts,
    ORDER,
    SAM,
} from '../../workflows/staff-orders/invent-facts.ts';

vi.mock('../../../src/workflows/staff-orders/add-note.ts', () => ({
    writeNote: vi.fn(),
}));

vi.mock('../../../src/workflows/staff-orders/read/find-record.ts', () => ({
    findRecord: vi.fn(),
}));

vi.mock('../../../src/telegram/forms/base.ts', async (importOriginal) => ({
    ...(await importOriginal<
        typeof import('../../../src/telegram/forms/base.ts')
    >()),
    openForm: vi.fn(async () => null),
}));

const scope = {} as MedusaContainer;

function contextWith(words: string): ShopContext {
    return {
        shop: {
            asked: { kind: 'command', name: 'notitie', words },
            bot: 'kitchen',
            person: { id: SAM.id, name: SAM.name, role: Role.Staff },
            scope,
        },
        update: { update_id: 7 },
    } as unknown as ShopContext;
}

const send = (words: string) => notitie.command?.open(contextWith(words));

beforeEach(() => {
    vi.clearAllMocks();
});

describe('/notitie', () => {
    it('saves the text with person, channel and a key', async () => {
        const screen = await send('#1042 Komt later');
        expect(writeNote).toHaveBeenCalledExactlyOnceWith(scope, '1042', {
            actor: expect.objectContaining({ staffId: SAM.id }),
            channel: Channel.Telegram,
            key: 'telegram:kitchen:7',
            text: 'Komt later',
        });
        expect(screen && toText(screen)).toContain(
            'Je notitie staat nu bij bestelling #1042',
        );
    });

    it('asks for the text with only a number', async () => {
        expect(await send('1042')).toBeNull();
        expect(openForm).toHaveBeenCalledWith(
            expect.anything(),
            noteForm,
            '1042',
        );
        expect(writeNote).not.toHaveBeenCalled();
    });

    it('names an order that does not exist', async () => {
        vi.mocked(findRecord).mockImplementationOnce(async () =>
            throwProblem(ProblemCode.NotFound, {}),
        );
        const screen = await send('7');
        expect(screen && toText(screen)).toContain('#7 niet gevonden');
        expect(openForm).not.toHaveBeenCalled();
    });

    it('explains itself without a number', async () => {
        const screen = await send('komt later');
        expect(screen && toText(screen)).toContain('/notitie 1652');
    });

    it('refuses 1,001 characters with the limit', async () => {
        const long = 'a'.repeat(1001);
        const screen = await saveNote(contextWith(''), '1042', long);
        expect(toText(screen)).toContain('hoogstens 1000 tekens');
        expect(writeNote).not.toHaveBeenCalled();
        const [field] = noteForm.fields;
        const check = (text: string) =>
            field?.check?.(contextWith(''), text, {});
        expect(await check(long)).toContain('1000');
        expect(await check('a'.repeat(1000))).toBeNull();
    });
});

describe('/notities', () => {
    const note = (text: string, values: object = {}) => ({
        created_at: at('11:00'),
        deleted_at: null,
        from_customer: false,
        id: `ordnote_${text}`,
        order_id: ORDER,
        person: SAM.id,
        text,
        updated_at: at('11:00'),
        visible_to_customer: false,
        ...values,
    });

    it('shows notes of staff and the lines of the shop itself', () => {
        const order = assembleOrder(
            inventFacts({
                changes: [
                    inventChange(null, OrderState.Received, '10:03'),
                ],
                notes: [
                    note('Belt terug'),
                    note('Graag heet', { from_customer: true, person: null }),
                ],
            }),
        );
        const text = toText(notesScreen(order));
        expect(text).toContain('Opmerking van de klant\n💬 Graag heet');
        expect(text).toMatch(/Sam · .*\nBelt terug/);
        expect(text).toMatch(/systeem · .*\nOntvangen/);
        expect(text.match(/Graag heet/g)).toHaveLength(1);
    });

    it('hides the note of the customer of a finished order', () => {
        const facts = inventFacts({
            notes: [note('Graag heet', { from_customer: true, person: null })],
        });
        const order = assembleOrder({
            ...facts,
            record: {
                ...facts.record,
                ended_at: at('18:00'),
                state: OrderState.PickedUp,
            },
        });
        expect(toText(notesScreen(order))).not.toContain('Graag heet');
    });
});
