# Vadivam Internal

Private Figma workflow for maintaining Vadivam's source frames and publishable Community library.

## Use it

1. Run `bun run figma:build` from the repository root.
2. In Figma, choose **Plugins → Development → Import plugin from manifest…**.
3. Select `apps/vadivam-internal/manifest.json`.
4. Run **Vadivam Internal** in the Vadivam Icons file.

The plugin has six tabs: **Create**, **Replace**, **Arrange**, **Rename**, **Audit**, and **Library**. The header shows the bundled Lucide version and how many Lucide icons the file already has; the refresh button rescans every page. The batch size, column count, and last open tab are saved per user with Figma's client storage.

## Create or update the Community library

In the **Library** tab, choose **Create library** to generate one `Vadivam Icons` component set from every SVG in the root `icons/`, `icons-solid/`, and `icons-duotone/` folders. Each canonical icon is three 24×24 variants under the searchable **Icon** property, one per **Style**: `Outline`, `Solid`, and `Duotone`. The component set is a simple white horizontal auto-layout frame with wrapping enabled, exactly 40 icons per row, 24 px padding, and 24 px horizontal and vertical gaps.

All library text is short and public facing. The component set has a one-line usage note linked to the Vadivam site. Each variant's description lists its category titles and Lucide search tags from the root `metadata/lucide.json`, and links to its icon page, such as `https://vadivam.praveenjuge.com/icons/align-center-vertical`.

After changing `icons/`, rebuild and run the internal plugin in the library file, then choose **Update library**. Existing main components are updated in place so published instances keep their component identities, new canonical icons are added in alphabetical order, and custom or retired variants are retained. A library made before solid icons keeps each outline component, which gains `Style=Outline`, and gets its solid variant beside it. If the page contains multiple plugin-generated sets, select the intended set before updating it. Selecting the set or one of its variants also shows an **Update icon library** button in Figma's properties panel, which runs the same update.

The latest stable canonical Lucide icon names and the default popularity order from [lucide.dev/icons](https://lucide.dev/icons/) are stored in the root `metadata/` folder and bundled into the plugin, so Figma does not depend on cross-origin network access. Popularity follows Lucide's icon-page visitor ranking over the previous 12 months. The plugin scans every page for top-level `24×24` frames named after a Lucide icon in any spelling (`ArrowRight`, `arrow_right`, or a deprecated name such as `alert-circle` all count), and the **Create** tab makes frames for the next missing Lucide names on the current page with the canonical white fill, visible red `2 px` grid, SVG export settings, `40 px` column step, and `72 px` row step. New batches wrap at the column count set in **Arrange**.

From the repository root, `bun run icons:metadata -- /path/to/lucide-release-checkout` refreshes the tags, categories, and deprecated aliases in `metadata/lucide.json` and `metadata/lucide-aliases.json`, and `bun run icons:rankings -- /path/to/lucide-release-checkout` refreshes the official popularity order in `metadata/lucide-rankings.json`. The checkout must be on an exact stable Lucide release tag, and `bun run icons:check` fails until every Lucide file is for the pinned release.

**Replace** swaps new artwork into icon frames and adds the ones that are missing. Choose **Choose SVGs**, pick one or more 24×24 SVG files, and each file replaces the layers inside the top-level 24×24 frame on the current page with the same name. Names match in any format on either side, so `ArrowRight.svg`, `arrow_right.svg`, and `arrow-right.svg` all replace the `arrow-right` frame, and so does a frame named `ArrowRight`. The frame keeps its position, fill, grid, and export settings. A file with no matching frame gets a new icon frame, set up like the ones **Create** makes, and the page's icon frames are sorted A–Z with the **Arrange** column count so the new icon lands in its place. Files whose icon is on another page, SVGs that aren't 24×24, and instances are skipped and listed with the reason; the replaced and added frames are selected and the whole replace is one undo step.

**Arrange** sorts every top-level 24×24 icon frame on the page A–Z into a grid. Pick the number of columns (1–100, default 40) with the stepper or the 10 / 20 / 32 / 40 presets; the preview shows the resulting rows before you apply it. It works on its own: frames with deprecated or unknown names are arranged too, so you don't need to audit or rename first.

**Rename** lists every 24×24 icon frame on the page whose name isn't a current Lucide name, with up to three ideas for each. Exact fixes come first and stand alone: Lucide's own renames (`alert-circle` → `circle-exclamation-point`) and format fixes (`ArrowRight`, `arrow_right`, `search-icon` → the kebab-case name). Otherwise ideas come from reordered words, Lucide search tags (`close` → `x`), close spellings, and similar names. Click an idea to rename that frame, click a frame name to select it, or choose **Rename all** to apply every exact fix whose name isn't already used in the file. Ideas already used by another frame are shown but can't be applied, so a rename never creates a duplicate.

**Audit** checks every icon frame for canonical Lucide naming, the exact kebab-case name its exported SVG needs (so `ArrowRight` asks for `arrow-right`), including a replacement warning for deprecated aliases, `24×24` size, no background fill or layout guides, stroke-only artwork, zero corner radius, `2 px` stroke weight, round caps and joins, and zero rotation. Auditing also normalizes every stroked artwork layer name to `Vector` and automatically makes its stroke endpoints round. Zero corner radius is intended: corners are drawn into the vector geometry, and the 60% corner smoothing comes from `bun run icons:optimize`, so after optimizing, use **Replace** with the updated `icons/` files to bring the smoothed artwork back into Figma. Click a frame name in the results to select it on the canvas.

## Add new icons from GitHub or npm

Icons added to the repository after this plugin build can go straight into this file as icon frames without rebuilding. In the **Replace** tab, under **New from GitHub or npm**, pick a source and choose **Check for new icons**:

- **GitHub main** resolves `main` to one commit, lists `icons/` at that commit through the GitHub API, and downloads only the missing SVGs from `raw.githubusercontent.com` at the same commit.
- **npm latest** resolves the `vadivam` package's `latest` tag to an exact version and reads that version's `dist/sprite.svg` from jsDelivr.

The plugin lists every icon that no top-level 24×24 frame in the file has yet, on any page. A frame counts under any spelling of its name, so `ArrowRight`, `arrow_right`, and deprecated aliases like `alert-circle` all match. **Add** creates a frame on the current page for each one, set up like the ones **Create** makes with the downloaded artwork inside, and sorts the page's icon frames A–Z with the **Arrange** column count so they land in place. Existing frames keep their artwork and are never changed, so edits made in Figma are safe; no component library is needed. Downloads are untrusted: names must be kebab-case, and each SVG must be a 24×24 path-only drawing with no scripts, styles, links, or other elements, or it is skipped and listed with the reason. The whole add is one undo step. These are the plugin's only network requests, and the manifest allows only those four hosts.

## Solid and duotone icons

A page whose name contains `Duotone` holds duotone icons, where one layer with an opacity may be a filled second tone. Solid icons live on their own page: any page whose name contains `Solid`. Their frames have the same names as the outline frames, so the two styles never clash. Every tab works on the current page's style: **Create** and **Replace** look for names only on pages of that style, **New from GitHub or npm** reads `icons-solid/` on GitHub or `dist/solid/sprite.svg` from npm, and **Audit** checks a Solid page for filled artwork with no strokes instead of 2 px round strokes with no fill.

