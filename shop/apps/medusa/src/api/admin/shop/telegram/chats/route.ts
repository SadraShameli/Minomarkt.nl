import { randomUUID } from 'node:crypto';

import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { requireStaff } from '../../../../../modules/staff/access/require-staff.ts';
import { SetupFault } from '../../../../../telegram/setup.ts';
import { readBody } from '../../../../../workflows/settings/input.ts';
import {
    ChatsBody,
    readChats,
    saveChats,
    type SavedChat,
} from '../../../../../workflows/settings/save-chats.ts';
import { telegramSetup } from '../../../../../workflows/telegram/telegram-setup.ts';

export async function GET(
    { auth_context: auth, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<{ chats: SavedChat[] }>,
): Promise<void> {
    await requireStaff(scope, auth, StaffAction.SettingsChange);
    response.json({ chats: await readChats(scope) });
}

export async function POST(
    { auth_context: auth, body, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<{ readonly isFollowedUp: boolean }>,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.SettingsChange);
    const { chats } = readBody(ChatsBody, body);
    const { result } = await saveChats(scope).run({
        input: { chats, key: randomUUID(), person },
    });
    if (!result.isChanged) {
        response.json({ isFollowedUp: true });
        return;
    }
    const isFollowedUp = await telegramSetup(scope)
        .run({ input: { person } })
        .then(
            ({ result: { bots } }) =>
                bots.every(
                    ({ fault }) =>
                        fault === null || fault === SetupFault.HeldBack,
                ),
            () => false,
        );
    response.json({ isFollowedUp });
}
