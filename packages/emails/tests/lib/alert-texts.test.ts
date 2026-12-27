import {
    settingsOfService,
    setupText,
} from '@minomarkt/emails/lib/alert-texts';
import { KeyedService, KeyFault } from '@minomarkt/emails/lib/alerts';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { describe, expect, it } from 'vitest';

function textsOf(service: KeyedService, fault: KeyFault): readonly string[] {
    return setupText({ alert: AlertKind.KeysUnreadable, fault, service })
        .paragraphs;
}

describe('the alert about a service that does not work', () => {
    it('asks to connect Google again when the permission is gone', () => {
        const again = 'Verbind Google opnieuw bij de instellingen.';
        expect(textsOf(KeyedService.Google, KeyFault.PermissionGone)).toContain(
            again,
        );
        expect(textsOf(KeyedService.Google, KeyFault.Refused)).not.toContain(
            again,
        );
        expect(textsOf(KeyedService.Mollie, KeyFault.Refused)).toContain(
            'Controleer de koppeling bij de instellingen.',
        );
    });

    it.each([
        [KeyedService.Algolia, SettingGroup.Search],
        [KeyedService.Brevo, SettingGroup.Newsletter],
        [KeyedService.Google, SettingGroup.Google],
        [KeyedService.GoogleMaps, SettingGroup.Keys],
        [KeyedService.Mollie, SettingGroup.Keys],
        [KeyedService.Sentry, SettingGroup.Errors],
        [KeyedService.Telegram, SettingGroup.Telegram],
    ])('leads for %s to the settings of %s', (service, group) => {
        expect(settingsOfService(service)).toBe(group);
    });
});
