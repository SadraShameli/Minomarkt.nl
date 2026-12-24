<?php

declare(strict_types=1);

namespace App\Product\Availability;

final readonly class AvailabilityPause
{
    private const META_PREFIX = '_mino_availability_pause_';

    private function __construct(
        public string $token,
        public int $expiresAt,
        public string $version,
    ) {
    }

    public static function untilTomorrow(AvailabilityTarget $target, \DateTimeImmutable $now): self
    {
        return new self(wp_generate_uuid4(), $now->modify('tomorrow')->getTimestamp(), $target->version());
    }

    public static function read(int $postId, string $key): ?self
    {
        $data = get_post_meta($postId, self::META_PREFIX . $key, true);
        if (!is_array($data) || !is_string($data['token'] ?? null) || !is_int($data['expiresAt'] ?? null) || !is_string($data['version'] ?? null)) {
            return null;
        }

        return new self($data['token'], $data['expiresAt'], $data['version']);
    }

    public function persist(AvailabilityTarget $target): bool
    {
        return add_post_meta($target->postId, self::META_PREFIX . $target->key(), $this->data(), true) !== false;
    }

    public function remove(int $postId, string $key): bool
    {
        return $postId > 0 && delete_post_meta($postId, self::META_PREFIX . $key, $this->data());
    }

    /** @return array{token: string, expiresAt: int, version: string} */
    private function data(): array
    {
        return ['token' => $this->token, 'expiresAt' => $this->expiresAt, 'version' => $this->version];
    }
}
