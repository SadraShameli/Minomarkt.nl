import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { ACTION_NAMES, RESULT_NAMES } from '~/modules/staff/access/log-texts';

import { blocks, fields, notices } from './fields';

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
        explanation: 'Welke berichten en meldingen de winkel verstuurt.',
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
    [SettingGroup.Keys]: {
        title: 'Sleutels van diensten',
        explanation: 'Mollie, Lettermint, Bird, Google Maps en Postcode.eu.',
    },
    [SettingGroup.Running]: {
        title: 'Taken',
        explanation: 'Alle automatische taken aan of uit.',
    },
} as const satisfies Readonly<Record<SettingGroup, GroupText>>;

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
    hideKey: 'Sleutel verbergen',
    keyStays: 'Laat leeg om de sleutel te houden.',
    loadNewest: 'Nieuwste versie laden',
    none: 'Geen',
    nothing: 'Er is niets veranderd.',
    remove: 'Weghalen',
    save: 'Opslaan',
    saveAnyway: 'Toch opslaan',
    saved: 'Opgeslagen.',
    savedInPart:
        'Opgeslagen, maar niet alles wat daarna moest gebeuren is gelukt. Bekijk de pagina Status.',
    showKey: 'Sleutel tonen',
    somebody: 'Iemand anders',
    sure: 'Weet je het zeker?',
    up: 'Omhoog',
};

const keyStates = {
    missing: 'Niet ingesteld',
    set: 'Ingesteld',
    unreadable: 'Kan niet worden gelezen',
};

const ordering = {
    off: 'Online bestellen staat uit',
    on: 'Online bestellen staat aan',
    reason: 'Reden, voor jezelf en het logboek',
    reopens: 'Bezoekers lezen: weer open op {{time}}.',
    reopensAt: 'Weer open op',
    since: 'Sinds {{time}}, door {{person}}.',
    start: 'Bestellen weer aanzetten',
    stop: 'Bestellen stoppen',
    title: 'Online bestellen',
};

const orderPass = {
    allow: 'Eén testbestelling toestaan',
    explanation:
        'Bestel en betaal zelf één keer terwijl bestellen voor alle anderen uit blijft.',
    once: 'Deze link zie je maar één keer. Hij werkt tot {{time}}.',
    open: 'Link openen',
    title: 'Testbestelling',
};

