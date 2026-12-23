<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Base;

use App\ThirdParty\ACF\Reusable\ReusableFields;
use StoutLogic\AcfBuilder\FieldsBuilder;

abstract class BaseOptions
{
    public static string $pageTitle;

    public static string $menuTitle;

    public static string $menuSlug;

    protected FieldsBuilder $fields;

    protected bool $isMain;

    /** @var BaseOptions[] */
    protected static array $instances = [];

    public function __construct()
    {
        static::$instances[] = $this;

        if ($this->isMain) {
            acf_add_options_page([
                'menu_slug' => static::$menuSlug,
                'menu_title' => static::$menuTitle,
                'page_title' => static::$pageTitle,
                'redirect' => false,
                'capability' => 'manage_options',
            ]);
        }
    }

    public static function register(): void
    {
        usort(static::$instances, static fn (BaseOptions $a, BaseOptions $b): int => strcmp($a::$menuSlug, $b::$menuSlug));

        foreach (static::$instances as $instance) {
            $instance->registerOptions();
            FieldGroups::add($instance::class, $instance->fieldGroup(...));
        }
    }

    abstract protected function getParentSlug(): string|null;

    abstract protected function addFields(): void;

    private function registerOptions(): void
    {
        if ($this->isMain) {
            return;
        }

        acf_add_options_sub_page([
            'menu_title' => static::$menuTitle,
            'page_title' => static::$pageTitle,
            'menu_slug' => 'acf-options-' . static::$menuSlug,
            'parent_slug' => $this->getParentSlug(),
            'capability' => 'manage_options',
        ]);
    }

    /** @return array<string, mixed> */
    private function fieldGroup(): array
    {
        $this->fields = ReusableFields::setupGroup('Options: ' . static::$menuTitle);

        $this->addFields();

        if ($this->isMain) {
            $this->fields->setLocation('options_page', '==', static::$menuSlug);
        } else {
            $this->fields->setLocation('options_page', '==', 'acf-options-' . static::$menuSlug);
        }

        return $this->fields->build();
    }
}
