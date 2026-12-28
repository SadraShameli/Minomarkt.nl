import {
    settingsOfService,
    setupText,
    technicalText,
} from '@minomarkt/emails/lib/alert-texts';
import {
    ALERT_VALUES,
    KeyedService,
    KeyFault,
} from '@minomarkt/emails/lib/alerts';
import { LimitName } from '@minomarkt/shared/limits';
import { MailMonth } from '@minomarkt/shared/mail-month';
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

    it('says that the mails wait when Lettermint takes none', () => {
        expect(
            textsOf(KeyedService.Lettermint, KeyFault.MailsRefused).join(' '),
        ).toContain('De mails blijven wachten');
    });

    it.each([
        [KeyedService.Algolia, SettingGroup.Search],
        [KeyedService.Brevo, SettingGroup.Newsletter],
        [KeyedService.Google, SettingGroup.Google],
        [KeyedService.GoogleMaps, SettingGroup.Keys],
        [KeyedService.Mollie, SettingGroup.Keys],
        [KeyedService.Telegram, SettingGroup.Telegram],
    ])('leads for %s to the settings of %s', (service, group) => {
        expect(settingsOfService(service)).toBe(group);
    });
});

describe('the alert about used mails', () => {
    function textOf(limit: LimitName | MailMonth): string {
        const { paragraphs, title } = technicalText(
            ALERT_VALUES[AlertKind.MailLimitReached].parse({
                alert: AlertKind.MailLimitReached,
                limit,
            }),
        );
        return [title, ...paragraphs].join(' ');
    }

    it('speaks of tomorrow only for the limit of a day', () => {
        expect(textOf(LimitName.AccountMailTotal)).toContain('Morgen');
        for (const limit of Object.values(MailMonth)) {
            expect(textOf(limit)).not.toMatch(/morgen|vandaag/i);
        }
    });

    it.each([
        [LimitName.AccountMailTotal, '20 mails'],
        [LimitName.NewAddressMailTotal, '10 links'],
        [MailMonth.Accounts, '90 mails'],
        [MailMonth.Strangers, '60 mails'],
        [MailMonth.Shop, '50 meldingen'],
        [MailMonth.Reviews, '40 mails'],
        [MailMonth.All, '240 van de 300 mails'],
    ])('names the number of %s', (limit, number) => {
        expect(textOf(limit)).toContain(number);
    });
});