const status = {
    blocks: {
        alerts: 'Meldingen van de laatste 7 dagen',
        attention: 'Hier moet je naar kijken',
        connections: 'Verbindingen',
        failed: 'Berichten die niet aankomen',
        jobs: 'Automatische taken',
        messages: 'Berichten van de laatste 7 dagen',
        printers: 'Printers',
        telegram: 'Telegram',
    },
    channels: {
        dashboard: 'Dashboard',
        email: 'E-mail',
        sms: 'Sms',
        telegram: 'Telegram',
    },
    chatFault: 'De bot kan hier nu niets sturen.',
    columns: {
        health: 'Status',
        lastGood: 'Laatst gelukt',
        length: 'Duur',
        name: 'Taak',
        result: 'Resultaat',
        times: 'Wanneer',
    },
    concerns: {
        bot_disconnected: {
            title: 'De Telegram-bot {{name}} is niet verbonden',
            todo: 'Controleer de sleutel en druk op "Verbinding vernieuwen".',
        },
        company_name_missing: {
            title: 'De naam bij de KvK ontbreekt',
            todo: 'Vul hem in bij Bedrijfsgegevens. Bonnen en facturen hebben hem nodig.',
        },
        google_permission: {
            title: 'Google geeft geen toestemming voor {{name}}',
            todo: 'Verbind Google opnieuw en vink alles aan.',
        },
        job_failed: {
            title: 'Taak mislukt: {{name}}',
            todo: 'De winkel probeert het vanzelf opnieuw. Blijft dit staan, laat het dan nakijken.',
        },
        job_late: {
            title: 'Taak te laat: {{name}}',
            todo: 'Blijft dit staan, start de winkel dan opnieuw. Dat kan onderaan deze pagina.',
        },
        jobs_stopped: {
            title: 'Alle taken staan stil',
            todo: 'Er gaan vanzelf geen berichten, rapporten of herstelwerk uit. Zet de taken weer aan als je klaar bent.',
        },
        key_missing: {
            title: 'Geen sleutel voor {{name}}',
            todo: 'Vul de sleutel in, of zet de functie uit.',
        },
        key_refused: {
            title: '{{name}} weigert de sleutel',
            todo: 'Maak bij de dienst een nieuwe sleutel en vul die in.',
        },
        key_unreadable: {
            title: 'De sleutel van {{name}} kan niet worden gelezen',
            todo: 'Vul de sleutel opnieuw in.',
        },
        messages_failed: {
            title: 'Berichten die niet aankomen: {{name}}',
            todo: 'Bekijk ze hieronder en probeer het opnieuw of bel de klant.',
        },
        printer_silent: {
            title: 'De printer {{name}} is stil',
            todo: 'Controleer of de computer en de printer aan staan.',
        },
        prints_uncertain: {
            title: 'Misschien niet geprint bij {{name}}',
            todo: 'Kijk of de bon er is en print hem anders opnieuw.',
        },
        quota_used: {
            title: 'Het tegoed bij {{name}} is op',
            todo: 'De sleutel is goed. Het werkt vanzelf weer als het nieuwe tegoed begint, of eerder met een groter abonnement bij de dienst.',
        },
        vat_missing: {
            title: 'Het btw-nummer ontbreekt',
            todo: 'Vul het in bij Bedrijfsgegevens. Het hoort op elke bon.',
        },
    },
    go: 'Hier regel je dat',
    good: 'Alles werkt.',
    health: {
        failed: 'Mislukt',
        good: 'In orde',
        late: 'Te laat',
        never: 'Nog niet geweest',
        stopped: 'Gestopt',
    },
    jobNames: {
        'best-sellers': 'Volgorde van populaire gerechten',
        'check-choice-stock': 'Voorraad van keuzes',
        'check-prices': 'Prijzen nakijken',
        'clean-up': 'Oude gegevens opruimen',
        'end-unpaid': 'Onbetaalde bestellingen afsluiten',
        'evening-report': 'Dagrapport',
        'expire-holds': 'Verlopen afhaalmomenten vrijgeven',
        'expire-points': 'Punten laten vervallen',
        'google-figures': 'Cijfers van Google',
        'google-menu': 'Menukaart naar Google',
        invitations: 'Uitnodigingen van medewerkers',
        messages: 'Berichten versturen',
        'missing-documents': 'Ontbrekende bonnen',
        'morning-report': 'Ochtendrapport',
        'newsletter-signups': 'Aanmeldingen voor de nieuwsbrief',
        offers: 'Aanbiedingen',
        'order-alerts': 'Meldingen over bestellingen',
        'ordering-reopens': 'Herinnering dat bestellen nog uit staat',
        'outside-copies': 'Diensten bijwerken',
        'privacy-requests': 'Privacyverzoeken',
        'publish-planned': 'Geplande gerechten',
        'refresh-search': 'Zoeklijst vernieuwen',
        reminders: 'Herinneringen aan klanten',
        'repair-orders': 'Bestellingen herstellen',
        'return-availability': 'Gerechten weer aanzetten',
        'review-requests': 'Verzoeken om een beoordeling',
        'check-payment-methods': 'Betaalmethoden controleren',
        'sync-payments': 'Betalingen nakijken',
        'telegram-waiting': 'Wachtende berichten bij Telegram ophalen',
    },
    lastSeen: 'Laatst gezien: {{time}}',
    lastSent: 'Laatst gelukt: {{time}}',
    lastUpdate: 'Laatste bericht van Telegram: {{time}}',
    noAlerts: 'Er waren geen meldingen.',
    noMessages: 'Er staat niets open en er is niets mislukt.',
    noneFailed: 'Alle berichten zijn aangekomen.',
    noPrinters: 'Er is geen printer gekoppeld.',
    online: 'Verbonden',
    openOrder: 'Bestelling openen',
    papers: { a4: 'A4', thermal: '80 mm' },
    prints: 'Wacht: {{waiting}}. Onzeker: {{uncertain}}.',
    readAt: 'Gelezen op {{time}}',
    results: {
        carts: 'winkelwagens',
        changes: 'wijzigingen',
        chats: 'chats',
        checked: 'bekeken',
        copies: 'kopieën',
        dishes: 'gerechten',
        ended: 'afgesloten',
        failed: 'mislukt',
        followed: 'nagevraagd',
        found: 'gevonden',
        linked: 'gekoppeld',
        lists: 'aanbiedingen',
        lost: 'verloren',
        made: 'gemaakt',
        menu: 'menukaart',
        missing: 'ontbreekt',
        orders: 'bestellingen',
        products: 'producten',
        repaired: 'hersteld',
        requests: 'verzoeken',
    },
    seconds: '{{seconds}} s',
    services: {
        good: 'In orde',
        missing: 'Geen sleutel',
        off: 'Uit',
        refused: 'Sleutel geweigerd',
        unknown: 'Geen antwoord',
        unreadable: 'Sleutel kan niet worden gelezen',
    },
    silent: 'Stil',
    states: {
        failed: 'mislukt',
        not_needed: 'niet meer nodig',
        open: 'open',
    },
    testKey: 'Dit is een testsleutel.',
    times: {
        daily: 'Elke dag om {{time}}',
        hour: 'Elk uur',
        minute: 'Elke minuut',
        minutes: 'Elke {{minutes}} minuten',
    },
    title: 'Status',
    tryAgain: 'Opnieuw proberen',
    unread: 'Dit kan nu niet worden gelezen.',
    waiting: 'Wacht nog: {{waiting}}',
};

