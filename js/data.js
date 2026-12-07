/* =========================================================
   SAMPLE DATA — stands in for Firebase / Frappe / NLP.
   Everything resets on reload.
   ========================================================= */
const A = n => `assets/${n}`;
const H = 3600e3, D = 24 * H, NOW = Date.now();
const MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

/* deterministic random so charts look the same every load */
function rng(seed){ let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

const PROJECTS = [
  { name:'BF Townhomes',     key:'bftownhomes',     img:A('rcdland-family.png'),  loc:'BF Homes, Parañaque', color:'var(--s1)' },
  { name:'RCD Royale Homes', key:'rcdroyalehomes',  img:A('rcd-royale-homes.png'), loc:'Dasmariñas, Cavite',  color:'var(--s2)' },
];
const PKEY = p => p.toLowerCase().replace(/[^a-z0-9]/g, '');

const INTENTS = [
  { name:'Price List',         key:'pricelist',         icon:'desc' },
  { name:'Brochure',           key:'brochure',          icon:'file' },
  { name:'Vicinity Map',       key:'vicinitymap',       icon:'pin' },
  { name:'Floor Plans',        key:'floorplan',         icon:'apps', subs:[{name:'Inner Unit',key:'inner'},{name:'End Unit',key:'end'}] },
  { name:'Sample Computation', key:'samplecomputation', icon:'calc' },
  { name:'Promos',             key:'promo',             icon:'rate' },
];
const FILES = {
  pricelist:        [{u:'Price-List.pdf',t:'doc'},{u:A('rcdland-family.png'),t:'img'}],
  brochure:         [{u:A('rcdland-family.png'),t:'img'},{u:A('rcd-royale-homes.png'),t:'img'},{u:'Brochure.pdf',t:'doc'}],
  vicinitymap:      [{u:A('cities.png'),t:'img'},{u:'maps.google.com/?q=project',t:'link'}],
  floorplan:        [{u:A('window.png'),t:'img'},{u:'Floor-Plan.pdf',t:'doc'}],
  samplecomputation:[{u:'Sample-Computation.pdf',t:'doc'}],
  promo:            [{u:A('rcd-royale-homes.png'),t:'img'},{u:'Walkthrough.mp4',t:'vid'},{u:'rcdland.com/promos',t:'link'}],
};
const LINKS = [
  { group:'Social Media', icon:'mshare', links:[{title:'RCD Land Facebook Page',url:'https://www.facebook.com/'},{title:'Brooky Website',url:'https://brooky.io/'}] },
  { group:'Forms',        icon:'desc',   links:[{title:'Buyer Information Sheet',url:''},{title:'Support Form',url:'https://docs.google.com/forms'}] },
];
const REALTY = ['Sunrise Realty','Golden Key Realty','Metro Homes Realty','Prime Estates Brokerage','RCD In-House Sales'];
const POSITIONS = ['Broker','Division Manager','Property Consultant','Sales Manager','Salesperson'];

/* ---------- Inventory: project > phase > block > lot > model ---------- */
const MODELS = {
  'Townhouse Inner': 3250000, 'Townhouse End': 3680000,
  'Single Attached': 4850000, 'Single Detached': 6200000,
};
const INVENTORY = (() => {
  const r = rng(42), out = [];
  const plan = [
    ['BF Townhomes', [['Phase 1',[1,2,3]],['Phase 2',[4,5,6]]], 16, l => (l===1||l===16||l%5===0) ? 'Townhouse End' : 'Townhouse Inner'],
    ['RCD Royale Homes', [['Phase 1',[1,2,3]],['Phase 2',[3,4,5]]], 12, l => l%3===0 ? 'Single Detached' : 'Single Attached'],
  ];
  for (const [project, phases, lots, modelOf] of plan)
    for (const [phase, blocks] of phases)
      for (const b of blocks)
        for (let l = 1; l <= lots; l++) {
          const x = r(); const p2 = phase === 'Phase 2';
          let status = x < (p2 ? .52 : .28) ? 'Available' : x < (p2 ? .68 : .44) ? 'Reserved' : x < .95 ? 'Sold' : 'Hold';
          out.push({ project, phase, block:`Block ${b}`, lot:`Lot ${l}`, model:modelOf(l), status, price:MODELS[modelOf(l)] });
        }
  // keep the prototype's scripted cases
  const fix = (p,ph,b,l,s) => { const u = out.find(x=>x.project===p&&x.phase===ph&&x.block===b&&x.lot===l); if(u) u.status = s; };
  fix('BF Townhomes','Phase 1','Block 1','Lot 1','Available');
  fix('BF Townhomes','Phase 1','Block 1','Lot 2','Reserved');  // "Unit is not available" demo
  fix('BF Townhomes','Phase 2','Block 4','Lot 12','Reserved');
  fix('BF Townhomes','Phase 2','Block 4','Lot 15','Available'); // "no computation" demo
  fix('RCD Royale Homes','Phase 1','Block 2','Lot 5','Reserved');
  return out;
})();
const CKEYS = ['project','phase','block','lot','model'];
const CLABEL = { project:'Project', phase:'Phase / Tower', block:'Block / Floor', lot:'Lot / Unit', model:'House Model' };

const SCHEMES = [
  { display_name:'Spot Cash',        intent:'spotcash', terms:[], dp:1 },
  { display_name:'Deferred Payment', intent:'deferred', terms:[{term:'12 months',intent:'deferred12',n:12},{term:'24 months',intent:'deferred24',n:24}], dp:0 },
  { display_name:'Bank Financing',   intent:'bank',     terms:[{term:'20% DP in 12 months',intent:'bank12',n:12},{term:'20% DP in 24 months',intent:'bank24',n:24}], dp:.2 },
];
const STATUSES = [
  {status_name:'Reserved',step:1},{status_name:'Documents Submitted',step:2},{status_name:'Payment Verified',step:3},
  {status_name:'Contract Signed',step:4},{status_name:'Expired',step:0},{status_name:'Cancelled',step:0},
];

/* ---------- Analytics series (Jan–Dec 2026) ---------- */
const MONTHS = MON.slice();
const SALES = (() => {
  const r = rng(7);
  const base = { 'BF Townhomes':[6,7,9,8,11,10,12,14,13,15,17,9], 'RCD Royale Homes':[3,4,4,6,5,7,7,8,10,9,11,6] };
  const res = {}, val = {}, inq = {};
  for (const p of Object.keys(base)) {
    res[p] = base[p];
    const avg = p === 'BF Townhomes' ? 3.4 : 5.3;
    val[p] = base[p].map(n => +(n * avg * (0.92 + r() * .16)).toFixed(1));     // ₱ millions
    inq[p] = base[p].map(n => Math.round(n * (6 + r() * 3)));
  }
  return { reservations:res, value:val, inquiries:inq };
})();
const SCHEME_MIX = { 'Bank Financing':58, 'Deferred Payment':27, 'Spot Cash':15 };
const TEAM = [
  { name:'Maria Santos',  realty:'Sunrise Realty',          res:14, value:51.6, conv:.21 },
  { name:'Ana Reyes',     realty:'Golden Key Realty',       res:12, value:47.9, conv:.19 },
  { name:'Carlo Mendoza', realty:'Metro Homes Realty',      res:10, value:36.2, conv:.16 },
  { name:'Paolo Garcia',  realty:'Prime Estates Brokerage', res:9,  value:39.8, conv:.18 },
  { name:'Liza Tan',      realty:'RCD In-House Sales',      res:7,  value:24.1, conv:.12 },
];
const BROOKY = (() => {
  const r = rng(99);
  const days = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
  const hours = [8,9,10,11,12,13,14,15,16,17,18,19,20];
  const heat = days.map((d,di) => hours.map(h => {
    const peak = Math.exp(-((h-10.5)**2)/6) + .8*Math.exp(-((h-15)**2)/5);
    const wk = di >= 5 ? .55 : 1;
    return Math.round((peak * 38 * wk) * (.75 + r() * .5));
  }));
  const daily = Array.from({length:30}, (_,i) => Math.round(80 + i*1.6 + 25*Math.sin(i/2.2) + r()*18));
  return {
    days, hours, heat, daily,
    intents:[['Price List',412],['Brochure',356],['Sample Computation',248],['Vicinity Map',191],['Floor Plans',164],['Promos',118],['Small talk',96]],
    resolved:.91, avgReply:1.4,
  };
})();

/* ---------- App state ---------- */
const S = {
  loggedIn:false, project:'BF Townhomes', offline:false,
  user:{ first:'Maria', middle:'', last:'Santos', email:'maria.santos@realty.ph', mobile:'09171234567', address:'Parañaque City, Metro Manila',
         realty:'Sunrise Realty', position:'Salesperson', photo:null, verified:true },
  sim:{ granted:true },
  flags:{ computation:true, reservation:true, links:true },
  settings:{ push:true, email:true, sounds:false, compact:false },
  rooms:{}, typing:{}, recipient:'Brooky',
  notifs:[
    {id:1,title:'Your request to access Brooky has been Granted!',body:'Cheers! Happy Selling.',images:[],t:NOW-2*H,read:false,icon:'checkc'},
    {id:2,title:'New BF Townhomes Phase 2 price list',body:'The updated price list for Phase 2 is now available. Ask Brooky for “BF Townhomes price list”.',images:[A('rcdland-family.png'),A('rcd-royale-homes.png')],t:NOW-D,read:false,icon:'desc'},
    {id:3,title:'Reservation RSV-2026-0236 payment verified',body:'The reservation fee for Block 2 Lot 5 has been verified.',images:[],t:NOW-3*D,read:true,icon:'wallet'},
  ],
  reservations:[
    {name:'RSV-2026-0241',unit:'BF Townhomes · Phase 2 · Block 4 · Lot 12',project:'BF Townhomes',date:new Date(NOW-3*D),buyer:['Juan','','Dela Cruz'],req:[3,5],status:'Reserved',step:1,pct:.25,exp:new Date(NOW+4*D),mod:new Date(NOW-2*H),scheme:'Bank Financing',price:3250000,
     docs:{main:[['Valid Government ID',1],['Reservation Agreement',1],['Proof of Billing',1],['Proof of Income',0],['TIN',0]],other:[['Marriage Certificate',0]]},
     pay:{status:'Paid',rows:[['Amount to Pay','₱20,000.00'],['Transaction Fee','₱25.00'],['Total Amount Paid','₱20,025.00'],['Time Paid','2026-11-28 10:42 AM'],['Payment Gateway','GCash'],['Outlet Id','OUT-1123']]}},
    {name:'RSV-2026-0236',unit:'RCD Royale Homes · Phase 1 · Block 2 · Lot 5',project:'RCD Royale Homes',date:new Date(NOW-12*D),buyer:['Ana','M.','Reyes'],req:[5,5],status:'Payment Verified',step:3,pct:.75,exp:null,mod:new Date(NOW-D),scheme:'Bank Financing',price:4850000,
     docs:{main:[['Valid Government ID',1],['Reservation Agreement',1],['Proof of Billing',1],['Proof of Income',1],['TIN',1]],other:[]},
     pay:{status:'Paid',rows:[['Amount to Pay','₱25,000.00'],['Transaction Fee','₱25.00'],['Total Amount Paid','₱25,025.00'],['Time Paid','2026-11-20 3:15 PM'],['Payment Gateway','Bank Transfer'],['Outlet Id','OUT-0871']]}},
    {name:'RSV-2026-0228',unit:'BF Townhomes · Phase 1 · Block 3 · Lot 9',project:'BF Townhomes',date:new Date(NOW-20*D),buyer:['Rhea','','Villanueva'],req:[5,5],status:'Contract Signed',step:4,pct:1,exp:null,mod:new Date(NOW-6*D),scheme:'Deferred Payment',price:3250000,
     docs:{main:[['Valid Government ID',1],['Reservation Agreement',1],['Proof of Billing',1],['Proof of Income',1],['TIN',1]],other:[['Marriage Certificate',1]]},
     pay:{status:'Paid',rows:[['Amount to Pay','₱20,000.00'],['Transaction Fee','₱25.00'],['Total Amount Paid','₱20,025.00'],['Time Paid','2026-11-17 9:05 AM'],['Payment Gateway','Maya'],['Outlet Id','OUT-0644']]}},
    {name:'RSV-2026-0219',unit:'BF Townhomes · Phase 1 · Block 2 · Lot 5',project:'BF Townhomes',date:new Date(NOW-30*D),buyer:['Carlo','','Mendoza'],req:[2,5],status:'Expired',step:1,pct:.25,exp:new Date(NOW-20*D),mod:new Date(NOW-20*D),scheme:'Spot Cash',price:3250000,
     docs:{main:[['Valid Government ID',1],['Reservation Agreement',1],['Proof of Billing',0],['Proof of Income',0],['TIN',0]],other:[]},pay:null},
  ],
};
function seedRoom(p){
  const k = PKEY(p);
  return [
    {s:'ana.reyes@realty.ph',n:'Ana Reyes',type:'text',text:`Good morning! Anyone has the latest ${p} brochure?`,t:new Date(NOW-5*H)},
    {s:'Brooky',n:'Brooky',type:'text',text:"Hello Ana! Here's what I found.",t:new Date(NOW-5*H+60e3)},
    {s:'Brooky',n:'Brooky',type:'files',files:FILES.brochure,cap:`@Ana Reyes ${k} brochure`,t:new Date(NOW-5*H+65e3)},
    {s:'carlo.m@realty.ph',n:'Carlo Mendoza',type:'text',text:'Thanks Brooky 🙌',t:new Date(NOW-4*H)},
  ];
}
PROJECTS.forEach(p => S.rooms[p.name] = seedRoom(p.name));
