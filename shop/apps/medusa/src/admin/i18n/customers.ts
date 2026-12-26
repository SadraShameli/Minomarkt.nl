import { PointsKind, PointsState } from '@minomarkt/shared/values/order';
import { BlockReason } from '@minomarkt/shared/values/people';

export const customers = {
    failed: 'Dit kan nu niet worden geladen.',
    gone: 'Deze klant bestaat niet meer.',
    loading: 'Even geduld…',
    retry: 'Opnieuw proberen',
    pages: {
        label: "Pagina's",
        next: 'Volgende',
        of: 'Pagina {{page}} van {{last}}',
        previous: 'Vorige',
    },
    points: {
        balance: 'Saldo',
        columns: {
            at: 'Dag',
            kind: 'Soort',
            order: 'Bestelling',
            person: 'Door',
            points: 'Punten',
            reason: 'Reden',
        },
        count_one: '{{count}} punt',
        count_other: '{{count}} punten',
        empty: 'Er zijn nog geen punten geboekt.',
        expiry_one: '{{count}} punt op {{day}}',
        expiry_other: '{{count}} punten op {{day}}',
        expiryUnknown:
            'Dit kan nu niet worden berekend. Er vervalt niets tot dit is opgelost.',
        guest: 'Een gast spaart geen punten.',
        held: 'Vastgehouden voor een onbetaalde bestelling',
        kinds: {
            [PointsKind.Earned]: 'Gespaard',
            [PointsKind.Expired]: 'Vervallen',
            [PointsKind.Manual]: 'Correctie',
            [PointsKind.Redeemed]: 'Ingewisseld',
            [PointsKind.Restored]: 'Teruggegeven',
            [PointsKind.Reversed]: 'Teruggedraaid',
        },
        negative: 'wordt verrekend met nieuwe punten',
        nextExpiry: 'Vervalt hierna',
        noExpiry: 'Er vervalt niets',
        pending: 'In wacht',
        states: {
            [PointsState.Held]: 'vastgehouden',
            [PointsState.Pending]: 'in wacht',
        },
        title: 'Punten',
    },
    dishes: {
        empty: 'Er zijn geen bewaarde gerechten.',
        title: 'Bewaarde gerechten',
    },
    allergens: {
        agreed: 'Toestemming gegeven op',
        avoids: 'Wil vermijden',
        empty: 'Er zijn geen allergenen ingevuld.',
        title: 'Allergenen',
    },
    messages: {
        guest: 'Een gast heeft geen eigen keuzes voor berichten.',
        kinds: {
            newsletter: 'Nieuwsbrief',
            reminder: 'Herinnering',
            reviewRequest: 'Vraag om een beoordeling',
        },
        measuring: 'Meten van bezoek',
        measuringNotRefused: 'Niet geweigerd',
        measuringRefused: 'Geweigerd',
        off: 'Uit',
        on: 'Aan',
        onSince: 'Aan sinds {{day}}',
        refused: 'Afgemeld op {{day}}',
        title: 'Berichten',
    },
    blocked: {
        question: 'Dit e-mailadres weer toestaan?',
        reasons: {
            [BlockReason.Complaint]:
                'De klant meldde onze mail als ongewenst op {{day}}.',
            [BlockReason.DoesNotExist]:
                'Dit adres bestond niet toen we mailden op {{day}}.',
        },
        release: 'Weer toestaan',
        results: {
            held_back:
                'Alleen hier vrijgegeven: in deze omgeving gaat er geen mail naar buiten.',
            in_review:
                'De maildienst kijkt dit eerst na. Probeer het later opnieuw.',
            released: 'We mogen weer mailen naar dit adres.',
        },
        title: 'E-mailadres geblokkeerd',
    },
};
