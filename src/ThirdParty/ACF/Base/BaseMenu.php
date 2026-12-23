<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Base;

use App\ThirdParty\ACF\Reusable\ReusableFields;
use Timber\Timber;
use Timber\Menu;
use StoutLogic\AcfBuilder\FieldsBuilder;

abstract class BaseMenu
{
    public static string $menuTitle;

    public static string $menuSlug;

    public static string $menuName;

    protected FieldsBuilder $fields;

    /** @var BaseMenu[] */
    protected static array $instances = [];

    /** @var array<string, Menu|null>|null */
    private static ?array $menus = null;

    public function __construct()
    {
        static::$instances[] = $this;
    }

    public static function register(): void
    {
        usort(static::$instances, static fn (BaseMenu $a, BaseMenu $b): int => strcmp($a::$menuSlug, $b::$menuSlug));

        foreach (static::$instances as $instance) {
            $instance->registerMenu();
            FieldGroups::add($instance::class, $instance->fieldGroup(...));
        }
    }

    /**
     * @return array<string, Menu|null>
     */
    public static function getMenus(): array
    {
        if (self::$menus !== null) {
            return self::$menus;
        }

        $menus = [];

        foreach (static::$instances as $instance) {
            $menus[$instance::$menuName] = Timber::get_menu($instance::$menuSlug);
        }

        if (did_action('wp') > 0) {
            self::$menus = $menus;
        }

        return $menus;
    }

    abstract protected function addFields(): void;

    private function registerMenu(): void
    {
        register_nav_menu(static::$menuSlug, static::$menuTitle);
    }

    /** @return array<string, mixed> */
    private function fieldGroup(): array
    {
        $this->fields = ReusableFields::setupGroup('Menu: ' . static::$menuTitle);

        $this->addFields();

        $this->fields->setLocation('nav_menu', '==', 'location/' . static::$menuSlug);

        return $this->fields->build();
    }
}
