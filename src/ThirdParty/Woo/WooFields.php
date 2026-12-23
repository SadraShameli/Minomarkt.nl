<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo;

use App\Core\Bootable;
use Timber\Timber;

final class WooFields implements Bootable
{
    private const array TYPES = ['text', 'email', 'tel', 'number', 'password', 'textarea'];
    private const string INPUT_CLASS = 'input-text';

    public function boot(): void
    {
        add_filter('woocommerce_form_field', [$this, 'render'], 10, 4);
    }

    /**
     * @param array<string, mixed> $field
     */
    public function render(string $markup, string $key, array $field, mixed $value): string
    {
        $type = is_string($field['type'] ?? null) ? $field['type'] : '';
        if (!in_array($type, self::TYPES, true)) {
            return $markup;
        }

        $isRequired = !empty($field['required']);

        return (string) Timber::compile('components/field.twig', [
            'type' => $type,
            'id' => $field['id'] ?? $key,
            'name' => $key,
            'label' => $field['label'] ?? '',
            'value' => is_scalar($value) ? (string) $value : ($field['default'] ?? ''),
            'placeholder' => $field['placeholder'] ?? '',
            'autocomplete' => is_string($field['autocomplete'] ?? null) ? $field['autocomplete'] : '',
            'required' => $isRequired,
            'inputClass' => self::INPUT_CLASS,
            'wrapperId' => $key . '_field',
            'class' => implode(' ', ['form-row', ...$this->classes($field['class'] ?? null), ...($isRequired ? ['validate-required'] : []), ...$this->rules($field['validate'] ?? null)]),
            'wide' => in_array('form-row-wide', $this->classes($field['class'] ?? null), true),
            'hasOwnCheck' => false,
        ]);
    }

    /**
     * @return list<string>
     */
    private function classes(mixed $classes): array
    {
        return array_values(array_filter((array) $classes, is_string(...)));
    }

    /**
     * @return list<string>
     */
    private function rules(mixed $rules): array
    {
        return array_map(static fn (string $rule): string => 'validate-' . $rule, $this->classes($rules));
    }
}
