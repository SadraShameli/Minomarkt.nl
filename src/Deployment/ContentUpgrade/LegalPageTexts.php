<?php

declare(strict_types=1);

namespace App\Deployment\ContentUpgrade;

use App\Addresses\SitePage;

final class LegalPageTexts
{
    private const string TODAY = 'voor het laatst bijgewerkt op 25 december 2026';

    private const string CONSENT = '<a href="https://cookiedatabase.org/legal-bases/#consent">Na het verlenen van toestemming.</a>';

    /**
     * @return list<PostTexts>
     */
    public static function all(): array
    {
        return [
            new PostTexts(PageSettingsStep::pageId(SitePage::CookiePolicy), ...self::cookiePolicy()),
            new PostTexts(PageSettingsStep::pageId(SitePage::PrivacyPolicy), ...self::privacyPolicy()),
        ];
    }

    /**
     * @return list<TextChange>
     */
    public static function cookiePolicy(): array
    {
        return [
            TextChange::content('voor het laatst bijgewerkt op 23 december 2026', self::TODAY),
            TextChange::content('op uw harde schrijf van uw computer of ander apparaat', 'op de harde schijf van uw computer of ander apparaat'),
            TextChange::content('totdat u heeft betaald', 'totdat u hebt betaald'),
            TextChange::content('5.2 Statistieken cookies', '5.2 Statistische cookies'),
            TextChange::content('5.3 Marketing/Tracking cookies', '5.3 Marketing- en trackingcookies'),
            TextChange::content('<p>Marketing/Tracking cookies zijn cookies', '<p>Marketing- en trackingcookies zijn cookies'),
            TextChange::content('(welke regelmatig kunnen wijzigen)', '(die regelmatig kan wijzigen)'),
            TextChange::content('die u heeft geselecteerd in de pop-up en welke zijn omschreven in het Cookiebeleid', 'die u hebt geselecteerd in de pop-up en die zijn omschreven in het Cookiebeleid'),
            TextChange::content('7.1 Beheer uw cookie toestemming', '7.1 Beheer uw cookietoestemming'),
            TextChange::content('8. Cookies in- / uitschakelen en verwijderen', '8. Cookies uitschakelen en verwijderen'),
            ...self::rights(),
            TextChange::content('Zie hiervoor de contactinformatie onder aan dit Cookiebeleid. Heeft u een klacht', 'Zie hiervoor de contactinformatie onderaan dit Cookiebeleid. Hebt u een klacht'),
            TextChange::content('maar u heeft ook het recht', 'maar u hebt ook het recht'),
        ];
    }

    /**
     * @return list<TextChange>
     */
    public static function privacyPolicy(): array
    {
        return [
            TextChange::content('voor het laatst bijgewerkt op 23 december 2026', self::TODAY),
            TextChange::content('voor het laatst bijgewerkt op 24 december 2026', self::TODAY),
            TextChange::content('Als u vragen heeft', 'Als u vragen hebt'),
            TextChange::content('onze bedrijfsvoering, waaronder de volgende: (klik om uit te breiden)', 'onze bedrijfsvoering, waaronder contact, nieuwsbrieven en bestellingen.'),
            TextChange::content('<summary>1.1 Contact - door middel van telefoon', '<summary>1.1 Contact: via telefoon'),
            TextChange::content(self::CONSENT, 'Na het verlenen van toestemming.', '<summary>1.2 Nieuwsbrieven'),
            TextChange::content('<summary>1.3 Leveringen</summary>', '<summary>1.3 Bestellingen</summary>'),
            TextChange::content(self::CONSENT, 'Wij hebben deze gegevens nodig om uw bestelling uit te voeren.', '<summary>1.3 Bestellingen'),
            TextChange::content('sites van derden waar naar wordt verwezen via links op deze sites', 'sites van derden waarnaar wordt verwezen via links op deze site'),
            TextChange::content('voor u gebruik maakt van deze sites', 'voor u gebruikmaakt van deze sites'),
            ...self::rights(),
            TextChange::content('inzage in de gegevens die we van u verwerken</li>', 'inzage in de gegevens die we van u verwerken.</li>'),
            TextChange::content('uw persoonsgegevens, heeft u het recht om een klacht', 'uw persoonsgegevens, hebt u het recht om een klacht'),
        ];
    }

    /**
     * @return list<TextChange>
     */
    private static function rights(): array
    {
        return [
            TextChange::content('U heeft de volgende rechten', 'U hebt de volgende rechten'),
            TextChange::content('uw gegevens te verwerken, heeft u het recht om die toestemming', 'uw gegevens te verwerken, hebt u het recht om die toestemming'),
        ];
    }
}
