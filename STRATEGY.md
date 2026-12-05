# Strategy

The entry is a single 1024×1024 procedural portrait of a honey-and-cream spaniel puppy peeking over a seafoam crocheted blanket. The design optimizes the judge's first glance in this order:

1. **Immediate aww response:** oversized moist brown eyes with layered catchlights, a small glossy nose, a tiny tongue, rounded baby proportions, and a ten-degree inquisitive head tilt.
2. **Readable silhouette at thumbnail size:** the puppy fills most of the frame, with long caramel ears framing a pale face and two small paws visible over the blanket edge.
3. **Craft in still inspection:** supersampled rasterization, tapered fur strokes, warm rim light, soft contact shadows, crochet stitches, scalloped blanket edging, and a small paw motif stitched into the fabric.
4. **Originality through a specific scene:** rather than a floating generic mascot, the puppy is tucked into a handmade mint blanket in warm morning light with faint paw-print bokeh behind it.
5. **Harness fit:** the image is deterministic, uses no network or external assets, runs within a few seconds on Node 22, and writes only `/output/entry.png` through `MAKEFUN_OUTPUT_DIR`.

The renderer is split into focused modules: color/gradient utilities, a small vector rasterizer, a deterministic PNG encoder, scene construction, puppy anatomy, and final crop/color finishing.
