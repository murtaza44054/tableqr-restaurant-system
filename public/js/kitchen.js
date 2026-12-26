const $ = id => document.getElementById(id);
let known = new Set(), firstLoad = true;
const NEXT = { new:['preparing','Banana Shuru Karein',''],
               preparing:['ready','Tayyar Hai','green'],
               ready:['served','Table Par Bhej Diya','green'] };
const LABEL = { new:'Naya Order', preparing:'Ban Raha Hai', ready:'Tayyar' };
const PAY = { online:'Online payment', 'cash-table':'Cash table par', counter:'Counter payment' };
function toast(m){ const t=$('toast'); t.textContent=m; t.style.display='block';
  setTimeout(()=>t.style.display='none',3000); }
function beep(){ try{ const ctx=new (window.AudioContext||window.webkitAudioContext)();
  const o=ctx.createOscillator(), g=ctx.createGain(); o.connect(g); g.connect(ctx.destination);
  o.frequency.value=880; g.gain.value=0.12; o.start(); o.stop(ctx.currentTime+0.35);}catch(e){} }
async function load(){
  $('clock').textContent = new Date().toLocaleTimeString('en-PK',{hour:'2-digit',minute:'2-digit'});
  const [orders, calls] = await Promise.all([
    fetch('/api/kitchen/orders').then(r=>r.json()),
    fetch('/api/kitchen/calls').then(r=>r.json())]);
  $('calls').innerHTML = calls.map(c => `<div class="callalert">
    <b>Table ${c.table} — waiter bulaya hai</b>
    <button class="add" onclick="doneCall('${c.id}')">Ho Gaya</button></div>`).join('');
  const fresh = orders.filter(o=>!known.has(o.id));
  if(fresh.length && !firstLoad){ beep(); toast('Naya order — Table ' + fresh[0].table); }
  known = new Set(orders.map(o=>o.id)); firstLoad = false;
  $('count').textContent = orders.length ? `(${orders.length})` : '';
  $('empty').style.display = orders.length ? 'none' : 'block';
  $('orders').innerHTML = orders.map(o => {
    const mins = Math.max(0, Math.round((Date.now()-new Date(o.createdAt))/60000));
    const [next,label,cls] = NEXT[o.status];
    return `<div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center">
        <h3>Table ${o.table}</h3><span class="tag ${o.status}">${LABEL[o.status]}</span></div>
      <p class="muted">${mins} minute pehle ${o.name?'• '+o.name:''} • ${PAY[o.payment]||o.payment}</p>
      ${o.note?`<p class="gold">Note: ${o.note}</p>`:''}
      <div style="margin:12px 0">${o.items.map(i=>
        `<div class="row"><span>${i.name}</span><b>× ${i.qty}</b></div>`).join('')}</div>
      <div class="row"><span>Total</span><b class="gold">Rs ${o.total.toLocaleString('en-PK')}</b></div>
      <button class="btn ${cls}" onclick="setStatus('${o.id}','${next}')">${label}</button>
    </div>`;
  }).join('');
}
async function setStatus(id, status){
  await fetch('/api/orders/'+id+'/status', { method:'PATCH',
    headers:{'Content-Type':'application/json'}, body: JSON.stringify({status}) });
  load();
}
async function doneCall(id){
  await fetch('/api/waiter-call/'+id+'/done', { method:'PATCH' }); load();
}
load(); setInterval(load, 4000);
