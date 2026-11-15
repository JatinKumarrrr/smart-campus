# 0006: QR generation

**Card:** P1-T3 · **Date:** 2026-11-15 · **Status:** Approved by the project owner, awaiting PR review

No LOCKED decision changes here. The routes are exactly the three in SDLC §15, and the schema is unchanged.

## 1. Endpoints

All three are **Admin only** (technician → 403, no login → 401), because SDLC §15 lists them under "Admin master data". Login is checked first, then the role, then the id.

| Method | Path | Returns |
| --- | --- | --- |
| GET | `/api/rooms/:id/qr` | `{ data: { url, pngDataUrl } }` |
| GET | `/api/assets/:id/qr` | `{ data: { url, pngDataUrl } }` |
| GET | `/api/blocks/:id/qr-sheet` | `{ data: { block, rooms } }`, shape below |

An unknown id → 404. An id that is not a positive integer → 400.

## 2. URLs and images (`server/src/lib/qr.js`)

- Room: `${PUBLIC_APP_URL}/r/<qrToken>`. Asset: `${PUBLIC_APP_URL}/a/<qrToken>`.
- `PUBLIC_APP_URL` is read when the function is called. A trailing `/` on it is removed, so the URL never has `//r/`.
- The image is a PNG data URL (`data:image/png;base64,...`) from the `qrcode` package: error correction level M, margin 2, width 300 px, the same for every code.
- Single room and asset endpoints work for any row, including inactive rooms and retired assets. Only the block sheet leaves them out.

## 3. Block sheet response shape

```json
{
  "data": {
    "block": { "id": 1, "code": "32", "name": "Block 32" },
    "rooms": [
      {
        "id": 3,
        "floor": 2,
        "number": "204",
        "label": "Staff room",
        "url": "https://app.example/r/abc23def45",
        "pngDataUrl": "data:image/png;base64,...",
        "assets": [
          {
            "id": 7,
            "assetCode": "AC-32-204-01",
            "name": "Split air conditioner",
            "url": "https://app.example/a/xyz98mnp76",
            "pngDataUrl": "data:image/png;base64,..."
          }
        ]
      }
    ]
  }
}
```

- **Only active rooms** (`isActive: true`) and, inside them, **assets whose status is not `RETIRED`**. Assets with status `UNDER_MAINTENANCE` or `OUT_OF_SERVICE` are printed.
- Rooms are ordered by floor, then room number. Assets are ordered by `assetCode`.
- A block with no rooms returns `rooms: []`. It is not an error.
- The raw `qrToken` is not sent. The page only needs `url` and `pngDataUrl`.
- No pagination. A block holds tens of rooms, and the print page needs all of them at once.
- This shape is what P1-T6 (`/admin/qr-sheet/:blockId`) reads.

## 4. Structure

The shared master-data controller is not used (decision 0005 §4). QR has its own `qrService.js`, `qrController.js` and `routes/qr.js`. The controller reads the validated id, calls the service and sends `{ data }`. The rules above (what is left out, ordering) live in `qrService.js`.

## Package

`qrcode` **1.5.4**, exact, server only (SDLC §12). It adds `pngjs`, `dijkstrajs` and a few small helpers. `npm audit` stays at 23 warnings, and none are in these packages.
