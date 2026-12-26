/**
 * TableQR — Restaurant QR Menu & Ordering System
 * By Murtaza Ali (Rawalpindi, Pakistan)
 *
 * Run:  npm install && npm start
 * Customer:  http://<server-ip>:3000/?table=5   (QR code isi link ka banta hai)
 * Kitchen:   http://<server-ip>:3000/kitchen
 * Owner:     http://<server-ip>:3000/owner      (password: OWNER_PASSWORD, default admin123)
 */
const express = require('express');
const QRCode = require('qrcode');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const os = require('os');

const app = express();
const PORT = process.env.PORT || 3000;
const OWNER_PASSWORD = process.env.OWNER_PASSWORD || 'admin123';
const DB_FILE = path.join(__dirname, 'data', 'db.json');
const SEED_FILE = path.join(__dirname, 'data', 'seed.json');

app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// ---------- Database (simple JSON file, koi DB server nahi chahiye) ----------
let db;
function loadDb() {
  if (fs.existsSync(DB_FILE)) {
    db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  } else {
    db = JSON.parse(fs.readFileSync(SEED_FILE, 'utf8'));
    saveDb();
  }
}
function saveDb() {
  fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
}
loadDb();
const uid = () => crypto.randomBytes(6).toString('hex');
const now = () => new Date().toISOString();
const today = () => new Date().toISOString().slice(0, 10);

// ---------- Owner auth (simple token) ----------
const tokens = new Set();
function requireOwner(req, res, next) {
  const t = (req.headers.authorization || '').replace('Bearer ', '');
  if (!tokens.has(t)) return res.status(401).json({ error: 'Login required' });
  next();
}
app.post('/api/login', (req, res) => {
  if ((req.body || {}).password !== OWNER_PASSWORD)
    return res.status(401).json({ error: 'Ghalat password' });
  const token = crypto.randomBytes(24).toString('hex');
  tokens.add(token);
  res.json({ token });
});

// ---------- Public / customer APIs ----------
app.get('/api/settings', (req, res) => res.json(db.settings));
app.get('/api/menu', (req, res) =>
  res.json(db.menu.filter(m => m.available !== false)));
app.get('/api/tables', (req, res) => res.json(db.tables));

app.post('/api/orders', (req, res) => {
  const { table, items, payment, name, note } = req.body || {};
  if (!table || !Array.isArray(items) || !items.length)
    return res.status(400).json({ error: 'Table aur items zaroori hain' });
  const lines = [];
  for (const it of items) {
    const dish = db.menu.find(m => m.id === it.id);
    if (!dish) continue;
    const qty = Math.max(1, Math.min(50, parseInt(it.qty) || 1));
    lines.push({ id: dish.id, name: dish.name, price: dish.price, qty });
  }
  if (!lines.length) return res.status(400).json({ error: 'Valid items nahi mile' });
  const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
  const tax = Math.round(subtotal * (db.settings.taxPercent || 0) / 100);
  const order = {
    id: uid(), table: String(table), name: name || '', note: note || '',
    items: lines, subtotal, tax, total: subtotal + tax,
    payment: ['online', 'cash-table', 'counter'].includes(payment) ? payment : 'counter',
    status: 'new', createdAt: now(), updatedAt: now()
  };
  db.orders.push(order); saveDb();
  res.status(201).json(order);
});

app.get('/api/orders/:id', (req, res) => {
  const o = db.orders.find(x => x.id === req.params.id);
  if (!o) return res.status(404).json({ error: 'Order nahi mila' });
  res.json(o);
});

app.post('/api/waiter-call', (req, res) => {
  const { table, reason } = req.body || {};
  if (!table) return res.status(400).json({ error: 'Table zaroori hai' });
  const call = { id: uid(), table: String(table), reason: reason || 'Waiter chahiye',
                 status: 'open', createdAt: now() };
  db.waiterCalls.push(call); saveDb();
  res.status(201).json(call);
});

app.post('/api/reviews', (req, res) => {
  const { table, rating, comment, orderId } = req.body || {};
  const r = Math.max(1, Math.min(5, parseInt(rating) || 5));
  const review = { id: uid(), table: String(table || ''), rating: r,
                   comment: (comment || '').slice(0, 500), orderId: orderId || '',
                   createdAt: now() };
  db.reviews.push(review); saveDb();
  res.status(201).json(review);
});

// ---------- Kitchen APIs ----------
app.get('/api/kitchen/orders', (req, res) =>
  res.json(db.orders.filter(o => ['new', 'preparing', 'ready'].includes(o.status))
                    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))));
app.get('/api/kitchen/calls', (req, res) =>
  res.json(db.waiterCalls.filter(c => c.status === 'open')));

const FLOW = ['new', 'preparing', 'ready', 'served', 'paid'];
app.patch('/api/orders/:id/status', (req, res) => {
  const o = db.orders.find(x => x.id === req.params.id);
  if (!o) return res.status(404).json({ error: 'Order nahi mila' });
  const next = (req.body || {}).status;
  if (!FLOW.includes(next) && next !== 'cancelled')
    return res.status(400).json({ error: 'Ghalat status' });
  o.status = next; o.updatedAt = now(); saveDb();
  res.json(o);
});
app.patch('/api/waiter-call/:id/done', (req, res) => {
  const c = db.waiterCalls.find(x => x.id === req.params.id);
  if (!c) return res.status(404).json({ error: 'Call nahi mili' });
  c.status = 'done'; saveDb(); res.json(c);
});

