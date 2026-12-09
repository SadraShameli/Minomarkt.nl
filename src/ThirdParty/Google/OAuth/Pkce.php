<?php

declare(strict_types=1);

namespace App\ThirdParty\Google\OAuth;

final readonly class Pkce
{
    public function __construct(#[\SensitiveParameter] public string $verifier)
    {
    }

    public static function generate(): self
    {
        return new self(bin2hex(random_bytes(32)));
    }

    public function challenge(): string
    {
        return rtrim(strtr(base64_encode(hash('sha256', $this->verifier, true)), '+/', '-_'), '=');
    }
}
