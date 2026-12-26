const params = new URLSearchParams(location.search);
const TABLE = params.get('table') || '1';
let settings = {}, menu = [], cart = {}, activeCat = 'Sab', currentOrder = null, rating = 5, pollTimer = null;
const $ = id => document.getElementById(id);
const money = n => `${settings.currency || 'Rs'} ${Number(n).toLocaleString('en-PK')}`;
function toast(msg){ const t=$('toast'); t.textContent=msg; t.style.display='block';
  setTimeout(()=>t.style.display='none',3200); }

async function init(){
  $('tableBadge').textContent = 'Table ' + TABLE;
  $('sheetTable').textContent = 'Table ' + TABLE;
  settings = await (await fetch('/api/settings')).json();
  $('restName').textContent = settings.restaurantName || 'Restaurant';
  $('tagline').textContent = settings.tagline || '';
  document.title = (settings.restaurantName||'TableQR') + ' — Table ' + TABLE;
  menu = await (await fetch('/api/menu')).json();
  renderCats(); renderMenu(); renderCart();
}
function renderCats(){
  const cats = ['Sab', ...new Set(menu.map(m=>m.category))];
  $('cats').innerHTML = cats.map(c =>
    `<button class="${c===activeCat?'on':''}" onclick="setCat('${c.replace(/'/g,"\\'")}')">${c}</button>`).join('');
}
function setCat(c){ activeCat=c; renderCats(); renderMenu(); }
function renderMenu(){
  const list = menu.filter(m => activeCat==='Sab' || m.category===activeCat);
  $('menu').innerHTML = list.map(m => {
    const q = cart[m.id] || 0;
    const ctrl = q === 0
      ? `<button class="add" onclick="changeQty('${m.id}',1)">+ Add</button>`
      : `<div class="qty"><button onclick="changeQty('${m.id}',-1)">−</button><b>${q}</b><button onclick="changeQty('${m.id}',1)">+</button></div>`;
    return `<div class="item"><div><h3>${m.name}</h3><p>${m.description||''}</p>
      <div class="price">${money(m.price)}</div></div>${ctrl}</div>`;
  }).join('') || '<div class="empty">Is category mein kuch nahi</div>';
}
function changeQty(id, d){
  cart[id] = Math.max(0, (cart[id]||0) + d);
  if (!cart[id]) delete cart[id];
  renderMenu(); renderCart();
}
function cartLines(){
  return Object.entries(cart).map(([id,qty]) => {
    const m = menu.find(x=>x.id===id); return {...m, qty};
  }).filter(l=>l.name);
}
function renderCart(){
  const lines = cartLines();
  const count = lines.reduce((s,l)=>s+l.qty,0);
  const sub = lines.reduce((s,l)=>s+l.price*l.qty,0);
  $('cartCount').textContent = count ? `${count} item${count>1?'s':''} cart mein` : 'Cart khaali hai';
  $('cartTotal').textContent = money(sub);
  $('orderBtn').disabled = !count;
}
function openSheet(){
  const lines = cartLines(); if(!lines.length) return;
  const sub = lines.reduce((s,l)=>s+l.price*l.qty,0);
  const tax = Math.round(sub * (settings.taxPercent||0) / 100);
  $('billLines').innerHTML = lines.map(l =>
    `<div class="row"><span>${l.name} × ${l.qty}</span><b>${money(l.price*l.qty)}</b></div>`).join('');
  $('subTotal').textContent = money(sub);
  $('taxLabel').textContent = `Tax (${settings.taxPercent||0}%)`;
  $('taxAmt').textContent = money(tax);
  $('grandTotal').textContent = money(sub+tax);
  $('sheet').classList.add('open');
}
function closeSheet(){ $('sheet').classList.remove('open'); }
async function placeOrder(){
  const payment = document.querySelector('input[name=pay]:checked').value;
  const res = await fetch('/api/orders', { method:'POST',
    headers:{'Content-Type':'application/json'},
    body: JSON.stringify({ table: TABLE, payment,
      name: $('custName').value, note: $('custNote').value,
      items: cartLines().map(l=>({id:l.id, qty:l.qty})) })});
  if(!res.ok){ toast('Order nahi gaya, dobara try karein'); return; }
  currentOrder = await res.json();
  cart = {}; renderMenu(); renderCart(); closeSheet();
  $('statusSheet').classList.add('open');
  updateSteps(currentOrder.status);
  clearInterval(pollTimer);
  pollTimer = setInterval(pollOrder, 4000);
  toast('Order kitchen ko bhej diya gaya');
}
async function pollOrder(){
  if(!currentOrder) return;
  const o = await (await fetch('/api/orders/'+currentOrder.id)).json();
  currentOrder = o; updateSteps(o.status);
  if(o.status==='served' || o.status==='paid'){
    clearInterval(pollTimer);
    $('reviewBox').style.display='block'; renderStars();
  }
}
function updateSteps(status){
  const order = ['new','preparing','ready','served'];
  const idx = status==='paid' ? 3 : order.indexOf(status);
  document.querySelectorAll('#steps .step').forEach((el,i)=>{
    el.classList.toggle('done', i<=idx);
  });
  const msgs = { new:'Kitchen ko order mil gaya hai.',
    preparing:'Aap ka khana ban raha hai…',
    ready:'Khana tayyar hai, table par aa raha hai!',
    served:'Khana table par pohanch gaya. Maze karein!',
    paid:'Payment ho gayi. Shukriya!' };
  $('statusText').textContent = msgs[status] || status;
}
async function callWaiter(){
  await fetch('/api/waiter-call', { method:'POST',
    headers:{'Content-Type':'application/json'},
    body: JSON.stringify({ table: TABLE })});
  toast('Waiter ko bula liya gaya hai — Table ' + TABLE);
}
function showWifi(){
  toast(`WiFi: ${settings.wifiName||''}  •  Password: ${settings.wifiPassword||''}`);
}
function renderStars(){
  $('stars').innerHTML = [1,2,3,4,5].map(i =>
    `<span class="${i<=rating?'on':''}" onclick="rating=${i};renderStars()">★</span>`).join('');
}
async function sendReview(){
  await fetch('/api/reviews', { method:'POST',
    headers:{'Content-Type':'application/json'},
    body: JSON.stringify({ table: TABLE, rating,
      comment: $('reviewComment').value,
      orderId: currentOrder ? currentOrder.id : '' })});
  $('reviewBox').style.display='none';
  toast('Review ke liye bohat shukriya!');
}
init();
