
/* ==========================================================
   SETUP: REAL GOOGLE / FACEBOOK LOGIN
   Google:   add <script src="https://accounts.google.com/gsi/client"> and call
             google.accounts.id.initialize({client_id:'YOUR_GOOGLE_CLIENT_ID', callback})
   Facebook: add the Facebook JS SDK and call FB.init({appId:'YOUR_FB_APP_ID', version:'v19.0'})
             then FB.login(cb, {scope:'public_profile,email'})
   Both need a hosted https domain registered in their developer consoles.
   Until then the buttons below run a simulated sign-in.

   SETUP: REAL FOOD RECOGNITION
   Set CONFIG.FOOD_API_URL to your own backend that accepts the image and returns
   {"food":"Pizza"}. (Use a vision API such as Claude, LogMeal, Clarifai or Passio on the
   server, never put API keys in this file.) Without it, you confirm the food by hand.
   ========================================================== */
const CONFIG = {
  FOOD_API_URL: '',            // your food-recognition backend (see README)
  FORM_ENDPOINT: '',           // e.g. https://formspree.io/f/xxxxxx for contact + payment details
  UPI_ID: '9514515082@fam',    // receiving UPI ID
  PAYEE: 'Calorie Calculator'
};

/* Reference values per 100 g: [kcal, protein, carbs, fat] (typical published averages) */
const FOODS = {
 'Rice, cooked':[130,2.7,28,0.3],'Chapati / roti':[297,9,46,7],'Idli':[130,3.9,28,0.4],'Dosa':[168,4,29,3.7],
 'Sambar':[50,2.5,8,1],'Dal, cooked':[116,9,20,0.4],'Chicken breast, grilled':[165,31,0,3.6],'Chicken biryani':[165,8,20,5],
 'Egg, boiled':[155,13,1.1,11],'Paneer':[265,18,1.2,21],'Fish, salmon':[208,20,0,13],'Samosa':[262,3.5,24,17],
 'Pizza':[266,11,33,10],'Burger':[295,17,24,14],'French fries':[312,3.4,41,15],'Pasta, cooked':[158,5.8,31,0.9],
 'Bread, white':[265,9,49,3.2],'Oats, cooked':[71,2.5,12,1.5],'Potato, boiled':[87,1.9,20,0.1],'Mixed salad':[20,1.5,3.5,0.2],
 'Banana':[89,1.1,23,0.3],'Apple':[52,0.3,14,0.2],'Milk':[61,3.2,4.8,3.3],'Curd / yogurt':[61,3.5,4.7,3.3],
 'Almonds':[579,21,22,50],'Ice cream':[207,3.5,24,11],'Chocolate':[546,5,60,31]
};
Object.freeze(CONFIG);
const $ = id => document.getElementById(id);
let target = null, tdee = null, log = [], stream = null;

/* ---------- storage helpers (safe if blocked) ---------- */
const save = (k,v)=>{try{localStorage.setItem('cc_'+k,JSON.stringify(v))}catch(e){}};
const load = (k,d)=>{try{const v=localStorage.getItem('cc_'+k);return v?JSON.parse(v):d}catch(e){return d}};

/* ---------- login ----------
   WARNING: this sign-in is a demo and is NOT real security. Real login must be verified on a server (see README). */
function signIn(name){
  save('user',name);
  $('uname').textContent = name;
  $('avatar').textContent = name[0].toUpperCase();
  $('loginView').classList.add('hidden');
  $('appView').classList.remove('hidden');
  window.scrollTo(0,0);
  render();
}
$('googleBtn').onclick = ()=>signIn('Google user');   // replace with real Google callback
$('fbBtn').onclick     = ()=>signIn('Facebook user'); // replace with real FB.login callback
$('guestBtn').onclick  = ()=>signIn('Guest');
$('outBtn').onclick = ()=>{
  stopCam(); save('user',null);
  $('appView').classList.add('hidden');
  $('loginView').classList.remove('hidden');
};

