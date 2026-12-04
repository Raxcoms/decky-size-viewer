# Size Viewer

Show storage information on game covers in the Steam library with Decky Loader.

## Cover information

Size Viewer follows the Steam interface language. English, Brazilian Portuguese, and European Portuguese are available; other languages fall back to English.

Open Size Viewer in the Decky panel to choose which information appears:

- **Installed size** measures the game directory, Steam compatibility data, shader cache, and Workshop content. Measurements refresh after five minutes.
- **Steam library location** shows the drive name when Steam provides one, or the library path.
- **Required space** shows Steam's available pre-install requirement.
- **Download estimate** uses the public depot metadata in Steam's local cache.

Estimates use the public branch, English language depots, and the native Linux version when Steam reports one; otherwise they use Windows depots. Optional DLC, shared depots, language choices, Proton overrides, and stale or missing Steam metadata can change the actual sizes. Estimates may be unavailable for some games.

For non-Steam shortcuts, Steam does not reliably identify the game's own installation directory. When Steam compatibility or shader data is available, Size Viewer shows that known portion as **At least**. It does not guess the shortcut's total or drive.

## Change the overlay style

Open **Styling** in the Size Viewer panel to choose Standard, Material, Glass, Text only, or Solid. Choose separate positions for portrait and landscape covers. Turn on **Advanced colors** to adjust the colors available for that style. Color choices are saved separately for each style. Select **Reset style colors** to restore the selected style's defaults.

Size Viewer saves the last known values for faster display and checks visible titles again in the background. Download estimates use Steam's local metadata; Steam is responsible for updating that metadata.

## Build

Use Node.js 22 or later, pnpm 9, and Python 3.10 or later:

```sh
pnpm install --frozen-lockfile
pnpm run check
pnpm run build
python3 -m unittest discover -s tests -v
node --experimental-strip-types --test tests/*.test.mts
```

GitHub Actions creates a `size-viewer-<version>-ci.zip` plugin artifact for each build. The installed version includes the commit revision. Download the artifact from the workflow run and install the ZIP through Decky Loader's developer settings.

