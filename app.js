import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getFirestore, collection, addDoc, getDocs, deleteDoc, doc, query, where, orderBy, serverTimestamp }
  from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, onAuthStateChanged }
  from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";

// ── Firebase Config ──
const firebaseConfig = {
  apiKey: "AIzaSyDzE7aA_mVcjc4wWqOeZrSu2iwQ8nXWhgw",
  authDomain: "lifesaver-63da5.firebaseapp.com",
  projectId: "lifesaver-63da5",
  storageBucket: "lifesaver-63da5.firebasestorage.app",
  messagingSenderId: "614650379932",
  appId: "1:614650379932:web:ce25451009d1a1b4c47759"
};
const firebaseApp = initializeApp(firebaseConfig);
const db   = getFirestore(firebaseApp);
const auth = getAuth(firebaseApp);

let currentUser = null;

// ── Splash → Auth Check ──
setTimeout(() => {
  document.getElementById('splash').style.display = 'none';
  onAuthStateChanged(auth, user => {
    if (user) {
      currentUser = user;
      showApp();
    } else {
      showAuthScreen();
    }
  });
}, 2200);

// ── Show Auth / App ──
function showAuthScreen() {
  document.getElementById('authScreen').classList.remove('hidden');
  document.getElementById('app').classList.add('hidden');
  showAuth('login');
}
function showApp() {
  document.getElementById('authScreen').classList.add('hidden');
  document.getElementById('app').classList.remove('hidden');
  loadStats();
  loadProfile();
}

// ── Auth Tabs ──
window.showAuth = function(type) {
  document.getElementById('loginCard').classList.toggle('hidden', type !== 'login');
  document.getElementById('registerCard').classList.toggle('hidden', type !== 'register');
};

// ── Toggle Password Visibility ──
window.togglePass = function(id, icon) {
  const input = document.getElementById(id);
  if (input.type === 'password') {
    input.type = 'text';
    icon.classList.replace('fa-eye','fa-eye-slash');
  } else {
    input.type = 'password';
    icon.classList.replace('fa-eye-slash','fa-eye');
  }
};

// ── Register User ──
window.registerUser = async function() {
  const name  = document.getElementById('regName').value.trim();
  const email = document.getElementById('regEmail').value.trim();
  const pass  = document.getElementById('regPass').value.trim();
  const phone = document.getElementById('regPhone').value.trim();
  const msg   = document.getElementById('registerMsg');

  if (!name || !email || !pass || !phone) { setMsg(msg,'⚠️ Fill all fields','err'); return; }
  if (pass.length < 6) { setMsg(msg,'⚠️ Password must be at least 6 characters','err'); return; }
  if (!/^\d{10}$/.test(phone)) { setMsg(msg,'⚠️ Enter valid 10-digit phone','err'); return; }

  try {
    setMsg(msg,'⏳ Creating account...','');
    const cred = await createUserWithEmailAndPassword(auth, email, pass);
    // Save user profile to Firestore
    await addDoc(collection(db,'users'), {
      uid: cred.user.uid,
      name, email, phone,
      joinedAt: serverTimestamp()
    });
    currentUser = cred.user;
    showToast(`🎉 Welcome ${name}!`);
    showApp();
  } catch(e) {
    setMsg(msg,'❌ '+friendlyError(e.code),'err');
  }
};

// ── Login User ──
window.loginUser = async function() {
  const email = document.getElementById('loginEmail').value.trim();
  const pass  = document.getElementById('loginPass').value.trim();
  const msg   = document.getElementById('loginMsg');

  if (!email || !pass) { setMsg(msg,'⚠️ Enter email and password','err'); return; }

  try {
    setMsg(msg,'⏳ Logging in...','');
    const cred = await signInWithEmailAndPassword(auth, email, pass);
    currentUser = cred.user;
    showToast('✅ Welcome back!');
    showApp();
  } catch(e) {
    setMsg(msg,'❌ '+friendlyError(e.code),'err');
  }
};

// ── Logout ──
window.logoutUser = async function() {
  await signOut(auth);
  currentUser = null;
  showToast('👋 Logged out!');
  showAuthScreen();
};

