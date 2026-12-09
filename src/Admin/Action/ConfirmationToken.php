<?php

declare(strict_types=1);

namespace App\Admin\Action;

use App\Admin\Actor\ActorChannel;
use App\Admin\Actor\ActorIdentity;
use App\Admin\Actor\AdminRole;
use App\Core\Cache\Cache;
use App\Core\Cache\CacheGroup;
use App\ThirdParty\Notifications\Chat\ChatPlatform;

final class ConfirmationToken
{
    private const DEFAULT_TTL = 5 * MINUTE_IN_SECONDS;

    private const EXPIRED_CLAIM_RETENTION = HOUR_IN_SECONDS;

    public static function issue(AdminAction $action, ActorIdentity $issuedBy, AdminActionInput $input, int $ttlSeconds = self::DEFAULT_TTL): string
    {
        $token = bin2hex(random_bytes(16));
        $ttl = max(1, $ttlSeconds);
        $now = time();
        $store = Cache::for(CacheGroup::AdminConfirm);
        $serializedInput = self::serializeInput($input);
        $latestKey = self::latestKey($action, $issuedBy, $serializedInput);

        $previous = $store->get($latestKey);
        if (is_string($previous) && $previous !== '') {
            $store->delete(self::claimKey($previous));
            $store->delete(self::consumedKey($previous));
        }

        $store->set(self::claimKey($token), [
            'action' => $action->key()->value,
            'issuedByChannel' => $issuedBy->channel->value,
            'issuedByPlatform' => $issuedBy->platform?->value,
            'issuedById' => $issuedBy->externalId,
            'issuedByDisplayName' => $issuedBy->displayName,
            'issuedByRole' => $issuedBy->role?->value,
            'input' => $serializedInput,
            'issuedAt' => $now,
            'expiresAt' => $now + $ttl,
        ], $ttl + self::EXPIRED_CLAIM_RETENTION);
        $store->set($latestKey, $token, $ttl);

        return $token;
    }

    public static function peek(string $token, AdminActionRegistry $actions): ?ConfirmationClaim
    {
        $payload = self::payload($token);

        return $payload !== null ? self::fromPayload($payload, $actions) : null;
    }

    public static function consume(string $token, ActorIdentity $confirmingActor, AdminActionRegistry $actions): ConfirmationResult
    {
        $payload = self::payload($token);
        if ($payload === null) {
            return ConfirmationResult::failed(ConfirmationOutcome::NotFound);
        }

        $store = Cache::for(CacheGroup::AdminConfirm);
        $claim = self::fromPayload($payload, $actions);

        $expiresAt = (int) ($payload['expiresAt'] ?? 0);
        if ($expiresAt > 0 && $expiresAt < time()) {
            $store->delete(self::claimKey($token));
            $store->delete(self::consumedKey($token));

            return ConfirmationResult::failed(ConfirmationOutcome::Expired, $claim);
        }

        if ($claim === null) {
            return ConfirmationResult::failed(ConfirmationOutcome::NotFound);
        }

        if (!$claim->issuedBy->isSameActor($confirmingActor)) {
            return ConfirmationResult::failed(ConfirmationOutcome::ActorMismatch, $claim);
        }

        $remainingTtl = max(1, $expiresAt - time());
        if (!$store->add(self::consumedKey($token), $confirmingActor->key(), $remainingTtl)) {
            return ConfirmationResult::failed(ConfirmationOutcome::NotFound);
        }

        return ConfirmationResult::ok($claim);
    }

    public static function cancel(string $token, ActorIdentity $cancellingActor): bool
    {
        $payload = self::payload($token);
        if ($payload === null) {
            return false;
        }

        $issuer = self::issuer($payload);
        if ($issuer === null || !$issuer->isSameActor($cancellingActor)) {
            return false;
        }

        $store = Cache::for(CacheGroup::AdminConfirm);
        $store->delete(self::claimKey($token));
        $store->delete(self::consumedKey($token));

        return true;
    }

    /**
     * @return array<string, mixed>|null
     */
    private static function payload(string $token): ?array
    {
        if ($token === '') {
            return null;
        }

        $payload = Cache::for(CacheGroup::AdminConfirm)->get(self::claimKey($token));

        return is_array($payload) ? $payload : null;
    }

    /**
     * @return array<string, mixed>
     */
    private static function serializeInput(AdminActionInput $input): array
    {
        $encoded = wp_json_encode($input);
        $decoded = is_string($encoded) ? json_decode($encoded, true) : null;

        if (!is_array($decoded)) {
            throw new \UnexpectedValueException(sprintf('Admin action input %s is not JSON-serializable.', $input::class));
        }

        return $decoded;
    }

    /**
     * @param array<string, mixed> $payload
     */
    private static function fromPayload(array $payload, AdminActionRegistry $actions): ?ConfirmationClaim
    {
        $key = AdminActionKey::tryFrom((string) ($payload['action'] ?? ''));
        $action = $key !== null ? $actions->get($key) : null;
        $issuer = self::issuer($payload);
        $data = $payload['input'] ?? null;

        if ($key === null || $action === null || $issuer === null || !is_array($data)) {
            return null;
        }

        try {
            $input = $action->decodeInput($data);
        } catch (InvalidAdminActionInput) {
            return null;
        }

        return new ConfirmationClaim(
            action: $key,
            issuedBy: $issuer,
            input: $input,
            issuedAt: (new \DateTimeImmutable('now', wp_timezone()))->setTimestamp((int) ($payload['issuedAt'] ?? time())),
            expiresAt: (new \DateTimeImmutable('now', wp_timezone()))->setTimestamp((int) ($payload['expiresAt'] ?? time())),
        );
    }

    /**
     * @param array<string, mixed> $payload
     */
    private static function issuer(array $payload): ?ActorIdentity
    {
        $channel = ActorChannel::tryFrom((string) ($payload['issuedByChannel'] ?? ''));
        $platformValue = $payload['issuedByPlatform'] ?? null;
        $platform = is_string($platformValue) ? ChatPlatform::tryFrom($platformValue) : null;
        $roleValue = $payload['issuedByRole'] ?? null;

        if ($channel === null || (is_string($platformValue) && $platform === null)) {
            return null;
        }

        return new ActorIdentity(
            channel: $channel,
            platform: $platform,
            externalId: (string) ($payload['issuedById'] ?? ''),
            displayName: (string) ($payload['issuedByDisplayName'] ?? ''),
            role: is_string($roleValue) ? AdminRole::tryFrom($roleValue) : null,
        );
    }

    private static function claimKey(string $token): string
    {
        return 'claim_' . $token;
    }

    private static function consumedKey(string $token): string
    {
        return 'consumed_' . $token;
    }

    /**
     * @param array<string, mixed> $serializedInput
     */
    private static function latestKey(AdminAction $action, ActorIdentity $issuedBy, array $serializedInput): string
    {
        $parts = [$action->key()->value, $issuedBy->key()];
        if ($action->confirmationScope() === ConfirmationScope::Subject) {
            $parts[] = (string) wp_json_encode($serializedInput);
        }

        return 'latest_' . hash('sha256', implode('|', $parts));
    }
}
