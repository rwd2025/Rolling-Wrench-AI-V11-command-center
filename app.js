
const APP_VERSION = "V11 Finance Core";
const SUPABASE_URL = "https://uxpkqwcmvtqvubibbrek.supabase.co";
const SUPABASE_FUNCTIONS = SUPABASE_URL + "/functions/v1";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InV4cGtxd2NtdnRxdnViaWJicmVrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzcyMzk4NjQsImV4cCI6MjA5MjgxNTg2NH0.afiaSFqkRFEXW5nPQVRXKZcpKkS6iF3T_hTQC2P15HQ";
const RENDER_BACKEND = "https://rolling-wrench-ai-backend.onrender.com";

const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));
const money = n => "$" + Number(n || 0).toFixed(2);
const today = () => new Date().toLocaleDateString();

const defaultState = {
  settings: { shop:"Rolling Wrench Diesel", phone:"260-502-6222", laborRate:135, serviceCall:250, tax:0, cardFee:0 },
  truck: { unit:"No Active Truck", vin:"NONE", customer:"", engine:"Cummins X15", transmission:"", mileage:"", cpl:"" },
  customers: [], trucks: [], quotes: [], invoices: [], schedule: [], chats: [], files: []
};
let state = JSON.parse(localStorage.getItem("RWD_V11_STATE") || JSON.stringify(defaultState));
function saveState(){ localStorage.setItem("RWD_V11_STATE", JSON.stringify(state)); }
function toast(msg){ alert(msg); }
function headers(){ return { "Content-Type":"application/json", "apikey":SUPABASE_ANON_KEY, "Authorization":"Bearer " + SUPABASE_ANON_KEY }; }
async function callFn(name, payload){
  const res = await fetch(`${SUPABASE_FUNCTIONS}/${name}`, { method:"POST", headers:headers(), body:JSON.stringify(payload||{}) });
  const txt = await res.text();
  let data; try{ data = JSON.parse(txt); }catch{ data = { text:txt }; }
  if(!res.ok) throw new Error(data.error || data.message || txt || name + " failed");
  return data;
}
async function callRender(path, payload){
  const res = await fetch(RENDER_BACKEND + path, { method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify(payload||{}) });
  const txt = await res.text();
  let data; try{ data = JSON.parse(txt); }catch{ data = { text:txt }; }
  if(!res.ok) throw new Error(data.error || data.message || txt || path + " failed");
  return data;
}
function answerText(d){ return d.answer || d.response || d.message || d.text || d.result || d.content || JSON.stringify(d,null,2); }
function esc(s){ return String(s??"").replace(/[&<>"']/g,m=>({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#039;"}[m])); }
function md(s){
  s=esc(s);
  s=s.replace(/^# (.*)$/gm,"<h2>$1</h2>").replace(/^## (.*)$/gm,"<h3>$1</h3>").replace(/^### (.*)$/gm,"<h3>$1</h3>");
  s=s.replace(/\*\*(.*?)\*\*/g,"<b>$1</b>").replace(/^- (.*)$/gm,"<li>$1</li>").replace(/(<li>.*<\/li>)/gs,"<ul>$1</ul>");
  return s.replace(/\n/g,"<br>");
}

function setRoute(r){ location.hash = r; render(); }
function route(){ return (location.hash||"#home").replace("#","") || "home"; }

function header(){
  const ctx = [state.truck.customer||"No customer", state.truck.unit||state.truck.vin||"No Active Truck", state.truck.engine||"Engine unknown"].join(" • ");
  return `<div class="header"><div class="brand"><div class="logo">RW</div><div><h1>Rolling Wrench AI</h1><small>${esc(ctx)}</small></div></div><div class="badges"><span class="badge">${APP_VERSION}</span><span class="badge">Supabase Connected</span><span class="badge">Finance Core</span></div></div>`;
}
function nav(){
  const r=route();
  const items=[["home","⌂","Home"],["ai","✦","AI"],["quotes","▣","Quotes"],["invoices","▥","Invoices"],["finance","$","Finance"]];
  return `<div class="nav">${items.map(i=>`<button class="${r===i[0]?"active":""}" onclick="setRoute('${i[0]}')"><span class="ico">${i[1]}</span>${i[2]}</button>`).join("")}</div>`;
}
function shell(content, noNav=false){ $("#app").innerHTML = header()+`<main class="screen">${content}</main>`+(noNav?"":nav()); }

function totals(){
  const quoteTotal = state.quotes.reduce((a,q)=>a+Number(q.total||0),0);
  const openQuoteTotal = state.quotes.filter(q=>!String(q.status||"").toLowerCase().includes("approved")).reduce((a,q)=>a+Number(q.total||0),0);
  const invoiceTotal = state.invoices.reduce((a,i)=>a+Number(i.total||0),0);
  const paidTotal = state.invoices.filter(i=>String(i.status||"").toLowerCase().includes("paid")).reduce((a,i)=>a+Number(i.total||0),0);
  const openInvoiceTotal = invoiceTotal - paidTotal;
  return {quoteTotal,openQuoteTotal,invoiceTotal,paidTotal,openInvoiceTotal};
}

function home(){
  const t=totals();
  shell(`<section class="card orange"><h2>Command Center</h2><div class="grid2"><button class="primary" onclick="setRoute('ai')">Ask Rolling Wrench AI</button><button onclick="setRoute('quoteBuilder')">Build Quote</button><button onclick="setRoute('invoiceBuilder')">Build Invoice</button><button onclick="setRoute('parts')">Parts Lookup</button><button onclick="setRoute('truck')">Truck / VIN</button><button onclick="setRoute('finance')">Finance</button></div></section>
  <section class="card"><h3>Finance Snapshot</h3><div class="grid3"><div class="kpi"><small>Open Quotes</small><b>${money(t.openQuoteTotal)}</b></div><div class="kpi"><small>Open Invoices</small><b>${money(t.openInvoiceTotal)}</b></div><div class="kpi"><small>Paid</small><b>${money(t.paidTotal)}</b></div></div></section>
  <section class="card"><h3>Active Truck</h3><p>${esc(state.truck.unit||"No Active Truck")}</p><p class="note">${esc(state.truck.vin||"")} • ${esc(state.truck.engine||"")}</p></section>`);
}

function cleanPart(q){
  const m=String(q||"").toUpperCase().match(/\b[A-Z]*\d[A-Z0-9-]{4,}\b/);
  return m ? m[0].replace(/[^A-Z0-9]/g,"") : String(q||"").replace(/cross[- ]?reference|part number|lookup|verify/ig,"").trim();
}
function looksPart(q){ const s=String(q||"").toLowerCase(); return /\b\d{5,}\b/.test(s)||s.includes("cross reference")||s.includes("part")||s.includes("water pump")||s.includes("fleetguard")||s.includes("baldwin")||s.includes("wix")||s.includes("napa"); }
function looksQuote(q){ const s=String(q||"").toLowerCase(); return s.includes("quote")||s.includes("estimate"); }
function looksInvoice(q){ const s=String(q||"").toLowerCase(); return s.includes("invoice")||s.includes("bill"); }
function looksVIN(q){ return /[A-HJ-NPR-Z0-9]{17}/i.test(String(q||"")) || String(q||"").toLowerCase().includes("decode vin"); }

async function askRouter(q, files=[]){
  const context={truck:state.truck, settings:state.settings, quotes:state.quotes.slice(0,5), invoices:state.invoices.slice(0,5)};
  if(files.length) return answerText(await callFn("rolling-wrench-vision-ai", {prompt:q, files, context}));
  if(looksQuote(q)) {
    const d = await callFn("build-quote", {prompt:q, query:q, context});
    if(d.quote) { state.pendingQuote=d.quote; saveState(); return formatQuoteText(d.quote,"Quote Preview"); }
    return answerText(d);
  }
  if(looksInvoice(q)) {
    const d = await callFn("build-invoice", {prompt:q, query:q, context});
    if(d.invoice) { state.pendingInvoice=d.invoice; saveState(); return formatInvoiceText(d.invoice,"Invoice Preview"); }
    return answerText(d);
  }
  if(looksVIN(q)) return answerText(await callFn("truck-search", {prompt:q, query:q, context}));
  if(looksPart(q)) {
    const part_query = cleanPart(q);
    const d = await callFn("oracle-parts-search", {part_query, query:part_query, prompt:part_query, raw_engine_text:q, context});
    return formatPartsAnswer(d, part_query);
  }
  try { return answerText(await callFn("diesel-doc-ai", {prompt:q, question:q, query:q, context})); }
  catch(e) { return answerText(await callRender("/api/ai", {prompt:q, context})); }
}

function formatPartsAnswer(d, part){
  if(typeof d==="string") return d;
  const data=d.data||d.result||d.lookup||d;
  let out=`# Parts Master Result — ${part}\n\n`;
  out+=`## Status\n- **Source:** ${d.source||data.source||"Oracle Parts Search"}\n- **Result:** ${d.status||data.status||"Checked"}\n\n`;
  const crosses=d.crosses||data.crosses||data.cross_references||data.crossReferences||[];
  if(Array.isArray(crosses)&&crosses.length){ out+="## Cross References\n"; crosses.forEach(x=>out+=typeof x==="string"?`- ${x}\n`:`- **${x.brand||x.make||"Cross"}:** ${x.part_number||x.partNumber||x.number||x.value||""}\n`); out+="\n"; }
  else out+="## Result\n- Search completed. No verified cross-reference was returned from Oracle Parts yet.\n\n";
  out+="## Verify Before Ordering\n- VIN / ESN\n- Old part label\n- Dimensions\n- Application\n- Supplier catalog\n\n## Rolling Wrench Note\nDo not order by cross-reference alone. Confirm fitment before purchase.";
  return out;
}

function aiPage(){
  shell(`<section class="card orange"><h2>Ask Rolling Wrench AI</h2><p class="note">One clean router: AI, parts, quotes, invoices, VIN, photos.</p></section><div id="thread">${state.chats.map(renderMsg).join("")}</div><input id="fileInput" type="file" accept="image/*,.pdf,.txt" multiple style="display:none">`, true);
  $("#app").insertAdjacentHTML("beforeend", `<div class="composer"><button class="plus" onclick="$('#fileInput').click()">+</button><input id="askInput" placeholder="Ask anything..."><button class="send" onclick="sendAsk()">➤</button></div>`);
  $("#askInput").addEventListener("keydown",e=>{if(e.key==="Enter")sendAsk()});
}
function renderMsg(m){ return `<div class="msg ${m.role}"><span class="role">${m.role==="user"?"You":"RW AI"}</span><div class="bubble">${m.role==="ai"?md(m.text):esc(m.text)}</div></div>`; }
async function sendAsk(){
  const input=$("#askInput"); const q=input.value.trim(); if(!q)return; input.value="";
  state.chats.push({role:"user",text:q}); saveState(); aiPage();
  state.chats.push({role:"ai",text:"Working..."}); saveState(); aiPage();
  try{ const ans=await askRouter(q); state.chats[state.chats.length-1]={role:"ai",text:ans}; }
  catch(e){ state.chats[state.chats.length-1]={role:"ai",text:"Backend error: "+e.message}; }
  saveState(); aiPage();
}

function buildQuoteObj(){
  const hours=Number($("#qHours")?.value||0), rate=Number($("#qRate")?.value||state.settings.laborRate), parts=Number($("#qParts")?.value||0), call=Number($("#qCall")?.value||state.settings.serviceCall), supplies=Number($("#qSupplies")?.value||0), tax=Number($("#qTax")?.value||0);
  const subtotal=hours*rate+parts+call+supplies; const total=subtotal+(subtotal*tax/100);
  return {id:Date.now(), type:"quote", status:"Draft", date:today(), customer:$("#qCustomer").value||state.truck.customer||"Customer", truck:$("#qTruck").value||state.truck.unit||"", desc:$("#qDesc").value||"Repair estimate", hours, rate, parts, call, supplies, tax, total};
}
function quoteBuilder(){
 shell(`<section class="card orange"><h2>Build Quote</h2><label>Customer</label><input id="qCustomer"><label>Truck / Unit / VIN</label><input id="qTruck" value="${esc(state.truck.unit||"")}"><label>Work Description</label><textarea id="qDesc"></textarea><div class="grid2"><div><label>Labor Hours</label><input id="qHours" type="number" value="4"></div><div><label>Rate</label><input id="qRate" type="number" value="${state.settings.laborRate}"></div><div><label>Service Call</label><input id="qCall" type="number" value="${state.settings.serviceCall}"></div><div><label>Parts</label><input id="qParts" type="number" value="0"></div><div><label>Supplies</label><input id="qSupplies" type="number" value="25"></div><div><label>Tax %</label><input id="qTax" type="number" value="0"></div></div><div class="row" style="margin-top:14px"><button class="primary" onclick="previewQuote()">Preview</button><button class="good" onclick="saveQuote()">Save Quote</button></div></section><div id="quotePreview"></div>`);
}
function previewQuote(){ $("#quotePreview").innerHTML=quotePaper(buildQuoteObj()); }
async function saveQuote(){
  const q=buildQuoteObj();
  try{ const d=await callFn("build-quote",{quote:q, context:{truck:state.truck,settings:state.settings}}); if(d.quote) Object.assign(q,d.quote); }catch(e){}
  state.quotes.unshift(q); saveState(); setRoute("quotes");
}
function quotePaper(q){
 return `<section class="paper"><h2>Rolling Wrench Diesel Quote</h2><p class="muted">${q.date}</p><p><b>Customer:</b> ${esc(q.customer)}</p><p><b>Truck:</b> ${esc(q.truck)}</p><p><b>Work:</b> ${esc(q.desc)}</p><div class="line"><span>Labor</span><b>${q.hours} hrs @ ${money(q.rate)}</b><b>${money(q.hours*q.rate)}</b></div><div class="line"><span>Service Call</span><b>1</b><b>${money(q.call)}</b></div><div class="line"><span>Parts</span><b></b><b>${money(q.parts)}</b></div><div class="line"><span>Supplies</span><b></b><b>${money(q.supplies)}</b></div><div class="total">${money(q.total)}</div><p class="muted">Price may vary due to hidden damage, seized hardware, parts availability, taxes/fees, or approved extra work.</p></section>`;
}
function quotesPage(){
 shell(`<section class="card orange"><h2>Quotes</h2><button class="primary" onclick="setRoute('quoteBuilder')">New Quote</button></section>${state.quotes.map((q,i)=>`<section class="card">${quotePaper(q)}<div class="row"><button class="good" onclick="makeApproval(${i})">Create Customer Link</button><button onclick="convertQuote(${i})">Convert To Invoice</button><button class="bad" onclick="deleteQuote(${i})">Delete</button></div><div id="qlink${i}" class="linkbox">${q.link||""}</div></section>`).join("")||'<section class="card"><p>No quotes yet.</p></section>'}`);
}
function makeApproval(i){
 const q=state.quotes[i]; q.approvalId=q.approvalId||("RWQ-"+Date.now());
 const payload=btoa(unescape(encodeURIComponent(JSON.stringify(q))));
 q.link=location.origin+location.pathname+"#approve-"+q.approvalId+"?q="+encodeURIComponent(payload);
 state.quotes[i]=q; saveState(); quotesPage();
}
function deleteQuote(i){ state.quotes.splice(i,1); saveState(); quotesPage(); }
async function convertQuote(i){ const q=state.quotes[i]; let inv={...q,type:"invoice",status:"Unpaid",invoiceId:"RWI-"+Date.now()}; try{const d=await callFn("convert-quote-to-invoice",{quote:q}); if(d.invoice) inv=d.invoice;}catch(e){} state.invoices.unshift(inv); q.status="Converted"; saveState(); setRoute("invoices"); }

function invoiceBuilder(){ shell(`<section class="card orange"><h2>Build Invoice</h2><label>Customer</label><input id="iCustomer"><label>Truck</label><input id="iTruck" value="${esc(state.truck.unit||"")}"><label>Work Performed</label><textarea id="iDesc"></textarea><div class="grid2"><div><label>Labor Hours</label><input id="iHours" type="number" value="3"></div><div><label>Rate</label><input id="iRate" type="number" value="${state.settings.laborRate}"></div><div><label>Service Call</label><input id="iCall" type="number" value="${state.settings.serviceCall}"></div><div><label>Parts</label><input id="iParts" type="number" value="0"></div></div><div class="row" style="margin-top:14px"><button class="good" onclick="saveInvoice()">Save Invoice</button></div></section>`); }
function buildInvoiceObj(){ const h=Number($("#iHours").value||0), r=Number($("#iRate").value||135), call=Number($("#iCall").value||0), parts=Number($("#iParts").value||0); return {id:Date.now(),invoiceId:"RWI-"+Date.now(),status:"Unpaid",date:today(),customer:$("#iCustomer").value||"Customer",truck:$("#iTruck").value||"",desc:$("#iDesc").value||"Repair",hours:h,rate:r,call,parts,total:h*r+call+parts}; }
async function saveInvoice(){ const inv=buildInvoiceObj(); try{const d=await callFn("build-invoice",{invoice:inv}); if(d.invoice) Object.assign(inv,d.invoice);}catch(e){} state.invoices.unshift(inv); saveState(); setRoute("invoices"); }
function invoicesPage(){ shell(`<section class="card orange"><h2>Invoices</h2><button class="primary" onclick="setRoute('invoiceBuilder')">New Invoice</button></section>${state.invoices.map((i,idx)=>`<section class="card">${invoicePaper(i)}<div class="row"><button class="good" onclick="markPaid(${idx})">Mark Paid</button><button class="bad" onclick="deleteInvoice(${idx})">Delete</button></div></section>`).join("")||'<section class="card"><p>No invoices yet.</p></section>'}`); }
function invoicePaper(i){ return `<section class="paper"><h2>Rolling Wrench Diesel Invoice</h2><p><b>${i.invoiceId||i.id}</b> • ${i.date}</p><p><b>Customer:</b> ${esc(i.customer)}</p><p><b>Truck:</b> ${esc(i.truck)}</p><p><b>Work:</b> ${esc(i.desc)}</p><div class="line"><span>Labor</span><b>${i.hours} hrs @ ${money(i.rate)}</b><b>${money(i.hours*i.rate)}</b></div><div class="line"><span>Service Call</span><b></b><b>${money(i.call)}</b></div><div class="line"><span>Parts</span><b></b><b>${money(i.parts)}</b></div><div class="total">${money(i.total)}</div><p><b>Status:</b> ${i.status}</p></section>`; }
function markPaid(i){ state.invoices[i].status="Paid"; saveState(); invoicesPage(); }
function deleteInvoice(i){ state.invoices.splice(i,1); saveState(); invoicesPage(); }

function financePage(){
 const t=totals();
 shell(`<section class="card orange"><h2>Finance Dashboard</h2><div class="grid2"><div class="kpi"><small>Total Quotes</small><b>${money(t.quoteTotal)}</b></div><div class="kpi"><small>Open Quotes</small><b>${money(t.openQuoteTotal)}</b></div><div class="kpi"><small>Total Invoices</small><b>${money(t.invoiceTotal)}</b></div><div class="kpi"><small>Open Invoices</small><b>${money(t.openInvoiceTotal)}</b></div><div class="kpi"><small>Paid</small><b>${money(t.paidTotal)}</b></div><div class="kpi"><small>Quote Count</small><b>${state.quotes.length}</b></div></div></section>`);
}

function partsPage(){ shell(`<section class="card orange"><h2>Parts Lookup</h2><label>Part / VIN / Engine / Description</label><textarea id="partsQ" placeholder="3101874 cross reference"></textarea><button class="primary" onclick="runParts()">Build Search</button></section><section class="card"><div id="partsResult" class="result">Ready.</div></section>`); }
async function runParts(){ const q=$("#partsQ").value.trim(); if(!q)return; $("#partsResult").textContent="Searching..."; try{ $("#partsResult").innerHTML=md(await askRouter(q)); }catch(e){ $("#partsResult").textContent="Parts error: "+e.message; } }

function truckPage(){ shell(`<section class="card orange"><h2>Truck / VIN</h2><label>Customer</label><input id="tCustomer" value="${esc(state.truck.customer||"")}"><label>Unit</label><input id="tUnit" value="${esc(state.truck.unit||"")}"><label>VIN</label><input id="tVin" value="${esc(state.truck.vin||"")}"><label>Engine</label><input id="tEngine" value="${esc(state.truck.engine||"")}"><button class="good" onclick="saveTruck()">Save Active Truck</button></section>`); }
async function saveTruck(){ state.truck={customer:$("#tCustomer").value,unit:$("#tUnit").value,vin:$("#tVin").value,engine:$("#tEngine").value}; try{await callFn("save-truck",{truck:state.truck});}catch(e){} saveState(); setRoute("home"); }

function approvalPage(id){
 const params=new URLSearchParams((location.hash.split("?")[1]||""));
 const data=params.get("q"); let q=null; try{ q=JSON.parse(decodeURIComponent(escape(atob(data)))); }catch(e){}
 if(!q) return shell(`<section class="card error"><h2>Quote Not Found</h2><p>This approval link is missing quote data. Ask Rolling Wrench Diesel to resend the link.</p></section>`, true);
 shell(`<section class="card orange"><h2>Quote Approval</h2></section>${quotePaper(q)}<section class="card"><label>Printed Name</label><input id="signName"><label>Signature</label><canvas id="sig" class="sigpad"></canvas><div class="row"><button class="good" onclick="approveQuote('${id}')">Approve & Sign</button><button class="bad" onclick="declineQuote('${id}')">Decline</button></div></section>`, true); setupSig();
}
let sigData="";
function setupSig(){ const c=$("#sig"); if(!c)return; const ctx=c.getContext("2d"); let down=false,last=null; function fit(){const r=c.getBoundingClientRect(); c.width=r.width*devicePixelRatio; c.height=170*devicePixelRatio; ctx.setTransform(devicePixelRatio,0,0,devicePixelRatio,0,0); ctx.lineWidth=3; ctx.strokeStyle="#111"; ctx.lineCap="round";} setTimeout(fit,50); function p(e){const r=c.getBoundingClientRect(),t=e.touches?e.touches[0]:e;return{x:t.clientX-r.left,y:t.clientY-r.top}} function start(e){e.preventDefault();down=true;last=p(e)} function move(e){if(!down)return;e.preventDefault();const pt=p(e);ctx.beginPath();ctx.moveTo(last.x,last.y);ctx.lineTo(pt.x,pt.y);ctx.stroke();last=pt;sigData=c.toDataURL("image/png")} function stop(){down=false} c.addEventListener("mousedown",start);c.addEventListener("mousemove",move);c.addEventListener("mouseup",stop);c.addEventListener("touchstart",start,{passive:false});c.addEventListener("touchmove",move,{passive:false});c.addEventListener("touchend",stop); }
async function approveQuote(id){ try{ await callFn("convert-quote-to-invoice",{approvalId:id, signer:$("#signName").value, signature:sigData, status:"Approved"}); }catch(e){} shell(`<section class="card orange"><h2>Quote Approved</h2><p>Thank you. Rolling Wrench Diesel received the approval.</p></section>`, true); }
async function declineQuote(id){ shell(`<section class="card"><h2>Quote Declined</h2><p>Rolling Wrench Diesel will follow up.</p></section>`, true); }

function render(){
 const r=route();
 if(r.startsWith("approve-")) return approvalPage(r.split("?")[0].replace("approve-",""));
 if(r==="ai") return aiPage(); if(r==="quotes") return quotesPage(); if(r==="quoteBuilder") return quoteBuilder(); if(r==="invoices") return invoicesPage(); if(r==="invoiceBuilder") return invoiceBuilder(); if(r==="finance") return financePage(); if(r==="parts") return partsPage(); if(r==="truck") return truckPage();
 return home();
}
window.addEventListener("hashchange", render);
render();