// ── Load Profile ──
async function loadProfile() {
  if (!currentUser) return;
  try {
    const snap = await getDocs(query(collection(db,'users'), where('uid','==',currentUser.uid)));
    if (!snap.empty) {
      const data = snap.docs[0].data();
      document.getElementById('profileName').textContent  = data.name || 'Donor';
      document.getElementById('profileEmail').textContent = data.email || '';
      document.getElementById('profileAvatar').textContent = data.name ? data.name[0].toUpperCase() : '👤';
      if (data.joinedAt) {
        const d = data.joinedAt.toDate();
        document.getElementById('profileJoined').textContent = `📅 Member since ${d.toLocaleDateString('en-IN',{day:'numeric',month:'long',year:'numeric'})}`;
      }
    }
    loadMyDonations();
  } catch(e) { console.error(e); }
}

// ── Load My Donations ──
async function loadMyDonations() {
  if (!currentUser) return;
  const list = document.getElementById('myDonations');
  list.innerHTML = `<div class="spinner"><i class="fas fa-spinner"></i>Loading...</div>`;
  try {
    const snap = await getDocs(query(collection(db,'donors'), where('uid','==',currentUser.uid), orderBy('createdAt','desc')));
    if (snap.empty) {
      list.innerHTML = `<div class="no-result"><i class="fas fa-heart"></i>No donation listings yet.<br/>Register as a donor!</div>`;
      return;
    }
    list.innerHTML = '';
    snap.forEach(docSnap => {
      const d = docSnap.data();
      const registeredDate = d.createdAt ? d.createdAt.toDate().toLocaleDateString('en-IN',{day:'numeric',month:'long',year:'numeric'}) : 'Unknown';
      const card = document.createElement('div');
      card.className = 'my-donor-card';
      card.innerHTML = `
        <div class="mdc-top">
          <div class="mdc-blood">${d.group}</div>
          <button class="mdc-delete" onclick="deleteDonation('${docSnap.id}')">
            <i class="fas fa-trash"></i> Delete
          </button>
        </div>
        <div class="mdc-name">${d.name}</div>
        <div class="mdc-info"><i class="fas fa-map-marker-alt"></i>${d.city}</div>
        <div class="mdc-info"><i class="fas fa-tint"></i>${d.units || 1} unit(s) · ${d.available ? '✅ Available' : '⏳ Busy'}</div>
        <div class="mdc-info"><i class="fas fa-heartbeat"></i>Last donated: ${d.lastDonation || 'First time'}</div>
        ${d.healthVerified ? '<div class="mdc-info"><i class="fas fa-check-circle" style="color:#00c864"></i>Health Verified</div>' : ''}
        <div class="mdc-date"><i class="fas fa-calendar-plus"></i>Registered on ${registeredDate}</div>
      `;
      list.appendChild(card);
    });
  } catch(e) {
    list.innerHTML = `<div class="no-result">Error loading</div>`;
  }
}

// ── Delete Donation ──
window.deleteDonation = async function(docId) {
  if (!confirm('Delete this donation listing?')) return;
  try {
    await deleteDoc(doc(db,'donors',docId));
    showToast('🗑️ Listing deleted!');
    loadMyDonations();
    loadStats();
  } catch(e) {
    showToast('❌ Error deleting');
  }
};

// ── Page Navigation ──
const pageMap = {
  'page-home':'bn-home','page-donate':'bn-donate',
  'page-search':'bn-search','page-profile':'bn-profile',
  'page-emergency':null,'page-hospitals':null
};
window.goTo = function(pageId) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.bnav').forEach(b => b.classList.remove('active'));
  document.getElementById(pageId).classList.add('active');
  const bn = pageMap[pageId];
  if (bn) document.getElementById(bn).classList.add('active');
  window.scrollTo(0,0);
  if (pageId === 'page-emergency') loadEmergencies();
  if (pageId === 'page-profile')   { loadProfile(); }
  if (pageId === 'page-donate')    resetDonorForm();
};

