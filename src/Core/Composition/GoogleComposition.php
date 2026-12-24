<?php

declare(strict_types=1);

namespace App\Core\Composition;

use App\Addresses\SitePage;
use App\Core\Config\OptionsRepository;
use App\ThirdParty\Woo\ProductOptions\ProductOptions;
use App\Core\Http\JsonHttpClient;
use App\ThirdParty\ACF\Blocks\MenuBook\MenuBookCategoryFetcher;
use App\ThirdParty\Google\BusinessProfile\GoogleMenuClient;
use App\ThirdParty\Google\BusinessProfile\MenuBookMenuSource;
use App\ThirdParty\Google\BusinessProfile\MenuSynchronizer;
use App\Analytics\AnalyticsSource;
use App\ThirdParty\Google\Analytics\VisitorAnalytics;
use App\ThirdParty\Google\BusinessProfile\Performance\ProfileAnalytics;
use App\ThirdParty\Google\SearchConsole\SearchAnalytics;
use App\ThirdParty\Google\Http\GoogleTransport;
use App\ThirdParty\Google\OAuth\GoogleConnectionStore;
use App\ThirdParty\Google\OAuth\GoogleScope;
use App\ThirdParty\Google\OAuth\OAuthClient;

final readonly class GoogleComposition
{
    public function __construct(
        private OptionsRepository $options,
        private JsonHttpClient $http,
        private GoogleConnectionStore $connections,
    ) {
    }

    public function authorizationClient(): OAuthClient
    {
        return $this->oauthClient(GoogleScope::cases());
    }

    /**
     * @param non-empty-list<GoogleScope> $scopes
     */
    public function oauthClient(array $scopes): OAuthClient
    {
        return new OAuthClient($this->options->google(), $this->connections, new GoogleTransport($this->http), $scopes);
    }

    public function menuSynchronizer(): MenuSynchronizer
    {
        $options = $this->options->googleBusinessProfile();

        return new MenuSynchronizer(
            $options,
            new MenuBookMenuSource(SitePage::Menu->id(), new MenuBookCategoryFetcher(), ProductOptions::prices()),
            new GoogleMenuClient($options, new GoogleTransport($this->http), $this->oauthClient([GoogleScope::BusinessProfile])),
        );
    }

    /**
     * @return list<AnalyticsSource>
     */
    public function analyticsSources(): array
    {
        $transport = new GoogleTransport($this->http);
        $reports = $this->options->googleReports();

        return [
            new VisitorAnalytics($reports, $transport, $this->oauthClient([GoogleScope::Analytics])),
            new SearchAnalytics($reports, $transport, $this->oauthClient([GoogleScope::SearchConsole])),
            new ProfileAnalytics($this->options->googleBusinessProfile(), $transport, $this->oauthClient([GoogleScope::BusinessProfile])),
        ];
    }
}
