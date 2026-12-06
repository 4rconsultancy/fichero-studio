# Fichero Studio

**Easy label printing for the Fichero / AiYin D11s Bluetooth label printer**, the €20 label printer sold
at Action, among others. Open the app in your browser, pick what you want to print, type, and press Print.
No account, no installation and no tracking: everything runs locally in your browser.

### ▶ Open the app: **https://4rconsultancy.github.io/fichero-studio/**

<!-- screenshot: docs/screenshot.png -->

## Features

- **Ready-made label types**
  - Text: 1–3 lines plus an optional small line.
  - Address label.
  - QR codes for a contact card, WhatsApp chat, website and Wi‑Fi login.
  - Product label: name, price, and an EAN‑13 or Code 128 barcode.
  - Asset tag, with or without a QR code.
  - Image or logo.
- **Number series**: put `{n}` in any field (e.g. `IT-{n}`) and print `IT-001 … IT-250` in one go,
  with start, step and leading zeros. `{date}` inserts today's date.
- **Everything scales automatically** to the largest size that fits the label.
- **Printability check**: a traffic light shows whether the label will print well.
  - Warns when a QR code is too dense to scan, when text gets too small to read, or when a barcode doesn't fit.
  - Says how to fix it.
  - Printing is blocked when the result would be unusable.
- **Exact preview** on a realistic label, including the parts the printer physically cannot reach.
- **Two print-area modes**
  - *Maximum*: uses every printable dot.
  - *Centered*: slightly smaller, with equal margins on all sides.
- **Saved labels** with JSON import/export.
- **Languages**: English, Nederlands, Deutsch, Français.
- **Works offline** and installs as an app (PWA).
- **Agent and automation support**: a local MCP server and HTTP API for AI agents and scripts.
  See [`python/`](python/).

## Requirements

| | Supported |
|---|---|
| Browser | **Chrome, Edge, Opera** or another Chromium browser on Windows, macOS, Linux, ChromeOS, Android |
| Not supported | Safari, Firefox, and any browser on iPhone/iPad (no Web Bluetooth) |
| Printer | Fichero (Bluetooth name `FICHERO_xxxx`) / AiYin D11s |

**Install as an app:** open the link in Chrome or Edge and click the *Install* icon in the address bar,
or choose *Install Fichero Studio* from the browser menu. It then gets its own window and icon.

## Printable area (measured)

The printer has a 203 dpi head that is exactly **96 dots (12 mm)** wide. Labels are 12–15 mm high, so a
strip along the bottom edge of a 14 mm label can never be printed. The printer also starts printing
**1.5–2 mm after the start of each label**. It cannot feed backwards, so that strip stays white too.
Fichero Studio uses these measured values:

| Label | *Maximum* print area | *Centered* print area |
|---|---|---|
| 14 × 30 mm (default roll) | 28.0 × 12.0 mm | 26.0 × 10.75 mm |
| 14 × 40 mm | 38.0 × 12.0 mm | 36.0 × 10.75 mm |
| 14 × 50 mm | 48.0 × 12.0 mm | 46.0 × 10.75 mm |

### When is something "printable"?

| Element | Good | Warning | Not printable |
|---|---|---|---|
| QR code module | ≥ 3 dots (0.375 mm) | 2 dots | < 2 dots |
| Barcode bar | ≥ 2 dots | – | 1 dot |
| Text height | ≥ 1.25 mm | 0.9–1.25 mm | < 0.9 mm |

A QR code can never be bigger than 12 × 12 mm on this printer. That means a QR code holds roughly
70 characters comfortably. Fichero Studio picks the smallest QR version and error-correction level that
still fits, and uses the compact MeCard format for contacts.

## For developers

```bash
cd app
npm install
npm run dev      # http://localhost:5173 (Web Bluetooth works on localhost)
npm test         # unit tests for geometry, codes and series
npm run build
```

The code is organised like this:

- `app/src/core/`: framework-free engine.
  - `geometry.ts`: measured printable area.
  - `codes.ts`: QR fitting, Code 128, EAN‑13, and QR payloads for Wi‑Fi, WhatsApp, MeCard and URLs.
  - `render.ts`: auto-fit text, the printability checks, and 1‑bit rasterising.
  - `templates.ts`: field schemas, layouts and series.
  - `printer.ts`: the Web Bluetooth driver.
- `app/src/`: the Svelte 5 UI.
- `python/`: the MCP server and HTTP API for agents.

Every push to `main` is deployed to GitHub Pages by `.github/workflows/pages.yml`.

## Credits

The printer protocol was reverse-engineered by **[0xMH/fichero-printer](https://github.com/0xMH/fichero-printer)**
(MIT), and the [blog post](https://blog.dbuglife.com/reverse-engineering-fichero-label-printer/) explains how.
Fichero Studio is an independent project and is not affiliated with Fichero, Action or AiYin.

## License

MIT, see [LICENSE](LICENSE).

---

### 🇳🇱 Nederlands

Labels printen met de Fichero-labelprinter van de Action, rechtstreeks vanuit Chrome of Edge.

1. Open **https://4rconsultancy.github.io/fichero-studio/**.
2. Klik op *Verbinden* en kies je printer.
3. Kies een soort label, vul de velden in en klik op *Afdrukken*.

Je kunt de app installeren via het installatie-icoon in de adresbalk. Werkt niet in Safari, Firefox of op iPhone.

### 🇩🇪 Deutsch

Etiketten drucken mit dem Fichero-Etikettendrucker (Action), direkt aus Chrome oder Edge.

1. **https://4rconsultancy.github.io/fichero-studio/** öffnen.
2. Auf *Verbinden* klicken und den Drucker wählen.
3. Etikettentyp wählen, ausfüllen und auf *Drucken* klicken.

Über das Installationssymbol in der Adressleiste lässt sich die App installieren. Funktioniert nicht in Safari, Firefox oder auf dem iPhone.

### 🇫🇷 Français

Imprimez des étiquettes avec l'imprimante Fichero (Action), directement depuis Chrome ou Edge.

1. Ouvrez **https://4rconsultancy.github.io/fichero-studio/**.
2. Cliquez sur *Connecter* et choisissez l'imprimante.
3. Choisissez un type d'étiquette, remplissez les champs et cliquez sur *Imprimer*.

Vous pouvez installer l'application via l'icône dans la barre d'adresse. Ne fonctionne pas avec Safari, Firefox ni sur iPhone.
