export const problems = {
    account: {
        addressInUse:
            'Dit e-mailadres hoort al bij een ander account. Je e-mailadres is niet gewijzigd.',
        addressInUseGoogle:
            'Er is al een account met dit e-mailadres. Log in met een link per e-mail, dan koppel je Google daarna bij je gegevens.',
        askLater: 'Te veel aanvragen. Probeer het later opnieuw.',
        deadLink: 'Deze link is ongeldig of al gebruikt. Vraag een nieuwe aan.',
        googleInUse: 'Dit Google-account hoort al bij een ander account.',
        googleUnconfirmed:
            'Google heeft geen geverifieerd e-mailadres doorgegeven.',
        messageOff:
            'We kunnen deze e-mail nu niet versturen. Neem contact met ons op.',
        messageOffSignIn:
            'We kunnen nu geen inloglink mailen. Log in met je wachtwoord of met Google.',
        noMailToday:
            'We kunnen vandaag geen e-mails voor accounts versturen. Probeer het morgen opnieuw.',
        noMailTodayPassword:
            'We kunnen vandaag bijna geen e-mails voor accounts versturen. Komt er geen e-mail, probeer het dan morgen opnieuw.',
        noMailTodaySignIn:
            'We kunnen je vandaag geen inloglink mailen. Log in met je wachtwoord of met Google, of probeer het morgen opnieuw.',
        otherCustomer:
            'Je bent intussen met een ander account ingelogd. Er is niets opgeslagen.',
        passwordTooShort: 'Gebruik minimaal {minimum} tekens.',
        postcodeInvalid: 'Ongeldige postcode.',
        postcodeUnavailable:
            'Adressen zoeken werkt nu niet. Vul je straat en plaats zelf in.',
        postcodeUnknown: 'Adres niet gevonden.',
        signInFailed:
            'Dit e-mailadres of wachtwoord klopt niet. Je kunt ook inloggen met een link per e-mail of met Google.',
        signInFailedGoogle:
            'Inloggen met Google is niet gelukt. Probeer het opnieuw of kies een andere manier.',
        staffAddress: 'Log in op het adres voor medewerkers.',
        tooManySignIns:
            'Te veel inlogpogingen. Probeer het over een paar minuten opnieuw.',
        wrongPassword: 'Dit wachtwoord klopt niet. Probeer het opnieuw.',
    },
    shop: {
        allergens: '{item} bevat allergenen die je wilt vermijden: {names}.',
        alreadyOrdered: 'Je hebt deze bestelling al geplaatst.',
        busy: 'Het is erg druk. Probeer het over een paar seconden opnieuw.',
        cartEmpty: 'Je winkelmandje is leeg',
        checkDetails: 'Controleer je gegevens en probeer het opnieuw.',
        choiceOff:
            'Je keuze bij {group} is niet meer beschikbaar. Kies iets anders.',
        choiceRequired: 'Maak nog een keuze bij {group}.',
        choiceTooFew:
            'Maak minstens {minimum, plural, one {{minimum} keuze} other {{minimum} keuzes}} bij {group}.',
        choiceTooMany:
            'Je kunt hooguit {maximum, plural, one {{maximum} keuze} other {{maximum} keuzes}} maken bij {group}.',
        confirmPickup:
            'Bevestig dat je begrijpt dat dit een afhaalbestelling is voordat je doorgaat.',
        coupon: {
            alreadyAdded: 'Kortingscode "{code}" is al toegepast.',
            email: 'Vul bij het afrekenen een geldig e-mailadres in om kortingscode "{code}" te gebruiken.',
            expired: 'Kortingscode "{code}" is verlopen.',
            maximum: 'Kortingscode "{code}" geldt tot en met {amount}.',
            minimum: 'Kortingscode "{code}" geldt vanaf {amount}.',
            notForAll:
                'Kortingscode "{code}" geldt niet voor alle producten in je winkelmandje.',
            notForThese:
                'Kortingscode "{code}" geldt niet voor de producten in je winkelmandje.',
            notOnOffer:
                'Kortingscode "{code}" geldt niet voor producten in de aanbieding.',
            notYet: 'Kortingscode "{code}" is niet geldig.',
            standsAlone:
                'Kortingscode "{code}" is al toegepast en werkt niet samen met een andere kortingscode.',
            unknown: 'Kortingscode "{code}" bestaat niet.',
            used: 'Kortingscode "{code}" is al zo vaak gebruikt als mag.',
        },
        couponGone: {
            gone: 'Kortingscode "{code}" is uit je winkelmandje gehaald.',
            minimum:
                'Kortingscode "{code}" geldt vanaf {amount} en is uit je bestelling gehaald.',
            otherCode:
                'Kortingscode "{code}" is uit je winkelmandje gehaald: kortingscode "{other}" werkt niet samen met een andere kortingscode.',
            points: 'Je Mino Punten-korting is verwijderd: kortingscode "{code}" werkt niet samen met Mino Punten.',
            reason: 'Kortingscode "{code}" is uit je winkelmandje gehaald: {reason}',
            sameCode:
                'Kortingscode "{code}" is uit je winkelmandje gehaald: deze code werkt niet samen met een andere kortingscode.',
        },
        dishMaximum: 'Maximaal {maximum}× {name} per bestelling.',
        gone: '{name} is niet meer beschikbaar.',
        itemsMaximum:
            'Maximaal {maximum, plural, one {{maximum} product} other {{maximum} producten}} per bestelling. Elk gerecht in een pakket telt mee.',
        lineGone: 'Dit gerecht zit niet meer in je winkelmandje.',
        noTimes: 'Er zijn nu geen afhaaltijden. Neem contact met ons op.',
        off: '{name} is niet beschikbaar.',
        orderingOff: 'Online bestellen staat op dit moment uit.',
        orderingOffUntil:
            'Online bestellen staat op dit moment uit. Je kunt weer bestellen vanaf {day} om {time}.',
        packageGone: 'Dit pakket is niet meer beschikbaar.',
        paymentFailed:
            'Het is niet gelukt om de betaling te starten. Probeer het opnieuw of kies een andere betaalmethode. Neem contact met ons op als het probleem blijft.',
        paymentWaits:
            'We maken je betaling klaar. Dit duurt een paar seconden.',
        points: 'Je Mino Punten kunnen op dit moment niet worden ingewisseld.',
        pointsGone:
            'Je Mino Punten-saldo is net gewijzigd en niet toereikend voor deze korting. We hebben de korting verwijderd; controleer het totaal en rond je bestelling opnieuw af.',
        preorderClosed: 'Voorbestellen van {name} is gesloten.',
        preorderDays:
            'Je winkelmandje bevat voorbestellingen voor verschillende afhaaldagen. Plaats per afhaaldag een aparte bestelling.',
        required: {
            email: 'E-mailadres is een verplicht veld.',
            firstName: 'Voornaam is een verplicht veld.',
            lastName: 'Achternaam is een verplicht veld.',
            note: 'Opmerkingen is een verplicht veld.',
            phone: 'Telefoon is een verplicht veld.',
        },
        stockGone: '{name} is niet op voorraad.',
        stockLow: 'Er is nog maar {left}× {name} op voorraad.',
        timeFull:
            'Dit afhaalmoment is helaas net volgeboekt. Kies een ander tijdstip.',
        timeMissing: 'Kies een afhaalmoment om af te ronden.',
        timeOff:
            'Dit afhaalmoment is niet beschikbaar. Kies een ander tijdstip.',
        tooLong:
            'Gebruik maximaal {maximum, plural, one {{maximum} teken} other {{maximum} tekens}}.',
        tooMany: 'Te veel aanvragen. Probeer het later opnieuw.',
        totalChanged: 'Je bestelling is gewijzigd',
        validPhone: 'Vul een geldig telefoonnummer in.',
        weightMaximum: 'Maximaal {maximum} kg per bestelling.',
        welcome: {
            firstOrder:
                'De welkomstkorting geldt alleen voor je eerste online bestelling. We hebben de code verwijderd; controleer het nieuwe totaal en bestel opnieuw.',
            minimum:
                'Je welkomstkorting geldt vanaf {amount}. Kom je daar weer boven, dan krijg je de korting vanzelf terug.',
            removed: 'Je welkomstkorting is verwijderd.',
            standsAlone:
                'Je welkomstkorting is verwijderd: kortingscode "{code}" werkt niet samen met een andere kortingscode.',
        },
    },
};
