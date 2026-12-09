# Helium Startpage

A monochrome, pixel-terminal-inspired new-tab page for Chromium-based browsers, including Helium.

## Features

- Replaces the new-tab page with a terminal-inspired dashboard.
- Live clock and date.
- Search prompt with selectable search provider.
- Editable website shortcuts.
- Local scratchpad.
- Settings page with module toggles and three monochrome themes.
- Preferences stored with `chrome.storage.local`.

## Install in Helium

1. Download this repository (Code → Download ZIP) and extract it.
2. Open Helium's extensions page.
3. Enable Developer mode.
4. Choose **Load unpacked** and select the extracted `helium-startpages` folder.
5. Open a new tab. Use the **[ + ]** control in the top-right to open settings.

## Privacy

The extension requests only the `storage` permission. It does not include analytics, remote scripts, remote fonts, or background service workers. Search queries are sent to whichever search provider you select when you submit a search. Website shortcuts navigate to the URLs you configure.

## Development

The project is intentionally dependency-free:

- `manifest.json` — Manifest V3 extension configuration.
- `index.html`, `styles.css`, `app.js` — new-tab interface.
- `settings.html`, `settings.js` — preferences interface.

No build step is required.
