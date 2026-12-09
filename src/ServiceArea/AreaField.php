<?php

declare(strict_types=1);

namespace App\ServiceArea;

enum AreaField: string
{
    case Kind = 'area_kind';
    case Municipality = 'area_municipality';
    case Latitude = 'area_latitude';
    case Longitude = 'area_longitude';
    case Residents = 'area_residents';
    case ResidentsYear = 'area_residents_year';
    case Intro = 'area_intro';
    case Products = 'area_products';
}
