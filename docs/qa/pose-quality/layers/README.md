# Character object layer audit

Each of Sakura, Aoi, Yuzuki and Rin has 11 editable, nonempty object PNGs registered to the original 1254 × 1254 canvas. The `*-parts.png` sheets show each actual extracted object; `*-objects.png` shows source pixel ownership. `report.json` records object pixel counts and reconstruction checks.

The masks are registered individually to the pose, hair, clothes and accessories in each painting. Sakura separates both hands, the raised arm, puff sleeve, extended forearm, skirt and crossed legs. Aoi separates the ponytail, cape, both sleeves/hands, skirt and boots/legs. Yuzuki separates the stool, skirt, crossed legs, sleeves and both sides of the long hair; the book and its gripping hands stay together. Rin separates the salute and extended arms/hands, the two trouser sections and each lower leg/shoe.

These are visible painted surfaces extracted from the supplied illustrations. Hidden joints and occluded skin are not invented or repainted. Head layers include their original faces and front hair. Adjacent objects therefore use the same continuous pose deformation so their complementary cut boundaries remain attached.

Every original pixel with nonzero alpha belongs to exactly one layer. Absent pixels use transparent black. The disjoint raw RGBA composite reconstructs the original exactly, and no layer contains half of the source illustration. Tiny alpha speckles already in the source are preserved rather than silently removed.

Reproduce the production PNGs and audit evidence with:

```sh
node --import tsx scripts/package-example-layers.ts
node --import tsx --test src/core/pose-parts.test.ts
```
