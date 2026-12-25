<?php

declare(strict_types=1);

namespace App\Consent;

use App\ThirdParty\Account\AccountLink;
use App\ThirdParty\Algolia\AlgoliaClickAttribution;
use App\ThirdParty\Analytics\AnalyticsFlash;
use App\ThirdParty\Woo\CartCount;

enum ConsentService
{
    case Shop;
    case WordPress;
    case LiteSpeed;
    case GoogleSignIn;
    case Mollie;
    case GoogleAnalytics;
    case OrderOrigin;
    case Clarity;
    case Algolia;
    case WpmuDev;
    case GoogleMaps;
    case GoogleReviews;

    /**
     * @return list<string>
     */
    public static function cookieNames(ConsentKind $kind): array
    {
        $services = array_filter(self::cases(), static fn (self $service): bool => $service->kind() === $kind);

        return array_merge(...array_values(array_map(
            static fn (self $service): array => array_column($service->cookies(), 'name'),
            $services,
        )));
    }

    /**
     * @return list<string>
     */
    public static function measuringAfterYes(): array
    {
        $services = array_filter(
            self::cases(),
            static fn (self $service): bool => $service->kind() === ConsentKind::Statistics && !$service->runsUntilRefused(),
        );

        return array_values(array_map(static fn (self $service): string => $service->title(), $services));
    }

    public function title(): string
    {
        return match ($this) {
            self::Shop => 'Mino Grill & Toast',
            self::WordPress => 'WordPress',
            self::LiteSpeed => 'LiteSpeed',
            self::GoogleSignIn => __('Inloggen met Google', 'minomarkt'),
            self::Mollie => 'Mollie',
            self::GoogleAnalytics => 'Google Analytics',
            self::OrderOrigin => __('WooCommerce herkomst', 'minomarkt'),
            self::Clarity => 'Clarity',
            self::Algolia => 'Algolia',
            self::WpmuDev => 'WPMU DEV',
            self::GoogleMaps => 'Google Maps',
            self::GoogleReviews => __('Google klantbeoordelingen', 'minomarkt'),
        };
    }

    public function kind(): ConsentKind
    {
        return match ($this) {
            self::Shop, self::WordPress, self::LiteSpeed, self::GoogleSignIn, self::Mollie => ConsentKind::Functional,
            self::GoogleAnalytics, self::OrderOrigin, self::Clarity, self::Algolia, self::WpmuDev => ConsentKind::Statistics,
            self::GoogleMaps, self::GoogleReviews => ConsentKind::Marketing,
        };
    }

    public function runsUntilRefused(): bool
    {
        return match ($this) {
            self::GoogleAnalytics, self::OrderOrigin => true,
            default => $this->kind()->isAlwaysOn(),
        };
    }

    public function usage(): string
    {
        return match ($this) {
            self::Shop => __('Winkelmandje, bestellen en uw keuze voor cookies.', 'minomarkt'),
            self::WordPress => __('Inloggen in uw account.', 'minomarkt'),
            self::LiteSpeed => __('Laat pagina’s snel laden zonder gegevens van een ander te tonen.', 'minomarkt'),
            self::GoogleSignIn => __('Knop om met uw Google-account in te loggen, op de pagina’s Account en Afrekenen.', 'minomarkt'),
            self::Mollie => __('Betalen met iDEAL of kaart. Laadt zodra u de pagina Afrekenen opent; Mollie krijgt dan uw IP-adres.', 'minomarkt'),
            self::GoogleAnalytics => __('Telt bezoekers en bestellingen. Loopt tot u weigert.', 'minomarkt'),
            self::OrderOrigin => __('Bewaart bij een bestelling via welke site u kwam. Loopt tot u weigert.', 'minomarkt'),
            self::Clarity => __('Laat zien hoe bezoekers een pagina gebruiken. Start pas na uw toestemming.', 'minomarkt'),
            self::Algolia => __('Meet welke zoekresultaten worden gekozen. Start pas na uw toestemming.', 'minomarkt'),
            self::WpmuDev => __('Telt bezoeken aan pagina’s. Start pas na uw toestemming.', 'minomarkt'),
            self::GoogleMaps => __('Toont de kaart met onze winkel. Laadt pas na uw toestemming, of als u op Kaart tonen klikt. Google krijgt dan uw IP-adres.', 'minomarkt'),
            self::GoogleReviews => __('Vraagt na een bestelling of Google u om een beoordeling mag mailen. Start pas na uw toestemming.', 'minomarkt'),
        };
    }

