import { handleVisionMessage } from "./vision.js";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization"
};
const enc = new TextEncoder();
const dec = new TextDecoder();
const json = (data, status=200) => new Response(JSON.stringify(data), {
  status, headers: { ...CORS, "content-type":"application/json; charset=utf-8", "cache-control":"no-store" }
});
const b64url = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/=/g,"").replace(/\+/g,"-").replace(/\//g,"_");
const unb64url = (s) => Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/")+"=".repeat((4-s.length%4)%4)), c=>c.charCodeAt(0));
async function jwtKey(env) {
  if (!env.JWT_SECRET || env.JWT_SECRET.length < 32) throw new Error("JWT_SECRET must be set to a random value of at least 32 characters.");
  return crypto.subtle.importKey("raw", enc.encode(env.JWT_SECRET), {name:"HMAC",hash:"SHA-256"}, false, ["sign","verify"]);
}
async function sign(payload, env) {
  const head=b64url(enc.encode(JSON.stringify({alg:"HS256",typ:"JWT"})));
  const body=b64url(enc.encode(JSON.stringify(payload)));
  const input=head+"."+body;
  const sig=await crypto.subtle.sign("HMAC",await jwtKey(env),enc.encode(input));
  return input+"."+b64url(sig);
}
async function verify(token, env) {
  try {
    const p=String(token||"").split(".");
    if(p.length!==3) return null;
    const ok=await crypto.subtle.verify("HMAC",await jwtKey(env),unb64url(p[2]),enc.encode(p[0]+"."+p[1]));
    if(!ok) return null;
    const data=JSON.parse(dec.decode(unb64url(p[1])));
    if(!data.exp || data.exp<Date.now()/1000) return null;
    return data;
  } catch { return null; }
}
async function passwordHash(password, salt) {
  const material=await crypto.subtle.importKey("raw",enc.encode(password),"PBKDF2",false,["deriveBits"]);
  const bits=await crypto.subtle.deriveBits({name:"PBKDF2",salt,iterations:150000,hash:"SHA-256"},material,256);
  return b64url(bits);
}
function randomSalt() { const b=crypto.getRandomValues(new Uint8Array(16)); return b; }
async function bodyJson(req) { try { return await req.json(); } catch { return {}; } }
async function authUser(req, env) {
  const token=(req.headers.get("authorization")||"").replace(/^Bearer\s+/i,"");
  const p=await verify(token,env);
  if(!p?.sub) return null;
  return env.DB.prepare("SELECT id,email,name FROM users WHERE id=?").bind(p.sub).first();
}
function bytesToB64(bytes) {
  let out=""; const a=new Uint8Array(bytes);
  for(let i=0;i<a.length;i+=0x8000) out+=String.fromCharCode(...a.subarray(i,i+0x8000));
  return btoa(out);
}
async function groqChat(env, messages, maxTokens=1200) {
  if(!env.GROQ_API_KEY) throw new Error("Groq is not configured");
  const r=await fetch("https://api.groq.com/openai/v1/chat/completions",{
    method:"POST",headers:{authorization:"Bearer "+env.GROQ_API_KEY,"content-type":"application/json"},
    body:JSON.stringify({model:env.GROQ_CHAT_MODEL||"llama-3.3-70b-versatile",messages,max_tokens:maxTokens,temperature:0.7})
  });
  const j=await r.json().catch(()=>({}));
  if(!r.ok) throw new Error("Groq request failed ("+r.status+"): "+(j.error?.message||"provider error"));
  return j.choices?.[0]?.message?.content||"";
}
function responseText(j) {
  if(typeof j.output_text==="string" && j.output_text.trim()) return j.output_text.trim();
  const out=[];
  for(const item of j.output||[]) for(const part of item.content||[]) if((part.type==="output_text"||part.type==="text")&&part.text) out.push(part.text);
  return out.join("\n").trim();
}
async function aiChat(env, messages, maxTokens=1200) {
  let openaiError="";
  if(env.OPENAI_API_KEY) {
    try {
      const r=await fetch("https://api.openai.com/v1/responses",{
        method:"POST",headers:{authorization:"Bearer "+env.OPENAI_API_KEY,"content-type":"application/json"},
        body:JSON.stringify({model:env.OPENAI_CHAT_MODEL||"gpt-6.3-astra",input:messages.map(m=>({...m,content:Array.isArray(m.content)?m.content.map(p=>p.type==="text"?{type:"input_text",text:p.text}:p.type==="image_url"?{type:"input_image",image_url:p.image_url.url,detail:p.image_url.detail||"high"}:p):m.content})),max_output_tokens:maxTokens})
      });
      const j=await r.json().catch(()=>({}));
      if(!r.ok) throw new Error("OpenAI request failed ("+r.status+"): "+(j.error?.message||"provider error"));
      const answer=responseText(j);
      if(answer) return {reply:answer,provider:"openai",model:env.OPENAI_CHAT_MODEL||"gpt-6.3-astra"};
      throw new Error("OpenAI returned an empty answer");
    } catch(e) { openaiError=e.message||"OpenAI error"; }
  } else openaiError="OPENAI_API_KEY is not configured";
  try { const reply=await groqChat(env,messages,maxTokens); return {reply,provider:"groq",fallback:true}; }
  catch(e) { throw new Error(openaiError+"; fallback failed: "+(e.message||"Groq error")); }
}
async function makeOpenAIImage(prompt,env) {
  if(!env.OPENAI_API_KEY) throw new Error("OPENAI_API_KEY is not configured");
  const r=await fetch("https://api.openai.com/v1/responses",{
    method:"POST",headers:{authorization:"Bearer "+env.OPENAI_API_KEY,"content-type":"application/json"},
    body:JSON.stringify({model:env.OPENAI_CHAT_MODEL||"gpt-6.3-astra",input:String(prompt).slice(0,4000),tools:[{type:"image_generation",model:env.OPENAI_IMAGE_MODEL||"gpt-image-2.6-sunburst",action:"generate"}]})
  });
  const j=await r.json().catch(()=>({}));
  if(!r.ok) throw new Error("OpenAI image request failed ("+r.status+"): "+(j.error?.message||"provider error"));
  for(const item of j.output||[]) if(item.type==="image_generation_call"&&item.result) return item.result;
  throw new Error("OpenAI did not return an image");
}
async function transcribeAudio(body, env) {
  if(!env.GROQ_API_KEY) return json({error:"GROQ_API_KEY is not configured"},503);
  const raw=String(body.audio||"");
  if(!raw || raw.length>6*1024*1024) return json({error:"Audio is missing or too large"},400);
  const mime=String(body.mime||"audio/webm").split(";")[0];
  const ext=mime.includes("mp4")?"m4a":mime.includes("ogg")?"ogg":mime.includes("wav")?"wav":"webm";
  const bytes=Uint8Array.from(atob(raw),c=>c.charCodeAt(0));
  const form=new FormData();
  form.append("file",new Blob([bytes],{type:mime}),"voice."+ext);
  form.append("model",env.GROQ_WHISPER_MODEL||"whisper-large-v3-turbo");
  form.append("response_format","json");
  const r=await fetch("https://api.groq.com/openai/v1/audio/transcriptions",{method:"POST",headers:{authorization:"Bearer "+env.GROQ_API_KEY},body:form});
  const j=await r.json().catch(()=>({}));
  if(!r.ok) return json({error:j.error?.message||"Transcription failed"},502);
  return json({text:j.text||""});
}
async function makeFlux(prompt, env) {
  if(!env.AI) throw new Error("Cloudflare AI binding AI is not configured");
  const model=env.FLUX_MODEL||"@cf/black-forest-labs/flux-1-schnell";
  const result=await env.AI.run(model,{prompt:String(prompt).slice(0,3000)});
  if(result instanceof ReadableStream) {
    const bytes=await new Response(result).arrayBuffer();
    return bytesToB64(bytes);
  }
  if(result?.image) return typeof result.image==="string"?result.image:bytesToB64(result.image);
  if(result instanceof ArrayBuffer || ArrayBuffer.isView(result)) return bytesToB64(result);
  throw new Error("Cloudflare image model returned an unsupported result");
}
function historyMessages(history) {
  return (Array.isArray(history)?history:[]).slice(-12).filter(x=>x&&["user","assistant"].includes(x.role))
    .map(x=>({role:x.role,content:String(x.text||"").slice(0,6000)}));
}
async function chat(body, env, user) {
  const message=String(body.message||"").slice(0,12000);
  const attachments=Array.isArray(body.attachments)?body.attachments:[];
  const image=attachments.find(x=>x&&x.type==="image"&&typeof x.data==="string");
  const audio=attachments.find(x=>x&&x.type==="audio"&&typeof x.data==="string");
  if(body.tool==="image_edit" && image) return handleVisionMessage(body,env);
  if(audio) {
    const t=await transcribeAudio({audio:audio.data,mime:audio.mime},env);
    const j=await t.json();
    if(!t.ok || !j.text) return json({reply:j.error||"Voice transcription failed"},502);
    body.message=(message?message+"\n\n":"")+"Voice message transcription: "+j.text;
  }
  const imageRequest=/^\s*\/image\b/i.test(message)||(/\b(create|generate|draw|make)\b/i.test(message)&&/\b(image|picture|poster|wallpaper|logo)\b/i.test(message))||/(عکس|تصویر|پوستر|لوگو).*(بساز|تولید|درست کن|بکش)/i.test(message);
  if(imageRequest) {
    const prompt=message.replace(/^\s*\/image\b\s*/i,"").trim();
    try {
      const image=await makeOpenAIImage(prompt,env);
      return json({reply:"Your image is ready.",image,imageMime:"image/png",provider:"openai",imageModel:env.OPENAI_IMAGE_MODEL||"gpt-image-2.6-sunburst"});
    } catch(openaiError) {
      try { return json({reply:"OpenAI image generation was unavailable; Cloudflare FLUX fallback was used.",image:await makeFlux(prompt,env),imageMime:"image/png",provider:"cloudflare-flux",fallback:true}); }
      catch(fluxError) { return json({reply:"Image generation failed. OpenAI: "+(openaiError.message||"error")+"; FLUX fallback: "+(fluxError.message||"error")},502); }
    }
  }
  if(/^\s*\/speak\b/i.test(message)) {
    if(!env.OPENAI_API_KEY) return json({reply:"Speech generation is not configured."},503);
    const text=message.replace(/^\s*\/speak\s*/i,"").slice(0,4000);
    const r=await fetch("https://api.openai.com/v1/audio/speech",{method:"POST",headers:{authorization:"Bearer "+env.OPENAI_API_KEY,"content-type":"application/json"},body:JSON.stringify({model:env.OPENAI_TTS_MODEL||"gpt-4o-mini-tts",voice:"alloy",input:text,response_format:"mp3"})});
    if(!r.ok) return json({reply:"Speech generation failed."},502);
    return json({reply:"Audio ready.",audio:bytesToB64(await r.arrayBuffer())});
  }
  const content=[];
  content.push({type:"text",text:message||"Please describe the attached image."});
  if(image) {
    if(image.data.length>7*1024*1024) return json({reply:"Image is too large."},400);
    const mime=String(image.mime||"image/jpeg");
    if(!["image/jpeg","image/png","image/webp","image/gif"].includes(mime)) return json({reply:"Unsupported image type."},400);
    content.push({type:"image_url",image_url:{url:"data:"+mime+";base64,"+image.data,detail:"high"}});
  }
  const messages=[{role:"system",content:"You are ZYRXAI, a helpful, concise assistant. Reply in the same language as the user. Do not claim to have used tools or live web search unless you actually did."}]
    .concat(historyMessages(body.history));
  messages.push({role:"user",content:image?content:message});
  try {
    const result=await aiChat(env,messages,1400);
    return json({reply:result.reply,provider:result.provider,fallback:!!result.fallback});
  } catch(e) { return json({reply:"Both AI providers are unavailable right now. "+(e.message||"Please try again.")},502); }
}
async function route(req, env) {
  const url=new URL(req.url);
  let path=url.pathname.replace(/\/$/,"");
  if(path==="/api") path="/";
  else if(path.startsWith("/api/")) path=path.slice(4);
  if(req.method==="OPTIONS") return new Response(null,{status:204,headers:CORS});
  if(req.method==="GET" && (path==="/"||path==="/health")) return json({ok:true,name:"ZYRXAI",status:"online"});
  if(path==="/auth/register" && req.method==="POST") {
    const b=await bodyJson(req), email=String(b.email||"").trim().toLowerCase(), password=String(b.password||"");
    if(!/^\S+@\S+\.\S+$/.test(email)) return json({error:"Enter a valid email address."},400);
    if(password.length<8 || password.length>128) return json({error:"Password must be 8–128 characters."},400);
    const id=crypto.randomUUID(), salt=randomSalt(), hash=await passwordHash(password,salt), name=email.split("@")[0].slice(0,40);
    try { await env.DB.prepare("INSERT INTO users (id,email,name,password_hash,password_salt,created_at) VALUES (?,?,?,?,?,?)").bind(id,email,name,hash,b64url(salt),Date.now()).run(); }
    catch { return json({error:"An account with this email may already exist."},409); }
    const token=await sign({sub:id,exp:Math.floor(Date.now()/1000)+60*60*24*30},env);
    return json({token,name});
  }
  if(path==="/auth/login" && req.method==="POST") {
    const b=await bodyJson(req), email=String(b.email||"").trim().toLowerCase(), password=String(b.password||"");
    const u=await env.DB.prepare("SELECT id,email,name,password_hash,password_salt FROM users WHERE email=?").bind(email).first();
    if(!u) return json({error:"Email or password is incorrect."},401);
    const hash=await passwordHash(password,unb64url(u.password_salt));
    if(hash!==u.password_hash) return json({error:"Email or password is incorrect."},401);
    const token=await sign({sub:u.id,exp:Math.floor(Date.now()/1000)+60*60*24*30},env);
    return json({token,name:u.name});
  }
  const user=await authUser(req,env);
  if(!user) return json({error:"Please sign in again."},401);
  if(path==="/chat" && req.method==="POST") return chat(await bodyJson(req),env,user);
  if(path==="/transcribe" && req.method==="POST") return transcribeAudio(await bodyJson(req),env);
  if(path==="/settings" && req.method==="POST") {
    const b=await bodyJson(req);
    await env.DB.prepare("INSERT INTO user_settings(user_id,data,updated_at) VALUES(?,?,?) ON CONFLICT(user_id) DO UPDATE SET data=excluded.data,updated_at=excluded.updated_at")
      .bind(user.id,JSON.stringify(b),Date.now()).run();
    return json({ok:true});
  }
  if(path==="/savephoto" && req.method==="POST") return json({ok:false,error:"Photo delivery is not configured for this standalone Worker."},501);
  return json({error:"Not found"},404);
}
export default {
  async fetch(req,env) {
    try { return await route(req,env); }
    catch(e) { return json({error:"Worker error",detail:env.DEBUG==="true"?(e.message||String(e)):"Please check Worker configuration."},500); }
  }
};