const system = {
    emptied: 'De site is geleegd en toont nu alles opnieuw.',
    refresh: 'Site opnieuw laden',
    refreshExplanation:
        'Zie je op de site nog iets ouds? Dan maakt de site alle pagina’s opnieuw.',
    title: 'Onderhoud',
    unanswered:
        'De site gaf geen antwoord en is niet geleegd. Probeer het zo nog eens.',
};

const log = {
    all: 'Alles',
    channels: {
        dashboard: 'Dashboard',
        system: 'Winkel zelf',
        telegram: 'Telegram',
    },
    columns: {
        action: 'Actie',
        channel: 'Kanaal',
        person: 'Persoon',
        result: 'Uitkomst',
        subject: 'Bestelling',
        time: 'Wanneer',
    },
    details: {
        fields: 'Velden',
        group: 'Groep',
        orders: 'Bestellingen',
        problem: 'Reden',
        role: 'Rol',
        subject: 'Onderwerp',
        work: 'Wat',
    },
    download: 'Downloaden',
    failed: 'Het logboek kan met deze filters niet worden gelezen. Controleer het bestelnummer en de dagen.',
    filters: {
        action: 'Actie',
        channel: 'Kanaal',
        from: 'Vanaf',
        order: 'Bestelnummer',
        person: 'Persoon',
        result: 'Uitkomst',
        until: 'Tot en met',
    },
    none: 'Niets gevonden.',
    open: 'Details',
    reset: 'Filters wissen',
    title: 'Logboek',
};

const page = {
    back: 'Alle instellingen',
    menu: 'Winkel',
    ownerOnly: 'Alleen de eigenaar kan dit zien en aanpassen.',
    title: 'Instellingen van de winkel',
    unknown: 'Deze pagina bestaat niet.',
};

const content = {
    pages: {
        explanation:
            'Kies bij Inhoud welke pagina het menu, contact, catering en de rest is.',
        title: 'Pagina’s van de site',
    },
    welcome: {
        explanation:
            'De pagina waar de aanbieding op staat. Die kies je bij Inhoud.',
        title: 'Welkomstpagina',
    },
};

const photos = {
    allFolders: 'Alle mappen',
    choose: 'Foto kiezen',
    folder: 'Map',
    needsText: 'Geef deze foto eerst een beschrijving bij Inhoud.',
    none: 'Geen foto’s gevonden.',
    remove: 'Weghalen',
    search: 'Zoek op naam',
};

