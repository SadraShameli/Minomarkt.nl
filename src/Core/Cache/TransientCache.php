<?php

declare(strict_types=1);

namespace App\Core\Cache;

final class TransientCache extends BaseCache
{
    public function get(string $key): mixed
    {
        $value = get_transient($this->namespacedKey($key));

        return $value === false ? null : $value;
    }

    public function set(string $key, mixed $value, ?int $ttl = null): bool
    {
        return set_transient($this->namespacedKey($key), $value, $this->resolveTtl($ttl));
    }

    public function add(string $key, mixed $value, ?int $ttl = null): bool
    {
        global $wpdb;

        $namespaced = $this->namespacedKey($key);
        $ttlSeconds = $this->resolveTtl($ttl);

        $inserted = $wpdb->query($wpdb->prepare(
            "INSERT IGNORE INTO `{$wpdb->options}` (`option_name`, `option_value`, `autoload`) VALUES (%s, %s, 'no')",
            '_transient_' . $namespaced,
            maybe_serialize($value),
        ));

        if (!$inserted) {
            return false;
        }

        if ($ttlSeconds > 0) {
            $wpdb->query($wpdb->prepare(
                "INSERT IGNORE INTO `{$wpdb->options}` (`option_name`, `option_value`, `autoload`) VALUES (%s, %s, 'no')",
                '_transient_timeout_' . $namespaced,
                (string) (time() + $ttlSeconds),
            ));
        }

        wp_cache_delete('notoptions', 'options');
        wp_cache_delete('_transient_' . $namespaced, 'options');
        wp_cache_delete('alloptions', 'options');

        return true;
    }

    public function delete(string $key): bool
    {
        return delete_transient($this->namespacedKey($key));
    }

    public function exists(string $key): bool
    {
        return get_transient($this->namespacedKey($key)) !== false;
    }

    public function clear(): bool
    {
        global $wpdb;

        $like = $wpdb->esc_like('_transient_' . $this->config->group->value . '_') . '%';
        $timeoutLike = $wpdb->esc_like('_transient_timeout_' . $this->config->group->value . '_') . '%';

        $deleted = $wpdb->query(
            $wpdb->prepare(
                "DELETE FROM {$wpdb->options} WHERE option_name LIKE %s OR option_name LIKE %s",
                $like,
                $timeoutLike,
            ),
        );

        return $deleted !== false;
    }
}
