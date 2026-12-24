<?php

declare(strict_types=1);

namespace App\Search;

final class SearchSynonyms
{
    /** @var list<list<string>> */
    private const array SAME = [
        ['kip', 'chicken'],
        ['rund', 'rundvlees', 'beef'],
        ['kalf', 'kalfsvlees'],
        ['lam', 'lamsvlees'],
        ['shoarma', 'shawarma', 'sjoarma'],
        ['patat', 'patatje', 'friet', 'frieten', 'frietjes', 'frites'],
        ['vega', 'vegetarisch', 'vegetarische', 'vegetarian', 'veggie'],
        ['turkse pizza', 'lahmacun'],
        ['wrap', 'wraps', 'durum'],
        ['broodje', 'broodjes', 'sandwich'],
        ['burger', 'hamburger'],
        ['cheeseburger', 'kaasburger'],
        ['wings', 'vleugels', 'kippenvleugels', 'kipvleugels'],
        ['sis', 'spies', 'spiesje', 'shish'],
        ['spareribs', 'ribs', 'ribbetjes'],
        ['champignons', 'champignon', 'paddenstoelen', 'paddenstoel', 'mushroom'],
        ['kaas', 'cheese'],
        ['pittig', 'pittige', 'spicy', 'pikant', 'jalapeno'],
        ['dranken', 'drank', 'drinken', 'drankje', 'frisdrank', 'fris'],
        ['ice tea', 'ijsthee'],
        ['energy', 'energiedrank', 'energydrank'],
        ['nagerechten', 'nagerecht', 'toetje', 'dessert'],
        ['pakket', 'pakketten', 'deal', 'menu', 'aanbieding'],
    ];

    /** @var array<string, list<string>> */
    private const array ALSO_FINDS = [
        'kebab' => ['doner'],
        'vis' => ['tonijn', 'garnalen', 'mosselen', 'ansjovis'],
        'rundvlees' => ['rosbief', 'biefstuk'],
        'beef' => ['rosbief', 'biefstuk'],
    ];

    /**
     * @return list<SearchSynonym>
     */
    public static function all(): array
    {
        $synonyms = [];
        foreach (self::SAME as $words) {
            foreach ($words as $word) {
                $synonyms[] = new SearchSynonym($word, array_values(array_diff($words, [$word])));
            }
        }
        foreach (self::ALSO_FINDS as $word => $found) {
            $synonyms[] = new SearchSynonym($word, $found);
        }

        return $synonyms;
    }
}
