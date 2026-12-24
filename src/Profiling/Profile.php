<?php

declare(strict_types=1);

namespace App\Profiling;

final readonly class Profile implements \JsonSerializable
{
    private const int VERSION = 1;

    private const string DATABASE_FUNCTION = 'wpdb::_do_query';

    public function __construct(
        public EngineKey $engine,
        public ProfileClock $clock,
        public RequestKind $kind,
        public string $address,
        public int $status,
        public int $recordedAt,
        public int $bootMicros,
        public int $wallMicros,
        public int $cpuMicros,
        public int $memoryBytes,
        public int $queries,
        public ProfileMeasurement $measurement,
    ) {
    }

    /**
     * @param array<mixed> $data
     */
    public static function fromArray(array $data): ?self
    {
        $engine = is_string($data['engine'] ?? null) ? EngineKey::tryFrom($data['engine']) : null;
        $clock = is_string($data['clock'] ?? null) ? ProfileClock::tryFrom($data['clock']) : null;
        $kind = is_string($data['kind'] ?? null) ? RequestKind::tryFrom($data['kind']) : null;
        if (($data['version'] ?? null) !== self::VERSION || $engine === null || $clock === null || $kind === null || !is_string($data['address'] ?? null)) {
            return null;
        }

        return new self(
            $engine,
            $clock,
            $kind,
            $data['address'],
            (int) ($data['status'] ?? 0),
            (int) ($data['recordedAt'] ?? 0),
            (int) ($data['bootMicros'] ?? 0),
            (int) ($data['wallMicros'] ?? 0),
            (int) ($data['cpuMicros'] ?? 0),
            (int) ($data['memoryBytes'] ?? 0),
            (int) ($data['queries'] ?? 0),
            ProfileMeasurement::fromArray($data),
        );
    }

    public function durationMicros(): int
    {
        return $this->bootMicros + $this->wallMicros;
    }

    public function databaseMicros(): int
    {
        return $this->measurement->totalOf(self::DATABASE_FUNCTION);
    }

    /**
     * @return array<string, mixed>
     */
    public function jsonSerialize(): array
    {
        return [
            'version' => self::VERSION,
            'engine' => $this->engine->value,
            'clock' => $this->clock->value,
            'kind' => $this->kind->value,
            'address' => $this->address,
            'status' => $this->status,
            'recordedAt' => $this->recordedAt,
            'bootMicros' => $this->bootMicros,
            'wallMicros' => $this->wallMicros,
            'cpuMicros' => $this->cpuMicros,
            'memoryBytes' => $this->memoryBytes,
            'queries' => $this->queries,
            ...$this->measurement->toArray(),
        ];
    }
}