/* ---------- target calculation (Mifflin-St Jeor) ---------- */
function calculate(){
  const sex=$('sex').value, age=+$('age').value, h=+$('height').value, w=+$('weight').value, act=+$('activity').value, goal=$('goal').value;
  if(!(age>=12&&age<=100&&h>=100&&h<=250&&w>=30&&w<=250)){ $('verdict').textContent='Enter a valid age, height and weight.'; return; }
  const bmr = 10*w + 6.25*h - 5*age + (sex==='m'?5:-161);
  tdee = Math.round(bmr*act);
  const adj = goal==='lose' ? -500 : goal==='gain' ? 300 : 0;
  target = Math.max(tdee+adj, sex==='m'?1500:1200);
  const bmi = w/Math.pow(h/100,2);
  $('sBmr').textContent=Math.round(bmr); $('sTdee').textContent=tdee;
  $('sBmi').textContent=bmi.toFixed(1); $('sTarget').textContent=target;
  const v=$('verdict'); v.className='verdict '+(goal==='gain'?'good':goal==='lose'?'warn':'');
  const bmiTxt = bmi<18.5?'underweight':bmi<25?'in the healthy range':bmi<30?'overweight':'in the obese range';
  v.textContent = goal==='lose'
    ? `You need a calorie DEFICIT. Eat about ${target} kcal a day, roughly ${tdee-target} below maintenance. Your BMI is ${bmi.toFixed(1)} (${bmiTxt}).`
    : goal==='gain'
    ? `You need a calorie SURPLUS. Eat about ${target} kcal a day, roughly ${target-tdee} above maintenance, with enough protein and training. Your BMI is ${bmi.toFixed(1)} (${bmiTxt}).`
    : `Eat about ${target} kcal a day to hold your weight. Your BMI is ${bmi.toFixed(1)} (${bmiTxt}).`;
  save('profile',{sex,age,h,w,act,goal});
  render();
}
$('calcBtn').onclick = calculate;

/* ---------- camera + upload ---------- */
function showImage(src){
  if(typeof src!=='string'||!/^data:image\/(png|jpe?g|webp|gif);base64,/.test(src)){$('camMsg').textContent='That file is not a supported image.';return;}
  stopCam();
  const img=new Image(); img.alt='Your meal'; img.src=src; $('stage').replaceChildren(img);
  recognize(src);
}
function stopCam(){
  if(stream){stream.getTracks().forEach(t=>t.stop());stream=null}
  $('snapBtn').disabled=true;
}
$('camBtn').onclick = async ()=>{
  $('camMsg').textContent='';
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){
    $('camMsg').textContent='Camera needs a secure page (https or localhost). Use Upload photo instead.'; return;
  }
  try{
    stream = await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});
    $('stage').innerHTML='<video id="vid" autoplay playsinline muted></video>';
    $('vid').srcObject = stream;
    $('snapBtn').disabled=false;
  }catch(e){
    $('camMsg').textContent='Camera access was blocked. Allow camera permission in your browser, or use Upload photo.';
  }
};
$('snapBtn').onclick = ()=>{
  const v=$('vid'); if(!v) return;
  const c=$('canvas'); c.width=v.videoWidth; c.height=v.videoHeight;
  c.getContext('2d').drawImage(v,0,0);
  showImage(c.toDataURL('image/jpeg',0.85));
};
$('upBtn').onclick = ()=>$('file').click();
$('file').onchange = e=>{
  const f=e.target.files[0]; if(!f) return;
  if(!/^image\/(png|jpe?g|webp|gif)$/.test(f.type)||f.size>8*1024*1024){$('camMsg').textContent='Choose a PNG, JPG or WebP image under 8 MB.';e.target.value='';return;}
  const r=new FileReader(); r.onload=()=>showImage(r.result); r.readAsDataURL(f);
};

