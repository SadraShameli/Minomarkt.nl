<?php

declare(strict_types=1);

namespace App\ThirdParty\Google\OAuth;

use App\Core\Config\Section\GoogleOptions;
use App\ThirdParty\Google\Http\GoogleRequestFailed;
use App\ThirdParty\Google\Http\GoogleTransport;

final readonly class OAuthClient implements AccessTokenProvider
{
    private const string AUTHORIZE_URL = 'https://accounts.google.com/o/oauth2/v2/auth';

    /**
     * @param non-empty-list<GoogleScope> $requiredScopes
     */
    public function __construct(
        private GoogleOptions $options,
        private GoogleConnectionStore $connections,
        private GoogleTransport $transport,
        private array $requiredScopes,
    ) {
    }

    public function authorizationUrl(): string
    {
        if (!$this->options->isConfigured()) {
            throw new GoogleAuthorizationFailed();
        }
        $state = OAuthState::create($this->options->fingerprint());

        return self::AUTHORIZE_URL . '?' . http_build_query([
            'client_id' => $this->options->clientId,
            'redirect_uri' => OAuthAction::Callback->url(),
            'response_type' => 'code',
            'scope' => implode(' ', $this->scopeValues()),
            'access_type' => 'offline',
            'prompt' => 'consent',
            'include_granted_scopes' => 'true',
            'state' => $state->state,
            'code_challenge' => $state->challenge(),
            'code_challenge_method' => 'S256',
        ]);
    }

    public function connect(#[\SensitiveParameter] string $code, string $state): void
    {
        if (!$this->options->isConfigured() || $code === '') {
            throw new GoogleAuthorizationFailed();
        }
        $pending = OAuthState::consume($state, $this->options->fingerprint());
        $operation = OAuthOperation::ExchangeCode;
        $response = $this->transport->send($operation, $operation->url(), new OAuthTokenRequest($operation, $this->options, $code, $pending->verifier));
        $refreshToken = $response->body['refresh_token'] ?? null;
        $accessToken = $response->body['access_token'] ?? null;
        $scope = $response->body['scope'] ?? implode(' ', $this->scopeValues());
        if (!is_string($refreshToken) || $refreshToken === '' || !is_string($accessToken) || $accessToken === '' || !is_string($scope)) {
            throw new GoogleRequestFailed($operation, $response->status, invalidResponse: true);
        }

        $connection = new GoogleConnection($refreshToken, array_values(array_filter(explode(' ', $scope))), $this->options->fingerprint());
        $this->assertScope($connection);
        $this->connections->save($connection);
    }

    public function token(): string
    {
        $connection = $this->connections->load();
        if (!$this->options->isConfigured() || $connection === null) {
            throw new GoogleAuthorizationFailed();
        }
        $this->assertScope($connection);
        $operation = OAuthOperation::RefreshToken;
        $response = $this->transport->send($operation, $operation->url(), new OAuthTokenRequest($operation, $this->options, $connection->refreshToken));
        $token = $response->body['access_token'] ?? null;
        $scope = $response->body['scope'] ?? null;
        if (!is_string($token) || trim($token) === '' || (isset($response->body['scope']) && !is_string($scope))) {
            throw new GoogleRequestFailed($operation, $response->status, invalidResponse: true);
        }
        if (is_string($scope)) {
            $this->assertScope(new GoogleConnection($connection->refreshToken, explode(' ', $scope), $connection->fingerprint));
        }

        return $token;
    }

    private function assertScope(GoogleConnection $connection): void
    {
        foreach ($this->requiredScopes as $scope) {
            if (!$connection->allows($scope, $this->options->fingerprint())) {
                throw new GoogleAuthorizationFailed();
            }
        }
    }

    /**
     * @return non-empty-list<string>
     */
    private function scopeValues(): array
    {
        return array_map(static fn (GoogleScope $scope): string => $scope->value, $this->requiredScopes);
    }
}
