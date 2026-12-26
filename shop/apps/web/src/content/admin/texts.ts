export const ADMIN_TEXTS = {
    authentication: {
        loggedIn:
            'Je bent al ingelogd. Wil je met een ander account inloggen, <0>log dan eerst uit</0>.',
        loggedOutInactivity: 'Je bent uitgelogd omdat je een tijd niets deed.',
        loggedOutSuccessfully: 'Je bent uitgelogd.',
        youAreInactive:
            'Je hebt een tijd niets gedaan en wordt zo automatisch uitgelogd. Wil je ingelogd blijven?',
    },
    dashboard: {
        discardMessage:
            'Je indeling van het overzicht is nog niet opgeslagen. Weet je zeker dat je de wijzigingen wilt weggooien?',
        noItems:
            'Er staat nog niets op je overzicht. Voeg iets toe via het menu "Overzicht" in de bovenste balk.',
    },
    error: {
        deletingTitle:
            'Het verwijderen van {{title}} is niet gelukt. Controleer je verbinding en probeer het opnieuw.',
        documentNotFound:
            'Het document met nummer {{id}} is niet gevonden. Misschien is het verwijderd, of mag je het niet zien.',
        notAllowedToAccessPage: 'Je hebt geen toegang tot deze pagina.',
        notAllowedToPerformAction: 'Je mag dit niet doen.',
        restoringTitle:
            'Het herstellen van {{title}} is niet gelukt. Controleer je verbinding en probeer het opnieuw.',
        unauthorized: 'Je moet ingelogd zijn om dit te doen.',
    },
    folder: {
        moveItemsToFolderConfirmation:
            'Je verplaatst <1>{{count}} {{label}}</1> naar <2>{{toFolder}}</2>. Weet je het zeker?',
        moveItemsToRootConfirmation:
            'Je verplaatst <1>{{count}} {{label}}</1> naar de hoofdmap. Weet je het zeker?',
        moveItemToFolderConfirmation:
            'Je verplaatst <1>{{title}}</1> naar <2>{{toFolder}}</2>. Weet je het zeker?',
        moveItemToRootConfirmation:
            'Je verplaatst <1>{{title}}</1> naar de hoofdmap. Weet je het zeker?',
    },
    general: {
        aboutToDelete:
            'Je verwijdert {{label}} <1>{{title}}</1>. Weet je het zeker?',
        aboutToPermanentlyDelete:
            'Je verwijdert {{label}} <1>{{title}}</1> voorgoed. Weet je het zeker?',
        aboutToPermanentlyDeleteTrash:
            'Je verwijdert <0>{{count}}</0> <1>{{label}}</1> voorgoed uit de prullenbak. Weet je het zeker?',
        aboutToRestore:
            'Je herstelt {{label}} <1>{{title}}</1>. Weet je het zeker?',
        aboutToRestoreAsDraft:
            'Je herstelt {{label}} <1>{{title}}</1> als concept. Weet je het zeker?',
        aboutToRestoreAsDraftCount:
            'Je herstelt {{count}} {{label}} als concept',
        aboutToRestoreCount: 'Je herstelt {{count}} {{label}}',
        aboutToTrash:
            'Je verplaatst {{label}} <1>{{title}}</1> naar de prullenbak. Weet je het zeker?',
        aboutToTrashCount:
            'Je verplaatst {{count}} {{label}} naar de prullenbak',
        changesNotSaved:
            'Je wijzigingen zijn niet opgeslagen. Ga je nu weg, dan ben je ze kwijt.',
        copyWarning:
            'Je overschrijft {{to}} met {{from}} voor {{label}} {{title}}. Weet je het zeker?',
        dashboard: 'Overzicht',
        documentOutOfDate:
            'Iemand anders heeft dit net aangepast. Wat je ziet is verouderd.',
        globals: 'Vaste onderdelen',
        moveConfirm:
            'Je verplaatst {{count}} {{label}} naar <1>{{destination}}</1>. Weet je het zeker?',
        noResultsDescription:
            'Er is nog niets, of niets past bij de filters die je hierboven hebt gekozen.',
        sorryNotFound: 'Sorry, dit is niet gevonden.',
        unsavedChanges:
            'Je hebt wijzigingen die niet zijn opgeslagen. Sla ze op of gooi ze weg voordat je verdergaat.',
        unsavedChangesDuplicate:
            'Je hebt wijzigingen die niet zijn opgeslagen. Wil je toch een kopie maken?',
    },
    'plugin-seo': { bestPractices: 'de uitleg van Google (in het Engels)' },
    upload: { bulkUpload: 'Meer bestanden tegelijk uploaden' },
    version: {
        aboutToRestore:
            'Je zet {{label}} terug naar hoe het was op {{versionDate}}. Weet je het zeker?',
        aboutToRestoreGlobal:
            'Je zet {{label}} terug naar hoe het was op {{versionDate}}. Weet je het zeker?',
        aboutToRevertToPublished:
            'Je zet dit terug naar wat nu live staat. Weet je het zeker?',
        aboutToUnpublish: 'Je haalt dit offline. Weet je het zeker?',
        aboutToUnpublishIn:
            'Je haalt dit offline in {{locale}}. Weet je het zeker?',
        aboutToUnpublishSelection:
            'Je haalt alle gekozen {{label}} offline. Weet je het zeker?',
        upcomingEvents: 'Al gepland',
    },
} as const;
