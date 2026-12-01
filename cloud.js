'use strict';
// No tokens, passphrases, or decrypted workout records are persisted by this module.
const Cloud = (() => {
  if(location.hash.includes('access_token=')||location.hash.includes('refresh_token='))history.replaceState(null,'',location.pathname+location.search);
  const cfg=window.MF_CONFIG||{}, enc=new TextEncoder(), dec=new TextDecoder('utf-8',{fatal:true});
  let auth=null, key=null, salt=null, revision=0, pending=null, queue=Promise.resolve(), flight=null, timer=null, conflict=false, busy=false, releaseLock=null, generation=0, localOK=true, status='Locked';
  const $c=id=>document.getElementById(id);
  const bytes=n=>crypto.getRandomValues(new Uint8Array(n));
  const b64=a=>{let s='';for(let i=0;i<a.length;i+=16384)s+=String.fromCharCode(...a.subarray(i,i+16384));return btoa(s)};
  const un64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
  const publicKey=()=>{if((cfg.key||'').startsWith('sb_publishable_'))return true;try{return JSON.parse(atob(cfg.key.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).role==='anon'}catch{return false}};
  const configured=()=>/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(cfg.url||'')&&publicKey();
  const base=()=>cfg.url.replace(/\/$/,'');
  const confirmationURL='https://zerobuzz83.github.io/morning-fit/';
  const localKey=()=>`morning-fit-v2-encrypted:${auth.user.id}`;
  const aad=uid=>enc.encode('morning-fit-vault-v1:'+uid);
  async function derive(pass,s){let material=await crypto.subtle.importKey('raw',enc.encode(pass),'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',salt:un64(s),iterations:600000,hash:'SHA-256'},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])}
  async function seal(data,k,s,uid){let iv=bytes(12),ct=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad(uid)},k,enc.encode(JSON.stringify(data)));return {salt:s,iv:b64(iv),ciphertext:b64(new Uint8Array(ct))}}
  async function open(row,k,uid){let plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:un64(row.iv),additionalData:aad(uid)},k,un64(row.ciphertext));return JSON.parse(dec.decode(plain))}
  function clean(data){return sanitizeBackup({format:'morning-fit',version:1,data})}
  function say(t){status=t;let el=$c('sync-status');if(el)el.textContent=t;let s=$c('sync-detail');if(s)s.textContent=t}
  async function request(path,{method='GET',body,token,prefer}={}){let h={'apikey':cfg.key,'Content-Type':'application/json'};if(token)h.Authorization='Bearer '+token;if(prefer)h.Prefer=prefer;let res=await fetch(base()+path,{method,headers:h,body:body===undefined?undefined:JSON.stringify(body),cache:'no-store',signal:AbortSignal.timeout(15000)});let raw=await res.text(),data;try{data=raw?JSON.parse(raw):null}catch{data=null}if(!res.ok){let e=new Error(data?.msg||data?.message||data?.error_description||`Request failed (${res.status})`);e.status=res.status;throw e}return data}
  function setAuth(a){if(!a?.access_token||!a?.refresh_token||!a?.user?.id)throw Error('Sign-in did not return a valid session.');auth={...a,expires:Date.now()+1000*(a.expires_in||3600)}}
  async function token(){if(!auth)throw Error('Sign in first');if(Date.now()>auth.expires-60000){let a=await request('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:{refresh_token:auth.refresh_token}});setAuth(a)}return auth.access_token}
  async function rest(path,opts={}){return request('/rest/v1/morning_fit_vault'+path,{...opts,token:await token()})}
  function filter(){return '?user_id=eq.'+encodeURIComponent(auth.user.id)}
  async function getRow(){let rows=await rest(filter()+'&select=user_id,revision,salt,iv,ciphertext');return rows[0]||null}
  async function createRow(row){let result=await rest('',{method:'POST',body:{...row,user_id:auth.user.id,revision:1},prefer:'return=representation'});if(result?.length!==1)throw Error('Could not create encrypted vault');return result[0]}
  function readLocal(){try{let raw=localStorage.getItem(localKey());return raw?JSON.parse(raw):null}catch{localOK=false;return null}}
  function storeLocal(){try{if(pending)localStorage.setItem(localKey(),JSON.stringify(pending));else localStorage.removeItem(localKey());localOK=true}catch{localOK=false}}
  async function lockUser(){if(!navigator.locks)return;let acquired;const ready=new Promise(r=>acquired=r);navigator.locks.request('mf-vault-'+auth.user.id,{ifAvailable:true},async lock=>{if(!lock){acquired(false);return}await new Promise(resolve=>{releaseLock=resolve;acquired(true)})}).catch(()=>acquired(false));if(!await ready)throw Error('This account is already open in another tab. Close it first.')}
  function clear(){generation++;clearTimeout(timer);timer=null;auth=null;key=null;salt=null;revision=0;pending=null;conflict=false;queue=Promise.resolve();flight=null;busy=false;localOK=true;if(releaseLock)releaseLock();releaseLock=null;db=defaults();resetAccountUI();session=null;phases=[];view='home';tab='today';selected=dateKey();choice=routineFor(selected);$c('nav').hidden=true;$c('account-tools').hidden=true;$c('main').innerHTML='';say('Locked')}
  function loginScreen(message=''){$c('nav').hidden=true;$c('account-tools').hidden=true;$c('main').innerHTML=`<div class="eyebrow">PRIVATE FITNESS VAULT</div><h1>Welcome to Morning Fit</h1><p class="section">Sign in to access your encrypted workout history.</p><div class="card"><form id="login-form"><label for="email">Email</label><input id="email" type="email" autocomplete="username" required><label for="password">Account password</label><input id="password" type="password" autocomplete="current-password" required minlength="12"><button class="primary block" style="margin-top:16px" type="submit">Sign in</button><button class="outline block" style="margin-top:10px" type="button" id="signup">Create account</button></form><p class="muted" style="margin-top:12px">Use a strong, unique password of at least 12 characters. Your password also unlocks your encrypted workout history. Save it in a password manager: resetting it without the original password will not recover existing encrypted data.</p><p id="auth-message" class="notice" role="status"></p></div>`;$c('auth-message').textContent=message||(!configured()?'Setup required: configure Supabase in config.js and run setup.sql.':!window.isSecureContext||!crypto.subtle?'Open this app over HTTPS or localhost.':'');$c('login-form').onsubmit=e=>{e.preventDefault();sign(false)};$c('signup').onclick=()=>{if($c('login-form').reportValidity())sign(true)}}
  function freeze(on){for(let id of ['main','nav','account-tools'])$c(id).inert=on}
  function authMessage(t){let el=$c('auth-message');if(el)el.textContent=t}
  async function sign(up){
    if(busy)return;
    if(!configured()||!window.isSecureContext||!crypto.subtle){authMessage('Configure Supabase and use HTTPS or localhost first.');return}
    busy=true;let email=$c('email').value.trim(),password=$c('password').value;$c('password').value='';
    authMessage(up?'Creating account…':'Signing in and unlocking encrypted records…');
    try{
      let a=await request(up?'/auth/v1/signup?redirect_to='+encodeURIComponent(confirmationURL):'/auth/v1/token?grant_type=password',{method:'POST',body:{email,password}});
      if(!a?.access_token){loginScreen('Check your email to confirm your account, then return to '+confirmationURL+' and sign in.');return}
      setAuth(a);await lockUser();let row=await getRow();
      await unlockWithPassword(row,password);
    }catch(e){
      await logoutRemote();clear();
      loginScreen(e.name==='OperationError'?'Signed in, but this password could not decrypt your existing vault. If you previously used a separate passphrase or reset your password, do not delete your vault. Contact support to recover your data with the original encryption credential.':e.message);
    }finally{password='';busy=false}
  }
  async function unlockWithPassword(row,password){
    salt=row?.salt||b64(bytes(16));let k=await derive(password,salt);
    let data=row?clean(await open(row,k,auth.user.id)):defaults();
    if(!row){row=await createRow(await seal(data,k,salt,auth.user.id))}
    revision=row.revision;
    let draft=readLocal();
    if(draft){if(draft.salt!==salt)throw Error('Local encrypted draft uses a different vault key.');data=clean(await open(draft,k,auth.user.id));pending=draft;if(draft.base!==revision)conflict=true}
    key=k;db=data;resetAccountUI();choice=routineFor(selected);$c('nav').hidden=false;$c('account-tools').hidden=false;render();
    say(conflict?'Conflict — resolve in Settings':pending?'Encrypted draft — syncing':'Synced · encrypted');
    if(pending&&!conflict)schedule(0)
  }
  function schedule(delay=4000){if(timer||flight||conflict||!key)return;timer=setTimeout(()=>{timer=null;if(busy)schedule(4000);else sync()},delay)}
  function save(data){if(!key||!auth)return;let snapshot=JSON.parse(JSON.stringify(data)), g=generation,k=key,s=salt,uid=auth.user.id;queue=queue.catch(()=>{}).then(async()=>{let row=await seal(snapshot,k,s,uid);if(g!==generation)return;pending={...row,base:revision};storeLocal();say(conflict?'Conflict — resolve in Settings':localOK?'Encrypted draft · pending sync':'Local storage unavailable · keep app open');schedule()}).catch(()=>say('Encryption failed — keep app open and export backup'))}
  async function sync(){if(flight||conflict||!key)return flight;clearTimeout(timer);timer=null;flight=(async()=>{await queue;if(!pending)return;let sent=pending;try{let rows=await rest(filter()+'&revision=eq.'+sent.base,{method:'PATCH',body:{salt:sent.salt,iv:sent.iv,ciphertext:sent.ciphertext,revision:sent.base+1},prefer:'return=representation'});if(!rows?.length){conflict=true;say('Conflict — resolve in Settings');return}revision=rows[0].revision;if(pending===sent)pending=null;else pending.base=revision;storeLocal();say(pending?'Encrypted draft · pending sync':'Synced · encrypted')}catch(e){say(localOK?'Offline / sync failed · encrypted draft saved':'Sync failed · keep app open and export backup')}})().finally(()=>{flight=null;if(pending&&!conflict)schedule(10000)});return flight}
  async function resolve(useCloud){if(busy||!key)return;if(!confirm(useCloud?'Discard the local draft and load the cloud version? Export a backup first if needed.':'Replace the cloud version with this device’s data? Other device changes may be lost. Export backups first.'))return;busy=true;freeze(true);try{await queue;if(flight)await flight;let row=await getRow();if(!row)throw Error('Cloud vault missing');let cloudData=clean(await open(row,key,auth.user.id));revision=row.revision;if(useCloud){db=cloudData;resetAccountUI();session=null;view='home';choice=routineFor(selected);pending=null;storeLocal();conflict=false;render();say('Synced · encrypted')}else{conflict=false;save(db);await queue;await sync()}}catch(e){say('Resolve failed: '+e.message)}finally{busy=false;freeze(false)}}
  async function logoutRemote(){if(auth){try{await request('/auth/v1/logout?scope=local',{method:'POST',token:auth.access_token})}catch{}}}
  async function logout(){if(busy||!key)return;busy=true;freeze(true);try{if(view==='guided')pause();else if(view==='review')persistSession();await queue;if(flight)await flight;await sync();if(pending&&(!localOK||!confirm('Changes are not synced yet. Keep the encrypted draft on this device and sign out?'))){say('Not signed out — unsynced data');return}await logoutRemote();clear();loginScreen()}finally{busy=false;freeze(false)}}
  function settings(){return `<div class="card"><h2>Account & encrypted storage</h2><p>${esc(auth?.user?.email||'')}</p><p id="sync-detail" role="status">${esc(status)}</p><div class="stack" style="margin-top:12px"><button class="outline block" id="sync-now">Sync now</button><button class="outline block" id="cloud-load">Load cloud version (discard local changes)</button><button class="outline block" id="cloud-replace">Use this device’s version (replace cloud)</button><button class="outline block" id="sign-out">Sign out / switch account</button></div><p class="muted">Use one device at a time. Sync before switching. Your login password also unlocks your encrypted records. A password reset does not recover your old encrypted records; keep the original password and secure backups. Exported JSON and CSV are NOT encrypted.</p></div>`}
  function bindSettings(){$c('sync-now').onclick=()=>sync();$c('cloud-load').onclick=()=>resolve(true);$c('cloud-replace').onclick=()=>resolve(false);$c('sign-out').onclick=logout}
  window.addEventListener('online',()=>{if(key&&!busy)sync()});document.addEventListener('visibilitychange',()=>{if(!document.hidden&&key&&!busy)sync()});
  async function catalog(path='',opts={}){if(!key||!auth)throw Error('Sign in first');const g=generation,t=await token();if(g!==generation||!key)throw Error('Account changed');const result=await request('/rest/v1/morning_fit_library'+path,{...opts,token:t});if(g!==generation||!key)throw Error('Account changed');return result}
  return {start:loginScreen,save,settings,bindSettings,unlocked:()=>!!key,sessionId:()=>generation,sync,logout,catalog,accountId:()=>auth?.user?.id};
})();
