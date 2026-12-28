export const access = {
    confirm: {
        cancel: 'Annuleren',
        confirm: 'Bevestigen',
    },
    content: {
        failed: 'De inhoud van de site kan nu niet worden geopend. Probeer het zo nog eens.',
        menu: 'Inhoud',
        ownerOnly: 'Alleen de eigenaar kan de inhoud van de site aanpassen.',
        title: 'Inhoud',
        wait: 'We openen de inhoud van de site.',
    },
    leave: {
        leave: 'Sluiten',
        stay: 'Hier blijven',
        text: 'Wat hier staat en je nog niet hebt opgeslagen of gekopieerd, ben je kwijt.',
        title: 'Toch sluiten?',
    },
    old: {
        label: 'Let op',
        text: 'Geen verbinding. Dit is van {{time}}.',
    },
    reading: {
        failed: 'Dit kan nu niet worden geladen. Probeer het zo nog eens.',
        retry: 'Opnieuw proberen',
        wait: 'Even geduld.',
    },
    problems: {
        address_blocked:
            'Er gaat geen mail uit, want dit e-mailadres is geblokkeerd. Geef het adres vrij of vul een ander adres in.',
        address_in_use: 'Dit e-mailadres is al in gebruik.',
        already_done: 'Dit is al gedaan.',
        busy: 'Iemand anders is hier net mee bezig. Probeer het zo nog eens.',
        changed_meanwhile:
            'Dit is intussen door iemand anders aangepast. Ververs de pagina en probeer het opnieuw.',
        confirmation_used: 'Deze bevestiging is al gebruikt.',
        details_missing:
            'Dit is niet opgeslagen. Kijk bij de velden wat er niet klopt.',
        general:
            'Dat is niet gelukt. Ververs de pagina en probeer het opnieuw.',
        link_expired: 'Deze link werkt niet meer.',
        link_unknown: 'Deze link hoort niet bij jouw account.',
        mail_limit:
            'Er zijn te veel accountmails verstuurd. Probeer het later opnieuw.',
        message_off:
            'Deze mail staat uit in de instellingen. Zet die eerst aan.',
        no_answer:
            'Geen antwoord van de winkel. Kijk eerst of het al gelukt is voordat je het opnieuw doet.',
        not_allowed: 'Dit mag je niet doen.',
        not_found: 'Dit bestaat niet meer.',
        not_possible_now: 'Dit kan nu niet meer. Ververs de pagina.',
        points_too_few: 'Zo komt het saldo onder nul.',
        second_step_needed: 'Stel eerst tweestapsverificatie in op je profiel.',
        still_used: 'Dit is al in gebruik bij {{names}}.',
        too_many_attempts:
            'Je hebt dit net te vaak gedaan. Wacht even en probeer het opnieuw.',
    },
    secondStep: {
        reason: 'Zet eerst tweestapsverificatie aan. Daarna log je één keer opnieuw in met de code uit je app en kun je aan de slag.',
    },
    session: {
        ended: 'Je bent uitgelogd. Wat je hebt ingevuld en nog niet hebt opgeslagen, ben je kwijt als je opnieuw inlogt.',
        signIn: 'Opnieuw inloggen',
    },
};

export const signInTexts = {
    login: {
        mfa: {
            description:
                'Vul de code van 6 cijfers uit je authenticator-app in.',
            recoveryDescription: 'Vul een van je herstelcodes in.',
            useAuthenticatorPrompt: 'Heb je je authenticator-app bij de hand?',
            useRecoveryCodePrompt: 'Kun je niet meer bij je authenticator-app?',
        },
        title: 'Welkom bij Minomarkt',
    },
    profile: {
        edit: {
            languageHint:
                'De taal van dit dashboard. De taal van de winkel verandert niet.',
            usageInsightsHint:
                'Deel hoe je dit dashboard gebruikt met de makers van Medusa. Lees meer in hun <0>documentatie</0>.',
        },
        manageYourProfileDetails: 'Beheer je profielgegevens.',
        mfa: {
            disableChallengeDescription:
                'Vul de code van 6 cijfers uit je authenticator-app in om tweestapsverificatie uit te schakelen.',
            disableDescription:
                'Je staat op het punt tweestapsverificatie voor je account uit te schakelen.',
            recoveryCodesDescription:
                'Kopieer en bewaar deze herstelcodes. Je hebt ze nodig als je niet meer bij je authenticator-app kunt.',
            setupDescription:
                'Scan de QR-code met je authenticator-app en vul daarna de code van 6 cijfers in.',
        },
    },
};
