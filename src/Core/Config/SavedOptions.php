<?php

declare(strict_types=1);

namespace App\Core\Config;

use App\Core\Cache\Cache;
use App\Core\Cache\CacheGroup;

/**
 * @implements \ArrayAccess<string, mixed>
 */
final class SavedOptions implements \ArrayAccess
{
    private const string OPTIONS_POST = 'option';

    private const string NAMES = 'names';

    /** @var array<string, mixed> */
    private array $values = [];

    private bool $isRead = false;

    public function offsetExists(mixed $offset): bool
    {
        return $this->offsetGet($offset) !== null;
    }

    public function offsetGet(mixed $offset): mixed
    {
        if (!array_key_exists($offset, $this->values)) {
            $this->values[$offset] = $this->load($offset);
        }

        return $this->values[$offset];
    }

    public function offsetSet(mixed $offset, mixed $value): never
    {
        throw new \LogicException('Settings are read only.');
    }

    public function offsetUnset(mixed $offset): never
    {
        throw new \LogicException('Settings are read only.');
    }

    /**
     * @param list<string> $names
     * @return array<string, mixed>
     */
    public function only(array $names): array
    {
        $values = [];
        foreach ($names as $name) {
            $value = $this->offsetGet($name);
            if ($value !== null) {
                $values[$name] = $value;
            }
        }

        return $values;
    }

    private function load(string $name): mixed
    {
        $this->readTogether();
        acf_init();
        $postId = acf_get_valid_post_id(self::OPTIONS_POST);
        $key = acf_get_reference($name, $postId);
        if (!is_string($key) || acf_get_metadata($postId, $name) === null) {
            return null;
        }
        $field = acf_get_field($key);

        return is_array($field) && $field['name'] === $name ? get_field($key, self::OPTIONS_POST) : null;
    }

    private function readTogether(): void
    {
        if ($this->isRead) {
            return;
        }

        $this->isRead = true;
        $names = Cache::for(CacheGroup::SettingNames, DAY_IN_SECONDS, fallbackToTransient: false)->remember(self::NAMES, self::storedNames(...));
        wp_prime_option_caches($names);
    }

    /**
     * @return list<string>
     */
    private static function storedNames(): array
    {
        global $wpdb;

        return array_values(array_filter($wpdb->get_col($wpdb->prepare(
            'SELECT option_name FROM %i WHERE option_name LIKE %s OR option_name LIKE %s',
            $wpdb->options,
            $wpdb->esc_like('options_') . '%',
            $wpdb->esc_like('_options_') . '%',
        )), is_string(...)));
    }
}
