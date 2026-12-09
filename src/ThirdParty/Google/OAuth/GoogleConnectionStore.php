<?php

declare(strict_types=1);

namespace App\ThirdParty\Google\OAuth;

use App\Helpers\SecretCipher;

final class GoogleConnectionStore
{
    private const string OPTION = 'mino_google_oauth_connection';

    public function load(): ?GoogleConnection
    {
        $stored = get_option(self::OPTION);
        if ($stored === false || $stored === '') {
            return null;
        }
        $plaintext = is_string($stored) ? SecretCipher::decrypt($stored) : null;
        $data = $plaintext !== null ? json_decode($plaintext, true) : null;
        if (!is_array($data) || !is_string($data['refreshToken'] ?? null) || !is_string($data['fingerprint'] ?? null) || !is_array($data['scopes'] ?? null) || !array_is_list($data['scopes'])) {
            throw new GoogleAuthorizationFailed();
        }
        $scopes = [];
        foreach ($data['scopes'] as $scope) {
            if (!is_string($scope)) {
                throw new GoogleAuthorizationFailed();
            }
            $scopes[] = $scope;
        }

        return new GoogleConnection($data['refreshToken'], $scopes, $data['fingerprint']);
    }

    public function save(GoogleConnection $connection): void
    {
        $json = wp_json_encode([
            'refreshToken' => $connection->refreshToken,
            'scopes' => $connection->scopes,
            'fingerprint' => $connection->fingerprint,
        ]);
        if ($json === false) {
            throw new GoogleAuthorizationFailed();
        }
        $encrypted = SecretCipher::encrypt($json);
        if (!update_option(self::OPTION, $encrypted, false)) {
            throw new GoogleAuthorizationFailed();
        }
    }
}
