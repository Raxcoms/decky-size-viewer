# Size Viewer

See storage information on game covers in your Steam library and library search results.

## Install

1. Install [Decky Loader](https://decky.xyz/).
2. Download the `size-viewer-<version>.zip` file from the [latest release](https://github.com/Raxcoms/decky-size-viewer/releases/latest).
3. In Decky Loader's developer settings, install the downloaded plugin ZIP.
4. Open **Size Viewer** in the Decky panel to choose what appears on your covers.

## Cover information

Choose the information to show separately for installed and uninstalled titles:

- **Installed size** includes the game directory and known Steam compatibility data, shader cache, and Workshop content.
- **Steam library location** shows the disk label or library path.
- **Required space** shows Steam's install-space estimate.
- **Download estimate** uses public depot metadata from Steam's local cache.

A locally installed title uses its installed information. A game installed on another computer can still show its local download and space estimates. The plugin saves the last known values for quick display and refreshes visible titles in the background.

To regenerate saved measurements, select **Clear cached data** at the bottom of the Size Viewer panel and confirm. The plugin then reloads information in the background.

Download estimates use the public branch, English language depots, and the game files and DLC your licenses include. When Steam reports the required space, the plugin uses it to match the Windows, Linux, or Android version that Steam would install and to adjust the estimate. Language choices, optional content, and stale metadata can still make the actual download different. Some games, mostly older ones, have no download size in Steam's metadata, so no estimate is shown.

For non-Steam shortcuts, Steam does not reliably identify the game directory. When compatibility or shader data is available, the plugin shows that known portion as **At least**; it cannot determine the full size or disk in every case.

## Sort your library

Enable **Custom sort options** in the Size Viewer panel, then open Steam's library sort menu and choose one of the Size Viewer options:

- **Download size** or **Required space** orders uninstalled games from largest to smallest, grouped by size.
- **Disk and installed size** groups locally installed games by disk and orders each group by size.

Size Viewer displays cached values first and refreshes information in the background while a custom sort is selected. Games without enough information appear in an unknown section. Download estimates and non-Steam shortcuts have the limitations described above. Choose a regular Steam sort to return to its normal ordering. Turn off **Custom sort options** to remove the Size Viewer options and use Steam's normal sorting.

When a download estimate is unavailable, download sorting uses the required install space as a fallback. This is an approximation and can be larger than the actual download.

If a Steam update prevents the custom sorts from working, Size Viewer disables them and shows a notification. You can try enabling them again after updating the plugin.

## Customize the overlay

In the Size Viewer panel:

1. Choose **Standard**, **Blur**, or **Text only** under **Styling**.
2. Choose a side for portrait and landscape covers under **Placement**.
3. Under **Accent**, select **Dynamic**, **Solid**, or **Hidden** separately for installed and uninstalled titles. Dynamic colors distinguish library disks and whether an uninstalled game fits on a mounted Steam library disk. Adjust the thickness when an accent is visible.
4. Enable **Advanced colors** to customize the selected style. Turning it off temporarily uses the defaults and preserves your saved colors. Use **Reset style colors** to restore that style's defaults after confirmation.

An unknown accent means the plugin cannot determine the disk or required space. Color and placement changes apply to library covers and owned titles in library search, not the Home page.

The panel follows Steam's language. English, Brazilian Portuguese, and European Portuguese are available; other languages use English.

## Build

Use Node.js 24, pnpm 9, and Python 3.10 or later:

```sh
pnpm install --frozen-lockfile
pnpm run check
pnpm run build
python3 -m unittest discover -s tests -v
node --experimental-strip-types --test tests/*.test.mts
```

GitHub Actions builds a development ZIP with the commit revision in its version. Releases are built and published from the default branch with the **Publish Size Viewer release** workflow, using the version in `package.json` and notes in `docs/releases/`.