// ── Reset Donor Form ──
function resetDonorForm() {
  goStep(1);
  ['dName','dPhone','dCity','dUnits','dAge','dWeight','dLastDonation'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });
  document.getElementById('eligibilityBox').classList.add('hidden');
  document.querySelectorAll('#bloodGroupGrid .bg-option').forEach(o => o.classList.remove('selected'));
  document.querySelectorAll('.cond-opt').forEach(o => o.classList.remove('selected'));
  document.querySelectorAll('.hc').forEach(c => c.checked = false);
  selectedGroup = ''; selectedConditions = [];
  updateProgress();
  ['msg1','msg2','donorMsg'].forEach(id => setMsg(document.getElementById(id),'',''));
}

// ── Step Navigation ──
window.goStep = function(n) {
  if (n === 2) {
    const name  = document.getElementById('dName').value.trim();
    const phone = document.getElementById('dPhone').value.trim();
    const city  = document.getElementById('dCity').value.trim();
    const units = document.getElementById('dUnits').value.trim();
    if (!name||!phone||!city||!selectedGroup||!units) { setMsg(document.getElementById('msg1'),'⚠️ Fill all fields and select blood group','err'); return; }
    if (!/^\d{10}$/.test(phone)) { setMsg(document.getElementById('msg1'),'⚠️ Enter valid 10-digit phone','err'); return; }
    setMsg(document.getElementById('msg1'),'','');
  }
  if (n === 3) {
    const age    = document.getElementById('dAge').value;
    const weight = document.getElementById('dWeight').value;
    if (!age||!weight) { setMsg(document.getElementById('msg2'),'⚠️ Enter age and weight','err'); return; }
    if (parseInt(age)<18||parseInt(age)>65) { setMsg(document.getElementById('msg2'),'⚠️ Age must be 18–65','err'); return; }
    if (parseInt(weight)<50) { setMsg(document.getElementById('msg2'),'⚠️ Weight must be at least 50kg','err'); return; }
    setMsg(document.getElementById('msg2'),'','');
  }
  document.querySelectorAll('.form-step').forEach(s => s.classList.remove('active'));
  document.getElementById(`step${n}`).classList.add('active');
  for (let i=1;i<=3;i++) {
    const dot=document.getElementById(`sd${i}`);
    const line=document.getElementById(`sl${i}`);
    const lbl=document.getElementById(`sl-${i}`);
    dot.classList.remove('active','done');
    if (line) line.classList.remove('done');
    if (lbl) lbl.classList.remove('active');
    if (i<n) { dot.classList.add('done'); if(line) line.classList.add('done'); }
    if (i===n) { dot.classList.add('active'); if(lbl) lbl.classList.add('active'); }
  }
};

// ── Blood Group ──
let selectedGroup = '';
let selectedSearchGroup = '';
let selectedConditions = [];

window.selectGroup = function(el,val) {
  document.querySelectorAll('#bloodGroupGrid .bg-option').forEach(o=>o.classList.remove('selected'));
  el.classList.add('selected'); selectedGroup=val;
};
window.selectSearchGroup = function(el,val) {
  document.querySelectorAll('#searchGroupGrid .bg-option').forEach(o=>o.classList.remove('selected'));
  el.classList.add('selected'); selectedSearchGroup=val;
};

// ── Conditions ──
window.toggleCond = function(el,val) {
  if (val==='None') {
    document.querySelectorAll('.cond-opt').forEach(o=>o.classList.remove('selected'));
    el.classList.add('selected'); selectedConditions=['None']; return;
  }
  document.querySelectorAll('.none-opt').forEach(o=>o.classList.remove('selected'));
  el.classList.toggle('selected');
  if (el.classList.contains('selected')) {
    selectedConditions=selectedConditions.filter(c=>c!=='None');
    if (!selectedConditions.includes(val)) selectedConditions.push(val);
  } else {
    selectedConditions=selectedConditions.filter(c=>c!==val);
  }
};

