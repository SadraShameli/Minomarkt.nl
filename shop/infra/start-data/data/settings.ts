import {
    AcceptedPayment,
    PriceRange,
    SocialIcon,
} from '@minomarkt/shared/shapes/site-settings';
import { ChatEvent, ChatTopic } from '@minomarkt/shared/values/message-kinds';
import { DepositMode, PaperLayout } from '@minomarkt/shared/values/order';
import { FormKind } from '@minomarkt/shared/values/requests';

import type { CouponKey } from './coupons.ts';
import type { ClockTime } from './moment.ts';
import type { PhotoKey } from './photos.ts';

export type SettingChanges = {
    company: {
        name: string;
        phone: string;
        email: string;
        kvk: string;
        vat: string;
        address: {
            street: string;
            postcode: string;
            city: string;
            locality: string;
            latitude: number;
            longitude: number;
        };
        socials: readonly { name: string; icon: SocialIcon; url: string }[];
        logo: PhotoKey;
    };
    restaurant: {
        alternateNames: readonly string[];
        cuisines: readonly string[];
        priceRange: PriceRange;
        paymentAccepted: readonly AcceptedPayment[];
        areaServed: string;
        acceptsReservations: boolean;
        deliveryUrl: string;
        photo: PhotoKey;
    };
    ordering: {
        showPickupNote: boolean;
        showSavedAddresses: boolean;
        depositMode: DepositMode;
    };
    welcome: { enabled: boolean; coupon: CouponKey };
    reviews: { googleUrl: string };
    messages: { shopMailbox: string };
};

export type PickupDay = {
    daysFromNow: number;
    isClosed: boolean;
    opens: ClockTime | null;
    closes: ClockTime | null;
    reason: string;
};

export type PrintStation = {
    name: string;
    paper: PaperLayout;
};

export type TelegramChat = {
    chatId: string;
    label: string;
    topics: readonly ChatTopic[];
    events: readonly ChatEvent[];
    forms: readonly FormKind[];
    isSilent: boolean;
    isOn: boolean;
};

export const settings: SettingChanges = {
    company: {
        name: 'Proefkeuken De Verzonnen Pan',
        phone: '+31200000090',
        email: 'winkel@example.test',
        kvk: '00000000',
        vat: 'NL000000000B00',
        address: {
            street: 'Bedachtplein 0',
            postcode: '1000 SA',
            city: 'Proefstad',
            locality: 'Winkelhof Nergens',
            latitude: 53.5,
            longitude: 4,
        },
        socials: [
            {
                name: 'Instagram',
                icon: SocialIcon.Instagram,
                url: 'https://instagram.example.test/proefkeuken',
            },
            {
                name: 'Facebook',
                icon: SocialIcon.Facebook,
                url: 'https://facebook.example.test/proefkeuken',
            },
            {
                name: 'WhatsApp',
                icon: SocialIcon.WhatsApp,
                url: 'https://whatsapp.example.test/proefkeuken',
            },
        ],
        logo: 'logo-proefkeuken',
    },
    restaurant: {
        alternateNames: ['De Verzonnen Pan'],
        cuisines: ['Verzonnen', 'Proefkeuken'],
        priceRange: PriceRange.Middle,
        paymentAccepted: [
            AcceptedPayment.Cash,
            AcceptedPayment.Ideal,
            AcceptedPayment.CreditCard,
        ],
        areaServed: 'Proefstad',
        acceptsReservations: false,
        deliveryUrl: 'https://bezorgen.example.test/proefkeuken',
        photo: 'zaak',
    },
    ordering: {
        showPickupNote: true,
        showSavedAddresses: true,
        depositMode: DepositMode.Included,
    },
    welcome: { enabled: true, coupon: 'welkom' },
    reviews: { googleUrl: 'https://beoordelen.example.test/proefkeuken' },
    messages: { shopMailbox: 'meldingen@example.test' },
};

export const pickupDays: readonly PickupDay[] = [
    {
        daysFromNow: 5,
        isClosed: true,
        opens: null,
        closes: null,
        reason: 'Schoonmaak van de proefkeuken',
    },
    {
        daysFromNow: 6,
        isClosed: false,
        opens: '14:00',
        closes: '18:00',
        reason: 'Kortere dag',
    },
];

export const printStation: PrintStation = {
    name: 'Proefprinter bij de balie',
    paper: PaperLayout.Thermal,
};

export const telegramChats: readonly TelegramChat[] = [
    {
        chatId: '-1000000000001',
        label: 'Proefkeuken',
        topics: Object.values(ChatTopic),
        events: Object.values(ChatEvent),
        forms: Object.values(FormKind),
        isSilent: false,
        isOn: true,
    },
    {
        chatId: '-1000000000002',
        label: 'Stille chat',
        topics: [ChatTopic.Reports],
        events: [],
        forms: [],
        isSilent: true,
        isOn: true,
    },
    {
        chatId: '-1000000000003',
        label: 'Chat die uit staat',
        topics: [ChatTopic.Orders],
        events: [ChatEvent.Received],
        forms: [FormKind.Contact],
        isSilent: false,
        isOn: false,
    },
];
