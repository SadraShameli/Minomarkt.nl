<?php

declare(strict_types=1);

namespace App\ThirdParty\Newsletter;

use App\Customer\MarketingChannel;

final readonly class SignupRequest
{
    public const string ACTIVE_STATUS = 'active';

    private function __construct(
        public int $entryId,
        public int $formId,
        public int $emailFieldId,
        public string $email,
    ) {
    }

    /** @param array<string, mixed> $entry */
    public static function fromEntry(array $entry, int $formId, int $emailFieldId): ?self
    {
        if ((int) ($entry['id'] ?? 0) <= 0 || (int) ($entry['form_id'] ?? 0) !== $formId || ($entry['status'] ?? self::ACTIVE_STATUS) !== self::ACTIVE_STATUS) {
            return null;
        }
        $raw = $entry[(string) $emailFieldId] ?? null;
        $email = is_string($raw) ? sanitize_email($raw) : '';
        if ($emailFieldId <= 0 || is_email($email) === false) {
            return null;
        }

        return new self((int) $entry['id'], $formId, $emailFieldId, MarketingChannel::Email->normalise($email));
    }

    public function contactHash(): string
    {
        return self::hashEmail($this->email);
    }

    public static function hashEmail(string $email): string
    {
        return hash_hmac('sha256', MarketingChannel::Email->normalise($email), wp_salt('nonce'));
    }
}