// ── Eligibility ──
window.checkEligibility = function() {
  const dateVal=document.getElementById('dLastDonation').value;
  const box=document.getElementById('eligibilityBox');
  if (!dateVal) { box.classList.add('hidden'); return; }
  const diffDays=Math.floor((new Date()-new Date(dateVal))/(1000*60*60*24));
  box.classList.remove('hidden','eligible','not-eligible');
  if (diffDays>=90) {
    box.classList.add('eligible');
    box.innerHTML=`✅ Eligible! Last donated ${Math.floor(diffDays/30)} months ago`;
  } else {
    box.classList.add('not-eligible');
    box.innerHTML=`❌ Not eligible yet. Wait ${90-diffDays} more days`;
  }
};

// ── Progress ──
window.updateProgress = function() {
  const checks=document.querySelectorAll('.hc');
  const done=[...checks].filter(c=>c.checked).length;
  document.getElementById('cpFill').style.width=Math.round((done/checks.length)*100)+'%';
  document.getElementById('cpText').textContent=`${done} / ${checks.length} confirmed`;
};

// ── Register Donor ──
window.registerDonor = async function() {
  if (!currentUser) { showToast('Please login first!'); return; }
  const checks=document.querySelectorAll('.hc');
  if (![...checks].every(c=>c.checked)) { setMsg(document.getElementById('donorMsg'),'⚠️ Confirm all health conditions','err'); return; }
  const dateVal=document.getElementById('dLastDonation').value;
  if (dateVal) {
    const diff=Math.floor((new Date()-new Date(dateVal))/(1000*60*60*24));
    if (diff<90) { setMsg(document.getElementById('donorMsg'),'❌ Not eligible yet. 3 months gap required.','err'); return; }
  }
  const name=document.getElementById('dName').value.trim();
  const phone=document.getElementById('dPhone').value.trim();
  const city=document.getElementById('dCity').value.trim();
  const units=document.getElementById('dUnits').value.trim();
  const age=document.getElementById('dAge').value;
  const weight=document.getElementById('dWeight').value;
  const msg=document.getElementById('donorMsg');
  try {
    setMsg(msg,'⏳ Registering...','');
    await addDoc(collection(db,'donors'), {
      uid: currentUser.uid,
      name,phone,city,
      group:selectedGroup,
      units:parseInt(units),
      age:parseInt(age),
      weight:parseInt(weight),
      lastDonation:dateVal||'First time',
      conditions:selectedConditions.length?selectedConditions:['None'],
      available:document.getElementById('dAvail').checked,
      healthVerified:true,
      createdAt:serverTimestamp()
    });
    setMsg(msg,'✅ Registered successfully! Thank you 🙏','ok');
    showToast(`🎉 Welcome ${name}! You are now a verified donor.`);
    loadStats();
    setTimeout
(() => goTo('page-home'), 2500);
  } catch(e) {
    setMsg(document.getElementById('donorMsg'),'❌ Error: '+e.message,'err');
    console.error(e);
  }
};

