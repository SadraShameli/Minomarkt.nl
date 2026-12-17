<?php

declare(strict_types=1);

namespace App\Core\Composition;

use App\Core\Config\OptionsRepository;
use App\ThirdParty\Woo\ProductOptions\ProductOptions;
use App\Core\Http\JsonHttpClient;
use App\ThirdParty\ACF\Blocks\MenuBook\MenuBookCategoryFetcher;
use App\ThirdParty\Google\BusinessProfile\GoogleMenuClient;
use App\ThirdParty\Google\BusinessProfile\MenuBookMenuSource;
use App\ThirdParty\Google\BusinessProfile\MenuSynchronizer;
use App\ThirdParty\Google\BusinessProfile\Performance\ProfileInsights;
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
            new MenuBookMenuSource($this->options->restaurant()->menuPageId(), new MenuBookCategoryFetcher(), ProductOptions::prices()),
            new GoogleMenuClient($options, new GoogleTransport($this->http), $this->oauthClient([GoogleScope::BusinessProfile])),
        );
    }

    public function profileInsights(): ProfileInsights
    {
        return new ProfileInsights(
            $this->options->googleBusinessProfile(),
            new GoogleTransport($this->http),
            $this->oauthClient([GoogleScope::BusinessProfile]),
        );
    }
}
