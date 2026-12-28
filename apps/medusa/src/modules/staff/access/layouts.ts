import type { HttpTypes } from '@medusajs/framework/types';
import type { Role } from '@minomarkt/shared/values/people';

import type { PartLayout } from '~/api/rules/types';

const ALWAYS = new Date(0);

export function hide(
    ...ids: readonly string[]
): Record<string, HttpTypes.AdminLayoutWidgetPreference> {
    return Object.fromEntries(ids.map((id) => [id, { hidden: true }]));
}

export function inOrder(...ids: readonly string[]): PartLayout['widgets'] {
    return Object.fromEntries(
        ids.map((id, place) => [`widget:${id}`, { order: place + 1 }]),
    );
}

export function layoutFor(
    layouts: readonly PartLayout[],
    zone: string,
    role: Role,
): HttpTypes.AdminLayoutConfigurationResponse {
    const widgets = Object.fromEntries(
        layouts
            .filter((layout) => layout.zone === zone)
            .filter(({ roles }) => roles.includes(role))
            .flatMap((layout) => Object.entries(layout.widgets)),
    );
    return {
        active_scope: 'default',
        default_configuration: {
            configuration: { widgets },
            created_at: ALWAYS,
            id: `${role}:${zone}`,
            is_system_default: true,
            updated_at: ALWAYS,
            user_id: null,
            zone,
        },
        personal_configuration: null,
    };
}
