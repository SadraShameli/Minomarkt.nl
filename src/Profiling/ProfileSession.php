<?php

declare(strict_types=1);

namespace App\Profiling;

final readonly class ProfileSession implements \JsonSerializable
{
    public const int DEFAULT_MINUTES = 15;

    public const int MAX_MINUTES = 1440;

    public const float DEFAULT_SHARE = 2.0;

    public const float MIN_SHARE = 0.01;

    public const float MAX_SHARE = 100.0;

    public const int DEFAULT_PERIOD_MS = 2;

    public const int MAX_PERIOD_MS = 100;

    private const int SHARE_STEPS = 10000;

    private function __construct(
        public string $run,
        public int $startedAt,
        public int $endsAt,
        public float $share,
        public ?RequestKind $kind,
        public int $minimumMs,
        public int $periodMs,
        public ProfileClock $clock,
    ) {
    }

    public static function open(
        int $now,
        string $environment,
        int $minutes = self::DEFAULT_MINUTES,
        float $share = self::DEFAULT_SHARE,
        ?RequestKind $kind = null,
        int $minimumMs = 0,
        int $periodMs = self::DEFAULT_PERIOD_MS,
        ProfileClock $clock = ProfileClock::Wall,
    ): self {
        return new self(
            RunName::create($now, $environment),
            $now,
            $now + 60 * max(1, min(self::MAX_MINUTES, $minutes)),
            max(self::MIN_SHARE, min(self::MAX_SHARE, $share)),
            $kind,
            max(0, $minimumMs),
            max(1, min(self::MAX_PERIOD_MS, $periodMs)),
            $clock,
        );
    }

    public static function fromJson(string $json): ?self
    {
        $data = json_decode($json, true);
        if (!is_array($data) || !is_string($data['run'] ?? null) || !RunName::isValid($data['run'])) {
            return null;
        }

        foreach (['startedAt', 'endsAt', 'minimumMs', 'periodMs'] as $field) {
            if (!is_int($data[$field] ?? null)) {
                return null;
            }
        }

        $clock = is_string($data['clock'] ?? null) ? ProfileClock::tryFrom($data['clock']) : null;
        $share = $data['share'] ?? null;
        if ($clock === null || !is_numeric($share) || $data['periodMs'] < 1) {
            return null;
        }

        return new self(
            $data['run'],
            $data['startedAt'],
            min($data['endsAt'], $data['startedAt'] + 60 * self::MAX_MINUTES),
            (float) $share,
            is_string($data['kind'] ?? null) ? RequestKind::tryFrom($data['kind']) : null,
            $data['minimumMs'],
            $data['periodMs'],
            $clock,
        );
    }

    public function isOpen(int $now): bool
    {
        return $now >= $this->startedAt && $now < $this->endsAt;
    }

    public function selects(RequestKind $kind): bool
    {
        return ($this->kind === null || $this->kind === $kind)
            && random_int(1, self::SHARE_STEPS) <= $this->share * self::SHARE_STEPS / self::MAX_SHARE;
    }

    /**
     * @return array<string, float|int|string|null>
     */
    public function jsonSerialize(): array
    {
        return [
            'run' => $this->run,
            'startedAt' => $this->startedAt,
            'endsAt' => $this->endsAt,
            'share' => $this->share,
            'kind' => $this->kind?->value,
            'minimumMs' => $this->minimumMs,
            'periodMs' => $this->periodMs,
            'clock' => $this->clock->value,
        ];
    }
}
