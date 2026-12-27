import { randomUUID } from 'node:crypto';
import { once } from 'node:events';

import {
    keepMessage,
    type KeptMessage,
} from '@minomarkt/medusa/src/lib/kept-message';
import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { z } from 'zod';

import type { BrevoCall } from './server.ts';

const LIST = 1;
const TEMPLATE = { doiTemplate: true, id: 1, isActive: true, name: 'Pretend' };
const INVITATION = 'contacts/doubleOptinConfirmation';
const CONTACT = /^contacts\/([^/]+@[^/]+)$/;
const TAG = /[+@]/;

const SILENT = 'silent';
const FAULTS: Readonly<Record<string, ResponseInit>> = {
    broken: { status: 500 },
    busy: { headers: { 'retry-after': '60' }, status: 429 },
    refused: { status: 400 },
};
const LISTS_OF: Readonly<Record<string, readonly number[]>> = {
    subscribed: [LIST],
    unsubscribed: [],
};

const Invitation = z.object({ email: z.email(), redirectionUrl: z.url() });
const WithEmail = z.union([
    z.object({ email: z.email() }).transform(({ email }) => email),
    z
        .object({ emails: z.tuple([z.email()]) })
        .transform(({ emails: [email] }) => email),
]);

function nameOf(email: string): string {
    return email.trim().toLowerCase().split(TAG, 1)[0] ?? '';
}

function keepLocally(
    message: Pick<
        KeptMessage,
        'buttons' | 'kind' | 'receiver' | 'subject' | 'text'
    >,
): Promise<void> {
    return keepMessage(`brevo-${randomUUID()}`, {
        ...message,
        channel: MessageChannel.Email,
        html: null,
    });
}

function answerTemplates({ method, path }: BrevoCall): Response {
    return Response.json(
        method === 'GET' && path === 'smtp/templates'
            ? { count: 1, templates: [TEMPLATE] }
            : TEMPLATE,
    );
}

function answerStanding(email: string): Response {
    const listIds = LISTS_OF[nameOf(email)];
    return listIds === undefined
        ? Response.json({ code: 'document_not_found' }, { status: 404 })
        : Response.json({ email, emailBlacklisted: false, listIds });
}

async function keepCall(
    { body, method, path }: BrevoCall,
    email: string,
): Promise<void> {
    if (path === INVITATION) {
        const { redirectionUrl } = Invitation.parse(body);
        await keepLocally({
            buttons: [
                { address: redirectionUrl, text: 'Aanmelding bevestigen' },
            ],
            kind: MessageKind.NewsletterConfirm,
            receiver: email,
            subject: 'Bevestig je aanmelding voor onze nieuwsbrief',
            text: `Bevestig je aanmelding: ${redirectionUrl}`,
        });
    } else if (method === 'PUT') {
        await keepLocally({
            buttons: [],
            kind: 'brevo_contact',
            receiver: email,
            subject: 'Gegevens bij Brevo bijgewerkt',
            text: JSON.stringify(body),
        });
    }
}

export async function answerBrevo(
    call: BrevoCall,
    signal: AbortSignal,
): Promise<Response> {
    if (call.path.startsWith('smtp/')) {
        return answerTemplates(call);
    }
    const email = CONTACT.exec(call.path)?.[1] ?? WithEmail.parse(call.body);
    const name = nameOf(email);
    if (name === SILENT) {
        await once(signal, 'abort');
        return new Response();
    }
    const fault = FAULTS[name];
    if (fault !== undefined) {
        return Response.json({ code: name }, fault);
    }
    if (call.method === 'GET') {
        return answerStanding(email);
    }
    await keepCall(call, email);
    return Response.json({ id: 1 }, { status: 201 });
}
