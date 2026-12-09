<?php

declare(strict_types=1);

namespace App\Admin\Screen;

use App\Product\Availability\AvailabilityTarget;

final readonly class StockView
{
    private const SEPARATOR = '.';

    private function __construct(
        public StockFilter $filter,
        public string $term,
        public string $pinnedKey,
        public string $targetKey = '',
        public ?self $back = null,
    ) {
    }

    public static function unavailable(string $pinnedKey = ''): self
    {
        return new self(StockFilter::Unavailable, '', AvailabilityTarget::isKey($pinnedKey) ? $pinnedKey : '');
    }

    public static function search(string $term): self
    {
        $term = trim((string) preg_replace('/\s+/u', ' ', $term));

        return $term === '' ? self::unavailable() : new self(StockFilter::Search, $term, '');
    }

    public static function catalog(): self
    {
        return new self(StockFilter::Catalog, '', '');
    }

    public static function fromArgument(string $argument): self
    {
        $argument = trim($argument);
        [$filter, $key, $back] = array_pad(explode(self::SEPARATOR, $argument, 3), 3, '');
        if ($filter === StockFilter::Detail->value && AvailabilityTarget::isKey($key)) {
            return self::detail($key, self::listingFromArgument($back));
        }

        return self::listingFromArgument($argument);
    }

    public static function detail(string $targetKey, self $back): self
    {
        return new self(StockFilter::Detail, '', '', $targetKey, $back->back ?? $back);
    }

    private static function listingFromArgument(string $argument): self
    {
        if ($argument === '' || $argument === StockFilter::Unavailable->value) {
            return self::unavailable();
        }

        if ($argument === StockFilter::Catalog->value) {
            return self::catalog();
        }

        [$head, $rest] = array_pad(explode(self::SEPARATOR, $argument, 2), 2, '');

        return match ($head) {
            StockFilter::Unavailable->value => AvailabilityTarget::isKey($rest) ? self::unavailable($rest) : self::search($argument),
            StockFilter::Search->value => self::search($rest !== '' ? $rest : $argument),
            default => self::search($argument),
        };
    }

    public function pinning(string $key): self
    {
        return $this->filter === StockFilter::Unavailable ? self::unavailable($key) : $this;
    }

    public function argument(): string
    {
        return match ($this->filter) {
            StockFilter::Unavailable => $this->pinnedKey !== '' ? StockFilter::Unavailable->value . self::SEPARATOR . $this->pinnedKey : StockFilter::Unavailable->value,
            StockFilter::Search => StockFilter::Search->value . self::SEPARATOR . $this->term,
            StockFilter::Catalog => StockFilter::Catalog->value,
            StockFilter::Detail => implode(self::SEPARATOR, [StockFilter::Detail->value, $this->targetKey, $this->back?->argument() ?? '']),
        };
    }
}
