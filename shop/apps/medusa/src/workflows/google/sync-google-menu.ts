import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { ProblemCode } from '@minomarkt/shared/problems';
import { GooglePermission } from '@minomarkt/shared/settings/google';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import {
    OutsideCopyService,
    SettingGroup,
} from '@minomarkt/shared/values/staff-actions';
import type { OAuth2Client } from 'google-auth-library';
import { z } from 'zod';

import { readEnvironment } from '../../environment.ts';
import { askGoogle, googleClient } from '../../lib/google/client.ts';
import {
    GoogleAction,
    GoogleFault,
    readGoogleFault,
    throwGoogleFault,
} from '../../lib/google/errors.ts';
import { SmallLock, underSmallLock } from '../../lib/locks.ts';
import {
    defineOutsideCopy,
    fingerprintOf,
    readOutsideCopy,
    sendOutsideCopy,
} from '../../lib/outside-copy.ts';
import { readProblem } from '../../lib/problem.ts';
import { readSettings } from '../../modules/system/settings/read.ts';
import { readCatalogue } from '../menu/read-catalogue.ts';
import { raiseAlertAlone } from '../messages/raise-alert.ts';
import { buildMenu, countItems, type GoogleMenu } from './build-menu.ts';
import { MenuFault, readMenuFault, throwMenuFault } from './menu-fault.ts';
import {
    type MenuFailure,
    type MenuRun,
    MenuRunState,
} from './menu-run.ts';
import { readMenuBook } from './read-menu-book.ts';

const LOCATIONS =
    'https://mybusinessbusinessinformation.googleapis.com/v1/locations';
const ACCOUNTS = 'https://mybusiness.googleapis.com/v4/accounts';

const COPY = {
    service: OutsideCopyService.BusinessProfile,
    subject: 'menu',
} as const;

const WITHOUT_CONNECTION: readonly GoogleFault[] = [
    GoogleFault.ClientChanged,
    GoogleFault.ClientMissing,
    GoogleFault.ClientRefused,
    GoogleFault.Ended,
    GoogleFault.HeldBack,
    GoogleFault.NotConnected,
    GoogleFault.PermissionMissing,
    GoogleFault.Unreadable,
];

const Location = z.object({
    metadata: z
        .object({ canHaveFoodMenus: z.boolean().default(false) })
        .prefault({}),
    name: z.string(),
});

const FoodMenus = z.object({
    menus: z
        .array(z.object({ sourceUrl: z.string().optional() }))
        .default([]),
    name: z.string(),
});

export interface SyncGoogleMenuInput {
    readonly previewOnly: boolean;
}

interface MenuPlace {
    readonly accountId: string;
    readonly locationId: string;
}

async function makeMenu(scope: MedusaContainer): Promise<GoogleMenu> {
    const book = await readMenuBook();
    return buildMenu({
        book,
        menu: await readCatalogue(scope),
        siteAddress: readEnvironment().SITE_ADDRESS,
    });
}

function withoutSlash(address: string | undefined): string {
    return (address ?? '').replace(/\/+$/, '');
}

async function requireLocation(
    client: OAuth2Client,
    { locationId }: MenuPlace,
): Promise<void> {
    const { metadata, name } = await askGoogle(client, {
        action: GoogleAction.ReadLocation,
        shape: Location,
        url: `${LOCATIONS}/${locationId}?readMask=name,metadata`,
    });
    if (name !== `locations/${locationId}` || !metadata.canHaveFoodMenus) {
        throwMenuFault(MenuFault.LocationWrong);
    }
}

async function requireOwnMenu(
    client: OAuth2Client,
    url: string,
    name: string,
    { sourceUrl }: GoogleMenu,
): Promise<void> {
    const present = await askGoogle(client, {
        action: GoogleAction.ReadMenu,
        shape: FoodMenus,
        url,
    });
    if (present.name !== name) {
        throwGoogleFault(GoogleAction.ReadMenu, GoogleFault.WrongAnswer);
    }
    const [menu, another] = present.menus;
    if (another) {
        throwMenuFault(MenuFault.SeveralMenus);
    }
    if (menu && withoutSlash(menu.sourceUrl) !== withoutSlash(sourceUrl)) {
        throwMenuFault(MenuFault.OtherAddress);
    }
}

