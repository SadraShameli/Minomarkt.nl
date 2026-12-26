import {
    ActionResult,
    SettingGroup,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';

import type { LoggedAction } from '../../modules/staff/access/log-details.ts';

interface GroupText {
    readonly explanation: string;
    readonly title: string;
}

const groups = {
    [SettingGroup.Company]: {
        title: 'Bedrijfsgegevens',
        explanation:
            'Naam, adres, telefoon, KvK- en btw-nummer, logo en sociale media.',
    },
    [SettingGroup.Hours]: {
        title: 'Openingstijden',
        explanation: 'Wanneer de winkel open is en wanneer klanten afhalen.',
    },
    [SettingGroup.Restaurant]: {
        title: 'Restaurant',
        explanation: 'Wat Google over de zaak laat zien.',
    },
    [SettingGroup.Ordering]: {
        title: 'Bestellen',
        explanation:
            'Online bestellen aan of uit, manieren van betalen en limieten.',
    },
    [SettingGroup.Pickup]: {
        title: 'Afhalen',
        explanation:
            'Afhaalmomenten, voorbereidingstijd en dagen met andere tijden.',
    },
    [SettingGroup.Points]: {
        title: 'Punten',
        explanation: 'Hoe klanten Mino Punten verdienen en inwisselen.',
    },
    [SettingGroup.Welcome]: {
        title: 'Welkomstaanbieding',
        explanation: 'De kortingscode voor nieuwe klanten.',
    },
    [SettingGroup.Reviews]: {
        title: 'Beoordelingen vragen',
        explanation: 'Wanneer klanten een verzoek om een beoordeling krijgen.',
    },
    [SettingGroup.Newsletter]: {
        title: 'Nieuwsbrief',
        explanation: 'De verbinding met Brevo.',
    },
    [SettingGroup.Messages]: {
        title: 'Berichten',
        explanation:
            'Welke mails, sms’jes en meldingen de winkel verstuurt.',
    },
    [SettingGroup.Telegram]: {
        title: 'Telegram',
        explanation: 'De bot, de chats en wat ze ontvangen.',
    },
    [SettingGroup.Printing]: {
        title: 'Bonnen',
        explanation: 'Papier en printer voor de keukenbon.',
    },
    [SettingGroup.Google]: {
        title: 'Google',
        explanation:
            'De verbinding met Google, de menukaart, statistieken en inloggen.',
    },
    [SettingGroup.Search]: {
        title: 'Zoeken',
        explanation: 'De verbinding met Algolia.',
    },
    [SettingGroup.Errors]: {
        title: 'Foutmeldingen',
        explanation: 'Wat Sentry krijgt als er iets misgaat.',
    },
    [SettingGroup.Keys]: {
        title: 'Sleutels van diensten',
        explanation:
            'Mollie, Lettermint, Bird, Google Maps en Postcode.eu.',
    },
    [SettingGroup.Running]: {
        title: 'Taken',
        explanation: 'Alle automatische taken aan of uit.',
    },
} as const satisfies Readonly<Record<SettingGroup, GroupText>>;

const actions = {
    [StaffAction.AvailabilitySet]: 'Gerecht of keuze aan- of uitgezet',
    [StaffAction.SystemRefresh]: 'Caches geleegd',
    [StaffAction.SystemRestart]: 'Programma’s opnieuw gestart',
    [StaffAction.TelegramCommands]: 'Telegram-opdrachten vernieuwd',
    [StaffAction.TelegramConnect]: 'Telegram-verbinding vernieuwd',
    [StaffAction.CouponMake]: 'Kortingscode gemaakt of gewijzigd',
    [StaffAction.CouponStop]: 'Kortingscode gestopt',
    [StaffAction.RequestHandle]: 'Aanvraag behandeld',
    [StaffAction.PointsCorrect]: 'Punten gecorrigeerd',
    [StaffAction.OrderCancel]: 'Bestelling geannuleerd',
    [StaffAction.OrderDelay]: 'Bestelling vertraagd',
    [StaffAction.OrderNote]: 'Notitie bij een bestelling',
    [StaffAction.OrderStep]: 'Status van een bestelling gewijzigd',
    [StaffAction.OrderStepMany]: 'Status van meer bestellingen gewijzigd',
    [StaffAction.OrderCorrectStep]: 'Status van een bestelling hersteld',
    [StaffAction.OrderCancelMany]: 'Meer bestellingen geannuleerd',
    [StaffAction.OrderHandOverMany]: 'Meer bestellingen meegegeven',
    [StaffAction.PickupClose]: 'Afhaaldag gesloten',
    [StaffAction.PickupReopen]: 'Afhaaldag weer geopend',
    [StaffAction.PickupHours]: 'Andere tijden voor een afhaaldag',
    [StaffAction.OrderMove]: 'Bestelling verzet',
    [StaffAction.PrintAgain]: 'Bon opnieuw geprint',
    [StaffAction.ReceiptDownload]: 'Bon gedownload',
    [StaffAction.FiguresDownload]: 'Cijfers gedownload',
    [StaffAction.FiguresPeriod]: 'Cijfers van een andere periode bekeken',
    [StaffAction.OrderRefund]: 'Geld terugbetaald',
    [StaffAction.OrderEnter]: 'Bestelling ingevoerd',
    [StaffAction.OrderChange]: 'Bestelling gewijzigd',
    [StaffAction.TaxDownload]: 'Btw-overzicht gedownload',
    [StaffAction.TaxRate]: 'Btw-tarief gewijzigd',
    [StaffAction.PersonExport]: 'Klantgegevens gedownload',
    [StaffAction.PersonView]: 'Klantgegevens bekeken',
    [StaffAction.PersonErase]: 'Klantgegevens gewist',
    [StaffAction.OrderingSwitch]: 'Online bestellen aan- of uitgezet',
    [StaffAction.OrderingPass]: 'Testbestelling toegestaan',
    [StaffAction.SpeedMeasure]: 'Snelheidsmeting',
    [StaffAction.OrderMail]: 'Bericht over een bestelling verstuurd',
    [StaffAction.MessageRetry]: 'Bericht opnieuw geprobeerd',
    [StaffAction.ReviewHandle]: 'Beoordeling behandeld',
    [StaffAction.CustomerCorrect]: 'Klantaccount aangepast',
    [StaffAction.CustomerClaim]: 'Bestellingen aan een account gekoppeld',
    [StaffAction.DishStock]: 'Voorraad gewijzigd',
    [StaffAction.DishChoice]: 'Keuzes van een gerecht gewijzigd',
    [StaffAction.CatalogueEdit]: 'Gerecht of categorie gewijzigd',
    [StaffAction.PrintStation]: 'Printer gewijzigd',
    [StaffAction.PrintJob]: 'Printopdracht behandeld',
    [StaffAction.StaffChange]: 'Medewerker gewijzigd',
    [StaffAction.SettingsChange]: 'Instellingen gewijzigd',
    [StaffAction.GoogleConnect]: 'Google verbonden',
    [StaffAction.LogView]: 'Logboek bekeken',
    'address.open': 'Pagina zonder toegang geopend',
    'chat.message': 'Telegram-bericht zonder toegang',
} as const satisfies Readonly<Record<LoggedAction, string>>;

const results = {
    [ActionResult.Done]: 'Gelukt',
    [ActionResult.Refused]: 'Geweigerd',
    [ActionResult.Cancelled]: 'Geannuleerd',
    [ActionResult.Expired]: 'Verlopen',
    [ActionResult.Failed]: 'Mislukt',
} as const satisfies Readonly<Record<ActionResult, string>>;

const faults = {
    invalid: 'Dit klopt niet. Controleer wat je hebt ingevuld.',
    required: 'Vul dit in.',
};

const form = {
    add: 'Toevoegen',
    check: 'Er klopt nog iets niet. Kijk bij de velden met uitleg.',
    clash: '{{person}} heeft deze instellingen intussen aangepast {{time}}. Wat je hebt ingevuld staat er nog.',
    down: 'Omlaag',
    failed: 'De instellingen kunnen nu niet worden gelezen. Probeer het zo nog eens.',
    keyStays: 'Laat leeg om de sleutel te houden.',
    loadNewest: 'Nieuwste versie laden',
    none: 'Geen',
    nothing: 'Er is niets veranderd.',
    remove: 'Weghalen',
    retry: 'Opnieuw proberen',
    save: 'Opslaan',
    saveAnyway: 'Toch opslaan',
    saved: 'Opgeslagen.',
    savedInPart:
        'Opgeslagen, maar niet alles wat daarna moest gebeuren is gelukt. Bekijk de pagina Status.',
    somebody: 'Iemand anders',
    sure: 'Weet je het zeker?',
    up: 'Omhoog',
    wait: 'Even geduld.',
};

const keyStates = {
    missing: 'Niet ingesteld',
    set: 'Ingesteld',
    unreadable: 'Kan niet worden gelezen',
};

const photos = {
    choose: 'Foto kiezen',
    failed: 'De foto’s kunnen nu niet worden gelezen. Probeer het zo nog eens.',
    needsText: 'Geef deze foto eerst een beschrijving bij Inhoud.',
    none: 'Geen foto’s gevonden.',
    remove: 'Weghalen',
    search: 'Zoek op naam',
};

const versions = {
    empty: 'leeg',
    explanation:
        'Sleutels horen niet bij een versie. Die blijven zoals ze nu zijn.',
    none: 'Er zijn nog geen eerdere versies.',
    off: 'uit',
    on: 'aan',
    restore: 'Terugzetten',
    same: 'Gelijk aan wat er nu staat.',
    see: 'Bekijken',
    shop: 'De winkel zelf',
    thenAndNow: 'Toen: {{then}}. Nu: {{now}}.',
    title: 'Eerdere versies',
};

const blocks = {};

const fields = {};

export const settings = {
    actions,
    blocks,
    faults,
    fields,
    form,
    groups,
    keyStates,
    photos,
    results,
    versions,
};
