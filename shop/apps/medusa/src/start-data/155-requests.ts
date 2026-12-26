import type { ExecArgs } from '@medusajs/framework/types';
import { addDays, addMinutes, dayOf } from '@minomarkt/shared/dates';
import type { RequestInput } from '@minomarkt/shared/shapes/requests';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { Channel } from '@minomarkt/shared/values/people';
import {
    FormKind,
    RequestAction,
    RequestBox,
    type SignupState,
} from '@minomarkt/shared/values/requests';

import {
    staff,
    type StaffKey,
} from '../../../../infra/start-data/data/customers.ts';
import {
    type FormRequest,
    requests,
} from '../../../../infra/start-data/data/requests.ts';
import { personKeys } from '../lib/person-key';
import { PEOPLE_MODULE } from '../modules/people';
import type { PeopleService } from '../modules/people/service';
import { REQUESTS_MODULE } from '../modules/requests';
import type { RequestsService } from '../modules/requests/service';
import { STAFF_MODULE } from '../modules/staff';
import type { StaffService } from '../modules/staff/service';
import { handleRequest } from '../workflows/requests/handle-request';
import { saveRequest, TakenAs } from '../workflows/requests/take-request';
import { atMoment } from './clock';
import { dateOf, readOwner } from './example-shop';

type Container = ExecArgs['container'];

interface Step {
    readonly action: RequestAction;
    readonly assignTo: string | null;
    readonly at: Date;
}

const MINUTES_TO_READ = 10;

function notLater(moment: Date): Date {
    return new Date(Math.min(moment.getTime(), Date.now()));
}

function dateAsTyped(daysFromNow: number): string {
    return addDays(dayOf(new Date()), daysFromNow)
        .split('-')
        .toReversed()
        .join('/');
}

function inputOf({ answers, page }: FormRequest): RequestInput {
    const sent = { page, proof: null, trap: '' };
    switch (answers.form) {
        case FormKind.Catering: {
            const { dateInDays, form, name, people, phone, wishes } = answers;
            return {
                ...sent,
                answers: {
                    date: dateAsTyped(dateInDays),
                    name,
                    people,
                    phone,
                    wishes,
                },
                form,
            };
        }
        case FormKind.Contact: {
            const { email, form, message, name } = answers;
            return { ...sent, answers: { email, message, name }, form };
        }
        case FormKind.Newsletter: {
            const { email, form } = answers;
            return { ...sent, answers: { email }, form };
        }
    }
}

async function isKnown(
    container: Container,
    { answers }: FormRequest,
): Promise<boolean> {
    const { form } = answers;
    const [known] = await container
        .resolve<RequestsService>(REQUESTS_MODULE)
        .listFormRequests(
            form === FormKind.Catering
                ? { form, phone: answers.phone }
                : { email: answers.email, form },
            { select: ['id'], take: 1 },
        );
    return known !== undefined;
}

async function readStaffIds(
    container: Container,
): Promise<ReadonlyMap<StaffKey, string>> {
    const members = await container
        .resolve<StaffService>(STAFF_MODULE)
        .listStaffMembers(
            { email: staff.map(({ email }) => email) },
            { select: ['email', 'id'] },
        );
    return new Map(
        staff.flatMap(({ email, key }) => {
            const member = members.find((one) => one.email === email);
            return member ? [[key, member.id] as const] : [];
        }),
    );
}

function stepsOf(
    { assignedTo, box, closedAt, isRead, sentAt }: FormRequest,
    staffIds: ReadonlyMap<StaffKey, string>,
): Step[] {
    const at = notLater(addMinutes(dateOf(sentAt), MINUTES_TO_READ));
    const assignTo =
        assignedTo === null ? null : (staffIds.get(assignedTo) ?? null);
    const plain = { assignTo: null, at };
    return [
        ...(isRead ? [{ ...plain, action: RequestAction.Read }] : []),
        ...(assignTo === null
            ? []
            : [{ action: RequestAction.Assign, assignTo, at }]),
        ...(closedAt === null
            ? []
            : [
                  {
                      ...plain,
                      action: RequestAction.Close,
                      at: notLater(dateOf(closedAt)),
                  },
              ]),
        ...(box === RequestBox.Trash
            ? [{ ...plain, action: RequestAction.Trash }]
            : []),
    ];
}

async function takeStep(
    container: Container,
    person: StaffPerson,
    requestId: string,
    { action, assignTo, at }: Step,
): Promise<void> {
    const { revision } = await container
        .resolve<RequestsService>(REQUESTS_MODULE)
        .retrieveFormRequest(requestId);
    await atMoment(at, () =>
        handleRequest(container).run({
            input: {
                action,
                assignTo,
                channel: Channel.Dashboard,
                person,
                requestId,
                revision,
            },
        }),
    );
}

async function addSignup(
    container: Container,
    requestId: string,
    email: string,
    state: SignupState,
): Promise<void> {
    const { emailKey } = personKeys({ email });
    if (emailKey === undefined) {
        throw new Error(`The example address ${email} is not valid`);
    }
    await container
        .resolve<PeopleService>(PEOPLE_MODULE)
        .createNewsletterSignups({
            contact: email,
            email_key: emailKey,
            request_id: requestId,
            state,
        });
}

async function addRequest(
    container: Container,
    owner: StaffPerson,
    staffIds: ReadonlyMap<StaffKey, string>,
    request: FormRequest,
): Promise<void> {
    const { answers, box, key, sentAt } = request;
    const at = notLater(dateOf(sentAt));
    const taken = await atMoment(at, () =>
        saveRequest(container, {
            input: inputOf(request),
            verdict: {
                box: box === RequestBox.Trash ? RequestBox.Active : box,
                usedProof: null,
            },
        }),
    );
    if (taken.as !== TakenAs.New) {
        throw new Error(`The example request ${key} was ${taken.as}`);
    }
    const { id } = taken.request;
    for (const step of stepsOf(request, staffIds)) {
        await takeStep(container, owner, id, step);
    }
    if (answers.form === FormKind.Newsletter && answers.signup !== null) {
        const { email, signup } = answers;
        await atMoment(at, () => addSignup(container, id, email, signup));
    }
}

export default async function loadRequests({
    container,
}: ExecArgs): Promise<void> {
    const [owner, staffIds] = await Promise.all([
        readOwner(container),
        readStaffIds(container),
    ]);
    for (const request of requests) {
        if (!(await isKnown(container, request))) {
            await addRequest(container, owner, staffIds, request);
        }
    }
}
