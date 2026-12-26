# The Menu Board by Hand

**For**: the final round | **Part**: [P24](../plan.md) | **Date**: 2026-12-26

A browser test cannot do or judge the lines below. Do them once on the local shop, on `/menu-tv/`. The other scenarios of the [spec](../spec.md) have a test in `shop/tests/e2e/menu-designs/`; the number of the scenario stands in the name of the test.

| Scenario | Do | Right when | Done |
| --- | --- | --- | --- |
| 1.3 | Swipe through the screens of a card with a finger, on a real iPhone and an Android phone | One screen per swipe; scrolling the page up and down still works on top of a card | |
| 1.4 | In the viewer: two fingers apart and together, a double tap, a single tap, a swipe to the next page | It grows at the fingers up to 4 times; after a double tap it stays large; a tap makes it fit; a swipe goes one page on | |
| 1.4 | In the viewer on a trackpad: pinch, and swipe sideways with two fingers | The page grows at the pointer; a swipe stops at one page, also after it was enlarged | |
| 1.4 | Enlarge to 400% on a computer | The letters are sharp after a moment, and moving stays smooth | |
| 1.4 | Close the viewer with the back button of a phone | The board is still there, at the same place | |
| 2.1 | Look at all six designs in dark | Every text can be read | |
| 3.4 | Open a bundle on Windows, a Mac and an iPhone | Every file opens under its own name | |
| 3.1 | Download everything on a phone | The bundle is saved, and the page does not close by itself | |
| Edge case | Put screens on the receipt without "reduced motion" | A small screen flies to the receipt, on a phone to the bar at the bottom | |
| Edge case | Unpublish all designs on the local shop | "Er staan nu geen ontwerpen klaar.", without a receipt | |
| Edge case | Stop Medusa on the local shop, and open the page after its cache is gone | "Het menu kon niet worden geladen." with "Opnieuw proberen" | |
| Look | Put the page of today and the new one next to each other at 390, 1024 and 1440 pixels | No difference that is not on the owner's list | |
