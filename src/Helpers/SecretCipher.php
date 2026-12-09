<?php

declare(strict_types=1);

namespace App\Helpers;

final class SecretCipher
{
    private const string ENVELOPE_PREFIX = 'sodium:';

    private const string PREFIX = self::ENVELOPE_PREFIX . 'v2:';

    private const string HKDF_INFO = 'mino-secret-cipher-v2';

    private const int KEY_ID_LENGTH = 8;

    public static function encrypt(string $plaintext): string
    {
        if ($plaintext === '') {
            return '';
        }

        $key = self::key();
        $nonce = random_bytes(SODIUM_CRYPTO_SECRETBOX_NONCEBYTES);
        $ciphertext = sodium_crypto_secretbox($plaintext, $nonce, $key);

        return self::PREFIX . self::keyId($key) . ':' . base64_encode($nonce . $ciphertext);
    }

    public static function isEncrypted(string $stored): bool
    {
        return str_starts_with($stored, self::ENVELOPE_PREFIX);
    }

    public static function isUnreadable(string $stored): bool
    {
        return $stored !== '' && self::decrypt($stored) === null;
    }

    public static function decrypt(string $stored): ?string
    {
        if ($stored === '') {
            return '';
        }

        if (!str_starts_with($stored, self::PREFIX)) {
            return null;
        }

        $key = self::key();
        [$keyId, $payload] = array_pad(explode(':', substr($stored, strlen(self::PREFIX)), 2), 2, '');
        if (!hash_equals(self::keyId($key), $keyId)) {
            return null;
        }

        $decoded = base64_decode($payload, true);
        if ($decoded === false || base64_encode($decoded) !== $payload || strlen($decoded) <= SODIUM_CRYPTO_SECRETBOX_NONCEBYTES + SODIUM_CRYPTO_SECRETBOX_MACBYTES) {
            return null;
        }

        $nonce = substr($decoded, 0, SODIUM_CRYPTO_SECRETBOX_NONCEBYTES);
        $plaintext = sodium_crypto_secretbox_open(substr($decoded, SODIUM_CRYPTO_SECRETBOX_NONCEBYTES), $nonce, $key);

        return $plaintext === false ? null : $plaintext;
    }

    private static function key(): string
    {
        if (WordPressAuthentication::requiresExternalKeys(wp_get_environment_type())) {
            WordPressAuthentication::assertConfigured();
        }

        return hash_hkdf('sha256', wp_salt('auth') . wp_salt('secure_auth'), SODIUM_CRYPTO_SECRETBOX_KEYBYTES, self::HKDF_INFO);
    }

    private static function keyId(string $key): string
    {
        return substr(hash('sha256', self::HKDF_INFO . '|' . $key), 0, self::KEY_ID_LENGTH);
    }
}
