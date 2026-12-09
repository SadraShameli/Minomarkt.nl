<?php

declare(strict_types=1);

namespace App\Cli\Schedule;

final readonly class ScheduleRunRecord implements \JsonSerializable
{
    public function __construct(
        public int $claimedAt,
        public ?int $finishedAt = null,
        public ?int $exitCode = null,
    ) {
    }

    public static function decode(string $json): ?self
    {
        $data = json_decode($json, true, 4);
        if (!is_array($data)
            || !is_int($data['claimedAt'] ?? null)
            || $data['claimedAt'] <= 0
            || !array_key_exists('finishedAt', $data)
            || !array_key_exists('exitCode', $data)
            || ($data['finishedAt'] !== null && !is_int($data['finishedAt']))
            || ($data['exitCode'] !== null && !is_int($data['exitCode']))
            || (($data['finishedAt'] === null) !== ($data['exitCode'] === null))
        ) {
            return null;
        }

        return new self($data['claimedAt'], $data['finishedAt'], $data['exitCode']);
    }

    public function finished(CommandRunResult $result, \DateTimeImmutable $at): self
    {
        return new self($this->claimedAt, $at->getTimestamp(), $result->exitCode);
    }

    /** @return array{claimedAt: int, finishedAt: int|null, exitCode: int|null} */
    public function jsonSerialize(): array
    {
        return ['claimedAt' => $this->claimedAt, 'finishedAt' => $this->finishedAt, 'exitCode' => $this->exitCode];
    }
}
