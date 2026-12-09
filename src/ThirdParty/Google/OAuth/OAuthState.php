<?php

declare(strict_types=1);

namespace App\ThirdParty\Google\OAuth;

use App\Helpers\SecretCipher;

final readonly class OAuthState
{
    private const string KEY_PREFIX = 'mino_google_oauth_state_';

    private const int TTL_SECONDS = 600;

    private function __construct(public string $state, #[\SensitiveParameter] public string $verifier)
    {
    }

    public static function create(string $fingerprint): self
    {
        $state = new self(bin2hex(random_bytes(32)), Pkce::generate()->verifier);
        $json = wp_json_encode([
            'stateHash' => hash('sha256', $state->state),
            'verifier' => $state->verifier,
            'fingerprint' => $fingerprint,
            'sessionHash' => hash('sha256', wp_get_session_token()),
        ]);
        if ($json === false || !set_transient(self::key(), SecretCipher::encrypt($json), self::TTL_SECONDS)) {
            throw new GoogleAuthorizationFailed();
        }

        return $state;
    }

    public static function consume(string $state, string $fingerprint): self
    {
        $encrypted = get_transient(self::key());
        delete_transient(self::key());
        $plaintext = is_string($encrypted) ? SecretCipher::decrypt($encrypted) : null;
        $data = $plaintext !== null ? json_decode($plaintext, true) : null;
        if (!is_array($data) || !is_string($data['stateHash'] ?? null) || !is_string($data['verifier'] ?? null) || !is_string($data['fingerprint'] ?? null) || !is_string($data['sessionHash'] ?? null)
            || !hash_equals($data['stateHash'], hash('sha256', $state))
            || !hash_equals($data['fingerprint'], $fingerprint)
            || !hash_equals($data['sessionHash'], hash('sha256', wp_get_session_token()))) {
            throw new GoogleAuthorizationFailed();
        }

        return new self($state, $data['verifier']);
    }

    public function challenge(): string
    {
        return (new Pkce($this->verifier))->challenge();
    }

    private static function key(): string
    {
        return self::KEY_PREFIX . get_current_user_id();
    }
}
