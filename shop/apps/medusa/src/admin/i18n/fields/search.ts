export const search = {
    blocks: { algolia: 'Algolia' },
    fields: {
        appId: { label: 'Application ID' },
        enabled: { label: 'Algolia inschakelen' },
        searchKey: {
            fault: 'Deze sleutel werkt niet of mag ook schrijven. Gebruik een sleutel die alleen mag zoeken.',
            hint: 'Deze sleutel is zichtbaar op de site.',
            label: 'Zoeksleutel',
        },
        writeKey: {
            fault: 'Deze sleutel mist rechten: addObject, deleteObject, deleteIndex en editSettings.',
            label: 'Schrijfsleutel',
        },
    },
    notices: {
        ownSearch:
            'Zonder Algolia zoekt de winkel zelf, dus zoeken blijft altijd werken.',
        rebuild:
            'Met een andere application of sleutel wordt de zoeklijst één keer helemaal opnieuw gemaakt.',
    },
};
