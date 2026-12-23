<?php

declare(strict_types=1);

namespace App\Admin\Audit;

use App\Core\Content\PostStatus;
use App\ThirdParty\ACF\PostTypes\PostTypeAdminAction;

final class PostTypeAuditLogWriter implements AuditLogWriter
{
    public function record(AuditLogEntry $entry): void
    {
        $postId = wp_insert_post([
            'post_type' => PostTypeAdminAction::$postTypeName,
            'post_status' => PostStatus::Private->value,
            'post_title' => sprintf('%s · %s · %s', $entry->subject->key(), $entry->outcome->value, $entry->actor->displayName),
        ], true);

        if (is_wp_error($postId)) {
            error_log(sprintf('[Mino Audit] failed to write audit entry: %s', $postId->get_error_message()));

            return;
        }

        if ($postId <= 0) {
            error_log('[Mino Audit] failed to write audit entry: empty post id');

            return;
        }

        update_field(PostTypeAdminAction::FIELD_ACTION, $entry->subject->key(), $postId);
        update_field(PostTypeAdminAction::FIELD_ACTOR_CHANNEL, $entry->actor->channel->value, $postId);
        update_field(PostTypeAdminAction::FIELD_ACTOR_PLATFORM, $entry->actor->platform->value ?? '', $postId);
        update_field(PostTypeAdminAction::FIELD_ACTOR_EXTERNAL_ID, $entry->actor->externalId, $postId);
        update_field(PostTypeAdminAction::FIELD_ACTOR_DISPLAY_NAME, $entry->actor->displayName, $postId);
        update_field(PostTypeAdminAction::FIELD_RISK, $entry->subject->risk->value, $postId);
        update_field(PostTypeAdminAction::FIELD_OUTCOME, $entry->outcome->value, $postId);
        update_field(PostTypeAdminAction::FIELD_SUMMARY, $entry->summary, $postId);
        update_field(PostTypeAdminAction::FIELD_PAYLOAD, (string) wp_json_encode($entry->payload), $postId);
        update_field(PostTypeAdminAction::FIELD_OCCURRED_AT, wp_date('Y-m-d H:i:s', $entry->occurredAt->getTimestamp()), $postId);
    }
}
