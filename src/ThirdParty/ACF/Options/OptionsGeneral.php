<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Options;

use App\Addresses\SitePage;
use App\Core\Content\PostType;
use App\Product\DepositMode;
use App\ThirdParty\ACF\Base\BaseOptions;
use App\ThirdParty\ACF\Reusable\ReusableFields;

final class OptionsGeneral extends BaseOptions
{
    public static string $pageTitle = 'General Settings';

    public static string $menuTitle = 'General';

    public static string $menuSlug = 'general';

    protected bool $isMain = true;

    protected function getParentSlug(): string|null
    {
        return null;
    }

    protected function addFields(): void
    {
        $this->fields
            ->addTab('branding', [
                'label' => 'Branding',
                'placement' => 'left',
            ])
            ->addFields(ReusableFields::image('site_logo', 'Site logo'))
            ->addText('error_title', [
                'label' => '404 Error Title',
                'required' => true,
            ])
            ->addTextarea('error_description', [
                'label' => '404 Error Description',
                'required' => true,
            ])

            ->addTab('contact', [
                'label' => 'Company Info',
                'placement' => 'left',
            ])
            ->addGroup('contact', [
                'label' => 'Contact',
            ])
            ->addText('phone', [
                'label' => 'Phone',
            ])
            ->addText('email', [
                'label' => 'Email',
            ])
            ->addText('kvk', [
                'label' => 'KvK',
            ])
            ->addText('vat', [
                'label' => 'VAT',
            ])
            ->endGroup()

            ->addGroup('address', [
                'label' => 'Address',
            ])
            ->addText('address', [
                'label' => 'Address',
            ])
            ->addText('postcode', [
                'label' => 'Postcode',
            ])
            ->addText('city', [
                'label' => 'City',
            ])
            ->addText('locality', [
                'label' => 'Locality',
                'instructions' => 'Shopping centre or neighbourhood shown in local SEO copy, e.g. "winkelcentrum De Mare".',
            ])
            ->addText('latitude', [
                'label' => 'Latitude',
            ])
            ->addText('longitude', [
                'label' => 'Longitude',
            ])
            ->endGroup()

            ->addGroup('socials', [
                'label' => 'Socials',
            ])
            ->addRepeater('socials', [
                'label' => 'Socials',
                'layout' => 'table',
                'button_label' => 'Add Row',
            ])
            ->addLink('social', [
                'label' => 'Social URL',
            ])
            ->addFields(ReusableFields::icon('icon', 'Icon'))
            ->endRepeater()
            ->endGroup()

            ->addRepeater('opening_times', [
                'label' => 'Opening Times',
                'layout' => 'block',
                'button_label' => 'Add Opening Time',
            ])
            ->addText('name', [
                'label' => 'Name',
                'required' => true,
            ])
            ->addTrueFalse('is_pickup_hours', [
                'label' => 'Afhaaltijden webshop',
                'instructions' => 'Bepaalt de afhaalmomenten en de openingstijden voor Google. Zet dit bij precies één groep aan.',
                'ui' => true,
            ])
            ->addRepeater('days', [
                'label' => 'Days',
                'layout' => 'table',
                'button_label' => 'Add Day',
            ])
            ->addSelect('day', [
                'label' => 'Day',
                'choices' => [
                    'maandag' => 'Monday',
                    'dinsdag' => 'Tuesday',
                    'woensdag' => 'Wednesday',
                    'donderdag' => 'Thursday',
                    'vrijdag' => 'Friday',
                    'zaterdag' => 'Saturday',
                    'zondag' => 'Sunday',
                ],
                'required' => true,
            ])
            ->addTimePicker('open', [
                'label' => 'Opening Time',
                'required' => true,
                'display_format' => 'H:i',
                'return_format' => 'H:i',
            ])
            ->addTimePicker('close', [
                'label' => 'Closing Time',
                'required' => true,
                'display_format' => 'H:i',
                'return_format' => 'H:i',
            ])
            ->addTrueFalse('closed', [
                'label' => 'Closed',
                'ui' => true,
            ])
            ->endRepeater()
            ->endRepeater();

        $this->fields
            ->addTab('restaurant', [
                'label' => 'Restaurant',
                'placement' => 'left',
            ])
            ->addGroup('restaurant', [
                'label' => 'Restaurant',
            ])
            ->addFields(ReusableFields::image('photo', 'Foto van de zaak', [
                'instructions' => 'Foto van de winkel of de grill voor Google (schema.org image). Zonder foto wordt het logo gebruikt.',
            ]))
            ->addRepeater('alternate_names', [
                'label' => 'Andere namen',
                'instructions' => 'Andere namen waaronder het restaurant bekend is, voor schema.org (alternateName).',
                'layout' => 'table',
                'button_label' => 'Voeg naam toe',
            ])
            ->addText('name', [
                'label' => 'Naam',
                'required' => 1,
            ])
            ->endRepeater()
            ->addRepeater('serves_cuisine', [
                'label' => 'Keukens',
                'instructions' => 'Keukentypes voor schema.org (servesCuisine), bijv. Turks, Pizza, Döner.',
                'layout' => 'table',
                'button_label' => 'Voeg keuken toe',
            ])
            ->addText('cuisine', [
                'label' => 'Keuken',
                'required' => 1,
            ])
            ->endRepeater()
            ->addSelect('price_range', [
                'label' => 'Prijsklasse',
                'instructions' => 'Relatieve prijsklasse voor schema.org (priceRange). Leeg laten om weg te laten.',
                'choices' => [
                    '' => 'Geen',
                    '€' => '€ (goedkoop)',
                    '€€' => '€€ (gemiddeld)',
                    '€€€' => '€€€ (duur)',
                    '€€€€' => '€€€€ (zeer duur)',
                ],
                'default_value' => '',
                'allow_null' => 0,
                'return_format' => 'value',
            ])
            ->addCheckbox('payment_accepted', [
                'label' => 'Geaccepteerde betaalmethoden',
                'instructions' => 'Betaalmethoden voor schema.org (paymentAccepted).',
                'choices' => [
                    'Cash' => 'Contant',
                    'iDEAL' => 'iDEAL',
                    'Bancontact' => 'Bancontact',
                    'Apple Pay' => 'Apple Pay',
                    'PayPal' => 'PayPal',
                    'Credit Card' => 'Creditcard',
                    'Debit Card' => 'Pinpas',
                ],
                'layout' => 'vertical',
                'return_format' => 'value',
            ])
            ->addText('area_served', [
                'label' => 'Bediend gebied',
                'instructions' => 'Plaats of regio die wordt bediend voor schema.org (areaServed), bijv. Alkmaar.',
            ])
            ->addTrueFalse('accepts_reservations', [
                'label' => 'Accepteert reserveringen',
                'instructions' => 'schema.org acceptsReservations.',
                'ui' => 1,
                'default_value' => 0,
            ])
            ->addUrl('delivery_url', [
                'label' => 'Thuisbezorgd-link',
                'instructions' => 'Link naar jullie menu op Thuisbezorgd. Wordt getoond in het mobiele menu, bij de bestelknoppen en in de praktische informatie. Laat leeg om nergens naar bezorging te verwijzen.',
                'placeholder' => 'https://www.thuisbezorgd.nl/menu/...',
            ])
            ->endGroup();

        $this->fields
            ->addTab('api', [
                'label' => 'API',
                'placement' => 'left',
            ])
            ->addGroup('api', [
                'label' => 'API',
            ])
            ->addText('google_maps_api_key', [
                'label' => 'Google Maps API Key',
            ])
            ->addText('google_maps_place_id', [
                'label' => 'Google Maps Place ID',
            ])
            ->addText('google_maps_place_name', [
                'label' => 'Google Maps Place Name',
            ])
            ->addText('postcode_api_key', [
                'label' => 'Postcode.eu API Key',
                'instructions' => 'Basic auth key voor adres-autofill (postcode.eu)',
            ])
            ->addText('postcode_api_secret', [
                'label' => 'Postcode.eu API Secret',
            ])
            ->addText('bird_api_key', [
                'label' => 'Bird API Key',
                'instructions' => 'SMS naar klanten via Bird (bk_eu1_…). Zolang dit leeg is, gaan er geen sms\'jes uit.',
            ])
            ->addText('bird_sender', [
                'label' => 'Bird afzender',
                'default_value' => 'MinoMarkt',
                'instructions' => '3 tot 11 tekens (letters, cijfers, spaties, - _ .) met minstens één letter, of een nummer uit je Bird-workspace',
            ])
            ->addTrueFalse('sms_enabled', [
                'label' => 'SMS naar klanten',
                'instructions' => 'Sms bij "Bestelling klaar" en bij vertraging via de knop in de personeelschat',
                'ui' => 1,
                'default_value' => 1,
            ])
            ->endGroup()

            ->addTab('shop', [
                'label' => 'Shop',
                'placement' => 'left',
            ])
            ->addGroup('shopping', [
                'label' => 'Shopping',
            ])
            ->addTrueFalse('is_shopping_enabled', [
                'label' => 'Enable Shopping',
                'instructions' => 'Enable or disable shopping functionality',
                'default_value' => 1,
                'ui' => 1,
            ])
            ->addTrueFalse('show_pickup_note', [
                'label' => 'Toon "Geen servicekosten bij afhalen"',
                'instructions' => 'Toont deze regel in het overzicht van het winkelmandje. Zet hem alleen aan zolang er geen betaaltoeslag of servicekosten zijn.',
                'default_value' => 0,
                'ui' => 1,
            ])
            ->addSelect('deposit_mode', [
                'label' => 'Statiegeld tonen',
                'instructions' => sprintf(
                    '"%s": klanten zien en betalen precies wat ze nu doen. "%s": drankprijzen tonen "incl. statiegeld" en het totaal blijft gelijk; kies dit pas als de drankprijzen het statiegeld al bevatten. "%s" komt pas beschikbaar als de accountant de btw op statiegeld heeft bevestigd.',
                    DepositMode::Off->label(),
                    DepositMode::IncludedInPrice->label(),
                    DepositMode::Separate->label(),
                ),
                'choices' => DepositMode::selectableLabels(),
                'default_value' => DepositMode::Off->value,
                'allow_null' => 0,
                'return_format' => 'value',
            ])
            ->endGroup()

            ->addTab('pages', [
                'label' => 'Pages',
                'placement' => 'left',
            ])
            ->addPostObject('product_overview_page', [
                'label' => 'Product Overview Page',
                'allow_null' => 1,
                'multiple' => 0,
                'post_type' => [PostType::Page->value],
                'return_format' => 'object',
            ])
            ->addPostObject(SitePage::Menu->value, [
                'label' => 'Menupagina',
                'instructions' => 'De knoppen en links naar het menu gaan naar deze pagina. Leeg: de pagina met het adres /menu/.',
                'allow_null' => 1,
                'multiple' => 0,
                'post_type' => [PostType::Page->value],
                'return_format' => 'id',
            ])
            ->addPostObject(SitePage::Store->value, [
                'label' => 'Winkelpagina',
                'instructions' => 'Deze pagina krijgt het ontwerp van Winkel. Je mag de pagina een ander adres geven. Leeg: de pagina met het adres /winkel/.',
                'allow_null' => 1,
                'multiple' => 0,
                'post_type' => [PostType::Page->value],
                'return_format' => 'id',
            ])
            ->addPostObject(SitePage::About->value, [
                'label' => 'Pagina Over ons',
                'instructions' => 'Deze pagina krijgt het ontwerp van Over ons. Je mag de pagina een ander adres geven. Leeg: de pagina met het adres /over-ons/.',
                'allow_null' => 1,
                'multiple' => 0,
                'post_type' => [PostType::Page->value],
                'return_format' => 'id',
            ])
            ->addPostObject(SitePage::Contact->value, [
                'label' => 'Contactpagina',
                'instructions' => 'Deze pagina krijgt het ontwerp van Contact. De knoppen Contact in de menubalk, bij het afrekenen en op meldingen gaan hierheen. Leeg: de pagina met het adres /contact/.',
                'allow_null' => 1,
                'multiple' => 0,
                'post_type' => [PostType::Page->value],
                'return_format' => 'id',
            ])
            ->addPostObject(SitePage::Catering->value, [
                'label' => 'Cateringpagina',
                'instructions' => 'Deze pagina krijgt het ontwerp van Catering, met het aanvraagformulier. Leeg: de pagina met het adres /catering/.',
                'allow_null' => 1,
                'multiple' => 0,
                'post_type' => [PostType::Page->value],
                'return_format' => 'id',
            ])
            ->addPostObject(SitePage::KnowledgeBase->value, [
                'label' => 'Kennisbank pagina',
                'instructions' => 'Pagina met het Knowledge Base-blok. Artikelen tonen deze pagina in hun kruimelpad. Leeg: de pagina met het adres /kennisbank/.',
                'allow_null' => 1,
                'multiple' => 0,
                'post_type' => [PostType::Page->value],
                'return_format' => 'id',
            ])
            ->addPostObject(SitePage::CookiePolicy->value, [
                'label' => 'Cookiebeleid',
                'instructions' => 'Deze pagina krijgt het ontwerp met de inhoudslijst, en de cookiemelding linkt ernaar. Het privacybeleid kies je bij Instellingen > Privacy. Leeg: de pagina met het adres /cookiebeleid/.',
                'allow_null' => 1,
                'multiple' => 0,
                'post_type' => [PostType::Page->value],
                'return_format' => 'id',
            ])
        ;
    }
}
