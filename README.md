# TableQR — Restaurant QR Menu & Ordering System

**Table par QR, order seedha kitchen.** Har table par ek QR code: customer scan
karke menu dekhta hai, order karta hai, waiter bulata hai, WiFi password leta
hai, payment choose karta hai aur review deta hai. Order foran kitchen screen
par aata hai. Owner ko dashboard mein sales, orders, tables aur rating nazar
aati hai.

Banaya: **Murtaza Ali** — Rawalpindi, Pakistan (Byte Bite restaurant system ka tajurba).

---

## Features

**Customer (QR scan, app install nahi karni)**
- Digital menu categories ke saath, cart, bill + tax
- Payment choice: online / cash table par / counter
- Order status phone par: order mila → ban raha hai → tayyar → table par
- Waiter bulane ka button, WiFi password ek tap par
- Khana milne ke baad star rating + review

**Kitchen screen** (`/kitchen`)
- Live orders table number, items, note aur payment type ke saath
- Naye order par awaz (beep) + alert, waiter calls bhi yahin
- Status buttons: Banana shuru → Tayyar → Table par bhej diya

**Owner dashboard** (`/owner`, password protected)
- Aaj ki sales, orders, chal rahe orders, rating
- Popular items, busy tables, recent reviews
- Menu add/edit/delete, prices badalna, item available/unavailable
- Settings: restaurant naam, WiFi, tax %, tables ki tadaad
- Orders list, served order ko "Paid" mark karna

**QR codes** (`/qr-print`) — har table ka print-ready QR card.

---

## Install (Roman Urdu guide)

### Zaroorat
- Ek computer/laptop ya chhota PC restaurant mein (ya cloud hosting)
- [Node.js](https://nodejs.org) version 18 ya naya (free hai)
- Restaurant ka WiFi — customer aur kitchen ek hi network par hon to best hai

### Steps
1. Is folder ko computer par copy karein.
2. Folder mein terminal/command prompt khol kar chalain:
   ```
   npm install
   npm start
   ```
3. Screen par address nazar aayega, masalan `http://192.168.1.10:3000`
4. **Owner login:** `http://192.168.1.10:3000/owner`
   - Default password: **`admin123`**
   - Password badalne ke liye start is tarah karein:
     - Windows (PowerShell): `$env:OWNER_PASSWORD="apna-password"; npm start`
     - Linux/Mac: `OWNER_PASSWORD=apna-password npm start`
5. Owner → Settings mein restaurant ka naam, WiFi password, tax aur
   tables ki tadaad set karein.
6. Owner → Menu & Prices mein apna asal menu aur prices daalein.
7. **QR print:** `http://192.168.1.10:3000/qr-print` khol kar print karein,
   har card kaat kar usi number ki table par lagayein.
8. **Kitchen:** kitchen ke tablet/TV/computer par `/kitchen` khol kar chhor dein.

### Roz ka istemal
- Subah computer on karke `npm start` chalain, bas.
- Customer QR scan karega — menu usi table number ke saath khulega.
- Data `data/db.json` file mein save hota hai. Backup ke liye is file ki
  copy kabhi kabhi alag rakh lein.
- Menu/price badalna ho to Owner dashboard se — printing ka kharcha khatam.

### Internet par lagana ho to
Kisi bhi Node hosting (Railway, Render, VPS waghera) par ye folder upload karke
`npm start` chalain, `PORT` aur `OWNER_PASSWORD` environment variables set
karein, phir apne domain se QR print karein. Online payment (JazzCash /
EasyPaisa / card) client ke apne merchant account se alag se jorri jati hai.

---

## Project structure

```
tableqr/
├── server.js            # Express server + saari APIs
├── package.json
├── data/
│   ├── seed.json        # Sample menu (16 items) + 12 tables
│   └── db.json          # Live data (pehli run par banta hai)
└── public/
    ├── customer.html    # QR scan par khulne wala menu/order page
    ├── kitchen.html     # Kitchen live orders screen
    ├── owner.html       # Owner dashboard (login)
    ├── qr-print.html    # Print-ready table QR cards
    ├── css/style.css
    └── js/              # customer.js, kitchen.js, owner.js
```

## APIs (short list)
`GET /api/menu` • `GET /api/settings` • `POST /api/orders` •
`GET /api/orders/:id` • `PATCH /api/orders/:id/status` •
`POST /api/waiter-call` • `POST /api/reviews` •
`GET /api/kitchen/orders` • `POST /api/login` •
`GET /api/owner/dashboard` • menu CRUD `/api/owner/menu` •
`PUT /api/owner/settings` • `PUT /api/owner/tables` • `GET /api/qr/:table`

Order status flow: `new → preparing → ready → served → paid` (ya `cancelled`).

## License
Private — Murtaza Ali ke client installs ke liye. Har restaurant ke liye
menu, naam aur branding badal kar install karein.