// ---------- Owner APIs ----------
app.get('/api/owner/dashboard', requireOwner, (req, res) => {
  const todays = db.orders.filter(o => o.createdAt.slice(0, 10) === today()
                                       && o.status !== 'cancelled');
  const paid = todays.filter(o => ['served', 'paid'].includes(o.status));
  const popular = {};
  todays.forEach(o => o.items.forEach(i =>
    popular[i.name] = (popular[i.name] || 0) + i.qty));
  const busyTables = [...new Set(db.orders
    .filter(o => ['new', 'preparing', 'ready'].includes(o.status))
    .map(o => o.table))];
  const avgRating = db.reviews.length
    ? +(db.reviews.reduce((s, r) => s + r.rating, 0) / db.reviews.length).toFixed(1) : 0;
  res.json({
    date: today(),
    salesToday: paid.reduce((s, o) => s + o.total, 0),
    ordersToday: todays.length,
    activeOrders: db.orders.filter(o =>
      ['new', 'preparing', 'ready'].includes(o.status)).length,
    busyTables, avgRating, totalReviews: db.reviews.length,
    popular: Object.entries(popular).sort((a, b) => b[1] - a[1]).slice(0, 5)
             .map(([name, qty]) => ({ name, qty })),
    recentOrders: [...db.orders].slice(-20).reverse(),
    recentReviews: [...db.reviews].slice(-10).reverse()
  });
});

app.get('/api/owner/menu', requireOwner, (req, res) => res.json(db.menu));
app.post('/api/owner/menu', requireOwner, (req, res) => {
  const { name, category, price, description } = req.body || {};
  if (!name || !(price >= 0)) return res.status(400).json({ error: 'Name aur price zaroori' });
  const item = { id: uid(), name, category: category || 'Mains',
                 price: Number(price), description: description || '', available: true };
  db.menu.push(item); saveDb(); res.status(201).json(item);
});
app.put('/api/owner/menu/:id', requireOwner, (req, res) => {
  const item = db.menu.find(m => m.id === req.params.id);
  if (!item) return res.status(404).json({ error: 'Item nahi mila' });
  Object.assign(item, {
    name: req.body.name ?? item.name,
    category: req.body.category ?? item.category,
    price: req.body.price !== undefined ? Number(req.body.price) : item.price,
    description: req.body.description ?? item.description,
    available: req.body.available !== undefined ? !!req.body.available : item.available
  });
  saveDb(); res.json(item);
});
app.delete('/api/owner/menu/:id', requireOwner, (req, res) => {
  db.menu = db.menu.filter(m => m.id !== req.params.id); saveDb();
  res.json({ ok: true });
});

app.put('/api/owner/settings', requireOwner, (req, res) => {
  const allowed = ['restaurantName', 'tagline', 'wifiName', 'wifiPassword',
                   'currency', 'taxPercent', 'phone'];
  allowed.forEach(k => { if (req.body[k] !== undefined) db.settings[k] = req.body[k]; });
  saveDb(); res.json(db.settings);
});
app.put('/api/owner/tables', requireOwner, (req, res) => {
  const count = Math.max(1, Math.min(100, parseInt(req.body.count) || db.tables.length));
  db.tables = Array.from({ length: count }, (_, i) => ({ number: i + 1 }));
  saveDb(); res.json(db.tables);
});
app.get('/api/owner/orders', requireOwner, (req, res) =>
  res.json([...db.orders].reverse()));

// ---------- QR codes (print page) ----------
app.get('/api/qr/:table', async (req, res) => {
  const base = req.query.base || `${req.protocol}://${req.get('host')}`;
  const url = `${base}/?table=${encodeURIComponent(req.params.table)}`;
  try {
    const png = await QRCode.toBuffer(url, { width: 600, margin: 2 });
    res.type('png').send(png);
  } catch (e) { res.status(500).json({ error: 'QR nahi ban saka' }); }
});

// ---------- Pages ----------
app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'public', 'customer.html')));
app.get('/kitchen', (req, res) => res.sendFile(path.join(__dirname, 'public', 'kitchen.html')));
app.get('/owner', (req, res) => res.sendFile(path.join(__dirname, 'public', 'owner.html')));
app.get('/qr-print', (req, res) => res.sendFile(path.join(__dirname, 'public', 'qr-print.html')));

app.listen(PORT, '0.0.0.0', () => {
  const nets = os.networkInterfaces();
  let ip = 'localhost';
  for (const list of Object.values(nets))
    for (const n of list || [])
      if (n.family === 'IPv4' && !n.internal) ip = n.address;
  console.log(`\nTableQR chal raha hai:  http://${ip}:${PORT}`);
  console.log(`Customer (table 5):     http://${ip}:${PORT}/?table=5`);
  console.log(`Kitchen screen:         http://${ip}:${PORT}/kitchen`);
  console.log(`Owner dashboard:        http://${ip}:${PORT}/owner`);
  console.log(`QR print page:          http://${ip}:${PORT}/qr-print\n`);
});