    public function sharing(): string
    {
        return match ($this) {
            self::Shop, self::WordPress, self::LiteSpeed, self::OrderOrigin => __('Deze gegevens worden niet gedeeld met derden.', 'minomarkt'),
            self::GoogleSignIn, self::GoogleAnalytics, self::GoogleMaps, self::GoogleReviews => $this->sharedWith('Google'),
            self::Mollie => $this->sharedWith('Mollie'),
            self::Clarity => $this->sharedWith('Microsoft'),
            self::Algolia => $this->sharedWith('Algolia'),
            self::WpmuDev => $this->sharedWith('WPMU DEV'),
        };
    }

    /**
     * @return list<ConsentCookie>
     */
    public function cookies(): array
    {
        $session = __('tot u de browser sluit', 'minomarkt');
        $tab = __('tot u het tabblad sluit', 'minomarkt');

        return match ($this) {
            self::Shop => [
                new ConsentCookie(ConsentChoice::COOKIE, __('1 jaar', 'minomarkt'), __('Onthoudt uw keuze voor cookies', 'minomarkt')),
                new ConsentCookie('woocommerce_items_in_cart', $session, __('Onthoudt of er iets in uw winkelmandje ligt', 'minomarkt')),
                new ConsentCookie(CartCount::COOKIE, __('2 dagen, met een account 7 dagen', 'minomarkt'), __('Toont hoeveel er in uw winkelmandje ligt', 'minomarkt')),
                new ConsentCookie('woocommerce_cart_hash', $session, __('Merkt dat uw winkelmandje is veranderd', 'minomarkt')),
                new ConsentCookie('wp_woocommerce_session_*', __('2 dagen, met een account 7 dagen', 'minomarkt'), __('Bewaart uw winkelmandje. Met een account blijft het ook daarna bewaard, tot u bestelt of het leegmaakt', 'minomarkt')),
                new ConsentCookie('mino-checkout', $tab, __('Bewaart wat u bij het afrekenen invult', 'minomarkt')),
                new ConsentCookie('mino-form-draft', $tab, __('Bewaart wat u in een formulier invult', 'minomarkt')),
                new ConsentCookie('mino_account_tab*', $tab, __('Onthoudt waar u was in uw account', 'minomarkt')),
                new ConsentCookie('mino-wishlist', __('tot u uitlogt', 'minomarkt'), __('Houdt de hartjes op uw verlanglijst overal gelijk', 'minomarkt')),
                new ConsentCookie('mino:cache:*', $tab, __('Laat gerechten sneller openen', 'minomarkt')),
            ],
            self::WordPress => [
                new ConsentCookie('wordpress_logged_in_*', __('tot u de browser sluit, of 14 dagen', 'minomarkt'), __('Houdt u ingelogd', 'minomarkt')),
                new ConsentCookie('wordpress_sec_*', __('tot u de browser sluit, of 14 dagen', 'minomarkt'), __('Beveiligt het inloggen', 'minomarkt')),
                new ConsentCookie('wp-postpass_*', __('10 dagen', 'minomarkt'), __('Onthoudt dat u het wachtwoord van een beveiligde pagina hebt ingevuld', 'minomarkt')),
                new ConsentCookie('wp-resetpass-*', $session, __('Houdt het kiezen van een nieuw wachtwoord bij elkaar', 'minomarkt')),
                new ConsentCookie(AccountLink::Login->cookie(), __('15 minuten', 'minomarkt'), __('Bewaart de inloglink uit uw e-mail tot u op de knop klikt', 'minomarkt')),
                new ConsentCookie(AccountLink::Email->cookie(), __('1 uur', 'minomarkt'), __('Bewaart de link om uw nieuwe e-mailadres te bevestigen', 'minomarkt')),
                new ConsentCookie(AccountLink::Undo->cookie(), __('1 uur', 'minomarkt'), __('Bewaart de link om een nieuw e-mailadres terug te draaien', 'minomarkt')),
                new ConsentCookie('wordpress_test_cookie', $session, __('Kijkt of cookies geplaatst kunnen worden', 'minomarkt')),
            ],
            self::LiteSpeed => [
                new ConsentCookie('_lscache_vary', __('2 dagen, ingelogd maximaal 14 dagen', 'minomarkt'), __('Voorkomt dat u een pagina van een ander ziet', 'minomarkt')),
            ],
            self::GoogleSignIn => [
                new ConsentCookie('SESSnsl', $session, __('Houdt het inloggen met Google bij elkaar', 'minomarkt')),
                new ConsentCookie('g_state', __('6 maanden', 'minomarkt'), __('Onthoudt dat u het venster van Google hebt gesloten', 'minomarkt')),
            ],
            self::GoogleAnalytics => [
                new ConsentCookie('_ga', __('2 jaar', 'minomarkt'), __('Herkent een bezoeker aan een willekeurig nummer', 'minomarkt')),
                new ConsentCookie('_ga_*', __('2 jaar', 'minomarkt'), __('Houdt een bezoek bij elkaar', 'minomarkt')),
                new ConsentCookie(AnalyticsFlash::COOKIE, __('2 minuten', 'minomarkt'), __('Telt dat inloggen, aanmelden, beoordelen of opnieuw bestellen is gelukt', 'minomarkt')),
            ],
            self::OrderOrigin => [
                new ConsentCookie('sbjs_*', __('tot u de browser sluit, sbjs_session 30 minuten', 'minomarkt'), __('Onthoudt via welke site u kwam', 'minomarkt')),
            ],
            self::Clarity => [
                new ConsentCookie('_clck', __('1 jaar', 'minomarkt'), __('Herkent een bezoeker aan een willekeurig nummer', 'minomarkt')),
                new ConsentCookie('_clsk', __('1 dag', 'minomarkt'), __('Houdt een bezoek bij elkaar', 'minomarkt')),
            ],
            self::Algolia => [
                new ConsentCookie(AlgoliaClickAttribution::USER_TOKEN_COOKIE, __('6 maanden', 'minomarkt'), __('Herkent een bezoeker aan een willekeurig nummer', 'minomarkt')),
                new ConsentCookie(AlgoliaClickAttribution::COOKIE, __('14 dagen', 'minomarkt'), __('Onthoudt welk zoekresultaat u koos', 'minomarkt')),
            ],
            self::WpmuDev => [
                new ConsentCookie('_pk_id*', __('13 maanden', 'minomarkt'), __('Herkent een bezoeker aan een willekeurig nummer', 'minomarkt')),
                new ConsentCookie('_pk_ses*', __('30 minuten', 'minomarkt'), __('Houdt een bezoek bij elkaar', 'minomarkt')),
                new ConsentCookie('_pk_ref*', __('6 maanden', 'minomarkt'), __('Onthoudt via welke site u kwam', 'minomarkt')),
            ],
            self::GoogleMaps => [
                new ConsentCookie(ConsentChoice::MAP_COOKIE, __('1 jaar', 'minomarkt'), __('Onthoudt dat u de kaart wilt zien', 'minomarkt')),
            ],
            self::Mollie, self::GoogleReviews => [],
        };
    }

    private function sharedWith(string $company): string
    {
        return sprintf(__('Deze gegevens gaan naar %s.', 'minomarkt'), $company);
    }
}
