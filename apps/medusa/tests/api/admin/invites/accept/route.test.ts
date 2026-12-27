import type { MedusaResponse } from '@medusajs/framework/http';
import { MedusaError } from '@medusajs/framework/utils';
import { beforeEach, expect, it, vi } from 'vitest';

import { POST } from '~/api/admin/invites/accept/route';

const flows = vi.hoisted(() => ({
    accept: vi.fn(),
    captureError: vi.fn(),
    findOwnInvitation: vi.fn(),
    link: vi.fn(),
}));

vi.mock('@medusajs/medusa/core-flows', () => ({
    acceptInviteWorkflow: () => ({ run: flows.accept }),
}));
vi.mock('@minomarkt/observability/logger', () => ({
    captureError: flows.captureError,
}));
vi.mock('~/workflows/staff/link-invited-staff', () => ({
    linkInvitedStaff: () => ({ run: flows.link }),
}));

vi.mock('~/workflows/staff/open-invitation', () => ({
    findOwnInvitation: flows.findOwnInvitation,
}));

const USER = { email: 'invented@example.test', id: 'user_invented' };
const UNAUTHORIZED = { type: MedusaError.Types.UNAUTHORIZED };

async function accept(actorId = '', token = 'invented') {
    const json = vi.fn();
    await POST(
        {
            auth_context: {
                actor_id: actorId,
                auth_identity_id: 'authid_invented',
            },
            filterableFields: { token },
            scope: {},
            validatedBody: { email: USER.email },
        } as unknown as Parameters<typeof POST>[0],
        { json } as unknown as MedusaResponse,
    );
    return json;
}

beforeEach(() => {
    vi.resetAllMocks();
    flows.accept.mockResolvedValue({ result: [USER] });
    flows.findOwnInvitation.mockResolvedValue({
        email: USER.email,
        token: 'kept',
    });
});

it('uses the address and token of the invitation, never what was sent', async () => {
    flows.findOwnInvitation.mockResolvedValue({
        email: 'invited@example.test',
        token: 'kept',
    });
    await accept();
    expect(flows.accept).toHaveBeenCalledWith({
        input: expect.objectContaining({
            invite_token: 'kept',
            user: { email: 'invited@example.test' },
        }) as unknown,
    });
});

it('refuses a sign-in of another address than the invited one', async () => {
    flows.findOwnInvitation.mockResolvedValue(null);
    await expect(accept()).rejects.toMatchObject(UNAUTHORIZED);
    expect(flows.accept).not.toHaveBeenCalled();
});

it('knows the new person before it answers', async () => {
    let isLinked = false;
    flows.link.mockImplementation(async () => {
        await Promise.resolve();
        isLinked = true;
    });
    const json = await accept();
    expect(isLinked).toBe(true);
    expect(flows.link).toHaveBeenCalledWith({ input: { userId: USER.id } });
    expect(json).toHaveBeenCalledWith({ user: USER });
});

it('answers when linking fails, because a job does it later', async () => {
    flows.link.mockRejectedValue(new Error('invented'));
    expect(await accept()).toHaveBeenCalledWith({ user: USER });
    expect(flows.captureError).toHaveBeenCalledOnce();
});

it('refuses a wrong invitation and somebody who is signed in', async () => {
    flows.accept.mockRejectedValue(new Error('invented'));
    await expect(accept()).rejects.toMatchObject(UNAUTHORIZED);
    await expect(accept('user_other')).rejects.toMatchObject(UNAUTHORIZED);
    await expect(accept('', '')).rejects.toMatchObject(UNAUTHORIZED);
    expect(flows.link).not.toHaveBeenCalled();
});
