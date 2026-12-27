export const medusaTexts = {
    auth: {
        login: {
            noProviders:
                'Registreer een auth-provider in je Medusa-configuratie om te kunnen inloggen',
            provisioningFailed:
                'We konden je aanmelding niet voltooien. Neem contact op met een beheerder.',
        },
    },
    categories: {
        create: {
            hint: 'Maak een nieuwe categorie aan om je producten te organiseren.',
        },
        delete: {
            confirmation:
                'Je staat op het punt de categorie {{name}} te verwijderen. Deze actie kan niet ongedaan worden gemaakt.',
        },
        products: {
            remove: {
                confirmation_one:
                    'Je staat op het punt {{count}} product uit de categorie te verwijderen. Deze actie kan niet ongedaan worden gemaakt.',
                confirmation_other:
                    'Je staat op het punt {{count}} producten uit de categorie te verwijderen. Deze actie kan niet ongedaan worden gemaakt.',
            },
        },
    },
    collections: {
        handleTooltip:
            'Het laatste deel van het adres op de site. Na een wijziging werken links naar het oude adres niet meer.',
    },
    customers: {
        delete: {
            description:
                'Je staat op het punt de klant {{email}} te verwijderen. Deze actie kan niet ongedaan worden gemaakt.',
        },
        list: {
            noRecordsMessage: 'Je klanten verschijnen hier.',
        },
    },
    errorBoundary: {
        noMatchMessage: 'De pagina die je zoekt bestaat niet.',
        notFoundMessage:
            'Controleer de URL en probeer het opnieuw, of gebruik de zoekbalk om te vinden wat je zoekt.',
    },
    errors: {
        passwordChangeBlocked:
            'Dit verzoek is geblokkeerd. Probeer een uniek wachtwoord dat je nog niet eerder hebt gebruikt.',
    },
    fields: { handle: 'Webadres' },
    inventory: {
        deleteWarning:
            'Je staat op het punt een voorraaditem te verwijderen. Deze actie kan niet ongedaan worden gemaakt.',
        reservation: {
            quantityPlaceholder: 'Hoeveel wil je reserveren?',
        },
        stock: {
            disablePrompt_one:
                'Je staat op het punt {{count}} locatieniveau uit te schakelen. Deze actie kan niet ongedaan worden gemaakt.',
            disablePrompt_other:
                'Je staat op het punt {{count}} locatieniveaus uit te schakelen. Deze actie kan niet ongedaan worden gemaakt.',
            disabledToggleTooltip:
                'Kan niet uitschakelen: maak inkomende en/of gereserveerde hoeveelheid leeg voordat je uitschakelt.',
        },
        subtitle: 'Beheer je voorraaditems',
    },
    invite: {
        alreadyHaveAccount: 'Heb je al een account? - <0>Log in</0>',
        emailTooltip:
            'Je e-mail kan niet worden gewijzigd. Als je een andere e-mail wilt gebruiken, moet een nieuwe uitnodiging worden verzonden.',
        hint: 'Maak hieronder je account aan',
        invalidTokenTitle: 'Je uitnodigingstoken is ongeldig',
        signedInHint:
            'Je bent aangemeld als {{email}}. Log uit om deze uitnodiging te accepteren.',
        signedInTitle: 'Je bent al aangemeld',
        successAction: 'Naar het dashboard',
        successHint: 'Je kunt nu inloggen.',
        successTitle: 'Je account is geregistreerd',
        title: 'Welkom bij Minomarkt',
    },
    notifications: {
        accessibility: {
            description: 'Hier staan de meldingen van de winkel.',
        },
        emptyState: {
            description:
                'Je hebt momenteel geen notificaties, maar zodra je die hebt, verschijnen ze hier.',
        },
    },
    orders: {
        list: {
            noRecordsMessage: 'Je bestellingen verschijnen hier.',
        },
    },
    permissions: {
        accessDenied: {
            action: 'Je hebt geen toestemming om deze actie uit te voeren.',
            description: 'Deze pagina is niet voor jou bedoeld.',
        },
        noPermissions: {
            description:
                'Je hebt nog geen machtigingen toegewezen gekregen. Neem contact op met je beheerder om toegang te vragen tot de gebieden die je nodig hebt.',
            noRoleDescription:
                'Je hebt nog geen rol toegewezen gekregen. Vraag je beheerder om een rol aan je toe te wijzen.',
        },
    },
    productTags: {
        create: {
            subtitle:
                'Maak een nieuwe producttag aan om je producten te categoriseren.',
        },
        delete: {
            confirmation:
                'Je staat op het punt de producttag {{value}} te verwijderen. Deze actie kan niet ongedaan worden gemaakt.',
        },
    },
    products: {
        deleteVariantWarning:
            'Je staat op het punt de variant {{title}} te verwijderen. Deze actie kan niet ongedaan worden gemaakt.',
        deleteWarning:
            'Je staat op het punt het product {{title}} te verwijderen. Deze actie kan niet ongedaan worden gemaakt.',
        fields: {
            description: {
                hint: 'Geef je product een korte en duidelijke beschrijving.<0/>120-160 tekens is de aanbevolen lengte voor zoekmachines.',
            },
            handle: {
                tooltip:
                    'Het laatste deel van het adres op de site. Laat leeg om de naam te gebruiken. Na een wijziging werken links naar het oude adres niet meer.',
            },
            title: {
                hint: 'Geef je product een korte en duidelijke titel.<0/>50-60 tekens is de aanbevolen lengte voor zoekmachines.',
            },
            variants: {
                hint: 'Varianten die niet zijn aangevinkt, worden niet aangemaakt. Deze rangschikking beïnvloedt hoe de varianten in je winkel worden gerangschikt.',
            },
        },
        list: {
            noRecordsMessage:
                'Maak je eerste product aan om te beginnen met verkopen.',
        },
        media: {
            deleteWarningWithThumbnail_one:
                'Je staat op het punt {{count}} afbeelding te verwijderen, inclusief de miniatuur. Deze actie kan niet ongedaan worden gemaakt.',
            deleteWarningWithThumbnail_other:
                'Je staat op het punt {{count}} afbeeldingen te verwijderen, inclusief de miniatuur. Deze actie kan niet ongedaan worden gemaakt.',
            deleteWarning_one:
                'Je staat op het punt {{count}} afbeelding te verwijderen. Deze actie kan niet ongedaan worden gemaakt.',
            deleteWarning_other:
                'Je staat op het punt {{count}} afbeeldingen te verwijderen. Deze actie kan niet ongedaan worden gemaakt.',
            editHint:
                'Voeg media toe aan het product om het in je winkel te tonen.',
            emptyState: {
                description:
                    'Voeg media toe aan het product om het in je winkel te tonen.',
            },
        },
        options: {
            deleteWarning:
                'Je staat op het punt de productoptie: {{title}} te verwijderen. Deze actie kan niet ongedaan worden gemaakt.',
        },
        variant: {
            deleteWarning:
                'Weet je zeker dat je deze variant wilt verwijderen?',
        },
        variantMedia: {
            emptyState: {
                description:
                    'Voeg media toe aan de variant om deze in je winkel te tonen.',
            },
        },
    },
    reservations: {
        deleteWarning:
            'Je staat op het punt een reservering te verwijderen. Deze actie kan niet ongedaan worden gemaakt.',
    },
    resetPassword: {
        expiredTokenTitle: 'Je resettoken is verlopen',
        hint: 'Voer hieronder je e-mail in en we sturen je instructies om je wachtwoord te resetten.',
        invalidLinkHint: 'Probeer je wachtwoord opnieuw te resetten.',
        invalidLinkTitle: 'Je resetlink is ongeldig',
        invalidTokenTitle: 'Je resettoken is ongeldig',
        successfulRequest:
            'We hebben je een e-mail gestuurd die je kunt gebruiken om je wachtwoord te resetten. Controleer je spamfolder als je deze niet binnen een paar minuten hebt ontvangen.',
        successfulRequestTitle: 'We hebben je een e-mail gestuurd',
    },
};
