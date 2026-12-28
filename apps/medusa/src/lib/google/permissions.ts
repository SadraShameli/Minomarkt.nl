import { OutsideService } from '@minomarkt/shared/mode';
import { GooglePermission } from '@minomarkt/shared/settings/google';
import * as z from 'zod';

export const GOOGLE_SCOPES = {
    [GooglePermission.BusinessProfile]:
        'https://www.googleapis.com/auth/business.manage',
    [GooglePermission.Analytics]:
        'https://www.googleapis.com/auth/analytics.readonly',
    [GooglePermission.SearchConsole]:
        'https://www.googleapis.com/auth/webmasters.readonly',
    [GooglePermission.MerchantCenter]:
        'https://www.googleapis.com/auth/content',
} as const satisfies Readonly<Record<GooglePermission, string>>;

export const GOOGLE_PERMISSIONS = Object.values(GooglePermission);

export const PermissionState = {
    Ended: 'ended',
    Missing: 'missing',
    Never: 'never',
    Works: 'works',
} as const;

export type PermissionState =
    (typeof PermissionState)[keyof typeof PermissionState];

export const CONNECTION_PARAMETER = 'verbinding';

export const ConnectionOutcome = {
    Cancelled: 'cancelled',
    Connected: 'connected',
    Failed: 'failed',
    LinkUnknown: 'link_unknown',
} as const;

export type ConnectionOutcome =
    (typeof ConnectionOutcome)[keyof typeof ConnectionOutcome];

export const GoogleConnectionState = z.object({
    hasClient: z.boolean(),
    permissions: z.record(z.enum(GooglePermission), z.enum(PermissionState)),
    returnAddress: z.url(),
});

export type GoogleConnectionState = z.infer<typeof GoogleConnectionState>;

export function permissionsIn(scope: string): GooglePermission[] {
    const given = new Set(scope.split(' '));
    return GOOGLE_PERMISSIONS.filter((permission) =>
        given.has(GOOGLE_SCOPES[permission]),
    );
}

export function serviceOf(permission: GooglePermission): OutsideService {
    return permission === GooglePermission.MerchantCenter
        ? OutsideService.MerchantCenter
        : OutsideService.Google;
}
