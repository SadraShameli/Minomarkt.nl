<?php

declare(strict_types=1);

namespace App\Helpers;

enum WordPressAuthentication: string
{
    case AuthKey = 'AUTH_KEY';
    case SecureAuthKey = 'SECURE_AUTH_KEY';
    case LoggedInKey = 'LOGGED_IN_KEY';
    case NonceKey = 'NONCE_KEY';
    case AuthSalt = 'AUTH_SALT';
    case SecureAuthSalt = 'SECURE_AUTH_SALT';
    case LoggedInSalt = 'LOGGED_IN_SALT';
    case NonceSalt = 'NONCE_SALT';

    private const int MIN_LENGTH = 32;

    public function environmentVariable(): string
    {
        return 'WORDPRESS_' . $this->value;
    }

    public static function requiresExternalKeys(string $environment): bool
    {
        return !in_array($environment, ['local', 'development'], true);
    }

    public static function ensureDevelopmentSecureKey(): void
    {
        $authentication = self::SecureAuthKey;
        if (self::requiresExternalKeys(wp_get_environment_type()) || defined($authentication->value)) {
            return;
        }
        $option = strtolower($authentication->value);
        $key = get_site_option($option);
        if (!is_string($key) || $key === '') {
            $key = bin2hex(random_bytes(32));
            update_site_option($option, $key);
        }
        define($authentication->value, $key);
    }

    public static function assertConfigured(): void
    {
        $values = [];
        foreach (self::cases() as $authentication) {
            $value = defined($authentication->value) ? constant($authentication->value) : null;
            if (!is_string($value) || strlen($value) < self::MIN_LENGTH || in_array($value, $values, true)) {
                throw new InvalidWordPressAuthentication($authentication);
            }

            $values[] = $value;
        }
    }
}
