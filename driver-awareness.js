/* ZYRXAI Driver Awareness — polished local demo; parked testing only. */
(function(){
'use strict';
if(window.__zyrxDriverAwareness)return;
window.__zyrxDriverAwareness=true;
const $=id=>document.getElementById(id);
let stream=null,mesh=null,active=false,busy=false,closedAt=0,lastAlert=0,timer=null,audio=null;
const style=document.createElement('style');
style.textContent=`
#zyrx-driver-modal{position:fixed;inset:0;z-index:10050;display:none;align-items:center;justify-content:center;padding:12px;background:rgba(5,8,15,.78);backdrop-filter:blur(12px)}
#zyrx-driver-modal.open{display:flex}
#zyrx-driver-panel{width:min(100%,440px);max-height:92dvh;overflow:auto;padding:18px;border:1px solid rgba(255,255,255,.09);border-radius:22px;background:#111722;color:#edf1f8;box-shadow:0 20px 60px #0008;font-family:inherit}
#zyrx-driver-panel *{box-sizing:border-box}
#zyrx-driver-panel .zd-top{display:flex;align-items:center;justify-content:space-between;margin-bottom:8px}
#zyrx-driver-panel h2{font-size:19px;line-height:1.25;margin:0;font-weight:650;letter-spacing:-.3px}
#zyrx-driver-panel .zd-close{width:34px;height:34px;border-radius:11px;background:#ffffff08;border:1px solid #ffffff12;color:#dce4f2;font-size:19px}
#zyrx-driver-panel .zd-intro{font-size:12px;line-height:1.5;color:#98a4b8;margin:0 0 14px}
#zyrx-driver-panel .zd-camera{position:relative;overflow:hidden;border-radius:16px;background:#090e16;border:1px solid #ffffff12}
#zyrx-driver-panel video{display:block;width:100%;aspect-ratio:4/3;max-height:270px;object-fit:cover;transform:scaleX(-1)}
#zyrx-driver-panel .zd-placeholder{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;color:#8591a5;font-size:12px;pointer-events:none}
#zyrx-driver-panel .zd-camera-icon{width:42px;height:42px;display:grid;place-items:center;border-radius:13px;background:#ffffff08;border:1px solid #ffffff12;font-size:21px}
#zyrx-driver-panel .zd-live{position:absolute;top:10px;left:10px;display:flex;align-items:center;gap:6px;padding:5px 8px;border-radius:20px;background:#080d19c9;color:#dce5fa;font-size:10px}
#zyrx-driver-panel .zd-dot{width:6px;height:6px;border-radius:50%;background:#7f8ba5}
#zyrx-driver-panel .zd-dot.on{background:#45d6a1;box-shadow:0 0 8px #45d6a1}
#zyrx-driver-panel .zd-status{display:flex;align-items:center;gap:9px;margin:12px 0;padding:11px 12px;border:1px solid #ffffff10;border-radius:13px;background:#ffffff06;color:#cbd5e8;font-size:12px;line-height:1.45}
#zyrx-driver-panel .zd-status-icon{width:25px;height:25px;flex:0 0 25px;display:grid;place-items:center;border-radius:8px;background:#ffffff09;font-size:13px}
#zyrx-driver-panel .zd-status.warn{border-color:#e8b34b44;background:#e8b34b0d;color:#f0d18c}
#zyrx-driver-panel .zd-status.good{border-color:#42d6a044;background:#42d6a00d;color:#9aefd0}
#zyrx-driver-panel .zd-actions{display:grid;grid-template-columns:1fr 1fr;gap:8px}
#zyrx-driver-panel button{font:inherit;cursor:pointer;transition:opacity .15s ease}
#zyrx-driver-panel button:active{opacity:.8}
#zyrx-driver-panel button:disabled{opacity:.4;cursor:not-allowed}
#zyrx-driver-panel .zd-action{min-height:43px;border-radius:12px;border:1px solid #ffffff18;background:#ffffff08;color:#e6ebf7;font-size:12px;font-weight:600}
#zyrx-driver-panel .zd-action.primary{border:1px solid #8b9cf2;background:#7185e8;color:white}
#zyrx-driver-panel .zd-note{margin-top:13px;padding:10px 11px;border-radius:12px;background:#ffffff05;color:#9ba6b8;font-size:10px;line-height:1.55}
#zyrx-driver-panel .zd-note b{color:#d7c18e;font-weight:600}
#zyrx-driver-nav{min-width:0!important;max-width:none!important;gap:1px!important}
#zyrx-driver-nav i{font-style:normal;font-size:18px;line-height:1.15}
#zyrx-driver-nav span{font-size:.72rem;line-height:1.1}
@media(max-width:380px){#zyrx-driver-panel{padding:14px;border-radius:18px}#zyrx-driver-panel h2{font-size:18px}}
`;
document.head.appendChild(style);
const modal=document.createElement('div');
modal.id='zyrx-driver-modal';
modal.innerHTML=`
<section id="zyrx-driver-panel" role="dialog" aria-modal="true" aria-labelledby="zd-title">
 <div class="zd-top">
  <h2 id="zd-title">Driver awareness</h2>
  <button class="zd-close" id="zd-close" aria-label="Close">×</button>
 </div>
 <p class="zd-intro">On-device eye-closure demo</p>
 <div class="zd-camera">
  <video id="zd-video" playsinline muted></video>
  <div class="zd-placeholder" id="zd-placeholder"><div class="zd-camera-icon">◉</div><span>Camera preview</span></div>
  <div class="zd-live"><i class="zd-dot" id="zd-dot"></i><span id="zd-live-text">Camera off</span></div>
 </div>
 <div id="zd-status" class="zd-status"><span class="zd-status-icon">•</span><span id="zd-status-text">Ready when parked. Camera is off.</span></div>
 <div class="zd-actions">
  <button id="zd-start" class="zd-action primary">Start demo</button>
  <button id="zd-stop" class="zd-action" disabled>Stop</button>
 </div>
 <div class="zd-note"><b>Safety:</b> Experimental feature only. Test while safely parked; it is not a certified safety system. Never use or interact with the phone while driving. If sleepy, stop safely and rest.</div>
</section>`;

document.body.appendChild(modal);
function status(message,kind){const box=$('zd-status');box.className='zd-status '+(kind||'');box.querySelector('.zd-status-icon').textContent=kind==='warn'?'!':kind==='good'?'✓':'◌';$('zd-status-text').textContent=message;}
function setLive(on){$('zd-dot').classList.toggle('on',!!on);$('zd-live-text').textContent=on?'Demo active':'Camera off';$('zd-placeholder').style.display=stream?'none':'flex';}
function stop(){active=false;busy=false;clearInterval(timer);timer=null;if(stream){stream.getTracks().forEach(t=>t.stop());stream=null;}if(mesh){try{mesh.close();}catch(e){}mesh=null;}const v=$('zd-video');if(v){v.pause();v.srcObject=null;}$('zd-start').disabled=false;$('zd-stop').disabled=true;setLive(false);status('Monitoring stopped. Camera is off.');}
function beep(){try{audio=audio||new(window.AudioContext||window.webkitAudioContext)();if(audio.state==='suspended')audio.resume();const o=audio.createOscillator(),g=audio.createGain();o.type='sine';o.frequency.value=880;g.gain.setValueAtTime(.0001,audio.currentTime);g.gain.exponentialRampToValueAtTime(.15,audio.currentTime+.03);g.gain.exponentialRampToValueAtTime(.0001,audio.currentTime+.38);o.connect(g);g.connect(audio.destination);o.start();o.stop(audio.currentTime+.4);}catch(e){}}
function ratio(l,a,b,c,d){const dist=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y);return dist(l[a],l[b])/Math.max(.0001,dist(l[c],l[d]));}
async function loadMesh(){if(window.FaceMesh)return;await new Promise((ok,no)=>{const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/face_mesh.js';s.onload=ok;s.onerror=()=>no(Error('Face detector unavailable'));document.head.appendChild(s);});}
async function start(){
 if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){status('Camera is not supported in this browser.','warn');return;}
 $('zd-start').disabled=true;status('Preparing face detector and requesting camera access…');
 try{
  await loadMesh();stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:640},height:{ideal:480}},audio:false});
  const v=$('zd-video');v.srcObject=stream;await v.play();setLive(true);
  mesh=new FaceMesh({locateFile:f=>'https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/'+f});
  mesh.setOptions({maxNumFaces:1,refineLandmarks:true,minDetectionConfidence:.55,minTrackingConfidence:.55});
  mesh.onResults(r=>{
   if(!active)return;const l=r.multiFaceLandmarks&&r.multiFaceLandmarks[0];
   if(!l){closedAt=0;status('Face not detected. Adjust lighting or camera only while parked.','warn');return;}
   const a=ratio(l,159,145,33,133),b=ratio(l,386,374,362,263),now=Date.now();
   if(a<.17&&b<.17){if(!closedAt)closedAt=now;const d=now-closedAt;if(d>1500&&now-lastAlert>5000){lastAlert=now;beep();status('Possible prolonged eye closure detected. Alert sounded.','warn');}else if(d>700)status('Eyes appear closed. Continuing observation…','warn');}
   else{closedAt=0;status('Face detected. No prolonged eye closure detected.','good');}
  });
  active=true;timer=setInterval(async()=>{if(!active||busy||!v.videoWidth)return;busy=true;try{await mesh.send({image:v});}catch(e){}finally{busy=false;}},250);
  $('zd-stop').disabled=false;status('Demo is running. Keep the vehicle parked.','good');
 }catch(e){stop();status('Could not start camera or detector. Check browser permission and internet connection.','warn');}
}
function open(){modal.classList.add('open');}
function close(){stop();modal.classList.remove('open');}
$('zd-close').addEventListener('click',close);$('zd-stop').addEventListener('click',stop);$('zd-start').addEventListener('click',start);
modal.addEventListener('click',e=>{if(e.target===modal)close();});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&modal.classList.contains('open'))close();});
function addNav(){const nav=$('nav');if(!nav||$('zyrx-driver-nav'))return;const b=document.createElement('button');b.id='zyrx-driver-nav';b.type='button';b.setAttribute('aria-label','Drive awareness');b.title='Drive awareness';b.innerHTML='<i aria-hidden="true">◉</i><span>Drive</span>';b.addEventListener('click',open);nav.appendChild(b);}
new MutationObserver(addNav).observe(document.body,{childList:true,subtree:true});addNav();window.addEventListener('pagehide',stop);
})();