const staff = {
    add: 'Medewerker uitnodigen',
    askedEmail: 'Nieuw adres wacht op bevestiging: {{email}}',
    blocked:
        '{{email}} is geblokkeerd, dus er gaat geen mail naartoe. Geef het adres vrij of vul een ander adres in.',
    change: 'Aanpassen',
    columns: {
        lastSignIn: 'Laatst ingelogd',
        name: 'Naam',
        role: 'Rol',
        secondStep: 'Tweede stap',
        state: 'Status',
        telegram: 'Telegram',
    },
    confirmEmail: {
        button: 'E-mailadres bevestigen',
        done: 'Je nieuwe e-mailadres telt vanaf nu. Gebruik het de volgende keer dat je inlogt.',
        explanation:
            'Bevestig dat je dit e-mailadres wilt gebruiken om in te loggen.',
        missing:
            'Deze link klopt niet. Vraag de eigenaar om je adres opnieuw in te vullen.',
        title: 'Nieuw e-mailadres',
    },
    fields: {
        email: {
            fault: 'Dit e-mailadres klopt niet of is al in gebruik.',
            label: 'E-mailadres',
        },
        name: { label: 'Naam' },
        on: {
            hint: 'Uit betekent: niet meer inloggen.',
            label: 'Kan inloggen',
        },
        role: { label: 'Rol' },
        telegramNumbers: {
            fault: 'Een nummer bestaat alleen uit cijfers en hoort bij één persoon.',
            hint: 'Stuur de bot een privébericht. Hij antwoordt met je nummer. Meer nummers? Zet er een komma tussen.',
            label: 'Telegram-nummers',
        },
    },
    invitation: {
        blocked:
            '{{email}} is geblokkeerd, dus er gaat geen mail naartoe. Geef het adres vrij, of verwijder deze persoon en nodig een ander adres uit.',
        ended: 'Uitnodiging verlopen',
        link: 'Komt de mail niet aan? Kopieer deze link. Je ziet hem maar één keer.',
        linkOnly:
            'Er is geen mail gestuurd. Kopieer deze link en geef hem zelf door. Je ziet hem maar één keer.',
        mailFailed: 'De mail is niet aangekomen',
        mailNotSent: 'Er is geen mail gestuurd',
        mailWaits: 'De mail wacht nog',
        open: 'Uitgenodigd tot {{time}}',
    },
    lastOwner:
        'De laatste eigenaar blijft altijd eigenaar. Jezelf kun je niet uitzetten of verwijderen.',
    never: 'Nog nooit',
    no: 'Nee',
    notMailed: {
        blocked:
            'Er is geen mail gestuurd: het nieuwe adres is geblokkeerd. Geef het vrij en sla het opnieuw op, of vul een ander adres in.',
        off: 'Er is geen mail gestuurd: die staat uit bij de instellingen. Zet hem aan en sla het adres opnieuw op.',
    },
    off: 'Uit',
    on: 'Aan',
    roles: { owner: 'Eigenaar', staff: 'Medewerker' },
    save: 'Opslaan',
    title: 'Medewerkers',
    waitsForEmail:
        'Er is een mail gestuurd naar het nieuwe adres. Het telt na bevestiging.',
    work: {
        invite_again: 'Nieuwe uitnodiging sturen',
        password_link: 'Link voor nieuw wachtwoord sturen',
        release_address: 'E-mailadres vrijgeven',
        remove: 'Verwijderen',
        second_step: 'Tweede stap opnieuw instellen',
    },
    yes: 'Ja',
};

const words = {
    off: 'uit',
    on: 'aan',
    shop: 'De winkel zelf',
};

export const settings = {
    actions: ACTION_NAMES,
    blocks,
    content,
    faults,
    fields,
    form,
    groups,
    keyStates,
    log,
    notices,
    ordering,
    orderPass,
    page,
    photos,
    results: RESULT_NAMES,
    staff,
    status,
    system,
    words,
};