/* ---------- food recognition ---------- */
async function recognize(dataUrl){
  if(!CONFIG.FOOD_API_URL){
    $('aiMsg').textContent='Automatic recognition is not connected yet. Pick the food that matches your photo.'; return;
  }
  $('aiMsg').textContent='Analysing photo…';
  try{
    const res = await fetch(CONFIG.FOOD_API_URL,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({image:dataUrl})});
    const data = await res.json();
    if(data.food && FOODS[data.food]){ $('food').value=data.food; $('aiMsg').textContent='Detected: '+data.food+'. Adjust the portion if needed.'; updateEst(); }
    else $('aiMsg').textContent='Could not identify the food. Please pick it from the list.';
  }catch(e){ $('aiMsg').textContent='Recognition failed. Please pick the food from the list.'; }
}

/* ---------- estimate + log ---------- */
$('food').innerHTML = Object.keys(FOODS).map(n=>`<option>${n}</option>`).join('');
function updateEst(){
  const f=FOODS[$('food').value]||[0,0,0,0], g=Math.min(Math.max(+$('grams').value||0,0),2000), k=g/100;
  $('est').textContent=Math.round(f[0]*k);
  $('mp').textContent=(f[1]*k).toFixed(0); $('mc').textContent=(f[2]*k).toFixed(0); $('mf').textContent=(f[3]*k).toFixed(0);
}
$('food').onchange=updateEst; $('grams').oninput=updateEst;
$('addBtn').onclick=()=>{
  const kcal=+$('est').textContent; if(!kcal) return;
  log.push({name:$('food').value,g:Math.min(Math.max(+$('grams').value||0,0),2000),kcal});
  save('log',{day:new Date().toDateString(),items:log});
  render();
};
function render(){
  const eaten=log.reduce((s,i)=>s+i.kcal,0);
  $('eaten').textContent=eaten;
  const ul=$('log'); ul.replaceChildren();
  log.forEach((i,n)=>{const li=document.createElement('li'),a=document.createElement('span'),b=document.createElement('span'),x=document.createElement('button');
    a.textContent=i.name+' · '+i.g+' g'; b.textContent=i.kcal+' kcal'; x.textContent='Remove'; x.setAttribute('aria-label','Remove '+i.name);
    x.onclick=()=>{log.splice(n,1);save('log',{day:new Date().toDateString(),items:log});render();};
    b.appendChild(x); li.append(a,b); ul.appendChild(li);});
  const bar=$('bar'), bal=$('balance');
  if(!target){ bar.style.width='0'; $('remain').textContent=''; bal.className='verdict'; bal.textContent='Calculate your target first to see your surplus or deficit.'; return; }
  const pct=Math.min(eaten/target*100,100);
  bar.style.width=pct+'%'; bar.className=eaten>target?'over':'';
  $('remain').textContent = eaten<=target ? `${target-eaten} kcal left of ${target}` : `${eaten-target} kcal over ${target}`;
  const net=eaten-tdee;
  bal.className='verdict '+(net>0?'good':'warn');
  bal.textContent = eaten===0 ? 'Add a meal to see your surplus or deficit.'
    : net>0 ? `So far you are in a calorie SURPLUS of ${net} kcal against maintenance (${tdee}).`
    : `So far you are in a calorie DEFICIT of ${-net} kcal against maintenance (${tdee}).`;
}

