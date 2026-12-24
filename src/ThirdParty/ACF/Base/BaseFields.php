<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Base;

use App\ThirdParty\ACF\Reusable\ReusableFields;
use StoutLogic\AcfBuilder\FieldsBuilder;

abstract class BaseFields
{
    public static string $location;

    public static string $locationSlug;

    public static string $locationName;

    protected FieldsBuilder $fields;

    /** @var BaseFields[] */
    protected static array $instances = [];

    public function __construct()
    {
        static::$instances[] = $this;
    }

    public static function register(): void
    {
        usort(static::$instances, static fn (BaseFields $a, BaseFields $b): int => strcmp($a::$locationSlug, $b::$locationSlug));

        foreach (static::$instances as $instance) {
            FieldGroups::add($instance::class, $instance->fieldGroup(...));
        }
    }

    abstract protected function addFields(): void;

    /** @return array<string, mixed> */
    private function fieldGroup(): array
    {
        $this->fields = ReusableFields::setupGroup('Fields: ' . static::$locationName);

        $this->addFields();

        $this->fields->setLocation(static::$location, '==', static::$locationSlug);

        return $this->fields->build();
    }
}
