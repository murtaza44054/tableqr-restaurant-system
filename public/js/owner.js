const $ = id => document.getElementById(id);
let token = sessionStorage.getItem('tableqr-token') || '';
const auth = () => ({ 'Content-Type':'application/json', Authorization:'Bearer '+token });
function toast(m){ const t=$('toast'); t.textContent=m; t.style.display='block';
  setTimeout(()=>t.style.display='none',3000); }
async function api(url, opts={}){
  const r = await fetch(url, { ...opts, headers:{ ...auth(), ...(opts.headers||{}) } });
  if(r.status===401){ sessionStorage.removeItem('tableqr-token'); location.reload(); }
  return r.json();
}
async function login(){
  const r = await fetch('/api/login', { method:'POST',
    headers:{'Content-Type':'application/json'},
    body: JSON.stringify({ password: $('password').value }) });
  if(!r.ok){ toast('Ghalat password'); return; }
  token = (await r.json()).token;
  sessionStorage.setItem('tableqr-token', token);
  start();
}
function showTab(name, btn){
  document.querySelectorAll('.tabs button').forEach(b=>b.classList.remove('on'));
  btn.classList.add('on');
  ['home','menu','orders','settings'].forEach(t =>
    $('tab-'+t).style.display = t===name ? 'block' : 'none');
  if(name==='home') loadDash(); if(name==='menu') loadMenu();
  if(name==='orders') loadOrders(); if(name==='settings') loadSettings();
}
async function start(){
  $('loginBox').style.display='none'; $('dash').style.display='block';
  loadDash(); setInterval(()=>{ if($('tab-home').style.display!=='none') loadDash(); }, 8000);
}
async function loadDash(){
  const d = await api('/api/owner/dashboard');
  $('stats').innerHTML = `
    <div class="stat"><b>Rs ${d.salesToday.toLocaleString('en-PK')}</b><span>Aaj ki sales</span></div>
    <div class="stat"><b>${d.ordersToday}</b><span>Aaj ke orders</span></div>
    <div class="stat"><b>${d.activeOrders}</b><span>Abhi chal rahe orders</span></div>
    <div class="stat"><b>${d.avgRating || '—'} ★</b><span>Rating (${d.totalReviews} reviews)</span></div>`;
  $('popular').innerHTML = d.popular.length ? d.popular.map(p =>
    `<div class="row"><span>${p.name}</span><b>× ${p.qty}</b></div>`).join('')
    : '<p class="muted">Aaj abhi koi order nahi</p>';
  $('busy').innerHTML = d.busyTables.length
    ? d.busyTables.map(t=>`<span class="tag ready" style="margin:3px">Table ${t}</span>`).join('')
    : '<p class="muted">Koi table busy nahi</p>';
  $('reviews').innerHTML = d.recentReviews.length ? d.recentReviews.map(r =>
    `<div class="row"><span>${'★'.repeat(r.rating)} ${r.comment||''}</span><span class="muted">Table ${r.table}</span></div>`).join('')
    : '<p class="muted">Abhi koi review nahi</p>';
}
async function loadMenu(){
  const menu = await api('/api/owner/menu');
  $('menuRows').innerHTML = menu.map(m => `<tr>
    <td>${m.name}</td><td class="muted">${m.category}</td>
    <td><input type="number" value="${m.price}" style="width:110px;margin:0"
      onchange="updateItem('${m.id}',{price:this.value})"></td>
    <td><input type="checkbox" ${m.available?'checked':''} style="width:auto"
      onchange="updateItem('${m.id}',{available:this.checked})"></td>
    <td><button class="add" style="background:var(--red);color:#fff;padding:9px 14px;min-height:40px"
      onclick="deleteItem('${m.id}')">Delete</button></td></tr>`).join('');
}
async function addItem(){
  const body = { name:$('newName').value, category:$('newCat').value||'Mains',
    price:Number($('newPrice').value), description:$('newDesc').value };
  if(!body.name || !body.price){ toast('Naam aur price likhein'); return; }
  await api('/api/owner/menu', { method:'POST', body: JSON.stringify(body) });
  $('newName').value=$('newPrice').value=$('newDesc').value='';
  toast('Item add ho gaya'); loadMenu();
}
async function updateItem(id, patch){
  await api('/api/owner/menu/'+id, { method:'PUT', body: JSON.stringify(patch) });
  toast('Save ho gaya');
}
async function deleteItem(id){
  if(!confirm('Ye item delete kar dein?')) return;
  await api('/api/owner/menu/'+id, { method:'DELETE' }); loadMenu();
}
async function loadOrders(){
  const orders = await api('/api/owner/orders');
  const PAY = { online:'Online', 'cash-table':'Cash table', counter:'Counter' };
  $('orderRows').innerHTML = orders.slice(0,50).map(o => `<tr>
    <td>${new Date(o.createdAt).toLocaleTimeString('en-PK',{hour:'2-digit',minute:'2-digit'})}</td>
    <td>Table ${o.table}</td>
    <td class="muted">${o.items.map(i=>`${i.name} ×${i.qty}`).join(', ')}</td>
    <td>Rs ${o.total.toLocaleString('en-PK')}</td><td>${PAY[o.payment]||o.payment}</td>
    <td><span class="tag ${o.status}">${o.status}</span></td>
    <td>${o.status==='served' ? `<button class="add" style="padding:9px 14px;min-height:40px" onclick="markPaid('${o.id}')">Paid</button>` : ''}</td>
  </tr>`).join('') || '<tr><td colspan="7" class="muted">Abhi koi order nahi</td></tr>';
}
async function markPaid(id){
  await fetch('/api/orders/'+id+'/status', { method:'PATCH',
    headers:{'Content-Type':'application/json'}, body: JSON.stringify({status:'paid'}) });
  loadOrders();
}
async function loadSettings(){
  const s = await (await fetch('/api/settings')).json();
  const tables = await (await fetch('/api/tables')).json();
  $('setName').value=s.restaurantName||''; $('setTagline').value=s.tagline||'';
  $('setWifiName').value=s.wifiName||''; $('setWifiPass').value=s.wifiPassword||'';
  $('setTax').value=s.taxPercent||0; $('setTables').value=tables.length;
}
async function saveSettings(){
  await api('/api/owner/settings', { method:'PUT', body: JSON.stringify({
    restaurantName:$('setName').value, tagline:$('setTagline').value,
    wifiName:$('setWifiName').value, wifiPassword:$('setWifiPass').value,
    taxPercent:Number($('setTax').value) })});
  await api('/api/owner/tables', { method:'PUT',
    body: JSON.stringify({ count:Number($('setTables').value) })});
  toast('Settings save ho gayi');
}
if(token) start();