async function replaceMenu(
    client: OAuth2Client,
    place: MenuPlace,
    menu: GoogleMenu,
): Promise<void> {
    const { accountId, locationId } = place;
    const name = `accounts/${accountId}/locations/${locationId}/foodMenus`;
    const url = `${ACCOUNTS}/${accountId}/locations/${locationId}/foodMenus`;
    await requireLocation(client, place);
    await requireOwnMenu(client, url, name, menu);
    const written = await askGoogle(client, {
        action: GoogleAction.SendMenu,
        data: { menus: [menu], name },
        method: 'PATCH',
        shape: FoodMenus,
        url: `${url}?updateMask=menus`,
    });
    if (written.name !== name || written.menus.length !== 1) {
        throwGoogleFault(GoogleAction.SendMenu, GoogleFault.WrongAnswer);
    }
}

function failureOf(error: unknown): MenuFailure | null {
    const own = readMenuFault(error);
    if (own) {
        return { dish: own.dish, fault: own.fault };
    }
    const google = readGoogleFault(error);
    return google
        ? {
              action: google.action,
              fault: google.fault,
              status: google.status,
          }
        : null;
}

async function tellFirstFailure(
    scope: MedusaContainer,
    failure: MenuFailure | null,
): Promise<void> {
    const row = await readOutsideCopy(scope, COPY);
    if (row === null || row.attempts !== 1) {
        return;
    }
    const since = row.failing_since ?? row.updated_at;
    await raiseAlertAlone(scope).run({
        input: {
            kind: AlertKind.GoogleFailed,
            subject: {
                event: new Date(since).toISOString(),
                id: COPY.subject,
                type: COPY.service,
            },
            values: {
                dish:
                    failure !== null && 'dish' in failure
                        ? (failure.dish?.name ?? null)
                        : null,
            },
        },
    });
}

async function sendMenu(
    scope: MedusaContainer,
    openClient: () => Promise<OAuth2Client>,
    place: MenuPlace,
): Promise<MenuRun> {
    let run: MenuRun = { state: MenuRunState.Busy };
    let fault: unknown = null;
    const sender = defineOutsideCopy({
        maximumAge: null,
        send: async () => {
            try {
                const client = await openClient();
                const menu = await makeMenu(scope);
                await replaceMenu(client, place, menu);
                fault = null;
                run = {
                    categories: menu.sections.length,
                    dishes: countItems(menu),
                    state: MenuRunState.Sent,
                };
                return { fingerprint: fingerprintOf(menu) };
            } catch (error) {
                fault = error;
                throw error;
            }
        },
        service: COPY.service,
        waits: [{ hours: 1 }],
    });
    await sendOutsideCopy(scope, sender, COPY.subject);
    if (fault === null) {
        return run;
    }
    const failure = failureOf(fault);
    await tellFirstFailure(scope, failure);
    if (failure === null) {
        throw fault;
    }
    return { failure, state: MenuRunState.Failed };
}

async function runSync(scope: MedusaContainer): Promise<MenuRun> {
    const { accountId, locationId, menuEnabled } = await readSettings(
        SettingGroup.Google,
        { fresh: true },
    );
    if (!menuEnabled) {
        return { state: MenuRunState.Off };
    }
    if (accountId === '' || locationId === '') {
        return { state: MenuRunState.Incomplete };
    }
    const opened = await googleClient(
        GooglePermission.BusinessProfile,
    ).then(
        (client) => ({ client }),
        (error: unknown) => ({ error }),
    );
    if ('error' in opened) {
        const fault = readGoogleFault(opened.error)?.fault;
        if (fault !== undefined && WITHOUT_CONNECTION.includes(fault)) {
            return { fault, state: MenuRunState.NotConnected };
        }
    }
    const openClient = async (): Promise<OAuth2Client> => {
        if ('error' in opened) {
            throw opened.error;
        }
        return opened.client;
    };
    try {
        return await underSmallLock(scope, SmallLock.googleMenu(), () =>
            sendMenu(scope, openClient, { accountId, locationId }),
        );
    } catch (error) {
        if (readProblem(error)?.code === ProblemCode.Busy) {
            return { state: MenuRunState.Busy };
        }
        throw error;
    }
}

async function runPreview(scope: MedusaContainer): Promise<MenuRun> {
    try {
        const menu = await makeMenu(scope);
        return {
            categories: menu.sections.length,
            dishes: countItems(menu),
            menu,
            state: MenuRunState.Preview,
        };
    } catch (error) {
        const failure = failureOf(error);
        if (failure === null) {
            throw error;
        }
        return { failure, state: MenuRunState.Failed };
    }
}

const syncMenu = createStep(
    'sync-menu',
    async ({ previewOnly }: SyncGoogleMenuInput, { container }) =>
        new StepResponse(
            previewOnly
                ? await runPreview(container)
                : await runSync(container),
        ),
);

export const syncGoogleMenu = createWorkflow(
    'sync-google-menu',
    (input: WorkflowData<SyncGoogleMenuInput>) =>
        new WorkflowResponse(syncMenu(input)),
);
