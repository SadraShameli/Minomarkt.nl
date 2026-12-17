<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Options;

use App\Core\Config\OptionsRepository;
use App\Core\Config\Section\GoogleBusinessProfileOptions;
use App\Core\Config\Section\GoogleOptions;
use App\Core\Config\Section\GoogleReportOptions;
use App\ThirdParty\Google\OAuth\GoogleAuthorizationFailed;
use App\ThirdParty\Google\OAuth\GoogleConnectionStore;
use App\ThirdParty\Google\OAuth\GoogleScope;
use App\ThirdParty\Google\OAuth\OAuthAction;
use App\ThirdParty\ACF\Base\BaseOptions;
use App\ThirdParty\ACF\Reusable\EncryptedField;

final class OptionsGoogle extends BaseOptions
{
    private const string FIELD_CLIENT_SECRET = 'field_mino_google_oauth_client_secret';

    private const string FIELD_CONNECTION = 'field_mino_google_oauth_connection_message';

    public static string $pageTitle = 'Google';

    public static string $menuTitle = 'Google';

    public static string $menuSlug = 'google';

    protected bool $isMain = false;

    public function __construct()
    {
        parent::__construct();

        EncryptedField::register(self::FIELD_CLIENT_SECRET);
        add_action('acf/render_field/key=' . self::FIELD_CONNECTION, [$this, 'renderConnection']);
    }

    protected function getParentSlug(): string
    {
        return OptionsGeneral::$menuSlug;
    }

    protected function addFields(): void
    {
        $this->fields
            ->addTab('google_connection', ['label' => 'Verbinding'])
            ->addMessage('Google verbinden', '')
            ->setCustomKey(self::FIELD_CONNECTION)
            ->addText(GoogleOptions::CLIENT_ID, [
                'label' => 'OAuth Client ID',
                'instructions' => 'Eenmalig instellen vanuit het goedgekeurde Google Cloud-project. Google-integraties voor bedrijfsbeheer delen deze verbinding. Klantlogin heeft eigen instellingen.',
            ])
            ->addPassword(GoogleOptions::CLIENT_SECRET, [
                'label' => 'OAuth Client Secret',
                'instructions' => 'Wordt versleuteld opgeslagen. Laat leeg om de huidige waarde te behouden. Sla de instellingen op voordat je Google verbindt.',
            ])
            ->setCustomKey(self::FIELD_CLIENT_SECRET)
            ->addTab('google_business_profile', ['label' => 'Bedrijfsprofiel'])
            ->addMessage('Menukaart synchroniseren', 'Synchroniseert ieder uur de ingestelde menupagina met Google. Verbind Google, controleer de menukaart met wp mino google menu sync --dry-run en schakel de synchronisatie in. Publiceren werkt alleen in productie.')
            ->addTrueFalse(GoogleBusinessProfileOptions::ENABLED, [
                'label' => 'Menukaart synchroniseren inschakelen',
                'ui' => 1,
                'default_value' => 0,
            ])
            ->addText(GoogleBusinessProfileOptions::ACCOUNT_ID, [
                'label' => 'Google-account-ID',
                'instructions' => 'Alleen het numerieke ID uit de Business Profile Account Management API, zonder accounts/.',
            ])
            ->addText(GoogleBusinessProfileOptions::LOCATION_ID, [
                'label' => 'Google-locatie-ID',
                'instructions' => 'Alleen het numerieke locatie-ID, zonder locations/.',
            ])
            ->addTab('google_reports', ['label' => 'Rapportcijfers'])
            ->addMessage('Cijfers in de ochtendrapportage', 'Iedere ochtend komen bezoekers uit Google Analytics en zoekcijfers uit Search Console in de rapportage. Het Google-account dat verbindt moet toegang hebben tot beide properties. Verbind Google opnieuw nadat deze velden zijn ingevuld.')
            ->addText(GoogleReportOptions::PROPERTY_ID, [
                'label' => 'GA4-property-ID',
                'instructions' => 'Alleen het numerieke property-ID uit Google Analytics, zonder properties/.',
            ])
            ->addText(GoogleReportOptions::SEARCH_CONSOLE_SITE, [
                'label' => 'Search Console-property',
                'instructions' => 'Bijvoorbeeld sc-domain:minomarkt.nl voor een domeinproperty.',
            ])
            ->addTab('google_signin', ['label' => 'Klantlogin'])
            ->addMessage('Inloggen met Google', 'Google-login wordt beheerd door Nextend Social Login onder Instellingen, Nextend Social Login. De Google-verbinding voor bedrijfsbeheer blijft hierboven ingesteld.')
        ;
    }

    public function renderConnection(): void
    {
        echo $this->connectionMessage();
    }

    private function connectionMessage(): string
    {
        $options = (new OptionsRepository())->google();
        try {
            $connection = (new GoogleConnectionStore())->load();
            $connected = $connection !== null;
            foreach (GoogleScope::cases() as $scope) {
                if ($connection === null || !$connection->allows($scope, $options->fingerprint())) {
                    $connected = false;
                }
            }
        } catch (GoogleAuthorizationFailed) {
            $connected = false;
        }

        $status = $connected ? __('Google is verbonden.', 'minomarkt') : __('Google is nog niet verbonden voor deze integraties.', 'minomarkt');
        $button = $options->isConfigured()
            ? sprintf('<p><a class="button button-primary" href="%s">%s</a></p>', esc_url(wp_nonce_url(OAuthAction::Connect->url(), OAuthAction::Connect->value)), esc_html__('Verbind Google', 'minomarkt'))
            : '<p>' . esc_html__('Sla eerst de OAuth Client ID en Client Secret op.', 'minomarkt') . '</p>';

        return '<p>' . esc_html($status) . '</p>' . $button
            . '<p>' . esc_html__('Voeg deze redirect-URI toe aan de OAuth-client in Google Cloud:', 'minomarkt') . ' <code>' . esc_html(OAuthAction::Callback->url()) . '</code></p>';
    }
}
