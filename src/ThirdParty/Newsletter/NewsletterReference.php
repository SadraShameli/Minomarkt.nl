<?php

declare(strict_types=1);

namespace App\ThirdParty\Newsletter;

use App\Customer\MarketingChannel;

final readonly class NewsletterReference
{
    public const string PARAMETER = 'mino_nieuwsbrief';

    private const string PATTERN = '/^([ea])-(\d{1,18})-([a-f0-9]{32,64})$/D';

    private function __construct(
        public NewsletterReferenceKind $kind,
        public int $id,
        private string $signature,
    ) {
    }

    public static function of(NewsletterReferenceKind $kind, int $id, string $email): self
    {
        return new self($kind, $id, self::sign($kind, $id, $email));
    }

    public static function isRequested(): bool
    {
        return isset($_GET[self::PARAMETER]) && !is_admin();
    }

    public static function fromRequest(): ?self
    {
        $value = $_GET[self::PARAMETER] ?? null;
        if (!is_string($value) || preg_match(self::PATTERN, $value, $parts) !== 1) {
            return null;
        }

        return new self(NewsletterReferenceKind::from($parts[1]), (int) $parts[2], $parts[3]);
    }

    public function belongsTo(string $email): bool
    {
        return $email !== '' && hash_equals(self::sign($this->kind, $this->id, $email), $this->signature);
    }

    public function url(): string
    {
        return add_query_arg(self::PARAMETER, sprintf('%s-%d-%s', $this->kind->value, $this->id, $this->signature), home_url('/'));
    }

    private static function sign(NewsletterReferenceKind $kind, int $id, string $email): string
    {
        return wp_hash(implode('|', [self::PARAMETER, $kind->value, $id, MarketingChannel::Email->normalise($email)]));
    }
}
