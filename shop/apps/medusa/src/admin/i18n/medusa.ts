export const medusaTexts = {
    apiKeyManagement: {
        create: {
            secretKeyCreatedHint:
                'Je nieuwe geheime sleutel is gegenereerd. Kopieer en bewaar deze nu veilig. Dit is de enige keer dat deze wordt weergegeven.',
        },
        delete: {
            warning:
                'Je staat op het punt de API-sleutel {{title}} te verwijderen. Deze actie kan niet ongedaan worden gemaakt.',
        },
        removeSalesChannel: {
            warning:
                'Je staat op het punt het verkoopkanaal {{name}} uit de API-sleutel te verwijderen. Deze actie kan niet ongedaan worden gemaakt.',
            warningBatch_one:
                'Je staat op het punt {{count}} verkoopkanaal uit de API-sleutel te verwijderen. Deze actie kan niet ongedaan worden gemaakt.',
            warningBatch_other:
                'Je staat op het punt {{count}} verkoopkanalen uit de API-sleutel te verwijderen. Deze actie kan niet ongedaan worden gemaakt.',
        },
        revoke: {
            warning:
                'Je staat op het punt de API-sleutel {{title}} in te trekken. Deze actie kan niet ongedaan worden gemaakt.',
        },
    },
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
            hint:
                'Maak een nieuwe categorie aan om je producten te organiseren.',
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
    customerGroups: {
        create: {
            hint:
                'Maak een nieuwe klantengroep aan om je klanten te segmenteren.',
        },
        customers: {
            remove: {
                description_one:
                    'Je staat op het punt {{count}} klant uit de klantengroep te verwijderen. Deze actie kan niet ongedaan worden gemaakt.',
                description_other:
                    'Je staat op het punt {{count}} klanten uit de klantengroep te verwijderen. Deze actie kan niet ongedaan worden gemaakt.',
            },
        },
        delete: {
            description:
                'Je staat op het punt de klantengroep {{name}} te verwijderen. Deze actie kan niet ongedaan worden gemaakt.',
        },
    },
    customers: {
        delete: {
            description:
                'Je staat op het punt de klant {{email}} te verwijderen. Deze actie kan niet ongedaan worden gemaakt.',
        },
        export: {
            success: {
                description:
                    'Het exporteren van gegevens kan enkele minuten duren. We laten je weten wanneer we klaar zijn.',
                title: 'We verwerken je export',
            },
        },
        groups: {
            remove:
                'Weet je zeker dat je de klant uit de klantengroep "{{name}}" wilt verwijderen?',
            removeMany:
                'Weet je zeker dat je de klant uit de volgende klantengroepen wilt verwijderen: {{groups}}?',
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
    inventory: {
        deleteWarning:
            'Je staat op het punt een voorraaditem te verwijderen. Deze actie kan niet ongedaan worden gemaakt.',
        export: {
            success: {
                description:
                    'Het exporteren van gegevens kan enkele minuten duren. We laten je weten wanneer we klaar zijn.',
                title: 'We verwerken je export',
            },
        },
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
    locations: {
        deleteLocationWarning:
            'Je staat op het punt de locatie {{name}} te verwijderen. Deze actie kan niet ongedaan worden gemaakt.',
        removeSalesChannelsWarning_one:
            'Je staat op het punt {{count}} verkoopkanaal uit de locatie te verwijderen.',
        removeSalesChannelsWarning_other:
            'Je staat op het punt {{count}} verkoopkanalen uit de locatie te verwijderen.',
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
        allocateItems: {
            itemsToAllocateDesc:
                'Selecteer het aantal items dat je wilt toewijzen',
            locationDescription: 'Kies van welke locatie je wilt toewijzen.',
        },
        cancelWarning:
            'Je staat op het punt de bestelling {{id}} te annuleren. Deze actie kan niet ongedaan worden gemaakt.',
        claims: {
            cancel: {
                description: 'Weet je zeker dat je de claim wilt annuleren?',
            },
            confirmText:
                'Je staat op het punt een claim te bevestigen. Deze actie kan niet ongedaan worden gemaakt.',
            outboundShippingHint: 'Kies welke methode je wilt gebruiken.',
        },
        edits: {
            activeChangeError:
                'Er is al een actieve wijziging aan de bestelling (retour, claim, omruiling etc.). Voltooi of annuleer de wijziging voordat je de bestelling bewerkt.',
            addItemsDescription:
                'Je kunt nieuwe items aan de bestelling toevoegen.',
            confirmText:
                'Je staat op het punt een bestellingsbewerking te bevestigen. Deze actie kan niet ongedaan worden gemaakt.',
        },
        exchanges: {
            cancel: {
                description:
                    'Weet je zeker dat je de omruiling wilt annuleren?',
            },
            confirmText:
                'Je staat op het punt een omruiling te bevestigen. Deze actie kan niet ongedaan worden gemaakt.',
            outboundShippingHint: 'Kies welke methode je wilt gebruiken.',
        },
        export: {
            success: {
                description:
                    'Je ontvangt een melding wanneer de export gereed is.',
            },
        },
        fulfillment: {
            cancelWarning:
                'Je staat op het punt een verzending te annuleren. Deze actie kan niet ongedaan worden gemaakt.',
            disabledItemTooltip:
                'De door je geselecteerde verzendoptie staat geen verzending van dit item toe',
            locationDescription:
                'Kies van welke locatie je items wilt verzenden.',
            markAsDeliveredWarning:
                'Je staat op het punt een verzending als afgeleverd te markeren. Deze actie kan niet ongedaan worden gemaakt.',
        },
        list: {
            noRecordsMessage: 'Je bestellingen verschijnen hier.',
        },
        refund: {
            systemPaymentDesc:
                "Een of meer van je betalingen is een systeembetaling. Houd er rekening mee dat incasso's en terugbetalingen niet door Medusa worden afgehandeld voor dergelijke betalingen.",
        },
        returns: {
            cancel: {
                description:
                    'Weet je zeker dat je het retourverzoek wilt annuleren?',
            },
            confirmText:
                'Je staat op het punt een retour te bevestigen. Deze actie kan niet ongedaan worden gemaakt.',
            inboundShippingHint: 'Kies welke methode je wilt gebruiken.',
            locationHint:
                'Kies naar welke locatie je de items wilt retourneren.',
            noteHint: 'Je kunt vrij typen als je iets wilt specificeren.',
            placeholders: {
                noReturnShippingOptions: {
                    hint:
                        'Er zijn geen retourverzendopties aangemaakt voor de locatie. Je kunt er een aanmaken bij <LinkComponent>Locatie & Verzending</LinkComponent>.',
                },
                outboundShippingOptions: {
                    hint:
                        'Er zijn geen uitgaande verzendopties aangemaakt voor de locatie. Je kunt er een aanmaken bij <LinkComponent>Locatie & Verzending</LinkComponent>.',
                },
            },
            receive: {
                inventoryWarning:
                    'Houd er rekening mee dat we de voorraadniveaus automatisch aanpassen op basis van je invoer hierboven.',
            },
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
    productOptions: {
        delete: {
            confirmation:
                'Je staat op het punt de productoptie "{{title}}" te verwijderen. Deze actie kan niet ongedaan worden gemaakt.',
        },
        values: {
            delete: {
                confirmation:
                    'Je staat op het punt de optiewaarde "{{value}}" te verwijderen. Deze actie kan niet ongedaan worden gemaakt.',
            },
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
    productTypes: {
        create: {
            hint:
                'Maak een nieuw producttype aan om je producten te categoriseren.',
        },
        delete: {
            confirmation:
                'Je staat op het punt het producttype "{{value}}" te verwijderen. Deze actie kan niet ongedaan worden gemaakt.',
        },
        subtitle: 'Organiseer je producten in typen.',
    },
    products: {
        create: {
            variants: {
                productVariants: {
                    hint:
                        'Deze rangschikking beïnvloedt de volgorde van varianten in je winkel.',
                    tip:
                        'Varianten die niet zijn aangevinkt, worden niet aangemaakt. Je kunt later altijd varianten aanmaken en bewerken, maar deze lijst past bij de variaties in je productopties.',
                },
                selectValuesHint:
                    'Selecteer welke waarden je wilt gebruiken voor elke optie',
                subHeadingDescription:
                    'Wanneer uitgeschakeld, maken we een standaardvariant voor je aan',
            },
        },
        deleteVariantWarning:
            'Je staat op het punt de variant {{title}} te verwijderen. Deze actie kan niet ongedaan worden gemaakt.',
        deleteWarning:
            'Je staat op het punt het product {{title}} te verwijderen. Deze actie kan niet ongedaan worden gemaakt.',
        export: {
            success: {
                description:
                    'Het exporteren van gegevens kan enkele minuten duren. We laten je weten wanneer we klaar zijn.',
                title: 'We verwerken je export',
            },
        },
        fields: {
            description: {
                hint:
                    'Geef je product een korte en duidelijke beschrijving.<0/>120-160 tekens is de aanbevolen lengte voor zoekmachines.',
            },
            handle: {
                tooltip:
                    'De handle wordt gebruikt om naar het product te verwijzen in je winkel. Als niet opgegeven, wordt de handle gegenereerd op basis van de producttitel.',
            },
            title: {
                hint:
                    'Geef je product een korte en duidelijke titel.<0/>50-60 tekens is de aanbevolen lengte voor zoekmachines.',
            },
            variants: {
                hint:
                    'Varianten die niet zijn aangevinkt, worden niet aangemaakt. Deze rangschikking beïnvloedt hoe de varianten in je winkel worden gerangschikt.',
            },
        },
        import: {
            success: {
                description:
                    'Het importeren van gegevens kan even duren. We laten je weten wanneer we klaar zijn.',
                title: 'We verwerken je import',
            },
            template: {
                description:
                    'Download de onderstaande sjabloon om ervoor te zorgen dat je het juiste formaat volgt.',
                title: 'Weet je niet zeker hoe je je lijst moet opmaken?',
            },
            upload: {
                description:
                    'Via imports kun je producten toevoegen of bijwerken. Om bestaande producten bij te werken, moet je de bestaande handle en ID gebruiken. Je wordt om bevestiging gevraagd voordat we producten importeren.',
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
    regions: {
        deleteRegionWarning:
            'Je staat op het punt de regio {{name}} te verwijderen. Deze actie kan niet ongedaan worden gemaakt.',
        deleteShippingOptionWarning:
            'Je staat op het punt de verzendoptie {{name}} te verwijderen. Deze actie kan niet ongedaan worden gemaakt.',
        list: {
            noRecordsMessage:
                'Maak een regio aan voor de gebieden waarin je verkoopt.',
        },
        removeCountriesWarning_one:
            'Je staat op het punt {{count}} land uit de regio te verwijderen. Deze actie kan niet ongedaan worden gemaakt.',
        removeCountriesWarning_other:
            'Je staat op het punt {{count}} landen uit de regio te verwijderen. Deze actie kan niet ongedaan worden gemaakt.',
        removeCountryWarning:
            'Je staat op het punt het land {{name}} uit de regio te verwijderen. Deze actie kan niet ongedaan worden gemaakt.',
        shippingOption: {
            type: {
                outboundHint:
                    'Gebruik dit als je een verzendoptie aanmaakt voor het verzenden van producten naar de klant.',
                returnHint:
                    'Gebruik dit als je een verzendoptie aanmaakt voor het retourneren van producten door de klant.',
            },
        },
        subtitle:
            'Een regio is een gebied waarin je producten verkoopt. Het kan meerdere landen omvatten en heeft verschillende belastingtarieven, providers en valuta.',
    },
    reservations: {
        deleteWarning:
            'Je staat op het punt een reservering te verwijderen. Deze actie kan niet ongedaan worden gemaakt.',
    },
    resetPassword: {
        expiredTokenTitle: 'Je resettoken is verlopen',
        hint:
            'Voer hieronder je e-mail in en we sturen je instructies om je wachtwoord te resetten.',
        invalidLinkHint: 'Probeer je wachtwoord opnieuw te resetten.',
        invalidLinkTitle: 'Je resetlink is ongeldig',
        invalidTokenTitle: 'Je resettoken is ongeldig',
        successfulRequest:
            'We hebben je een e-mail gestuurd die je kunt gebruiken om je wachtwoord te resetten. Controleer je spamfolder als je deze niet binnen een paar minuten hebt ontvangen.',
        successfulRequestTitle: 'We hebben je een e-mail gestuurd',
    },
    salesChannels: {
        createSalesChannelHint:
            'Maak een nieuw verkoopkanaal aan om je producten op te verkopen.',
        deleteSalesChannelWarning:
            'Je staat op het punt het verkoopkanaal {{name}} te verwijderen. Deze actie kan niet ongedaan worden gemaakt.',
        removeProductsWarning_one:
            'Je staat op het punt {{count}} product uit {{sales_channel}} te verwijderen.',
        removeProductsWarning_other:
            'Je staat op het punt {{count}} producten uit {{sales_channel}} te verwijderen.',
        subtitle:
            'Beheer de online en offline kanalen waarop je producten verkoopt.',
    },
    shippingOptionTypes: {
        create: {
            hint:
                'Maak een nieuw verzendoptietype aan om je verzendopties te categoriseren.',
        },
        delete: {
            confirmation:
                'Je staat op het punt het verzendoptietype "{{label}}" te verwijderen. Deze actie kan niet ongedaan worden gemaakt.',
        },
        subtitle: 'Organiseer je verzendopties in typen.',
    },
    shippingProfile: {
        delete: {
            description:
                'Je staat op het punt het verzendprofiel {{name}} te verwijderen. Deze actie kan niet ongedaan worden gemaakt.',
        },
    },
    stockLocations: {
        delete: {
            confirmation:
                'Je staat op het punt de voorraadlocatie "{{name}}" te verwijderen. Deze actie kan niet ongedaan worden gemaakt.',
        },
        fulfillmentSets: {
            disable: {
                confirmation:
                    'Weet je zeker dat je "{{name}}" wilt uitschakelen? Dit verwijdert alle gekoppelde servicezones en verzendopties, en kan niet ongedaan worden gemaakt.',
            },
        },
        list: {
            description:
                'Beheer de voorraadlocaties en verzendopties van je winkel.',
        },
        serviceZones: {
            delete: {
                confirmation:
                    'Je staat op het punt de servicezone "{{name}}" te verwijderen. Deze actie kan niet ongedaan worden gemaakt.',
            },
        },
        shippingOptions: {
            delete: {
                confirmation:
                    'Je staat op het punt de verzendoptie "{{name}}" te verwijderen. Deze actie kan niet ongedaan worden gemaakt.',
            },
        },
    },
    store: {
        currencyAlreadyAdded: 'De valuta is al toegevoegd aan je winkel.',
        localeAlreadyAdded: 'De taal is al toegevoegd aan je winkel.',
        manageYourStoresDetails: 'Beheer de gegevens van je winkel',
        removeCurrencyWarning_one:
            'Je staat op het punt {{count}} valuta uit je winkel te verwijderen. Zorg ervoor dat je alle prijzen die de valuta gebruiken hebt verwijderd voordat je doorgaat.',
        removeCurrencyWarning_other:
            "Je staat op het punt {{count}} valuta's uit je winkel te verwijderen. Zorg ervoor dat je alle prijzen die de valuta's gebruiken hebt verwijderd voordat je doorgaat.",
        removeLocaleWarning_one:
            'Je staat op het punt {{count}} taal uit je winkel te verwijderen. Elke vertaling die deze taal gebruikt, wordt verwijderd.',
        removeLocaleWarning_other:
            'Je staat op het punt {{count}} talen uit je winkel te verwijderen. Elke vertaling die deze talen gebruikt, wordt verwijderd.',
    },
    taxRegions: {
        delete: {
            confirmation:
                'Je staat op het punt een belastingregio te verwijderen. Deze actie kan niet ongedaan worden gemaakt.',
        },
        fields: {
            sublevels: {
                alert: {
                    description:
                        "Subniveau regio's zijn standaard uitgeschakeld voor deze regio. Je kunt ze inschakelen om subniveau regio's zoals provincies, staten of territoria aan te maken.",
                },
            },
        },
        list: {
            hint:
                'Beheer de btw die je klanten in rekening brengt, per land en regio.',
        },
        taxRates: {
            delete: {
                confirmation:
                    'Je staat op het punt het belastingtarief "{{name}}" te verwijderen. Deze actie kan niet ongedaan worden gemaakt.',
            },
        },
    },
    taxes: {
        domainDescription: 'Beheer je belastingregio',
        taxRate: {
            deleteRateDescription:
                'Je staat op het punt het belastingtarief {{name}} te verwijderen. Deze actie kan niet ongedaan worden gemaakt.',
            deleteTaxRateWarning:
                'Je staat op het punt het belastingtarief {{name}} te verwijderen. Deze actie kan niet ongedaan worden gemaakt.',
        },
    },
    users: {
        deleteInviteWarning:
            'Je staat op het punt de uitnodiging voor {{email}} te verwijderen. Deze actie kan niet ongedaan worden gemaakt.',
        deleteUserWarning:
            'Je staat op het punt de gebruiker {{name}} te verwijderen. Deze actie kan niet ongedaan worden gemaakt.',
        inviteRolesTooltip:
            'Als er geen rol is geselecteerd, wordt de gebruiker uitgenodigd zonder enige machtigingen. Je kunt later rollen toewijzen.',
        inviteUserHint: 'Nodig een nieuwe gebruiker uit voor je winkel.',
    },
    workflowExecutions: {
        cancel: {
            description:
                'De stappen die al zijn voltooid, worden teruggedraaid, voor zover ze dat ondersteunen. Daarna kun je de uitvoering niet hervatten.',
        },
        completeStep: {
            description:
                'De uitvoering gaat verder met de stappen die na deze stap komen. Je kunt dit niet ongedaan maken.',
        },
        notice: {
            waitingBody:
                'Deze stap wordt voltooid zodra je applicatie of een gebruiker reageert.',
        },
        subtitle: 'Bekijk welke workflows zijn uitgevoerd.',
    },
};
