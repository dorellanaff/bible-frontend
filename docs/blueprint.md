# Lamp

Spanish-language Bible reader, installable as a PWA ("Salmos 119:105").

## Stack

- Next.js 15, React 18, TypeScript
- Tailwind CSS (`tailwind.config.ts`), shadcn/Radix components, lucide icons
- IndexedDB (`idb`) for local data, `next-pwa` for the service worker
- Firebase Authentication (Google sign-in), see `AUTH_SETUP.md`
- Bible data and highlight sync from the backend set in `src/lib/api.ts`

## Features

- **Books and chapters:** Old and New Testament tabs, book name filter, chapter drawer.
- **Reader:** numbered verses, section headings, reference letters, reading progress bar. Horizontal swipe changes chapter.
- **Feed mode (mobile, optional):** one verse per screen.
- **Verse actions:** copy, compare versions, concordance, highlight in five colors, share.
- **Search:** searches the chapters of the current version that are stored on the device.
- **Offline:** marking a version as downloaded stores the current chapter and each chapter read afterwards. It does not fetch the whole version. `/offline` is the fallback page.
- **Accounts:** highlights work without signing in. Signing in syncs them across devices.
- **Settings:** text size (80% to 150%), feed mode, light, dark or system theme, data refresh.

## Layout

- Mobile: book selection and reading are separate views, with a bottom bar for chapter navigation.
- Large screens: book list on the left, reader on the right.

## Style

Source of truth: `tailwind.config.ts` and `src/app/globals.css`.

| Use | Font | Tailwind class |
| --- | --- | --- |
| Interface | Inter | `font-body` |
| Titles | Literata | `font-headline` |
| Verse text | Literata | `text-readable` (CSS class) |
| Loading screen | Playfair Display | `font-display` |

| Token (HSL) | Light | Dark |
| --- | --- | --- |
| `--background` | `36 30% 96%` | `24 10% 6%` |
| `--foreground` | `20 14% 4%` | `210 40% 98%` |
| `--card` | `40 33% 99%` | `24 9% 9%` |
| `--primary` | `25 85% 40%` | `34 85% 62%` |
| `--muted-foreground` | `24 10% 38%` | `30 12% 72%` |
| `--border` | `32 18% 84%` | `24 7% 22%` |
