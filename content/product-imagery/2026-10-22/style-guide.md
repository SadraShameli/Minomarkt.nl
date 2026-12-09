# Local product image demo

The initial demo covers three live products: Mino Creamy Beef Special, Chickenburger and Kippenbout schotel. Sources were fetched from production on 22 October 2026. No product or media settings have been changed.

The visual direction is realistic restaurant menu photography on a warm off-white tabletop. All images share an ivory plate, soft light from the upper left, gentle shadows, a square crop and enough space around the food. Viewing angles suit each dish so the pizza toppings and burger layers remain visible.

The recipe has priority over decorative styling. No unlisted garnish, sauce, cheese, side dish or ingredient is added. The creamy beef pizza uses the current cherry tomatoes and rosbief. The chickenburger contains breaded chicken breast, lettuce and mayonnaise. The chicken-leg platter shows fries, with no optional rice or sauce.

Generated images will be representative product images, based on these recipes. The demo does not claim to document dishes prepared in the restaurant.

The original branded packaging will be retained for drinks if a full catalogue image set is later requested. It should receive matched framing and background rather than regenerated labels.

`demo-briefs.json` contains the complete prompts and a per-product source fingerprint. The source record must be checked again before any future image assignment.

The three demo images have been generated using the built-in image_gen tool and saved in this directory. generation-manifest.json records their dimensions, checksums and recipe fingerprints. No API fallback was used.

The user approved the visual style of these samples on 22 October 2026, specifically the lighting, shadows and background. These raster images are the canonical visual references for subsequent products:

- Pizza: 1708-mino-creamy-beef-special-demo.png.
- Burger: 1503-chickenburger-demo.png.
- Plated meal: 1700-kippenbout-schotel-demo.png.

For every future product, load and inspect the closest reference image, then supply it to image_gen as the visual reference. Replace only the food using the current product recipe. Preserve the reference tabletop texture and colour, ivory plate design and placement, camera angle, framing, light direction, white balance, contrast and background shadows. Keep the same perceived photographic scale within each product family. Change the contact shadow only where the new food shape requires it. Do not restyle, add props, invent ingredients or independently reinterpret the scene from text alone.

Reusable instruction: Use the Minomarkt product-photo style lock in this guide. Use the matching demo image as the visual reference. Preserve the background, plate, framing, lighting, colour and shadow direction; change only the dish and its natural contact shadow. Follow the product's current ingredients exactly.

Generative edits can alter supposedly unchanged details. Compare each result against its reference before accepting it. When identical background pixels are a strict requirement, use a locked background layer and composite the new product and its contact shadow over it. Do not claim pixel identity from prompt instructions alone.

The user approved a universal salami preparation rule on 22 October 2026: all salami in product imagery must use large, flat half-circle slices, with a clear straight cut edge and one curved semicircular edge, approximately twice the width of the original small round slices. Use classic-pizzas/1532-pizza-dubbele-salami.png as the canonical visual reference for the salami shape, size and texture. Apply this to every current and future product containing salami, including mixed-meat pizzas. Do not change pepperoni into half-circles; pepperoni remains round. Preserve the recipe, other toppings and the existing product-photo style lock.

All calzone product images must have a light sprinkle of white sesame seeds, black sesame seeds and finely chopped parsley on top of the crust, as requested by the user on 22 October 2026. Preserve the folded calzone shape, exposed filling, cut end and approved photographic setup. This is a user-requested image topping correction; preserve the original production snapshot separately.

For Turkish pizza images only, use the latest user-requested flatbread-underneath presentation: one very thin Turkish lahmacun laid flat under all components, with the product-specific main filling on the left half and a separate salad section on the right half, side-by-side on top of the bread. The salad shows lettuce, onion, tomato, cucumber and red cabbage. Preserve the approved background, ivory plate, lighting, colour and framing. Use the finished category master as the layout reference for all variants. Meat variants use the user-confirmed plain minced-beef/tomato/onion/bell-pepper/parsley base; vegetarian products do not contain that meat base. The earlier separate rolled-bread concept is superseded. Record recipe interpretations and owner-specified presentation additions separately from immutable production snapshots. Keep both filling sections close together in the centre, leaving a clearly exposed paper-thin bread margin of about 10 to 15 percent toward every outer edge. The user approved this compact arrangement. Canonical category layout reference: turkish-pizzas/references/1411-flatbread-separated-v4.png.

For every Kapsalon-category product, including both doner boxes, the cold salad is served in its own separate small clear container beside the hot foil tray or paper cup. Never place cold lettuce, tomato, cucumber or raw salad onion in or on the hot product. Preserve actual cooked vegetables when they are part of a hot topping. The known Kapsalon salad contains lettuce, tomato, cucumber and onion. Preserve the approved photographic setup and use the corrected foil-tray and paper-box masters for their respective subfamilies. This packaging correction applies only to the eight Kapsalon-category products selected by the user.

All eight Kapsalon-category product images also include two separate open takeaway sauce cups beside the main product and its separate salad: a larger cup of white knoflooksaus and a noticeably smaller cup of red sambal. Keep both sauces in their own cups, with no sauce poured onto hot food or salad. This owner-requested category-wide packaging correction supersedes the earlier no-sauce image selection while the raw production option defaults remain preserved.

All burger buns must have white sesame seeds, black sesame seeds and a light garlic-oil glaze, as requested by the user on 22 October 2026. Apply this to all five burger products while preserving their individual current fillings and patty counts. Use the corrected seeded burger master for the category. This owner instruction supersedes the plain-bun presentation in the original Chickenburger demo.

Both Chicken wings portions must have a visibly crispy, craggy golden fried exterior. Preserve exactly six or twelve wing pieces for their respective products, with no unspecified sauce or garnish. Preserve the shared plate, background, lighting and framing. These image presentation overrides are recorded separately from the unchanged production snapshots.

All lamsshoarma product images must use slender irregular lamb strips, noticeably thinner and slightly longer than the earlier broad flat pieces. Aim for about half the previous strip width and roughly 15 percent more length, with browned edges and natural bends. Shoarma must remain visually distinct from broad kalfsdoner shavings. Apply this owner correction across wraps, Turkish pizzas and Kapsalon while preserving each product recipe, layout and packaging.

All actual schotels include the main dish, loose separate bread, separate salad, sauces and fries or rice, as confirmed by the owner. Depict the available fries choice, plain Turkish bread as a separate accompaniment, salad in its own container, and larger garlic/smaller sambal cups. This also applies to kipfilet and kippenbout despite their abbreviated descriptions. Per-kilo ribs remain meat only because they are not a schotel.

Kippenbout schotel specifically shows saffron rice instead of fries, per owner request. Preserve its loose bread,separate salad and two sauce cups. The source Rijst option remains unchanged; saffron preparation is an owner-confirmed image instruction.
