import { MessageChannel } from '@minomarkt/shared/values/message-kinds';
import {
    OrderSource,
    OrderState,
    PayMethod,
    PointsKind,
    WayToPay,
} from '@minomarkt/shared/values/order';

import { BackupPart, KeyedService, KeyFault, SmsFault } from './alerts.ts';

export const PAY_METHOD_NAMES = {
    [PayMethod.Ideal]: 'iDEAL',
    [PayMethod.CreditCard]: 'Creditcard',
    [PayMethod.Bancontact]: 'Bancontact',
    [PayMethod.ApplePay]: 'Apple Pay',
    [PayMethod.PayPal]: 'PayPal',
    [WayToPay.Cash]: 'Contant bij afhalen',
} as const satisfies Readonly<
    Record<PayMethod | typeof WayToPay.Cash, string>
>;

export const POINTS_BOOKING_NAMES = {
    [PointsKind.Earned]: 'Punten bijschrijven',
    [PointsKind.Redeemed]: 'Punten inwisselen',
    [PointsKind.Reversed]: 'Verdiende punten terugnemen',
    [PointsKind.Restored]: 'Ingewisselde punten teruggeven',
    [PointsKind.Expired]: 'Verlopen punten afboeken',
    [PointsKind.Manual]: 'Correctie met de hand',
} as const satisfies Readonly<Record<PointsKind, string>>;

export const SERVICE_NAMES = {
    [KeyedService.Mollie]: 'Mollie (betalen)',
    [KeyedService.Lettermint]: 'Lettermint (e-mail)',
    [KeyedService.Bird]: 'Bird (sms)',
    [KeyedService.Telegram]: 'Telegram',
    [KeyedService.Google]: 'Google',
    [KeyedService.GoogleMaps]: 'Google Maps',
    [KeyedService.Brevo]: 'Brevo (nieuwsbrief)',
    [KeyedService.Algolia]: 'Algolia (zoeken)',
    [KeyedService.Postcode]: 'Postcode.eu (adressen)',
    [KeyedService.Sentry]: 'Sentry (foutmeldingen)',
} as const satisfies Readonly<Record<KeyedService, string>>;

export const KEY_FAULT_TEXTS = {
    [KeyFault.Missing]: 'De sleutel is niet ingevuld.',
    [KeyFault.Unreadable]: 'De opgeslagen sleutel kan niet worden gelezen.',
    [KeyFault.Refused]: 'De dienst weigert de sleutel.',
    [KeyFault.NoCredit]: 'Het tegoed bij de dienst is op.',
    [KeyFault.PermissionGone]: 'De toestemming is ingetrokken.',
} as const satisfies Readonly<Record<KeyFault, string>>;

export const SMS_FAULT_TEXTS = {
    [SmsFault.NoNumber]: 'Er is geen bruikbaar telefoonnummer.',
    [SmsFault.Refused]: 'De sms is geweigerd.',
    [SmsFault.NotDelivered]: 'De sms is niet aangekomen.',
} as const satisfies Readonly<Record<SmsFault, string>>;

export const BACKUP_PART_NAMES = {
    [BackupPart.Changes]: 'wijzigingen versturen',
    [BackupPart.Copy]: 'volledige kopie',
    [BackupPart.Photos]: "kopie van de foto's",
    [BackupPart.RestoreTest]: 'test om de kopie terug te zetten',
} as const satisfies Readonly<Record<BackupPart, string>>;

export const CHANNEL_NAMES = {
    [MessageChannel.Email]: 'E-mail',
    [MessageChannel.Sms]: 'Sms',
    [MessageChannel.Telegram]: 'Telegram',
    [MessageChannel.Dashboard]: 'Dashboard',
} as const satisfies Readonly<Record<MessageChannel, string>>;

export const ORDER_STATE_NAMES = {
    [OrderState.WaitingForPayment]: 'Wacht op betaling',
    [OrderState.PaymentExpired]: 'Niet betaald',
    [OrderState.Received]: 'Ontvangen',
    [OrderState.Preparing]: 'In voorbereiding',
    [OrderState.Ready]: 'Klaar voor afhalen',
    [OrderState.PickedUp]: 'Opgehaald',
    [OrderState.NotPickedUp]: 'Niet opgehaald',
    [OrderState.CancelRequested]: 'Annulering aangevraagd',
    [OrderState.Cancelled]: 'Geannuleerd',
} as const satisfies Readonly<Record<OrderState, string>>;

export const CUSTOMER_STATE_NAMES = {
    ...ORDER_STATE_NAMES,
    [OrderState.WaitingForPayment]: 'Wachtend op betaling',
} as const satisfies Readonly<Record<OrderState, string>>;

export const SOURCE_NAMES = {
    [OrderSource.GoogleBusiness]: 'Google Bedrijfsprofiel',
    [OrderSource.GoogleAds]: 'Google Ads',
    [OrderSource.SearchEngine]: 'Zoekmachine',
    [OrderSource.Instagram]: 'Instagram',
    [OrderSource.Facebook]: 'Facebook',
    [OrderSource.TikTok]: 'TikTok',
    [OrderSource.QrCode]: 'QR-code',
    [OrderSource.Email]: 'E-mail',
    [OrderSource.ReorderLink]: 'Opnieuw-bestellen-link',
    [OrderSource.Campaign]: 'Campagne',
    [OrderSource.Referral]: 'Verwijzende website',
    [OrderSource.Direct]: 'Direct',
    [OrderSource.Admin]: 'Beheer',
    [OrderSource.Unknown]: 'Onbekend',
} as const satisfies Readonly<Record<OrderSource, string>>;
