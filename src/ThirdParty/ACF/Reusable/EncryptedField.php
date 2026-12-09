<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Reusable;

use App\Helpers\SecretCipher;
use InvalidArgumentException;

final class EncryptedField
{
    public static function register(string $fieldKey): void
    {
        add_filter('acf/load_value/key=' . $fieldKey, self::decryptOnLoad(...), 10, 3);
        add_filter('acf/update_value/key=' . $fieldKey, self::encryptOnSave(...), 10, 3);
        add_filter('acf/prepare_field/key=' . $fieldKey, self::blankForDisplay(...));
    }

    /**
     * @param array<string, mixed> $field
     */
    public static function decryptOnLoad(mixed $value, mixed $postId, array $field): string
    {
        if (!is_string($value) || $value === '') {
            return '';
        }

        $plaintext = SecretCipher::decrypt($value);
        if ($plaintext === null) {
            error_log(sprintf('[Mino Secrets] Stored value of %s cannot be decrypted with the current keys; it must be re-entered.', (string) ($field['key'] ?? '')));

            return '';
        }

        return $plaintext;
    }

    /**
     * @param array<string, mixed> $field
     */
    public static function encryptOnSave(mixed $value, mixed $postId, array $field): string
    {
        if ($value !== null && $value !== false && !is_string($value)) {
            throw new InvalidArgumentException('Encrypted password fields accept only strings.');
        }

        $submitted = is_string($value) ? trim($value) : '';

        if ($submitted === '') {
            $stored = acf_get_metadata_by_field($postId, $field);

            return is_string($stored) && !SecretCipher::isUnreadable($stored) ? $stored : '';
        }

        return SecretCipher::encrypt($submitted);
    }

    /**
     * @param array<string, mixed> $field
     * @return array<string, mixed>
     */
    public static function blankForDisplay(array $field): array
    {
        $hasValue = is_string($field['value'] ?? null) && trim((string) $field['value']) !== '';
        $field['value'] = '';

        if ($hasValue) {
            $field['placeholder'] = '•••••••• (ingesteld, laat leeg om te behouden)';
        }

        return $field;
    }
}
