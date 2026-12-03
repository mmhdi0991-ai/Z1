/* ZYRXAI Driver Awareness — polished local demo; parked testing only. */
(function(){
'use strict';
if(window.__zyrxDriverAwareness)return;
window.__zyrxDriverAwareness=true;
const $=id=>document.getElementById(id);
let stream=null,mesh=null,active=false,busy=false,closedAt=0,lastAlert=0,timer=null,audio=null;
const style=document.createElement('style');
style.textContent=\`
#zyrx-driver-modal{position:fixed;inset:0;z-index:10050;display:none;align-items:center;justify-content:center;padding:14px;background:rgba(3,7,18,.82);backdrop-filter:blur(20px)}
#zyrx-driver-modal.open{display:flex}
#zyrx-driver-panel{width:min(100%,480px);max-height:min(92dvh,850px);overflow:auto;padding:20px;border:1px solid rgba(255,255,255,.1);border-radius:28px;background:linear-gradient(155deg,#17223a 0%,#0d1426 72%);color:#f5f7ff;box-shadow:0 28px 90px #0009;font-family:inherit}
#zyrx-driver-panel *{box-sizing:border-box}
#zyrx-driver-panel .zd-top{display:flex;align-items:center;justify-content:space-between;margin-bottom:18px}
#zyrx-driver-panel .zd-brand{display:flex;align-items:center;gap:10px}
#zyrx-driver-panel .zd-mark{width:42px;height:42px;display:grid;place-items:center;border-radius:14px;background:linear-gradient(145deg,#8b72ff33,#55d6c233);color:#b6a8ff;font-size:21px}
#zyrx-driver-panel .zd-kicker{font-size:10px;letter-spacing:1.6px;text-transform:uppercase;color:#9daaca}
#zyrx-driver-panel h2{font-size:20px;line-height:1.2;margin:3px 0 0;font-weight:700}
#zyrx-driver-panel .zd-close{width:36px;height:36px;border-radius:12px;background:#ffffff0b;border:1px solid #ffffff15;color:#dce4ff;font-size:18px}
#zyrx-driver-panel .zd-intro{font-size:13px;line-height:1.6;color:#aab6d1;margin:0 0 16px}
#zyrx-driver-panel .zd-camera{position:relative;overflow:hidden;border-radius:20px;background:radial-gradient(ellipse at 50% 40%,#202e4c,#080d19 78%);border:1px solid #ffffff12}
#zyrx-driver-panel video{display:block;width:100%;aspect-ratio:4/3;max-height:300px;object-fit:cover;transform:scaleX(-1)}
#zyrx-driver-panel .zd-placeholder{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;color:#8795b6;font-size:12px;pointer-events:none}
#zyrx-driver-panel .zd-camera-icon{width:54px;height:54px;display:grid;place-items:center;border-radius:18px;background:#ffffff0b;border:1px solid #ffffff16;font-size:25px}
#zyrx-driver-panel .zd-live{position:absolute;top:12px;left:12px;display:flex;align-items:center;gap:6px;padding:6px 9px;border-radius:30px;background:#080d19b8;color:#dce5fa;font-size:10px;letter-spacing:.7px;text-transform:uppercase}
#zyrx-driver-panel .zd-dot{width:7px;height:7px;border-radius:50%;background:#7f8ba5}
#zyrx-driver-panel .zd-dot.on{background:#45d6a1;box-shadow:0 0 10px #45d6a1}
#zyrx-driver-panel .zd-status{display:flex;align-items:center;gap:10px;margin:14px 0;padding:13px 14px;border:1px solid #ffffff12;border-radius:15px;background:#ffffff08;color:#cbd5e8;font-size:12px;line-height:1.45}
#zyrx-driver-panel .zd-status-icon{width:30px;height:30px;flex:0 0 30px;display:grid;place-items:center;border-radius:10px;background:#ffffff0c;font-size:15px}
#zyrx-driver-panel .zd-status.warn{border-color:#f5b94255;background:#f5b94212;color:#ffd782}
#zyrx-driver-panel .zd-status.good{border-color:#42d6a055;background:#42d6a012;color:#9aefd0}
#zyrx-driver-panel .zd-actions{display:grid;grid-template-columns:1fr 1fr;gap:9px}
#zyrx-driver-panel button{font:inherit;cursor:pointer;transition:transform .16s ease,opacity .16s ease}
#zyrx-driver-panel button:active{transform:scale(.98)}
#zyrx-driver-panel button:disabled{opacity:.42;cursor:not-allowed}
#zyrx-driver-panel .zd-action{min-height:46px;border-radius:14px;border:1px solid #ffffff1a;background:#ffffff08;color:#e6ebf7;font-size:13px;font-weight:650}
#zyrx-driver-panel .zd-action.primary{border:0;background:linear-gradient(105deg,#8268f7,#5c8ff4);color:white;box-shadow:0 8px 22px #6d69ef35}
#zyrx-driver-panel .zd-note{display:flex;gap:10px;margin-top:16px;padding:12px;border-radius:14px;background:#f5b9420d;border:1px solid #f5b94224;color:#c9c4b5;font-size:10px;line-height:1.6}
#zyrx-driver-panel .zd-note b{color:#f3d28b}
#zyrx-driver-nav{min-width:0!important;max-width:none!important;gap:1px!important}
#zyrx-driver-nav i{font-style:normal;font-size:19px;line-height:1.15}
#zyrx-driver-nav span{font-size:.72rem;line-height:1.1}
@media(max-width:380px){#zyrx-driver-panel{padding:15px;border-radius:23px}#zyrx-driver-panel h2{font-size:18px}#zyrx-driver-panel .zd-intro{font-size:12px}}
\`;
document.head.appendChild(style);
const modal=document.createElement('div');
modal.id='zyrx-driver-modal';
modal.innerHTML=\`
<section id="zyrx-driver-panel" role="dialog" aria-modal="true" aria-labelledby="zd-title">
 <div class="zd-top">
  <div class="zd-brand"><div class="zd-mark" aria-hidden="true">◉</div><div><div class="zd-kicker">ZYRXAI · SMART TOOLS</div><h2 id="zd-title">Driver awareness</h2></div></div>
  <button class="zd-close" id="zd-close" aria-label="Close">×</button>
 </div>
 <p class="zd-intro">Experimental camera-based eye-closure monitoring, processed directly on this device.</p>
 <div class="zd-camera">
  <video id="zd-video" playsinline muted></video>
  <div class="zd-placeholder" id="zd-placeholder"><div class="zd-camera-icon">⌁</div><span>Camera preview will appear here</span></div>
  <div class="zd-live"><i class="zd-dot" id="zd-dot"></i><span id="zd-live-text">Camera off</span></div>
 </div>
 <div id="zd-status" class="zd-status"><span class="zd-status-icon">◌</span><span id="zd-status-text">Ready when parked. Camera is currently off.</span></div>
 <div class="zd-actions">
  <button id="zd-start" class="zd-action primary">Start demo</button>
  <button id="zd-stop" class="zd-action" disabled>Stop monitoring</button>
 </div>
 <div class="zd-note"><span>ⓘ</span><span><b>Safety notice</b> — Test only while safely parked. This experimental feature is not a certified driver-monitoring system and can miss drowsiness or give false alerts. Never interact with the phone while driving. If sleepy, stop somewhere safe and rest.</span></div>
</section>\`;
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