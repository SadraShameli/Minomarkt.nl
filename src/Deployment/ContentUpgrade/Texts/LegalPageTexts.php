<?php

declare(strict_types=1);

namespace App\Deployment\ContentUpgrade\Texts;

use App\Addresses\SitePage;
use App\Deployment\ContentUpgrade\PageSettingsStep;

final class LegalPageTexts
{
    private const string TODAY = 'voor het laatst bijgewerkt op 25 december 2026';

    private const string CONSENT = '<a href="https://cookiedatabase.org/legal-bases/#consent">Na het verlenen van toestemming.</a>';

    private const string PARTNERS = '<p>Bij sommige diensten op onze site gaan gegevens naar een ander bedrijf: Google (Inloggen met Google, Google Analytics, Google Maps en Google klantbeoordelingen), Microsoft (Clarity), Algolia of WPMU DEV. In ons <a href="/cookiebeleid/">Cookiebeleid</a> staat wat elke dienst doet en of die pas start na uw toestemming.</p>';

    /**
     * @return list<TextChange>
     */
    public static function changes(): array
    {
        return [
            ...self::cookiePolicy(self::page(SitePage::CookiePolicy)),
            ...self::privacyPolicy(self::page(SitePage::PrivacyPolicy)),
        ];
    }

    /**
     * @return list<TextChange>
     */
    private static function cookiePolicy(PostChanges $page): array
    {
        return [
            $page->content('voor het laatst bijgewerkt op 23 december 2026', self::TODAY),
            $page->content('op uw harde schrijf van uw computer of ander apparaat', 'op de harde schijf van uw computer of ander apparaat'),
            $page->content('totdat u heeft betaald', 'totdat u hebt betaald'),
            $page->content('blijven bijvoorbeeld de producten in uw winkelmandje totdat u hebt betaald.', 'bewaren we bijvoorbeeld uw winkelmandje: 2 dagen, of met een account tot u bestelt of het leegmaakt.'),
            $page->content('5.2 Statistieken cookies', '5.2 Statistische cookies'),
            $page->content('wordt daarvoor geen toestemming gevraagd. U kunt dit altijd weigeren.', 'wordt daarvoor geen toestemming gevraagd. Ook WooCommerce herkomst loopt vanaf uw eerste bezoek. U kunt beide altijd weigeren.'),
            $page->content('5.3 Marketing/Tracking cookies', '5.3 Marketing- en trackingcookies'),
            $page->content('<p>Marketing/Tracking cookies zijn cookies', '<p>Marketing- en trackingcookies zijn cookies'),
            $page->content('(welke regelmatig kunnen wijzigen)', '(die regelmatig kan wijzigen)'),
            $page->content('die u heeft geselecteerd in de pop-up en welke zijn omschreven in het Cookiebeleid', 'die u hebt geselecteerd in de pop-up en die zijn omschreven in het Cookiebeleid'),
            $page->content('7.1 Beheer uw cookie toestemming', '7.1 Beheer uw cookietoestemming'),
            $page->content('8. Cookies in- / uitschakelen en verwijderen', '8. Cookies uitschakelen en verwijderen'),
            $page->content('functionele cookies en Google Analytics staan aan, marketing staat uit.', 'functionele cookies, Google Analytics en WooCommerce herkomst staan aan, andere statistieken en marketing staan uit.'),
            ...self::rights($page),
            $page->content('Zie hiervoor de contactinformatie onder aan dit Cookiebeleid. Heeft u een klacht', 'Zie hiervoor de contactinformatie onderaan dit Cookiebeleid. Hebt u een klacht'),
            $page->content('maar u heeft ook het recht', 'maar u hebt ook het recht'),
        ];
    }

    /**
     * @return list<TextChange>
     */
    private static function privacyPolicy(PostChanges $page): array
    {
        return [
            $page->content('voor het laatst bijgewerkt op 23 december 2026', self::TODAY),
            $page->content('voor het laatst bijgewerkt op 24 december 2026', self::TODAY),
            $page->content('wij streven ernaar onze verzameling van', 'wij ernaar streven onze verzameling van'),
            $page->content('Als u vragen heeft', 'Als u vragen hebt'),
            $page->content('onze bedrijfsvoering, waaronder de volgende: (klik om uit te breiden)', 'onze bedrijfsvoering, waaronder contact, nieuwsbrieven en bestellingen.'),
            $page->content('<summary>1.1 Contact - door middel van telefoon', '<summary>1.1 Contact: via telefoon'),
            $page->inSection('<summary>1.2 Nieuwsbrieven', self::CONSENT, 'Na het verlenen van toestemming.'),
            $page->content('<summary>1.3 Leveringen</summary>', '<summary>1.3 Bestellingen</summary>'),
            $page->inSection('<summary>1.3 Bestellingen', self::CONSENT, 'Wij hebben deze gegevens nodig om uw bestelling uit te voeren.'),
            $page->content('<p>We hebben met Google een Verwerkersovereenkomst gesloten.</p>', self::PARTNERS . "\n<!-- /wp:paragraph -->\n\n<!-- wp:paragraph -->\n" . '<p>Voor Google Analytics hebben we met Google een Verwerkersovereenkomst gesloten.</p>'),
            $page->content('Google mag de gegevens niet gebruiken', 'Google mag de gegevens van Google Analytics niet gebruiken'),
            $page->content('<p>De opname van volledige IP-adressen wordt door ons geblokkeerd.</p>', '<p>Bij Google Analytics wordt de opname van volledige IP-adressen door ons geblokkeerd. Laat u de kaart van Google Maps zien, dan krijgt Google wel uw IP-adres.</p>'),
            $page->content('sites van derden waar naar wordt verwezen via links op deze sites', 'sites van derden waarnaar wordt verwezen via links op deze site'),
            $page->content('voor u gebruik maakt van deze sites', 'voor u gebruikmaakt van deze sites'),
            ...self::rights($page),
            $page->content('inzage in de gegevens die we van u verwerken</li>', 'inzage in de gegevens die we van u verwerken.</li>'),
            $page->content('uw persoonsgegevens, heeft u het recht om een klacht', 'uw persoonsgegevens, hebt u het recht om een klacht'),
        ];
    }

    /**
     * @return list<TextChange>
     */
    private static function rights(PostChanges $page): array
    {
        return [
            $page->content('U heeft de volgende rechten', 'U hebt de volgende rechten'),
            $page->content('uw gegevens te verwerken, heeft u het recht om die toestemming', 'uw gegevens te verwerken, hebt u het recht om die toestemming'),
            $page->content('en deze in zijn geheel over te dragen', 'en deze in hun geheel over te dragen'),
        ];
    }

    private static function page(SitePage $page): PostChanges
    {
        return new PostChanges(KnownPost::ofId(PageSettingsStep::pageId($page)));
    }
}
