<?php

declare(strict_types=1);

namespace App\Admin\Audit;

use App\Admin\Action\RiskLevel;
use App\Admin\Actor\ActorChannel;
use App\ThirdParty\ACF\PostTypes\PostTypeAdminAction;
use App\ThirdParty\Notifications\Chat\ChatPlatform;

final readonly class AuditLogRecord
{
    private const OCCURRED_AT_FORMAT = 'Y-m-d H:i:s';

    public function __construct(
        public int $id,
        public \DateTimeImmutable $occurredAt,
        public string $subject,
        public ?ActorChannel $channel,
        public ?ChatPlatform $platform,
        public string $externalId,
        public string $displayName,
        public ?RiskLevel $risk,
        public ?AuditOutcome $outcome,
        public string $summary,
    ) {
    }

    public static function fromPost(\WP_Post $post): self
    {
        $id = (int) $post->ID;

        return new self(
            id: $id,
            occurredAt: self::occurredAt((string) get_field(PostTypeAdminAction::FIELD_OCCURRED_AT, $id), $post),
            subject: (string) get_field(PostTypeAdminAction::FIELD_ACTION, $id),
            channel: ActorChannel::tryFrom((string) get_field(PostTypeAdminAction::FIELD_ACTOR_CHANNEL, $id)),
            platform: ChatPlatform::tryFrom((string) get_field(PostTypeAdminAction::FIELD_ACTOR_PLATFORM, $id)),
            externalId: (string) get_field(PostTypeAdminAction::FIELD_ACTOR_EXTERNAL_ID, $id),
            displayName: (string) get_field(PostTypeAdminAction::FIELD_ACTOR_DISPLAY_NAME, $id),
            risk: RiskLevel::tryFrom((string) get_field(PostTypeAdminAction::FIELD_RISK, $id)),
            outcome: AuditOutcome::tryFrom((string) get_field(PostTypeAdminAction::FIELD_OUTCOME, $id)),
            summary: (string) get_field(PostTypeAdminAction::FIELD_SUMMARY, $id),
        );
    }

    public function via(): string
    {
        return $this->platform?->label() ?? $this->channel?->label() ?? '?';
    }

    public function actor(): string
    {
        $name = $this->displayName !== '' ? $this->displayName : $this->externalId;

        return $this->externalId !== '' && $this->externalId !== $name
            ? sprintf('%s · %s %s', $name, $this->via(), $this->externalId)
            : sprintf('%s · %s', $name, $this->via());
    }

    private static function occurredAt(string $raw, \WP_Post $post): \DateTimeImmutable
    {
        $timezone = wp_timezone();
        $parsed = \DateTimeImmutable::createFromFormat(self::OCCURRED_AT_FORMAT, $raw, $timezone)
            ?: \DateTimeImmutable::createFromFormat(self::OCCURRED_AT_FORMAT, $post->post_date, $timezone);

        return $parsed ?: new \DateTimeImmutable('@0');
    }
}