// ── Search Donors ──
window.searchDonors = async function() {
  const city=document.getElementById('sCity').value.trim().toLowerCase();
  const avail=document.getElementById('sAvail').checked;
  const results=document.getElementById('searchResults');
  results.innerHTML=`<div class="spinner"><i class="fas fa-spinner"></i>Searching...</div>`;
  try {
    let constraints=[];
    if (selectedSearchGroup) constraints.push(where('group','==',selectedSearchGroup));
    if (avail) constraints.push(where('available','==',true));
    const snap=await getDocs(constraints.length
      ? query(collection(db,'donors'),...constraints)
      : collection(db,'donors'));
    let donors=[];
    snap.forEach(d=>donors.push({id:d.id,...d.data()}));
    if (city) donors=donors.filter(d=>d.city.toLowerCase().includes(city));
    if (donors.length===0) {
      results.innerHTML=`<div class="no-result"><i class="fas fa-heart-broken"></i>No donors found.</div>`;
      return;
    }
    results.innerHTML=`<p style="font-size:0.82rem;color:#888;padding:4px 4px 10px;font-weight:600">Found <span style="color:var(--red)">${donors.length}</span> donor(s)</p>`;
    donors.forEach((d,i)=>{
      let eligBadge='';
      if (d.lastDonation && d.lastDonation!=='First time') {
        const diff=Math.floor((new Date()-new Date(d.lastDonation))/(1000*60*60*24));
        eligBadge=diff>=90
          ? `<span class="dc-badge eligible">✅ Eligible</span>`
          : `<span class="dc-badge not-eligible">⏳ Not eligible yet</span>`;
      } else {
        eligBadge=`<span class="dc-badge eligible">✅ First time donor</span>`;
      }
      const card=document.createElement('div');
      card.className='donor-card';
      card.style.animationDelay=`${i*0.06}s`;
      card.innerHTML=`
        <div class="dc-top">
          <div class="dc-blood">${d.group}</div>
          <span class="dc-status ${d.available?'av':'bz'}">${d.available?'● Available':'● Busy'}</span>
        </div>
        <div class="dc-name">${d.name}</div>
        <div class="dc-info"><i class="fas fa-map-marker-alt"></i>${d.city}</div>
        <div class="dc-info"><i class="fas fa-tint"></i>${d.units||1} unit(s)</div>
        <div class="dc-info"><i class="fas fa-calendar"></i>Last donated: ${d.lastDonation||'First time'}</div>
        <div class="dc-info"><i class="fas fa-weight"></i>${d.weight||'—'}kg · Age: ${d.age||'—'}</div>
        ${d.healthVerified?'<div class="dc-info"><i class="fas fa-check-circle" style="color:#00c864"></i>Health Verified ✅</div>':''}
        ${eligBadge}
        <div class="dc-btns">
          <button class="dc-call" onclick="callNum('${d.phone}','${d.name}')">
            <i class="fas fa-phone"></i> Call
          </button>
          <button class="dc-wa" onclick="waMsg('${d.phone}','${d.name}','${d.group}')">
            <i class="fab fa-whatsapp"></i> WhatsApp
          </button>
        </div>
      `;
      results.appendChild(card);
    });
  } catch(e) {
    results.innerHTML=`<div class="no-result">Error: ${e.message}</div>`;
  }
};

// ── Send Emergency ──
window.sendEmergency = async function() {
  const blood=document.getElementById('eBlood').value.trim();
  const hospital=document.getElementById('eHospital').value.trim();
  const location=document.getElementById('eLocation').value.trim();
  const phone=document.getElementById('ePhone').value.trim();
  const msg=document.getElementById('emergMsg');
  if (!blood||!hospital||!location||!phone) { setMsg(msg,'⚠️ Fill all fields','err'); return; }
  if (!/^\d{10}$/.test(phone)) { setMsg(msg,'⚠️ Valid 10-digit number','err'); return; }
  try {
    setMsg(msg,'⏳ Sending...','');
    await addDoc(collection(db,'emergencies'),{blood,hospital,location,phone,createdAt:serverTimestamp()});
    setMsg(msg,'🚨 Emergency alert sent!','ok');
    showToast('🚨 Alert sent to all donors!');
    ['eBlood','eHospital','eLocation','ePhone'].forEach(id=>document.getElementById(id).value='');
    loadEmergencies();
    loadStats();
  } catch(e) { setMsg(msg,'❌ Error: '+e.message,'err'); }
};

// ── Load Emergencies ──
async function loadEmergencies() {
  const list=document.getElementById('emergList');
  list.innerHTML=`<div class="spinner"><i class="fas fa-spinner"></i>Loading...</div>`;
  try {
    const snap=await getDocs(query(collection(db,'emergencies'),orderBy('createdAt','desc')));
    if (snap.empty) { list.innerHTML=`<div class="no-result"><i class="fas fa-check-circle"></i>No active emergencies</div>`; return; }
    list.innerHTML='';
    snap.forEach(docSnap=>{
      const d=docSnap.data();
      const time=d.createdAt?timeAgo(d.createdAt.toDate()):'Just now';
      const el=document.createElement('div');
      el.className='ei-card';
      el.innerHTML=`
        <div class="ei-top"><span class="ei-blood">🩸 ${d.blood} Needed</span><span class="ei-time">${time}</span></div>
        <div class="ei-hosp">🏥 ${d.hospital}</div>
        <div class="ei-loc">📍 ${d.location}</div>
        <div class="ei-btns">
          <button class="ei-call" onclick="callNum('${d.phone}','Patient')"><i class="fas fa-phone"></i> Call</button>
          <button class="ei-wa" onclick="waMsg('${d.phone}','Patient','${d.blood}')"><i class="fab fa-whatsapp"></i> WhatsApp</button>
        </div>
      `;
      list.appendChild(el);
    });
  } catch(e) { list.innerHTML=`<div class="no-result">Error loading</div>`; }
}