/* ---------- contact + newsletter (demo: connect to your email service or backend) ---------- */
const EMAIL=/^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/; let lastSend=0;
function guard(f,el){ if(f.querySelector('.hp').value) return false; if(Date.now()-lastSend<30000){el.textContent='Please wait a few seconds before sending again.';return false;} lastSend=Date.now(); return true; }
async function send(data){ if(!CONFIG.FORM_ENDPOINT) return false; try{ const r=await fetch(CONFIG.FORM_ENDPOINT,{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify(data)}); return r.ok; }catch(e){ return false; } }
$('contactForm').onsubmit=async e=>{e.preventDefault();if(!guard(e.target,$('cMsg')))return;if(!EMAIL.test($('ce').value)){$('cMsg').textContent='Enter a valid email address.';return;}const ok=await send({type:'contact',name:$('cn').value,email:$('ce').value,topic:$('cs').value,message:$('cm').value});$('cMsg').textContent=ok?'Thank you. Your message has been sent.':(CONFIG.FORM_ENDPOINT?'Sending failed. Please try again.':'Thank you. Add your form endpoint in CONFIG.FORM_ENDPOINT to receive messages.');if(ok)e.target.reset();};

/* ---------- UPI payment ---------- */
let plan=null;
function openPay(name,amt){
  plan={name,amt};
  const url='upi://pay?pa='+encodeURIComponent(CONFIG.UPI_ID)+'&pn='+encodeURIComponent(CONFIG.PAYEE)+'&am='+amt+'.00&cu=INR&tn='+encodeURIComponent(name+' plan');
  $('pt').textContent=name+' plan'; $('pa').textContent='₹'+amt+' per month'; $('upiId').textContent=CONFIG.UPI_ID;
  $('upiLink').href=url; $('qr').innerHTML=''; $('payMsg').textContent='';
  if(window.QRCode) new QRCode($('qr'),{text:url,width:180,height:180,colorDark:'#3a2233',colorLight:'#ffffff'});
  $('payModal').classList.remove('hidden');
}
document.querySelectorAll('[data-plan]').forEach(b=>b.onclick=()=>openPay(b.dataset.plan,b.dataset.amt));
$('payX').onclick=()=>$('payModal').classList.add('hidden');
$('payModal').onclick=e=>{if(e.target.id==='payModal')$('payModal').classList.add('hidden')};
document.addEventListener('keydown',e=>{if(e.key==='Escape')$('payModal').classList.add('hidden')});
$('copyUpi').onclick=async()=>{try{await navigator.clipboard.writeText(CONFIG.UPI_ID);$('copyUpi').textContent='Copied'}catch(e){}};
$('payForm').onsubmit=async e=>{e.preventDefault();if(!guard(e.target,$('payMsg')))return;if(!EMAIL.test($('pe').value)||!/^\d{12}$/.test($('pu').value)){$('payMsg').textContent='Check your email and the 12-digit transaction ID.';return;}
  const rec={type:'payment',plan:plan.name,amount:plan.amt,name:$('pn').value,email:$('pe').value,utr:$('pu').value,time:new Date().toISOString()};
  await send(rec);
  $('payMsg').textContent='Thank you. Your plan will be activated once we verify the payment, usually within one working day.';
  e.target.reset();
};
$('nBtn').onclick=()=>{const v=$('nm');$('nMsg').textContent=v.value.includes('@')?'You are subscribed. Welcome.':'Enter a valid email address.';if(v.value.includes('@'))v.value='';};

/* ---------- restore saved session ---------- */
(function init(){
  updateEst();
  const p=load('profile',null);
  if(p){ $('sex').value=p.sex;$('age').value=p.age;$('height').value=p.h;$('weight').value=p.w;$('activity').value=p.act;$('goal').value=p.goal; }
  const l=load('log',null); if(l && l.day===new Date().toDateString() && Array.isArray(l.items)) log=l.items.filter(i=>i&&FOODS[i.name]&&Number.isFinite(i.kcal)&&i.kcal>0&&i.kcal<10000&&Number.isFinite(i.g)).slice(0,100).map(i=>({name:i.name,g:Math.round(i.g),kcal:Math.round(i.kcal)}));
  const u=load('user',null); if(u){ signIn(u); if(p) calculate(); }
})();

window.addEventListener('pagehide',stopCam);document.addEventListener('visibilitychange',()=>{if(document.hidden)stopCam()});
