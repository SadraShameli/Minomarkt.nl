import { LimitName } from '@minomarkt/shared/limits';
import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import type { Locator, Page } from '@playwright/test';

import type { KeptMessages } from '../fixtures/messages.ts';
import { readSetting } from '../fixtures/settings.ts';
import { expect } from '../fixtures/shop.ts';

const LINK = /https?:\/\/[^\s"'<>]+\/account\/link\/open\?[^\s"'<>]+/;

export const LINK_PAGE = /\/account\/link\/\?soort=inloggen$/;

export const CUSTOMER_PAGES = [
    '/account/',
    '/account/adres/',
    '/account/adres/?nieuw=1',
    '/account/bestellingen/',
    '/account/bewerken/',
    '/account/loyaliteit/',
    '/account/verlanglijst/',
    '/account/voorkeuren/',
] as const;

const SPECIAL_LETTERS = /[.*+?^${}()|[\]\\]/g;
const EMAIL_HYPHEN = /(?<=\be)-(?=mail)/gi;

export function said(text: string): RegExp {
    return new RegExp(
        text
            .replaceAll(SPECIAL_LETTERS, String.raw`\$&`)
            .replaceAll(EMAIL_HYPHEN, '[-\u2011]')
            .replaceAll(' ', String.raw`\s+`),
    );
}

export function inventEmail(): string {
    return `noor-${crypto.randomUUID().slice(0, 8)}@example.test`;
}

export function inventPassword(): string {
    return `verzonnen ${crypto.randomUUID().slice(0, 8)}`;
}

const MAIL_LIMITS = [
    LimitName.AccountMailTotal,
    LimitName.MagicLinkIpDay,
    LimitName.NewAddressMailIp,
    LimitName.NewAddressMailTotal,
];

export async function forgetMailTotal(): Promise<void> {
    const redis = new Bun.RedisClient(readSetting('REDIS_URL'));
    try {
        const keys = await Promise.all(
            MAIL_LIMITS.map((name) => redis.keys(`limit:${name}:*`)),
        );
        await Promise.all(keys.flat().map((key) => redis.del(key)));
    } finally {
        redis.close();
    }
}

export class AccountPage {
    public readonly email: Locator;

    public constructor(
        public readonly page: Page,
        private readonly messages: KeptMessages,
    ) {
        this.email = page
            .getByRole('main')
            .getByLabel(said('E-mailadres'))
            .first();
    }

    public button(name: string): Locator {
        return this.page.getByRole('main').getByRole('button', { name });
    }

    public passwordField(name = 'Wachtwoord'): Locator {
        return this.page.getByRole('main').getByRole('textbox', { name });
    }

    public async open(address = '/account/'): Promise<void> {
        await this.page.goto(address);
    }

    public async askLink(email: string): Promise<void> {
        await forgetMailTotal();
        await this.open();
        await this.email.fill(email);
        await this.button('Ga verder').click();
        await expect(
            this.page.getByRole('heading', { name: said('Kijk in je e-mail') }),
        ).toBeVisible();
    }

    public async linkInMail(
        kind: MessageKind,
        receiver: string,
    ): Promise<string> {
        const { html, text } = await this.messages.waitFor({
            channel: MessageChannel.Email,
            kind,
            receiver,
        });
        const [address] = LINK.exec(html ?? text) ?? [];
        if (address === undefined) {
            throw new Error(`The mail ${kind} has no link to the account.`);
        }
        return address;
    }

    public async makeAccount(kind: MessageKind): Promise<string> {
        const email = inventEmail();
        await this.askLink(email);
        await this.open(await this.linkInMail(kind, email));
        await this.button('Account aanmaken').click();
        await this.expectSignedIn();
        return email;
    }

    public async choosePassword(
        kind: MessageKind,
        email: string,
        password: string,
    ): Promise<void> {
        await forgetMailTotal();
        await this.open('/account/wachtwoord-vergeten/');
        await this.email.fill(email);
        await this.button('Stuur de link').click();
        await expect(
            this.page.getByText('Misschien is er geen account'),
        ).toBeVisible();
        await this.open(await this.linkInMail(kind, email));
        await this.typeNewPassword(password);
    }

    public async typeNewPassword(password: string): Promise<void> {
        await this.passwordField('Nieuw wachtwoord').first().fill(password);
        await this.passwordField('Bevestig nieuw wachtwoord').fill(password);
        await this.button('Wachtwoord opslaan').click();
        await expect(
            this.page.getByText('Je wachtwoord is gewijzigd.').first(),
        ).toBeVisible();
    }

    public async typePassword(email: string, password: string): Promise<void> {
        await this.open();
        await this.button('Liever inloggen met een wachtwoord?').click();
        await this.email.fill(email);
        await this.passwordField().fill(password);
    }

    public async signIn(email: string, password: string): Promise<void> {
        await this.typePassword(email, password);
        await this.button('Inloggen').click();
        await this.expectSignedIn();
    }

    public async signInByLink(email: string): Promise<void> {
        await this.askLink(email);
        await this.open(await this.linkInMail(MessageKind.SignInLink, email));
        await this.expectSignedIn();
    }

    public async signOut(): Promise<void> {
        await this.signOutButton().click();
        await expect(this.button('Ga verder')).toBeVisible();
    }

    public async expectSignedIn(): Promise<void> {
        await expect(this.signOutButton()).toBeVisible();
    }

    public async expectSignedOut(): Promise<void> {
        await this.open();
        await expect(this.button('Ga verder')).toBeVisible();
    }

    public async askOtherEmail(email: string, password: string): Promise<void> {
        await forgetMailTotal();
        await this.open('/account/bewerken/');
        const main = this.page.getByRole('main');
        await main.getByLabel('Voornaam').first().fill('Noor');
        await main.getByLabel('Achternaam').first().fill('Voorbeeld');
        await this.email.fill(email);
        await this.page
            .getByLabel('Huidig wachtwoord', { exact: false })
            .first()
            .fill(password);
        await this.button('Wijzigingen opslaan').click();
        await expect(
            this.page.getByText(said('Klik op de link in de e-mail aan')),
        ).toBeVisible();
    }

    private signOutButton(): Locator {
        return this.page
            .getByRole('button', { name: 'Uitloggen' })
            .filter({ visible: true })
            .first();
    }
}
