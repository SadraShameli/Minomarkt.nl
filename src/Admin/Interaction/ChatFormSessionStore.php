<?php

declare(strict_types=1);

namespace App\Admin\Interaction;

use App\Admin\Action\AdminActionKey;
use App\Admin\Actor\ActorIdentity;
use App\Core\Cache\Cache;
use App\Core\Cache\CacheGroup;

final class ChatFormSessionStore
{
    private const TTL = 15 * MINUTE_IN_SECONDS;

    private const KEY_PREFIX = 'form_';

    public static function save(ActorIdentity $actor, ChatFormSession $session): void
    {
        Cache::for(CacheGroup::AdminConfirm)->set(self::key($actor), [
            'action' => $session->action->value,
            'context' => $session->context,
            'values' => $session->values,
        ], self::TTL);
    }

    public static function find(ActorIdentity $actor): ?ChatFormSession
    {
        $stored = Cache::for(CacheGroup::AdminConfirm)->get(self::key($actor));
        if (!is_array($stored)) {
            return null;
        }

        $action = AdminActionKey::tryFrom((string) ($stored['action'] ?? ''));
        $context = $stored['context'] ?? null;
        $values = $stored['values'] ?? null;
        if ($action === null || !is_string($context) || !is_array($values)) {
            return null;
        }

        $typed = [];
        foreach ($values as $key => $value) {
            if (is_string($key) && is_string($value)) {
                $typed[$key] = $value;
            }
        }

        return new ChatFormSession($action, $context, $typed);
    }

    public static function clear(ActorIdentity $actor): void
    {
        Cache::for(CacheGroup::AdminConfirm)->delete(self::key($actor));
    }

    private static function key(ActorIdentity $actor): string
    {
        return self::KEY_PREFIX . hash('sha256', $actor->key());
    }
}