// ── Location ──
window.getLocationAndOpen = function() {
  const res=document.getElementById('locResult');
  res.classList.remove('hidden');
  res.innerHTML='⏳ Getting your location...';
  navigator.geolocation.getCurrentPosition(
    pos=>{
      window._lat=pos.coords.latitude;
      window._lng=pos.coords.longitude;
      res.innerHTML=`📍 <strong>Location Found!</strong><br/>
        Lat: ${window._lat.toFixed(5)}<br/>
        Lng: ${window._lng.toFixed(5)}<br/>
        Accuracy: ±${Math.round(pos.coords.accuracy)}m<br/><br/>
        <a href="https://maps.google.com/?q=${window._lat},${window._lng}" target="_blank">🗺️ Open in Google Maps</a>`;
      showToast('📍 Location found!');
    },
    err=>{ res.innerHTML=`❌ ${err.message}<br/><small>Allow location in browser settings</small>`; },
    {enableHighAccuracy:true,timeout:10000}
  );
};

window.openHospitals = function() {
  if (window._lat&&window._lng) {
    window.open(`https://www.google.com/maps/search/hospitals/@${window._lat},${window._lng},15z`,'_blank');
  } else {
    window.open(`https://www.google.com/maps/search/hospitals+near+me`,'_blank');
    showToast('📍 Get your location first!');
  }
};

// ── Call & WhatsApp ──
window.callNum = function(phone,name) {
  showToast(`📞 Calling ${name}...`);
  const a=document.createElement('a');
  a.href=`tel:${phone}`; a.style.display='none';
  document.body.appendChild(a); a.click();
  document.body.removeChild(a);
};
window.waMsg = function(phone,name,group) {
  const text=encodeURIComponent(`Hello ${name}, I need ${group} blood urgently. Can you help? — via LifeSaver App 🩸`);
  window.open(`https://wa.me/91${phone}?text=${text}`,'_blank');
};

// ── Stats ──
async function loadStats() {
  try {
    const ds=await getDocs(collection(db,'donors'));
    const es=await getDocs(collection(db,'emergencies'));
    let av=0;
    ds.forEach(d=>{if(d.data().available) av++;});
    countUp('s-donors',ds.size);
    countUp('s-avail',av);
    countUp('s-emerg',es.size);
  } catch(e) {}
}
function countUp(id,target) {
  const el=document.getElementById(id);
  let c=0;
  const step=Math.max(1,Math.ceil(target/40));
  const t=setInterval(()=>{ c=Math.min(c+step,target); el.textContent=c; if(c>=target) clearInterval(t); },30);
}

// ── Helpers ──
function timeAgo(date) {
  const s=Math.floor((Date.now()-date)/1000);
  if(s<60) return 'Just now';
  if(s<3600) return `${Math.floor(s/60)}m ago`;
  if(s<86400) return `${Math.floor(s/3600)}h ago`;
  return `${Math.floor(s/86400)}d ago`;
}

function friendlyError(code) {
  const errors={
    'auth/email-already-in-use':'Email already registered',
    'auth/invalid-email':'Invalid email address',
    'auth/weak-password':'Password too weak (min 6 chars)',
    'auth/user-not-found':'Account not found',
    'auth/wrong-password':'Wrong password',
    'auth/invalid-credential':'Wrong email or password',
    'auth/too-many-requests':'Too many attempts. Try later'
  };
  return errors[code]||'Something went wrong';
}

let tt;
function showToast(msg) {
  const t=document.getElementById('toast');
  t.textContent=msg; t.classList.remove('hidden');
  clearTimeout(tt); tt=setTimeout(()=>t.classList.add('hidden'),3000);
}
function setMsg(el,text,type) {
  if(!el) return;
  el.textContent=text;
  el.className=`form-msg ${type}`;
}