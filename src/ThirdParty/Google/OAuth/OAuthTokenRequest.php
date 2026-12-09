<?php

declare(strict_types=1);

namespace App\ThirdParty\Google\OAuth;

use App\Core\Config\Section\GoogleOptions;
use App\ThirdParty\Google\Payload\GooglePayload;

final readonly class OAuthTokenRequest extends GooglePayload
{
    public function __construct(
        private OAuthOperation $operation,
        private GoogleOptions $options,
        #[\SensitiveParameter] private string $credential,
        #[\SensitiveParameter] private string $verifier = '',
    ) {
    }

    /**
     * @return array<string, string>
     */
    public function jsonSerialize(): array
    {
        $body = [
            'client_id' => $this->options->clientId,
            'client_secret' => $this->options->clientSecret,
            'grant_type' => $this->operation->grantType(),
        ];

        return $body + match ($this->operation) {
            OAuthOperation::ExchangeCode => [
                'code' => $this->credential,
                'redirect_uri' => OAuthAction::Callback->url(),
                'code_verifier' => $this->verifier,
            ],
            OAuthOperation::RefreshToken => ['refresh_token' => $this->credential],
        };
    }
}
