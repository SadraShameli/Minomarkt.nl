<?php

declare(strict_types=1);

namespace App\ThirdParty\Nextend;

use App\Core\Bootable;
use App\Helpers\SecretCipher;

final class EncryptedCredentials implements Bootable
{
    private const string SECRET = 'client_secret';

    private const string OPTION = 'nsl_google';

    public function boot(): void
    {
        add_filter('nsl_finalize_settings_' . self::OPTION, [$this, 'decrypt']);
        add_filter('nsl_update_settings_validate_' . self::OPTION, [$this, 'encrypt'], 20);
        $provider = Provider::Google->instance();
        $stored = $provider?->settings->get(self::SECRET, 'stored');
        if ($provider !== null && is_string($stored) && $stored !== '') {
            $encrypted = $this->encryptSecret($stored);
            $provider->settings->set(self::SECRET, $encrypted);
            $persisted = maybe_unserialize(get_option(self::OPTION));
            if (!is_array($persisted) || ($persisted[self::SECRET] ?? null) !== $encrypted) {
                throw new CredentialsPersistenceFailed();
            }
        }
    }

    /**
     * @param array{client_secret?: string, ...} $settings
     * @return array{client_secret?: string, ...}
     */
    public function encrypt(array $settings): array
    {
        if (isset($settings[self::SECRET])) {
            $settings[self::SECRET] = $this->encryptSecret($settings[self::SECRET]);
        }

        return $settings;
    }

    private function encryptSecret(string $secret): string
    {
        return $secret !== '' && !SecretCipher::isEncrypted($secret) ? SecretCipher::encrypt($secret) : $secret;
    }

    /**
     * @param array{client_secret?: string, ...} $settings
     * @return array{client_secret?: string, ...}
     */
    public function decrypt(array $settings): array
    {
        $secret = $settings[self::SECRET] ?? '';
        if ($secret === '') {
            return $settings;
        }
        $plaintext = SecretCipher::decrypt($secret);
        if ($plaintext === null) {
            error_log('[Mino Nextend] Customer OAuth secret cannot be decrypted; re-enter it in Nextend settings.');
        }
        $settings[self::SECRET] = $plaintext ?? '';

        return $settings;
    }
}
