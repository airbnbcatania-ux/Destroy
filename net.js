// Destroy: battili tutti! — modulo online (account email, PvP online, esportazione)
// ======================= ACCOUNT EMAIL: salvataggio dei dati nel cloud =======================
// Il giocatore parte con un account anonimo. Collegando email e password l'account diventa permanente
// (stesso uid: coppe, amici e classifiche restano) e i progressi vengono salvati in Firestore (saves/{uid}).
const ACC_K='destroy_acct';
function acctInfo(){try{return JSON.parse(localStorage.getItem(ACC_K)||'null');}catch(e){return null;}}
async function idt(path,body){const r=await fetch(`https://identitytoolkit.googleapis.com/v1/${path}?key=${FB_CFG.apiKey}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error((j.error&&j.error.message)||('ERR_'+r.status));return j;}
function fbSetSession(j){FB.uid=j.localId;FB.tok=j.idToken;FB.exp=Date.now()+(+j.expiresIn||3600)*1000;FB.ok=true;try{localStorage.setItem('destroy_fb',JSON.stringify({refresh:j.refreshToken,uid:j.localId}));}catch(e){}}
const ACC_ERR={EMAIL_EXISTS:'Questa email è già usata da un altro account: usa "Ho già un account".',INVALID_EMAIL:'Email non valida.',MISSING_PASSWORD:'Inserisci la password.',WEAK_PASSWORD:'Password troppo corta: almeno 6 caratteri.',
  EMAIL_NOT_FOUND:'Nessun account con questa email.',INVALID_PASSWORD:'Password sbagliata.',INVALID_LOGIN_CREDENTIALS:'Email o password sbagliate.',USER_DISABLED:'Account disattivato.',
  TOO_MANY_ATTEMPTS_TRY_LATER:'Troppi tentativi: riprova tra qualche minuto.',CREDENTIAL_TOO_OLD_LOGIN_AGAIN:'Accedi di nuovo e riprova.',OPERATION_NOT_ALLOWED:'Accesso con email non ancora attivo sul server.',offline:'Server non raggiungibile.'};
const accErr=e=>{const m=String(e&&e.message||e).split(/[ :]/)[0];return ACC_ERR[m]||('Errore: '+m);};
async function acctLink(email,pw){if(!await fbAuth())throw new Error('offline');const j=await idt('accounts:update',{idToken:FB.tok,email,password:pw,returnSecureToken:true});
  fbSetSession(j);localStorage.setItem(ACC_K,JSON.stringify({email}));await cloudSave(true);}
async function acctLogin(email,pw){const j=await idt('accounts:signInWithPassword',{email,password:pw,returnSecureToken:true});fbSetSession(j);localStorage.setItem(ACC_K,JSON.stringify({email}));return cloudLoad();}
async function acctReset(email){await idt('accounts:sendOobCode',{requestType:'PASSWORD_RESET',email});}
let CS_T=0,CS_PEND=false;
async function cloudSave(force){if(!acctInfo())return false;const now=Date.now();
  if(!force&&now-CS_T<60000){if(!CS_PEND){CS_PEND=true;setTimeout(()=>{CS_PEND=false;cloudSave();},60000-(now-CS_T)+50);}return false;}CS_T=now;
  try{await fsReq(`/saves/${FB.uid}?updateMask.fieldPaths=d&updateMask.fieldPaths=t`,{method:'PATCH',body:JSON.stringify({fields:{d:{stringValue:JSON.stringify(S)},t:{timestampValue:fsNow()}}})});
    localStorage.setItem('destroy_cs',String(now));return true;}catch(e){return false;}}
async function cloudLoad(){const d=await fsReq(`/saves/${FB.uid}`).catch(()=>null);if(!d||!d.fields||!d.fields.d)return null;
  try{return {data:JSON.parse(d.fields.d.stringValue),t:d.fields.t&&d.fields.t.timestampValue};}catch(e){return null;}}
function cloudApply(data){try{localStorage.setItem('destroy_save',JSON.stringify(data));}catch(e){}location.reload();}
function openAccount(){sfx('click');const a=acctInfo(),last=+localStorage.getItem('destroy_cs')||0;
  if(a){modal(`<div class="accBox"><div class="accHero"><div class="accAv">☁️</div><div><div class="goTag">ACCOUNT COLLEGATO</div><b>${esc(a.email)}</b></div></div>
    <div class="accOk">✅ I tuoi progressi vengono salvati automaticamente nel cloud.${last?`<br><small>Ultimo salvataggio: ${new Date(last).toLocaleString('it-IT',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})}</small>`:''}</div>
    <p class="small">Su un altro telefono apri il gioco, vai in <b>Opzioni → Account</b> e accedi con la stessa email per ritrovare tutto.</p>
    <button class="b3 cyan goMain" onclick="accSaveNow()">☁️ Salva adesso</button>
    <button class="goLink" onclick="accLogoutAsk()">Esci dall'account</button><button class="b3 goMain" onclick="hideModal()">Chiudi</button></div>`);return;}
  modal(`<div class="accBox"><div class="accHero"><div class="accAv">👤</div><div><div class="goTag">PROFILO OSPITE</div><b>Dati salvati solo su questo telefono</b></div></div>
    <p class="small">Collega un'email per <b>non perdere mai i progressi</b>: li ritrovi se cambi telefono o reinstalli il gioco. Coppe, amici e classifiche restano gli stessi.</p>
    <input id="acE" type="email" autocomplete="email" placeholder="La tua email" class="accIn">
    <input id="acP" type="password" autocomplete="new-password" placeholder="Scegli una password (min. 6 caratteri)" class="accIn">
    <div class="small" id="acErr" style="min-height:16px;color:#ff4d6d"></div>
    <button class="b3 red goMain" onclick="accDoLink()">🔗 Collega email</button>
    <button class="goLink" onclick="openLogin()">Ho già un account: accedi</button><button class="b3 goMain" onclick="hideModal()">Più tardi</button></div>`);}
function openLogin(){modal(`<div class="accBox"><div class="accHero"><div class="accAv">🔑</div><div><div class="goTag">ACCEDI</div><b>Recupera i tuoi progressi</b></div></div>
    <input id="acE" type="email" autocomplete="email" placeholder="Email" class="accIn"><input id="acP" type="password" autocomplete="current-password" placeholder="Password" class="accIn">
    <div class="small" id="acErr" style="min-height:16px;color:#ff4d6d"></div>
    <button class="b3 red goMain" onclick="accDoLogin()">Accedi</button><button class="goLink" onclick="accDoReset()">Password dimenticata?</button>
    <button class="b3 goMain" onclick="openAccount()">‹ Indietro</button></div>`);}
const accVal=()=>[($('acE').value||'').trim(),$('acP').value||''];
const accSay=(s,ok)=>{const e=$('acErr');if(e){e.style.color=ok?'#7dff6a':'#ff4d6d';e.innerHTML=s;}};
async function accDoLink(){const [e,p]=accVal();if(!e||p.length<6)return accSay('Inserisci email e una password di almeno 6 caratteri.');accSay('Collego l\'account…',true);
  try{await acctLink(e,p);sfx('badge');toast('☁️ Account collegato: progressi al sicuro!');openAccount();}catch(x){accSay(accErr(x));}}
async function accDoLogin(){const [e,p]=accVal();if(!e||!p)return accSay('Inserisci email e password.');accSay('Accesso in corso…',true);
  try{const cs=await acctLogin(e,p);if(!cs){await cloudSave(true);toast('☁️ Accesso effettuato');openAccount();return;}
    const d=cs.data,lvx=d.prof&&d.prof.xp!=null?' · XP '+fmt(d.prof.xp):'';
    modal(`<div class="accBox"><div class="accHero"><div class="accAv">☁️</div><div><div class="goTag">SALVATAGGIO TROVATO</div><b>${esc((d.prof&&d.prof.name)||'Giocatore')}</b></div></div>
      <div class="accOk">◇ ${fmt(d.frag||0)} frammenti · ✦ ${d.nuc||0} nuclei${lvx}<br><small>Salvato il ${cs.t?new Date(cs.t).toLocaleString('it-IT'):'—'}</small></div>
      <p class="small">Caricarlo su questo telefono? I dati attuali di questo telefono verranno <b>sostituiti</b>.</p>
      <button class="b3 red goMain" onclick='cloudApply(${JSON.stringify(d).replace(/'/g,"&#39;")})'>Carica i miei progressi</button>
      <button class="b3 goMain" onclick="cloudSave(true).then(()=>{toast('Tenuti i dati di questo telefono');openAccount();})">Tieni quelli di questo telefono</button></div>`);}
  catch(x){accSay(accErr(x));}}
async function accDoReset(){const e=(($('acE')||{}).value||'').trim();if(!e)return accSay('Scrivi la tua email qui sopra, poi tocca di nuovo.');
  try{await acctReset(e);accSay('📧 Ti abbiamo mandato un\'email per scegliere una nuova password.',true);}catch(x){accSay(accErr(x));}}
async function accSaveNow(){toast((await cloudSave(true))?'☁️ Salvato nel cloud':'⚠️ Salvataggio non riuscito, riprova');openAccount();}
function accLogoutAsk(){modal(`<div class="accBox"><div class="ru" style="font-size:20px">Uscire dall'account?</div><p class="small">I progressi restano salvati nel cloud. Su questo telefono tornerai un profilo ospite.</p>
  <button class="b3 red goMain" onclick="accLogout()">Esci</button><button class="b3 goMain" onclick="openAccount()">Annulla</button></div>`);}
function accLogout(){localStorage.removeItem(ACC_K);localStorage.removeItem('destroy_fb');localStorage.removeItem('destroy_cs');FB.tok=null;FB.uid=null;FB.ok=false;fbAuth();toast('Sei uscito dall\'account');openAccount();}

// ======================= PVP ONLINE 1 VS 1 (Realtime Database) =======================
// Due telefoni, una partita da 3 minuti. 1:30 di raccolta con il muro in mezzo (ognuno abbatte le sue ondate e si
// potenzia), poi il varco si apre ed è deathmatch. Ogni telefono è "padrone" della propria navicella: invia
// posizione/vita 10 volte al secondo e i propri colpi; chi viene colpito calcola il danno su sé stesso.
const RTDB_URL='https://destroy-battili-tutti-ab5aa-default-rtdb.europe-west1.firebasedatabase.app';
const NET={room:null,me:0,es:[],off:0,lastSend:0,inFl:false,seq:0,seen:{},op:null,opRecv:0,mm:false,mmTimer:null,startAt:0,state:'idle'};
async function rt(path,method,body){if(!await fbAuth())throw new Error('offline');
  const r=await fetch(`${RTDB_URL}/${path}.json?auth=${encodeURIComponent(FB.tok)}`,{method:method||'GET',headers:{'Content-Type':'application/json'},body:body!==undefined?JSON.stringify(body):undefined});
  if(!r.ok)throw new Error('rtdb '+r.status);return r.json();}
const SV={'.sv':'timestamp'};
const srvNow=()=>Date.now()+NET.off;
async function netClock(){const t0=Date.now();const v=await rt(`clock/${FB.uid}`,'PUT',SV);const t1=Date.now();if(typeof v==='number')NET.off=v-(t0+t1)/2;}
function netStream(path,cb){const es=new EventSource(`${RTDB_URL}/${path}.json?auth=${encodeURIComponent(FB.tok)}`);
  const h=ev=>{try{const m=JSON.parse(ev.data);cb(ev.type,m.path,m.data);}catch(e){}};es.addEventListener('put',h);es.addEventListener('patch',h);NET.es.push(es);return es;}
function netCloseStreams(){for(const e of NET.es)try{e.close();}catch(x){}NET.es=[];}
const netName=()=>String((typeof mpName==='function'?mpName():S.prof.name)||'Giocatore').slice(0,16);
function netMe(){cupsInit();return {n:netName(),c:S.cups.pvp|0,av:S.prof.av|0};}
// ---- schermata PvP online ----
function openPvp(){sfx('click');netCancel(true);NET.mode='pvp';
  modal(`<div class="ru" style="font-size:24px">⚔️ PvP online 1 vs 1</div>
  <div class="pvpPh"><div><b style="color:#ffd54a">FASE 1 · 1:30</b><span>Un muro di energia vi divide: completa i contratti (serie di uccisioni, raffiche, taglie) e scegli potenziamenti offensivi o difensivi per il tuo arsenale.</span></div><div><b style="color:#ff3d5e">FASE 2 · 1:30</b><span>Il varco si apre: DEATHMATCH! Attiva l'arsenale: ogni potenziamento dura pochi secondi. Ogni abbattimento vale 1 punto.</span></div></div>
  <ul class="small coopRules"><li>Navicella standard uguale per tutti: vince l'abilità</li><li>Vittoria +30 🏆 · Pareggio +5 · Sconfitta −15</li><li>Se l'avversario si disconnette vinci a tavolino</li></ul>
  <button class="b3 red goMain" style="width:100%" onclick="netQuick('pvp')">🔎 Cerca avversario</button>
  <div class="row" style="gap:8px;margin-top:10px"><button class="b3 cyan" style="flex:1" onclick="netHost('pvp')">👥 Crea stanza</button><button class="b3" style="flex:1" onclick="NET.mode='pvp';netJoinAsk()">🔑 Entra con codice</button></div>
  <button class="lbOpen" style="margin-top:10px" onclick="openLb('pvp')"><span>🏆 Classifica PvP</span><span class="lbOpenB">${cupsBadge('pvp')}</span></button>
  <button class="b3" style="width:100%;margin-top:10px" onclick="hideModal();setTimeout(()=>typeof openPvpLocal==='function'?openPvpLocal():toast('Non disponibile'),60)">📱 Stesso telefono <span class="small">· 2 giocatori, uno schermo</span></button>
  <button class="b3" style="width:100%;margin-top:10px" onclick="openMulti()">‹ Indietro</button>`);}
function netWaitUi(title,sub,code){modal(`<div class="netWait"><div class="netRadar"><i></i><i></i><i></i><span>${NET.mode==='coop'?'🤝':'⚔️'}</span></div><div class="ru" style="font-size:22px">${title}</div>
  ${code?`<div class="netCode">${code}</div><p class="small">Manda questo codice al tuo amico: deve toccare <b>Entra con codice</b>${NET.mode==='coop'?' nella Cooperativa':''}.</p><button class="b3 cyan" style="width:100%" onclick="netShareCode('${code}')">📤 Condividi codice</button>`:''}
  <p class="small" id="netSt">${sub}</p><button class="b3" style="width:100%;margin-top:8px" onclick="netCancel();netBack()">Annulla</button></div>`);}
const netBack=()=>NET.mode==='coop'?openCoop():openPvp();
const netSay=s=>{const e=$('netSt');if(e)e.innerHTML=s;};
function netShareCode(c){const t=NET.mode==='coop'?`Giochiamo in squadra a Destroy: battili tutti! 🤝 Codice stanza: ${c}`:`Sfidami a Destroy: battili tutti! ⚔️ Codice stanza: ${c}`;if(navigator.share)navigator.share({text:t}).catch(()=>{});else{try{navigator.clipboard.writeText(t);toast('Codice copiato');}catch(e){}}}
function netFail(e){netCancel(true);modal(`<div style="font-size:42px">📡</div><div class="ru" style="font-size:20px">Collegamento non riuscito</div><p class="small">${esc(String(e&&e.message||e))}. Controlla la connessione e riprova.</p><button class="b3" style="width:100%" onclick="netBack()">‹ Indietro</button>`);}
// ricerca rapida: chi ha l'uid "maggiore" crea la stanza per l'altro, così non la creano entrambi
async function netQuick(mode){NET.mode=mode||'pvp';netWaitUi(NET.mode==='coop'?'Cerco un compagno…':'Cerco un avversario…','Collegamento al server…');NET.state='mm';
  try{if(!await fbAuth())throw new Error('Server non raggiungibile');await netClock();
    netStream(`mm/${FB.uid}/room`,(ty,p,d)=>{if(d&&NET.state==='mm')netGotRoom(d,true);});
    const me=Object.assign(netMe(),{m:NET.mode,s:NET.sec||1});const loop=async()=>{if(NET.state!=='mm')return;
      try{await rt(`mm/${FB.uid}`,'PATCH',Object.assign({t:SV},me));
        const all=await rt('mm')||{},now=srvNow();const cand=Object.entries(all).filter(([u,v])=>u!==FB.uid&&v&&!v.room&&now-(v.t||0)<15000&&(v.m||'pvp')===NET.mode).sort((a,b)=>Math.abs((a[1].c|0)-me.c)-Math.abs((b[1].c|0)-me.c));
        netSay(cand.length?(NET.mode==='coop'?'Compagno trovato, collegamento…':'Avversario trovato, collegamento…'):(NET.mode==='coop'?'In attesa di un compagno… 🌌':'In attesa di un avversario… 🌌')+'<br><small>Più giocatori sono online, più è veloce</small>');
        const pick=cand.find(([u])=>u<FB.uid);
        if(pick){const [ou,ov]=pick,id='r'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
          await rt(`rooms/${id}`,'PUT',{a:ou,b:FB.uid,na:ov.n||'Giocatore',nb:me.n,ca:ov.c|0,cb:me.c,m:NET.mode,sec:Math.min(ov.s||1,me.s||1),created:SV});
          await rt(`mm/${ou}/room`,'PUT',id);NET.state='wait';netSay('Attendo conferma dell\'avversario…');netWaitStart(id,1,()=>{NET.state='mm';netSay('Riprovo…');NET.mmTimer=setTimeout(loop,800);});return;}}
      catch(e){netSay('Problema di collegamento, riprovo…');}
      NET.mmTimer=setTimeout(loop,2500);};loop();}
  catch(e){netFail(e);}}
// sono stato scelto da un altro giocatore: accetto la stanza e fisso l'ora di inizio
async function netGotRoom(id,quick){NET.state='wait';try{const r=await rt(`rooms/${id}`);if(!r||r.a!==FB.uid||r.start){NET.state='mm';return;}
    await rt(`rooms/${id}`,'PATCH',{start:SV});rt(`mm/${FB.uid}`,'DELETE').catch(()=>{});netWaitStart(id,0);}catch(e){NET.state='mm';}}
function netWaitStart(id,me,onTimeout){let done=false;const to=setTimeout(()=>{if(done)return;rt(`rooms/${id}`,'DELETE').catch(()=>{});if(onTimeout)onTimeout();},6000);
  netStream(`rooms/${id}`,(ty,p,d)=>{if(done)return;const r=p==='/'?d:null;const st=r?r.start:(p==='/start'?d:null);if(!st)return;done=true;clearTimeout(to);
    rt(`rooms/${id}`).then(full=>netBegin(id,me,full)).catch(netFail);});}
// stanza con codice per giocare con un amico
async function netHost(mode){NET.mode=mode||'pvp';NET.state='host';try{if(!await fbAuth())throw new Error('Server non raggiungibile');await netClock();
    let code='';const A='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';for(let i=0;i<5;i++)code+=A[Math.floor(Math.random()*A.length)];const me=netMe();
    NET.hostCode=code;await rt(`rooms/${code}`,'PUT',{a:FB.uid,na:me.n,ca:me.c,code:1,m:NET.mode,sec:NET.sec||1,created:SV});netWaitUi('Stanza creata','In attesa del tuo amico…',code);
    netStream(`rooms/${code}/b`,(ty,p,d)=>{if(d&&NET.state==='host'){NET.state='wait';netSay('Amico collegato!');rt(`rooms/${code}`,'PATCH',{start:SV}).then(()=>netWaitStart(code,0)).catch(netFail);}});}
  catch(e){netFail(e);}}
function netJoinAsk(){modal(`<div class="ru" style="font-size:22px">🔑 Entra con codice</div><p class="small">Scrivi il codice della stanza del tuo amico:</p>
  <input id="netIn" maxlength="5" class="accIn" style="text-transform:uppercase;text-align:center;font-size:26px;letter-spacing:6px" placeholder="ABCDE">
  <div class="small" id="netSt" style="min-height:16px;color:#ff4d6d"></div><button class="b3 red goMain" style="width:100%" onclick="netJoin($('netIn').value)">Entra</button><button class="b3" style="width:100%;margin-top:10px" onclick="netBack()">‹ Indietro</button>`);}
async function netJoin(code){code=String(code||'').toUpperCase().replace(/[^A-Z0-9]/g,'');if(code.length!==5)return netSay('Il codice ha 5 caratteri.');
  try{netSay('Collegamento…');if(!await fbAuth())throw new Error('Server non raggiungibile');await netClock();const r=await rt(`rooms/${code}`);
    if(!r||!r.a)return netSay('Stanza non trovata.');NET.mode=r.m||'pvp';if(r.a===FB.uid)return netSay('Questa è la tua stanza 🙂');if(r.b&&r.b!==FB.uid)return netSay('Stanza già piena.');
    const me=netMe();await rt(`rooms/${code}`,'PATCH',{b:FB.uid,nb:me.n,cb:me.c});NET.state='wait';netWaitUi('Collegato!','Attendo l\'avvio della partita…');netWaitStart(code,1);}
  catch(e){netSay('Errore di collegamento, riprova.');}}
function netCancel(silent){if(NET.mmTimer)clearTimeout(NET.mmTimer);NET.mmTimer=null;if(FB.uid&&NET.state==='mm')rt(`mm/${FB.uid}`,'DELETE').catch(()=>{});
  if(NET.state==='host'&&NET.hostCode)rt(`rooms/${NET.hostCode}`,'DELETE').catch(()=>{});if(!R||!R.net)netCloseStreams();NET.state='idle';}
// ---- partita ----
function netBegin(id,me,room){if((room&&room.m||'pvp')==='coop')return coopNetBegin(id,me,room);netCloseStreams();NET.room=id;NET.me=me;NET.seen={};NET.seq=0;NET.op={x:0,y:0,rx:0,ry:0,h:1,m:1,d:0,dn:0,a:0,u:[0,0,0]};NET.opRecv=srvNow();NET.state='play';
  NET.opName=me?room.na:room.nb;NET.opCups=me?room.ca:room.cb;NET.startAt=(room.start||srvNow())+4000;
  hideModal();startRun({pvp:true,net:true,sec:1});MPX=true;R.mods=[];R.net=true;R.pvpPh=0;R.pvpT=PVP_FARM+PVP_DM;R.netD=0;R.netShots=[];R.myShots=[];R.duelT=0.6;
  R.pvMid=R.tx;R.pvZ=R.ty;R.tx=R.pvMid+(me?90:-90);R.camX=R.tx;R.pvBase=null;R.pv=[{c:0,dmg:0,hp:0,spd:0}];arsInit(1);R.paused=false;R.spawnT=1e9;pvpUi(true);
  netStream(`rooms/${id}/p${1-me}`,(ty,p,d)=>{if(!d&&p==='/')return;if(p==='/')Object.assign(NET.op,d);else NET.op[p.slice(1)]=d;NET.opRecv=srvNow();});
  netStream(`rooms/${id}/f${1-me}`,(ty,p,d)=>{const add=s=>{if(!s||NET.seen[s.i])return;NET.seen[s.i]=1;const dt=Math.max(0,(srvNow()-s.ts)/1000);if(dt>1.4)return;R.netShots.push({x:s.x+s.vx*dt,y:s.y+s.vy*dt,vx:s.vx,vy:s.vy,l:1.4-dt,dm:s.dm||1});};
    if(p==='/'){if(d)Object.values(d).forEach(add);}else if(ty==='patch'){Object.values(d||{}).forEach(add);}else add(d);});}
function netStats(){if(!R.pvBase)R.pvBase={...R.st};const B=R.pvBase,p=R.pv[0];R.st.dmg=B.dmg*(1+0.35*p.dmg);const om=R.st.maxHp;R.st.maxHp=B.maxHp*(1+0.3*p.hp);R.st.aspd=B.aspd*(1+0.15*p.spd);R.st.regen=B.regen*(1+0.3*p.hp);return om;}
function netBuy(k){const p=R.pv[0],cost=pvCost(p[k]);if(R.coins<cost||R.pvpPh!==1){sfx('click');return;}R.coins-=cost;p[k]++;const om=R.st.maxHp;netStats();if(k==='hp')R.hp+=R.st.maxHp-om;
  const u=PVU.find(q=>q.k===k);sfx('badge');ring(R.tx,R.ty,60,u.c);txt(R.tx,R.ty,'+'+u.n,u.c,13,70);}
function netBtnRects(){const bw=56,bh=52,gap=8,y=VH-bh-12,x0=(VW-(bw*3+gap*2))/2;return PVU.map((u,j)=>({k:u.k,x:x0+j*(bw+gap),y,w:bw,h:bh}));}
function netBtnHit(sx,sy){if(!R||!R.net||R.pvpPh<1)return false;return arsHitTest(sx,sy);}
function netSend(force){if(NET.inFl&&!force)return;const now=srvNow();if(!force&&now-NET.lastSend<100)return;NET.lastSend=now;NET.inFl=true;
  rt(`rooms/${NET.room}/p${NET.me}`,'PUT',{x:Math.round(R.tx),y:Math.round(R.ty),a:+((R.hd!=null?R.hd:R.aim)||0).toFixed(2),h:Math.round(R.hp),m:Math.round(R.st.maxHp),d:R.netD,dn:R.down1?1:0,u:[R.pv[0].dmg,R.pv[0].hp,R.pv[0].spd],e:R.ars?Object.keys(R.ars[0].act).filter(k=>R.ars[0].act[k]>0).join(','):'',n:netName(),ts:now}).catch(()=>{}).finally(()=>{NET.inFl=false;});}
function netTick(dt){if(!R.net||R.over)return;const now=srvNow(),me=NET.me;netStats();arsTick(dt);
  if(NET.lastTick&&now-NET.lastTick>1000)NET.opRecv=Math.max(NET.opRecv,now-3000);NET.lastTick=now; // se il gioco è rimasto fermo (app in background) non dichiarare subito la disconnessione
  const tLeft=(NET.startAt+(PVP_FARM+PVP_DM)*1000-now)/1000;R.pvpT=Math.min(PVP_FARM+PVP_DM,tLeft);
  if(R.pvpPh===0){R.paused=false;if(now>=NET.startAt){R.pvpPh=1;R.spawnT=0.5;R.banner={t:'⚔️ FASE 1 · RACCOLTA',c:'#ffd54a',l:2.4,s:'Completa i contratti: ottieni potenziamenti!',sc:'#fff3c0'};sfx('wave');}}
  if(R.pvpPh===1&&R.pvpT<=PVP_DM){R.pvpPh=2;R.pvOpen=0;R.spawnQ=[];for(const e of R.enemies)if(!e.dead){e.dead=true;burst(e.x,e.y,e.d.col,10,e.d.h/2);}R.enemies=[];R.loot=[];
    R.banner={t:'💥 IL VARCO SI APRE!',c:'#ff3d5e',l:2.4,s:'DEATHMATCH · attiva l\'arsenale!',sc:'#ffd0d8'};R.flash=0.8;R.shake=16;sfx('boss');buzz([120,60,200]);}
  if(R.pvpPh===2)R.pvOpen=Math.min(1,(R.pvOpen||0)+dt/1.4);
  if(R.pvpPh<2){if(me)R.tx=Math.max(R.tx,R.pvMid+14);else R.tx=Math.min(R.tx,R.pvMid-14);}
  // avversario: interpolazione morbida della posizione ricevuta
  const op=NET.op;if(!op.rx&&op.x){op.rx=op.x;op.ry=op.y;}op.rx+=(op.x-op.rx)*Math.min(1,dt*12);op.ry+=(op.y-op.ry)*Math.min(1,dt*12);
  // nel deathmatch sparo all'avversario quando è a tiro
  if(R.pvpPh===2&&!R.down1&&!op.dn){R.duelT-=dt*R.st.aspd*0.7*arsRate(0);const d=dist(R.tx,R.ty,op.rx,op.ry);
    if(R.duelT<=0&&d<R.st.range*1.25*arsRange(0)){R.duelT=1;const a0=Math.atan2(op.ry-R.ty,op.rx-R.tx),dm=+arsDm(0).toFixed(2),up={};for(const da of arsOn(0,'fan')?[-0.2,0,0.2]:[0]){const a=a0+da,s={i:FB.uid.slice(0,4)+'_'+(++NET.seq),x:Math.round(R.tx+Math.cos(a)*16),y:Math.round(R.ty+Math.sin(a)*16),vx:Math.round(Math.cos(a)*330),vy:Math.round(Math.sin(a)*330),ts:now,dm};
      R.myShots.push({x:s.x,y:s.y,vx:s.vx,vy:s.vy,l:1.4*arsRange(0)});up[NET.seq%24]=s;}R.aim=a0;sfx('shoot');rt(`rooms/${NET.room}/f${me}`,'PATCH',up).catch(()=>{});}}
  R.myShots=R.myShots.filter(s=>{s.l-=dt;s.x+=s.vx*dt;s.y+=s.vy*dt;if(!op.dn&&dist(s.x,s.y,op.rx,op.ry)<18){burst(s.x,s.y,'#5ff1ff',6,30);return false;}return s.l>0;});
  // i colpi dell'avversario: sono io a calcolare se mi prendono
  R.netShots=R.netShots.filter(s=>{s.l-=dt;s.x+=s.vx*dt;s.y+=s.vy*dt;if(!R.down1&&dist(s.x,s.y,R.tx,R.ty)<18){const dmg=arsHit(0,R.pvBase.maxHp*0.06*s.dm);R.hp-=dmg;R.hurt=0.15;R.shake=Math.max(R.shake,3);sfx('hurt');burst(s.x,s.y,'#ffb44a',6,30);return false;}return s.l>0;});
  // abbattimento e rientro
  if(R.hp<=0&&!R.down1){R.down1=true;R.hp=0;R.drag=null;R.resp1=PVP_RESP;R.vx=R.vz=0;burst(R.tx,R.ty,'#5ff1ff',40,40);
    if(R.pvpPh===2){R.netD++;R.banner={t:NET.opName+' TI HA ABBATTUTO',c:'#ffb44a',l:1.6,s:(op.d|0)+' – '+R.netD};buzz([60,40,60]);}else R.banner={t:'ABBATTUTO',c:'#ff8a3a',l:1.4,s:'rientri tra 3 secondi'};netSend(true);}
  if(R.down1){R.resp1-=dt;if(R.resp1<=0){R.down1=false;R.hp=R.st.maxHp;ring(R.tx,R.ty,80,'#5ff1ff');}}
  if(op.d>(NET.lastOpD|0)){NET.lastOpD=op.d;if(R.pvpPh===2){R.banner={t:'HAI ABBATTUTO '+NET.opName+'!',c:'#5ff1ff',l:1.6,s:op.d+' – '+R.netD};sfx('big');R.shake=10;burst(op.rx,op.ry,'#ffb44a',40,40);}}
  netSend();
  // disconnessione dell'avversario
  if(R.pvpPh>=1&&now-NET.opRecv>10000)return netEnd(true);
  if(R.pvpT<=0)netEnd(false);}
function netDraw(t){if(!R.net)return;const op=NET.op;
  for(const [list,c] of [[R.myShots,'#5ff1ff'],[R.netShots,'#ffb44a']])for(const s of list){const p=proj(s.x,40,s.y);g.save();g.globalCompositeOperation='lighter';const gr=g.createRadialGradient(p[0],p[1],0,p[0],p[1],9*p[2]);gr.addColorStop(0,'#fff');gr.addColorStop(0.4,c);gr.addColorStop(1,c+'00');g.fillStyle=gr;g.beginPath();g.arc(p[0],p[1],9*p[2],0,7);g.fill();g.restore();}
  if(R.down1){const p=proj(R.tx,30,R.ty);g.save();g.font="bold 16px 'Russo One',sans-serif";g.textAlign='center';g.lineWidth=4;g.strokeStyle='#000';const m='rientro '+Math.ceil(R.resp1);g.strokeText(m,p[0],p[1]);g.fillStyle='#5ff1ff';g.fillText(m,p[0],p[1]);g.restore();}
  const ph=R.pvpPh,now=srvNow();
  if(ph===0){const c=Math.max(0,Math.ceil((NET.startAt-now)/1000));g.save();g.fillStyle='rgba(4,2,12,.55)';g.fillRect(0,0,VW,VH);g.textAlign='center';g.textBaseline='middle';
    g.font="bold 13px 'Russo One',sans-serif";g.fillStyle='#cfc6ef';g.fillText('AVVERSARIO TROVATO',VW/2,VH*0.3);g.font="24px 'Russo One',sans-serif";g.fillStyle='#5ff1ff';g.fillText(netName(),VW/2,VH*0.38);
    g.font="bold 14px 'Russo One',sans-serif";g.fillStyle='#fff';g.fillText('VS',VW/2,VH*0.44);g.font="24px 'Russo One',sans-serif";g.fillStyle='#ffb44a';g.fillText(NET.opName||'…',VW/2,VH*0.5);
    g.font="bold 11px 'Russo One',sans-serif";g.fillStyle='#ffd54a';g.fillText('🏆 '+(NET.opCups|0),VW/2,VH*0.54);g.font="64px 'Russo One',sans-serif";g.fillStyle='#ff3d5e';g.fillText(c||'VIA!',VW/2,VH*0.68);g.restore();return;}
  const left=ph===1?R.pvpT-PVP_DM:R.pvpT,m=Math.max(0,Math.ceil(left)),tm=Math.floor(m/60)+':'+String(m%60).padStart(2,'0'),sMe=op.d|0,sOp=R.netD;
  g.save();g.translate(VW/2,30);g.fillStyle='rgba(8,4,20,.85)';rr(-120,-22,240,48,14);g.fill();g.strokeStyle=ph===1?'rgba(255,213,74,.5)':'rgba(255,61,94,.7)';g.lineWidth=1.5;g.stroke();
  g.textAlign='center';g.textBaseline='middle';g.font="bold 9px 'Russo One',sans-serif";g.fillStyle=ph===1?'#ffd54a':'#ff3d5e';g.fillText(ph===1?'FASE 1 · RACCOLTA':'DEATHMATCH',0,-12);
  g.font="20px 'Russo One',sans-serif";g.fillStyle=m<=10&&Math.sin(t*10)>0?'#ff3d5e':'#fff';g.fillText(tm,0,8);
  g.font="22px 'Russo One',sans-serif";g.fillStyle='#5ff1ff';g.fillText(sMe,-86,6);g.fillStyle='#ffb44a';g.fillText(sOp,86,6);
  g.font="bold 8px 'Russo One',sans-serif";g.fillStyle='#5ff1ff';g.fillText('TU',-86,-12);g.fillStyle='#ffb44a';g.fillText(String(NET.opName||'').slice(0,10).toUpperCase(),86,-12);g.restore();
  // segnale di rete
  const lag=now-NET.opRecv;g.save();g.font="bold 9px sans-serif";g.textAlign='right';g.fillStyle=lag<600?'#7dff6a':lag<2500?'#ffd54a':'#ff3d5e';g.fillText(lag<600?'📶 online':lag<2500?'📶 lento':'📶 connessione…',VW-10,62);g.restore();
  if(ph===1&&left<=5&&left>0){g.save();g.textAlign='center';g.font=`${Math.round(46+((left%1))*20)}px 'Russo One',sans-serif`;g.globalAlpha=0.85;g.lineWidth=6;g.strokeStyle='#000';g.strokeText(Math.ceil(left),VW/2,VH*0.42);g.fillStyle='#ff3d5e';g.fillText(Math.ceil(left),VW/2,VH*0.42);g.restore();}
  arsDraw(t);}
function netDrawOp(L,t,st){if(!R.net||!NET.op||!NET.op.rx)return;const op=NET.op;L.push({d:proj(op.rx,0,op.ry)[3],f:()=>{if(op.dn)g.globalAlpha=0.35;drawTowerBig(t*1.5,'#ffb44a',false,0,t,{pos:[op.rx,op.ry],skin:'gold',shots:st.shots,aim:op.a||0,mods:[],hpLv:0});g.globalAlpha=1;
  drawHpOver(op.rx,op.ry,Math.max(0,(op.h||0)/(op.m||1)),String(NET.opName||'').slice(0,8),'#ffb44a',0);
  if(op.e){const L2=String(op.e).split(',').filter(k=>ARS[k]);L2.forEach((k,n)=>{const p=proj(op.rx,84+n*14,op.ry);g.save();g.font="bold 11px 'Russo One',sans-serif";g.textAlign='center';g.lineWidth=3;g.strokeStyle='#000';g.strokeText(ARS[k].ic+' '+ARS[k].n,p[0],p[1]);g.fillStyle=ARS[k].c;g.fillText(ARS[k].ic+' '+ARS[k].n,p[0],p[1]);g.restore();if(k==='shield'||k==='aegis'){const q=proj(op.rx,24,op.ry);g.save();g.globalCompositeOperation='lighter';g.strokeStyle=ARS[k].c;g.globalAlpha=0.6;g.lineWidth=2.5;g.beginPath();g.ellipse(q[0],q[1],34*q[2],26*q[2],0,0,7);g.stroke();g.restore();}});}}});}
function netEnd(forfeit){if(R.over)return;R.over=true;R.paused=false;AU.mode='menu';const room=NET.room,me=NET.me;netSend(true);setTimeout(()=>{netCloseStreams();if(me===0)rt(`rooms/${room}`,'DELETE').catch(()=>{});},4000);NET.state='idle';MPX=false;
  try{afkInit();S.afk.last=Math.min(Date.now(),S.afk.last+(Date.now()-(S.afk.runStart||Date.now())));S.afk.runStart=0;}catch(e){}
  const a=NET.op.d|0,b=R.netD;let win=forfeit?1:a===b?0:a>b?1:2;if(!win&&!forfeit){const h1=R.hp/R.st.maxHp,h2=(NET.op.h||0)/(NET.op.m||1);if(Math.abs(h1-h2)>0.01)win=h1>h2?1:2;}
  S.st.pvp=(S.st.pvp||0)+1;cupsInit();const cOld=S.cups.pvp,cd=win===1?30:win===2?-Math.min(15,cOld):5;if(win===1)S.cups.pvpW++;else if(win===2)S.cups.pvpL++;cupsAdd('pvp',cd);sfx(win===1?'badge':'wave');
  modal(`<div class="goBox"><div class="goTag">PVP ONLINE · VS ${esc(NET.opName||'')}</div><div class="goTitle" style="color:${win===1?'#7dff6a':win===2?'#ff5f7e':'#fff'}">${win===1?'VITTORIA!':win===2?'SCONFITTA':'PAREGGIO'}</div>
    ${forfeit?'<div class="small" style="color:#ffd54a">L\'avversario si è disconnesso: vittoria a tavolino</div>':''}
    <div class="pvpScore"><div style="color:#5ff1ff"><small>TU</small><b>${a}</b></div><span>–</span><div style="color:#ffb44a"><small>${esc(String(NET.opName||'').slice(0,10))}</small><b>${b}</b></div></div>
    ${a===b&&win&&!forfeit?'<div class="small">Parità di abbattimenti: vince chi aveva più vita</div>':''}${cupsGain('pvp',cd,cOld)}
    <button class="b3 red goMain" onclick="hideModal();pvpUi(false);toMenu('sHome');openPvp()">⚔️ Gioca ancora</button><button class="b3 goMain" onclick="hideModal();pvpUi(false);toMenu('sHome')">🏠 Home</button></div>`);}

// ======================= ESPORTA PER GITHUB =======================
// Scarica il file index.html completo così com'è pubblicato, da caricare su GitHub Pages.
async function exportGame(){let full='';try{toast('📦 Preparo il file…');full=await fetch('index.html',{cache:'no-store'}).then(r=>r.text());
  if(!full.includes('<html'))throw new Error('x');const tag='<script src="net.js"></script>';
  if(full.includes(tag)){const js=await fetch('net.js',{cache:'no-store'}).then(r=>r.text());full=full.replace(tag,()=>'<script>\n'+js.replace(/<\/script/gi,'<\\/script')+'\n</script>');}
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([full],{type:'text/html'}));a.download='index.html';document.body.appendChild(a);a.click();a.remove();}catch(e){full='';}
  modal(`<div class="accBox"><div class="ru" style="font-size:20px">📦 Esporta per GitHub</div><p class="small">${full?'Se il download non è partito, tocca <b>Copia tutto</b> e incollalo nel file <b>index.html</b> su GitHub (Modifica → seleziona tutto → incolla → Commit).':'Non riesco a leggere il file da qui.'}</p>
    ${full?`<button class="b3 cyan goMain" onclick="navigator.clipboard.writeText(EXP_TXT).then(()=>toast('✅ Copiato: ${Math.round(full.length/1024)} KB'),()=>toast('Copia non permessa qui'))">📋 Copia tutto</button>`:''}<button class="b3 goMain" onclick="hideModal()">Chiudi</button></div>`);window.EXP_TXT=full;}

// ======================= BATTAGLIA A TUTTO SCHERMO + TENDINA POTENZIAMENTI =======================
// Il campo di gioco occupa tutto lo schermo; HUD in alto in sovrimpressione;
// in basso una tendina: chiusa mostra solo i comandi e la maniglia, aperta mostra categorie e potenziamenti.
function fitBattle(){try{const W=innerWidth||360,H=innerHeight||640,d=cv._d||Math.min(2,devicePixelRatio||1);const nv=Math.max(470,Math.min(1000,Math.round(VW*H/W)));
  if(nv!==VH||cv.height!==Math.round(nv*d)){VH=nv;cv.width=VW*d;cv.height=Math.round(VH*d);}}catch(e){}}
function upAffordable(){const out={};if(typeof SHOP==='undefined'||!R)return out;for(const it of SHOP){if(it.req&&!T(it.req))continue;if(it.max&&lv(it.id)>=itMax(it))continue;if(R.coins>=cost(it))(out[it.cat]=out[it.cat]||[]).push(it.id);}return out;}
let UPD={open:false,idle:0};
function drawerSet(o){UPD.open=o;UPD.idle=0;const d=$('upDrawer');if(d)d.classList.toggle('open',o);}
function upHintGo(){const a=upAffordable();if(!a[shopCat]){const c=Object.keys(a)[0];const tb=c&&document.querySelector(`#shopTabs .b3[data-c="${c}"]`);if(tb)tb.click();}drawerSet(true);try{sfx('click');}catch(e){}}
(function buildBattleUi(){const B=$('battle'),cvw=$('cv')&&$('cv').parentNode;if(!B||!cvw||$('upDrawer'))return;
  B.classList.add('fsB');cvw.classList.add('cvWrap');
  const top=document.createElement('div');top.className='bTop';[...B.children].filter(el=>el.classList.contains('hud')||el.classList.contains('wavebar')||el.classList.contains('hpbar')).forEach(el=>top.appendChild(el));B.appendChild(top);
  const dr=document.createElement('div');dr.id='upDrawer';
  dr.innerHTML='<button id="upHint" onclick="upHintGo()"><span class="upAr">⬆</span> POTENZIA! <span class="upAr">⬆</span></button><button class="upHandle" id="upHandle" onclick="drawerSet(!UPD.open)"><i></i><span class="upHT">⚙️ POTENZIAMENTI</span><span class="upHC" id="upHC"></span><span class="upHA">▲</span></button><div class="upCtrl"></div><div class="upBody"></div>';
  B.appendChild(dr);const ctrl=B.querySelector('.ctrl');if(ctrl)dr.querySelector('.upCtrl').appendChild(ctrl);
  const body=dr.querySelector('.upBody');['shopTabs','shop'].forEach(id=>$(id)&&body.appendChild($(id)));
  body.addEventListener('pointerdown',()=>UPD.idle=0);$('shopTabs')&&$('shopTabs').addEventListener('click',()=>{if(!UPD.open)drawerSet(true);});
  // trascina la maniglia su/giù
  let sy=null;const h=dr.querySelector('#upHandle');h.addEventListener('touchstart',e=>{sy=e.touches[0].clientY;},{passive:true});
  h.addEventListener('touchend',e=>{if(sy==null)return;const dy=e.changedTouches[0].clientY-sy;sy=null;if(Math.abs(dy)>25){e.preventDefault();drawerSet(dy<0);}},{passive:false});
  fitBattle();addEventListener('resize',fitBattle);})();
setInterval(()=>{try{const B=$('battle');if(!B)return;const h=$('upHint');
  const run=R&&!R.over&&$('battle').classList.contains('on');B.classList.toggle('noDrawer',!!(R&&(R.pvp||R.net)));
  if(R&&R.tut&&!UPD.open)drawerSet(true);
  const live=run&&!R.paused&&!R.tut&&!R.pvp&&!R.net;const a=live?upAffordable():{};const any=Object.keys(a).length>0;let n=0;for(const k in a)n+=a[k].length;
  if(h)h.style.display=any&&!UPD.open?'':'none';const hc=$('upHC');if(hc)hc.textContent=n?n+' disponibili':'';$('upHandle')&&$('upHandle').classList.toggle('canUp',any);
  document.querySelectorAll('#shopTabs .b3').forEach(b=>b.classList.toggle('canUp',!!a[b.dataset.c]));
  const ids=new Set(a[shopCat]||[]);document.querySelectorAll('#shop button[data-id]').forEach(b=>b.classList.toggle('canUp',ids.has(b.dataset.id)));
  if(UPD.open&&live){UPD.idle+=0.3;if(UPD.idle>7)drawerSet(false);}
  if(!run&&UPD.open)drawerSet(false);}catch(e){}},300);

// ======================= CLASSIFICA GIORNALIERA DELLA CAMPAGNA =======================
// Ogni giorno si riparte da zero: conta l'ondata più alta raggiunta oggi in campagna.
// Firestore: lb_day/{AAAAMMGG}/p/{uid} = {name, wave, sec, t}
const dayKey=()=>{const d=new Date();return d.getFullYear()+String(d.getMonth()+1).padStart(2,'0')+String(d.getDate()).padStart(2,'0');};
let DLB={list:null,t:0,sent:0,busy:false};
function dlbMine(){if(!S.daily||S.daily.d!==dayKey())S.daily={d:dayKey(),w:0,sec:1,sent:0};return S.daily;}
async function dlbSubmit(){const m=dlbMine();if(!m.w||m.sent>=m.w)return;try{const f={name:{stringValue:String(S.prof.name||'Giocatore').slice(0,20)},wave:{integerValue:String(m.w)},sec:{integerValue:String(m.sec||1)},t:{timestampValue:fsNow()}};
  await fsReq(`/lb_day/${m.d}/p/${FB.uid||'x'}`,{method:'PATCH',body:JSON.stringify({fields:f})});m.sent=m.w;save();DLB.t=0;}catch(e){}}
async function dlbLoad(force){if(DLB.busy||(!force&&Date.now()-DLB.t<60000&&DLB.list))return DLB.list;DLB.busy=true;
  try{const res=await fsReq(`/lb_day/${dayKey()}:runQuery`,{method:'POST',body:JSON.stringify({structuredQuery:{from:[{collectionId:'p'}],orderBy:[{field:{fieldPath:'wave'},direction:'DESCENDING'}],limit:50}})});
    DLB.list=res.filter(x=>x.document).map(x=>{const f=x.document.fields;return {uid:x.document.name.split('/').pop(),name:f.name?f.name.stringValue:'?',wave:+(f.wave?f.wave.integerValue:0),sec:+(f.sec?f.sec.integerValue:1)};});DLB.t=Date.now();DLB.err=0;}
  catch(e){DLB.err=1;}finally{DLB.busy=false;}return DLB.list;}
function dlbLeft(){const n=new Date(),m=new Date(n);m.setHours(24,0,0,0);const s=Math.max(0,(m-n)/1000|0);return Math.floor(s/3600)+'h '+String(Math.floor(s%3600/60)).padStart(2,'0')+'m';}
const DLB_MED=['🥇','🥈','🥉'];
function dlbErrMsg(short){const e=String(FB.err||'');if(/403/.test(e))return short?'🔒 Classifica in attivazione…':'🔒 Il server ha rifiutato l\'accesso alla classifica (regola Firestore <b>lb_day</b> mancante).';if(/offline|fetch|Failed/i.test(e)||!navigator.onLine)return '📡 Nessuna connessione al server';return '📡 Classifica non raggiungibile'+(e&&!short?' ('+e+')':'');}
const dlbEsc=t=>String(t).replace(/[<>&"]/g,'');
function dlbIni(n){n=dlbEsc(n).trim();return (n[0]||'?').toUpperCase();}
function dlbHue(u){let h=2166136261;for(const c of String(u)){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}return Math.round(((h>>>0)%1000)*137.508)%360;}
function dlbRow(p,i){const me=p.uid===FB.uid;return `<div class="dlbRow${me?' me':''}${i<3?' top'+i:''}"><span class="dlbPos">${i<3?DLB_MED[i]:'#'+(i+1)}</span><span class="dlbAv" style="--h:${dlbHue(p.uid)}">${dlbIni(p.name)}</span><span class="dlbName">${dlbEsc(p.name)}${me?' <small>TU</small>':''}</span><span class="dlbW"><small>ONDATA</small>${p.wave}</span></div>`;}
function dlbPodium(L){const ord=[1,0,2];return `<div class="dlbPod">${ord.map(i=>{const p=L[i];if(!p)return `<div class="dlbP p${i} empty"><div class="dlbPA">?</div><div class="dlbPB"><b>${i+1}</b></div></div>`;const me=p.uid===FB.uid;
  return `<div class="dlbP p${i}${me?' me':''}">${i===0?'<div class="dlbCrown">👑</div>':''}<div class="dlbPA" style="--h:${dlbHue(p.uid)}">${dlbIni(p.name)}</div><div class="dlbPN">${dlbEsc(p.name)}</div><div class="dlbPB"><span>${DLB_MED[i]}</span><b>🌊 ${p.wave}</b></div></div>`;}).join('')}</div>`;}
function dlbCard(){let c=$('dlbCard');if(!c){const afk=$('afkCard');if(!afk)return;c=document.createElement('div');c.id='dlbCard';c.className='dlbCard';c.onclick=openDailyLb;afk.parentNode.insertBefore(c,afk);}
  const m=dlbMine(),L=DLB.list,myI=L?L.findIndex(p=>p.uid===FB.uid):-1;
  let body;if(!L)body=`<div class="dlbEmpty">${DLB.err?dlbErrMsg(1):'<span class="dlbSpin"></span> Caricamento…'}</div>`;
  else if(!L.length)body=`<div class="dlbEmpty">🚀 Nessuno in classifica oggi.<br><b>Gioca la campagna e prendi il primo posto!</b></div>`;
  else body=dlbPodium(L)+(myI>2?dlbRow(L[myI],myI):'');
  const pos=myI>=0?'#'+(myI+1):'—';
  c.innerHTML=`<div class="dlbGlow"></div><div class="dlbHead"><div class="dlbTitle"><span class="dlbTro">🏆</span><div><b>CLASSIFICA DI OGGI</b><small>Campagna · ondata più alta</small></div></div><span class="dlbT">⏳ ${dlbLeft()}</span></div>${body}
  <div class="dlbFoot"><div class="dlbStat"><small>IL TUO RECORD</small><b>${m.w?'🌊 '+m.w:'—'}</b></div><div class="dlbStat"><small>POSIZIONE</small><b>${pos}</b></div><div class="dlbMore">Vedi tutti ›</div></div>`;}
async function openDailyLb(){sfx('click');modal(`<div class="dlbMHead"><span class="dlbTro big">🏆</span><div class="ru" style="font-size:22px">Classifica di oggi</div><div class="small">Campagna · ondata più alta raggiunta oggi</div><span class="dlbT">⏳ si azzera tra ${dlbLeft()}</span></div><div id="dlbFull" class="dlbFull"><div class="small">Caricamento…</div></div><button class="b3 goMain" onclick="hideModal()">Chiudi</button>`);
  await dlbSubmit();const L=await dlbLoad(true),el=$('dlbFull');if(!el)return;el.innerHTML=!L?`<div class="dlbEmpty">${dlbErrMsg()}</div>`:L.length?dlbPodium(L)+L.slice(3).map((p,i)=>dlbRow(p,i+3)).join(''):'<div class="dlbEmpty">Ancora nessuno oggi. Sii il primo!</div>';dlbCard();}
setInterval(()=>{try{const m=dlbMine();
  if(R&&!R.mp&&!R.pvp&&!R.net&&!R.coop&&!R.tut&&R.wave>m.w){m.w=R.wave;m.sec=R.sec||1;}
  if(m.w>(m.sent||0)&&Date.now()-DLB.sent>30000&&(!R||R.over||R.wave%5===0)){DLB.sent=Date.now();dlbSubmit();}
  if($('sHome')&&$('sHome').classList.contains('on')){if(Date.now()-DLB.t>60000&&!DLB.busy)dlbLoad().then(dlbCard);else dlbCard();}}catch(e){}},2000);

// ======================= PERSONALIZZAZIONE NAVICELLA (pagina unica) =======================
// Nave in primo piano ruotabile col dito, menu a schede in una sola pagina, prova dei modelli bloccati,
// stile e colore dei colpi, nuova skin AURA.
var TW_TRYM=null;const TWV={a:1.1,v:0,z:1,drag:false,lx:0,lt:0,last:0,tab:'model',sh:[],shT:0};
const SHOTS=[{id:'classic',n:'Classico',e:'⚪'},{id:'laser',n:'Laser',e:'〰️'},{id:'plasma',n:'Plasma',e:'🔮'},{id:'comet',n:'Cometa',e:'☄️'},{id:'star',n:'Stella',e:'⭐'},{id:'bolt',n:'Fulmine',e:'⚡'},{id:'ring',n:'Anello',e:'⭕'},{id:'dart',n:'Freccia',e:'🔺'}];
const SHOTC=[{id:'auto',n:'Skin'},{id:'#7ff3ff',n:'Ciano'},{id:'#ff3d9a',n:'Rosa'},{id:'#ffd54a',n:'Oro'},{id:'#6aff6a',n:'Smeraldo'},{id:'#b07bff',n:'Viola'},{id:'#ff5a3a',n:'Fuoco'},{id:'#ffffff',n:'Bianco'},{id:'rainbow',n:'Arcobaleno'}];
function shotCfg(){S.shot=S.shot||{s:'classic',c:'auto'};return S.shot;}
function shotCol(c,p,t){if(c==='rainbow')return `hsl(${(t*360+(p.x+p.y)*1.5)%360},100%,65%)`;if(c==='auto'){const k=SKINS.find(x=>x.id===(TW_TRY||S.skin));return (k&&k.a)||'#7ff3ff';}return c;}
function shotPaint(p,st,c){const t=performance.now()/1000,q=proj(p.x,p.h,p.y),s=q[2],col=shotCol(c,p,t),sp=Math.hypot(p.vx,p.vy)||1,ux=p.vx/sp,uy=p.vy/sp;
  const tail=L=>proj(p.x-ux*L,p.h,p.y-uy*L);g.save();g.globalCompositeOperation='lighter';
  const glow=(x,y,r,a)=>{const gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,col);gr.addColorStop(1,'rgba(0,0,0,0)');g.globalAlpha=a;g.fillStyle=gr;g.beginPath();g.arc(x,y,r,0,7);g.fill();g.globalAlpha=1;};
  if(st==='classic'){glow(q[0],q[1],9*s,1);g.fillStyle='#fff';g.beginPath();g.arc(q[0],q[1],2.1*s,0,7);g.fill();}
  else if(st==='laser'){const b=tail(30);g.lineCap='round';g.strokeStyle=col;g.lineWidth=6*s;g.globalAlpha=0.55;g.beginPath();g.moveTo(b[0],b[1]);g.lineTo(q[0],q[1]);g.stroke();g.globalAlpha=1;g.strokeStyle='#fff';g.lineWidth=1.8*s;g.stroke();}
  else if(st==='plasma'){const pu=1+0.25*Math.sin(t*20+p.x);glow(q[0],q[1],14*s*pu,0.9);g.strokeStyle=col;g.lineWidth=1.4*s;g.beginPath();g.arc(q[0],q[1],5*s*pu,0,7);g.stroke();g.fillStyle='#fff';g.beginPath();g.arc(q[0],q[1],2.6*s,0,7);g.fill();}
  else if(st==='comet'){for(let i=6;i>=1;i--){const b=tail(i*7);glow(b[0],b[1],(8-i)*1.3*s,0.18+0.1*(6-i)/6);}glow(q[0],q[1],10*s,1);g.fillStyle='#fff';g.beginPath();g.arc(q[0],q[1],2.4*s,0,7);g.fill();}
  else if(st==='star'){glow(q[0],q[1],11*s,0.8);const r1=6*s,r2=2.4*s,ro=t*8+p.x;g.fillStyle=col;g.beginPath();for(let i=0;i<10;i++){const r=i%2?r2:r1,a=ro+i*Math.PI/5;g.lineTo(q[0]+Math.cos(a)*r,q[1]+Math.sin(a)*r);}g.closePath();g.fill();g.fillStyle='#fff';g.beginPath();g.arc(q[0],q[1],1.4*s,0,7);g.fill();}
  else if(st==='bolt'){const b=tail(34);g.strokeStyle=col;g.lineWidth=3.2*s;g.lineJoin='round';const dr=()=>{g.beginPath();g.moveTo(b[0],b[1]);for(let k=1;k<5;k++){const f=k/5;g.lineTo(b[0]+(q[0]-b[0])*f+(Math.random()-.5)*7*s,b[1]+(q[1]-b[1])*f+(Math.random()-.5)*7*s);}g.lineTo(q[0],q[1]);g.stroke();};g.globalAlpha=0.6;dr();g.globalAlpha=1;g.strokeStyle='#fff';g.lineWidth=1.1*s;dr();glow(q[0],q[1],8*s,0.9);}
  else if(st==='ring'){glow(q[0],q[1],10*s,0.5);g.strokeStyle=col;g.lineWidth=2.4*s;g.beginPath();g.ellipse(q[0],q[1],6.5*s,3.6*s,t*6,0,7);g.stroke();g.strokeStyle='#fff';g.lineWidth=0.9*s;g.stroke();}
  else if(st==='dart'){const b=tail(14),dx=q[0]-b[0],dy=q[1]-b[1],dl=Math.hypot(dx,dy)||1,nx=-dy/dl,ny=dx/dl,L=dl;glow(q[0],q[1],9*s,0.7);g.fillStyle=col;g.beginPath();g.moveTo(q[0]+dx/dl*3*s,q[1]+dy/dl*3*s);g.lineTo(b[0]+nx*4*s,b[1]+ny*4*s);g.lineTo(b[0]+dx/dl*L*0.3,b[1]+dy/dl*L*0.3);g.lineTo(b[0]-nx*4*s,b[1]-ny*4*s);g.closePath();g.fill();g.fillStyle='#fff';g.beginPath();g.arc(q[0],q[1],1.3*s,0,7);g.fill();}
  g.restore();}
// usato dal disegno della battaglia per i colpi della navicella
function shotDraw(p){const c=shotCfg();if(c.s==='classic'&&c.c==='auto')return false;try{shotPaint(p,c.s,c.c);}catch(e){return false;}return true;}

// ---- nuova skin AURA (50 ✦): sigillo rotante, colonna di luce, spirali di energia, comete e corona ----
(function(){const k=SKINS.find(x=>x.id==='singularity');if(k)Object.assign(k,{n:'AURA',c:['#12041f','#3a0f5e','#ffb020'],a:'#ffd27a',fx:'aura2',e:'✨'});})();
function auraFx(t,X,Y,ph){const GOLD='#ffd27a',PINK='#ff5ab4',VIO='#a86bff';
  const mix=k=>k<0.5?`rgb(255,${Math.round(210-k*2*120)},${Math.round(122+k*2*58)})`:`rgb(${Math.round(255-(k-0.5)*2*87)},${Math.round(90+(k-0.5)*2*17)},${Math.round(180+(k-0.5)*2*75)})`;
  if(ph==='b'){g.save();g.globalCompositeOperation='lighter';
    {const c=proj(X,0,Y),r=70*c[2];const gr=g.createRadialGradient(c[0],c[1],0,c[0],c[1],r);gr.addColorStop(0,'rgba(255,200,90,.35)');gr.addColorStop(0.5,'rgba(200,80,255,.16)');gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.beginPath();g.ellipse(c[0],c[1],r,r*0.55,0,0,7);g.fill();}
    {const p0=proj(X,0,Y),p1=proj(X,110,Y),w=26*p0[2]*(1+0.15*Math.sin(t*3));const gr=g.createLinearGradient(p0[0],p0[1],p1[0],p1[1]);gr.addColorStop(0,'rgba(255,215,130,.32)');gr.addColorStop(1,'rgba(168,107,255,0)');g.fillStyle=gr;g.beginPath();g.moveTo(p0[0]-w,p0[1]);g.lineTo(p1[0]-w*0.4,p1[1]);g.lineTo(p1[0]+w*0.4,p1[1]);g.lineTo(p0[0]+w,p0[1]);g.closePath();g.fill();}
    g.setLineDash([14,8]);g.lineDashOffset=-t*30;groundCircle(X,Y,56,1,GOLD,null,2.4,64);g.setLineDash([]);groundCircle(X,Y,44,1,PINK,null,1.6,64);
    for(let i=0;i<12;i++){const a=i*Math.PI/6-t*0.5,p1=proj(X+Math.cos(a)*45,1,Y+Math.sin(a)*45),p2=proj(X+Math.cos(a)*53,1,Y+Math.sin(a)*53);g.strokeStyle=i%3?VIO:GOLD;g.lineWidth=2.2*p1[2];g.beginPath();g.moveTo(p1[0],p1[1]);g.lineTo(p2[0],p2[1]);g.stroke();}
    for(const off of [0,Math.PI]){g.strokeStyle='rgba(255,210,122,.6)';g.lineWidth=1.3;g.beginPath();for(let i=0;i<=3;i++){const a=t*0.4+off+i*Math.PI*2/3,p=proj(X+Math.cos(a)*40,1,Y+Math.sin(a)*40);i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]);}g.stroke();}
    g.restore();return;}
  // davanti
  for(let s=0;s<3;s++)for(let i=0;i<8;i++){const k=(t*0.45+i/8)%1,a=s*2.094+k*4.2+t*1.1,r=32*(1-k*0.5);orb(X+Math.cos(a)*r,6+k*78,Y+Math.sin(a)*r,2.4*(1-k)+0.7,mix(k),true);}
  for(let j=0;j<3;j++){const a0=t*1.7+j*2.094;for(let i=5;i>=0;i--){const a=a0-i*0.12,al=i?0.5-i*0.07:1;g.save();g.globalAlpha=al;orb(X+Math.cos(a)*40,34+Math.sin(t*2+j)*6,Y+Math.sin(a)*40,i?2.6-i*0.3:3.4,j===1?PINK:j===2?VIO:GOLD,!i);g.restore();}}
  {const hh=74+Math.sin(t*2)*3;g.save();g.globalCompositeOperation='lighter';groundCircle(X,Y,15,hh,GOLD,'rgba(255,210,122,.18)',2.6,40);g.globalAlpha=0.6;groundCircle(X,Y,21,hh+3,PINK,null,1.2,40);g.restore();
    for(let i=0;i<6;i++){const a=t*0.9+i*Math.PI/3;orb(X+Math.cos(a)*15,hh+4,Y+Math.sin(a)*15,1.8,i%2?'#ffffff':GOLD,true);}}
  g.save();g.globalCompositeOperation='lighter';for(let i=0;i<9;i++){const a=i*0.8+t*0.3,r=22+(i*13)%42,h=10+(i*17)%70,al=Math.max(0,Math.sin(t*3+i*1.7));if(al<0.05)continue;const p=proj(X+Math.cos(a)*r,h,Y+Math.sin(a)*r),z=(3+al*4)*p[2];g.strokeStyle=`rgba(255,240,200,${al})`;g.lineWidth=1.2;g.beginPath();g.moveTo(p[0]-z,p[1]);g.lineTo(p[0]+z,p[1]);g.moveTo(p[0],p[1]-z);g.lineTo(p[0],p[1]+z);g.stroke();}g.restore();
  if(R&&R.fx&&R.fx.length<380&&Math.random()<0.15)R.fx.push({t:'p',x:X+(Math.random()-.5)*40,y:Y+(Math.random()-.5)*40,h:6,vx:0,vy:0,vh:60,c:Math.random()<0.5?GOLD:PINK,l:0.9,m:0.9,sz:2.2});}
(function(){const _sf=skinFx;skinFx=function(sk,t,X,Y,ph){if(sk&&sk.fx==='aura2'){try{auraFx(t,X,Y,ph);}catch(e){}return;}return _sf(sk,t,X,Y,ph);};})();

// ---- anteprima grande: rotazione col dito con inerzia, niente rotazione automatica ----
const CU_STARS=Array.from({length:70},(_,i)=>({x:(Math.sin(i*12.9898)*43758.5453)%1,y:(Math.sin(i*78.233)*12345.678)%1,r:0.5+(i%4)*0.4,p:i*1.3}));
towerPreview=function(t){const cvp=$('towerCv');if(!cvp)return;const d=Math.min(2,devicePixelRatio||1),W=Math.max(50,cvp.clientWidth),H=Math.max(50,cvp.clientHeight);
  if(cvp.width!==Math.round(W*d)||cvp.height!==Math.round(H*d)){cvp.width=Math.round(W*d);cvp.height=Math.round(H*d);}
  const now=performance.now(),dt=Math.min(0.05,(now-(TWV.last||now))/1000);TWV.last=now;if(!TWV.drag){TWV.a+=TWV.v*dt;TWV.v*=Math.pow(0.04,dt);if(Math.abs(TWV.v)<0.02)TWV.v=0;}
  g=cvp.getContext('2d');g.setTransform(1,0,0,1,0,0);const w=cvp.width,h=cvp.height;g.clearRect(0,0,w,h);
  {const gr=g.createRadialGradient(w/2,h*0.62,0,w/2,h*0.62,Math.max(w,h)*0.7);gr.addColorStop(0,'#33207a');gr.addColorStop(0.55,'#140c36');gr.addColorStop(1,'#07040f');g.fillStyle=gr;g.fillRect(0,0,w,h);
   for(const s of CU_STARS){g.globalAlpha=0.35+0.35*Math.sin(t*1.5+s.p);g.fillStyle='#fff';g.fillRect(Math.abs(s.x)*w,Math.abs(s.y)*h*0.8,s.r*d,s.r*d);}g.globalAlpha=1;}
  const old={...CAM},oR=R,osx=shX,osy=shY;R=null;shX=shY=0;const sc=Math.min(w/420,h/300)*TWV.z;CAM.SX=w/2;CAM.SY=h*0.64;CAM.F=585*2.5*sc;
  try{groundCircle(CX,CY,58,0,'#5ff1ff66','rgba(95,241,255,.06)',2,64);g.save();g.setLineDash([6,8]);g.lineDashOffset=-t*12;groundCircle(CX,CY,72,0,'#ff7be555',null,1.5,64);g.restore();
    const md=TW_TRYM||S.model||'stealth';drawTower(TWV.a,'#5ff1ff',false,0,t,{shots:3,aim:TWV.a,hpLv:15,skin:TW_TRY||S.skin,model:md});
    if(TWV.tab==='shot'){TWV.shT-=dt;if(TWV.shT<=0){TWV.shT=0.16;const a=TWV.a+(Math.random()-.5)*0.04;TWV.sh.push({x:CX+Math.cos(a)*22,y:CY+Math.sin(a)*22,h:16,vx:Math.cos(a)*260,vy:Math.sin(a)*260,l:0.85});}}
    for(const p of TWV.sh){p.x+=p.vx*dt;p.y+=p.vy*dt;p.l-=dt;const c=shotCfg();shotPaint(p,c.s,c.c);}TWV.sh=TWV.sh.filter(p=>p.l>0);}catch(e){}
  Object.assign(CAM,old);R=oR;shX=osx;shY=osy;};
function cuTryBar(){const b=$('cuTry');if(!b)return;let html='';
  if(TW_TRYM){const m=MODELS.find(x=>x.id===TW_TRYM);html=`<b>👁 PROVA · ${m.n}</b><small>🔒 ${m.rt}</small><button onclick="TW_TRYM=null;renderTower()">✕ Torna alla tua</button>`;}
  else if(TW_TRY){const k=SKINS.find(x=>x.id===TW_TRY);html=`<b>👁 PROVA · ${k.n}</b><small>✦ ${k.cost}</small><button onclick="skinTap('${k.id}')">Sblocca</button><button onclick="TW_TRY=null;renderTower()">✕</button>`;}
  b.innerHTML=html;b.style.display=html?'':'none';}
(function(){const _pm=pickModel;pickModel=function(id){const m=MODELS.find(x=>x.id===id);if(m&&m.req&&!m.req()){sfx('click');TW_TRYM=TW_TRYM===id?null:id;renderTower();if(TW_TRYM)toast('👁 Stai provando '+m.n+' · ruotala col dito');return;}TW_TRYM=null;_pm(id);};
  const _sk=skinTap;skinTap=function(id){TW_TRYM=null;const k=SKINS.find(x=>x.id===id);if(k&&!k.req()&&TW_TRY!==id){sfx('click');TW_TRY=id;renderTower();toast('👁 Prova di '+k.n+' · tocca di nuovo per sbloccarla');return;}_sk(id);};
  const _go=go;go=function(id){if(id!=='sTower'){TW_TRYM=null;}else{TWV.v=0;}return _go(id);};})();
function renderShots(){const el=$('twShot'),ec=$('twShotC');if(!el)return;const c=shotCfg();
  el.innerHTML=SHOTS.map(s=>`<button class="shotB ${c.s===s.id?'on':''}" onclick="shotCfg().s='${s.id}';save();sfx('click');renderShots()"><span>${s.e}</span>${s.n}</button>`).join('');
  ec.innerHTML=SHOTC.map(o=>{const bg=o.id==='rainbow'?'conic-gradient(#ff3d6e,#ffd54a,#7dff6a,#45e9ff,#8f6bff,#ff3d6e)':o.id==='auto'?shotCol('auto',{},0):o.id;return `<button class="shotC ${c.c===o.id?'on':''}" title="${o.n}" onclick="shotCfg().c='${o.id}';save();sfx('click');renderShots()"><i style="background:${bg}">${o.id==='auto'?'🎨':''}</i><small>${o.n}</small></button>`;}).join('');}
function cuTab(k){TWV.tab=k;TWV.sh=[];document.querySelectorAll('.cuTabs button').forEach(b=>b.classList.toggle('on',b.dataset.k===k));document.querySelectorAll('.cuPane').forEach(p=>p.classList.toggle('on',p.dataset.k===k));const pn=document.querySelector('.cuPanel');if(pn)pn.scrollTop=0;try{sfx('click');}catch(e){}}
(function cuBuild(){const sT=$('sTower');if(!sT||sT.classList.contains('cuOn'))return;const cards=[...sT.querySelectorAll(':scope > .card')];const by=sel=>cards.find(c=>c.matches(sel)||c.querySelector(sel));
  const heroC=by('#towerCv');if(!heroC)return;sT.classList.add('cuOn');
  const hero=document.createElement('div');hero.className='cuHero';const cvp=$('towerCv');cvp.removeAttribute('style');hero.appendChild(cvp);
  hero.insertAdjacentHTML('beforeend','<div class="cuHint">☝️ trascina per ruotare</div><div id="cuTry" style="display:none"></div><div class="cuZoom"><button onclick="TWV.z=Math.min(1.6,TWV.z*1.15)">＋</button><button onclick="TWV.z=Math.max(0.7,TWV.z/1.15)">－</button></div>');
  heroC.replaceWith(hero);
  const shotCard=document.createElement('div');shotCard.className='card';shotCard.innerHTML='<div class="skHead"><span class="ru">💥 Stile dei colpi</span></div><div class="shotGrid" id="twShot"></div><div class="skHead" style="margin-top:12px"><span class="ru">🎨 Colore dei colpi</span></div><div class="shotCols" id="twShotC"></div>';
  const P=[['model','🚀 Modello',['.modelCard']],['skin','🎨 Colori',['#twSkins']],['prem','💎 Speciali',['.skinShop']],['shot','💥 Colpi',[shotCard]],['visor','🕶️ Vetri',['#twVisor']],['acc','🏆 Accessori',['.accCard']],['bg','🌌 Sfondo',['#twBg']],['mod','🔧 Moduli',['#twSlots','#twMods']]];
  const tabs=document.createElement('div');tabs.className='cuTabs';const panel=document.createElement('div');panel.className='cuPanel';
  for(const [k,n,sels] of P){const pane=document.createElement('div');pane.className='cuPane';pane.dataset.k=k;for(const s of sels){const c=typeof s==='string'?by(s):s;if(c)pane.appendChild(c);}panel.appendChild(pane);tabs.insertAdjacentHTML('beforeend',`<button data-k="${k}" onclick="cuTab('${k}')">${n}</button>`);}
  hero.after(tabs);tabs.after(panel);
  const pos=e=>e.touches?e.touches[0].clientX:e.clientX;
  const down=e=>{TWV.drag=true;TWV.v=0;TWV.lx=pos(e);TWV.lt=performance.now();hero.classList.add('used');};
  const move=e=>{if(!TWV.drag)return;const x=pos(e),n=performance.now(),dx=x-TWV.lx;TWV.a-=dx*0.012;TWV.v=-dx*0.012/Math.max(0.008,(n-TWV.lt)/1000);TWV.lx=x;TWV.lt=n;if(e.cancelable)e.preventDefault();};
  const up=()=>{if(performance.now()-TWV.lt>90)TWV.v=0;TWV.drag=false;};
  cvp.addEventListener('touchstart',down,{passive:true});cvp.addEventListener('touchmove',move,{passive:false});cvp.addEventListener('touchend',up);
  cvp.addEventListener('mousedown',down);addEventListener('mousemove',move);addEventListener('mouseup',up);
  cvp.addEventListener('dblclick',()=>{TWV.a=1.1;TWV.v=0;TWV.z=1;});
  cuTab('model');})();
(function(){const _rt=renderTower;renderTower=function(){_rt();try{renderShots();cuTryBar();document.querySelectorAll('#twModels .skin').forEach((el,i)=>{const m=MODELS[i];el.classList.toggle('try',!!m&&TW_TRYM===m.id);if(m&&m.req&&!m.req()&&!el.querySelector('.tryTag'))el.insertAdjacentHTML('beforeend','<span class="tryTag">👁 PROVA</span>');});}catch(e){}};})();

// ======================= ABILITÀ SPECIALI DEI MODELLI =======================
// Ogni modello ha un potere unico (Fenice: passivo). Pulsante rotondo in battaglia con ricarica;
// con 🤖 Auto l'abilità parte da sola quando serve. Spente in PvP (navicella standard per tutti).
const ABIL={
 stealth:{n:'Mantello fantasma',e:'👻',cd:20,c:'#b07bff',d:'Invisibile per 3 s: i nemici perdono il bersaglio. Il primo colpo dopo è un critico ×3.'},
 cruiser:{n:'Bordata',e:'💥',cd:15,c:'#ffb44a',d:'12 colpi a ventaglio dai due fianchi, ognuno con il 60% del danno.'},
 saucer:{n:'Raggio traente',e:'🛸',cd:22,c:'#5ff1ff',d:'Attira al centro i nemici vicini per 2 s, poi un\'onda d\'urto li colpisce tutti (250%).'},
 delta:{n:'Scatto supersonico',e:'⚡',cd:12,c:'#ff5a3a',d:'Scatto in avanti con scia di plasma che brucia; per 4 s spari il 50% più veloce.'},
 battle:{n:'Fortezza',e:'🛡️',cd:25,c:'#7dff6a',d:'Scudo pari al 40% della vita; per 4 s i proiettili nemici vengono rimandati indietro.'},
 phoenix:{n:'Rinascita',e:'🔥',passive:1,c:'#ffd54a',d:'Passiva: una volta per partita rinasci con il 50% della vita in un anello di fuoco (300%).'},
 leviathan:{n:'Ruggito abissale',e:'🌊',cd:30,c:'#45e9ff',d:'Stordisce tutti i nemici per 2,5 s; per 6 s subiscono il 30% di danno in più.'},
 sovereign:{n:'Prisma cristallino',e:'💎',cd:24,c:'#ff7be5',d:'3 cristalli orbitano per 6 s: ogni colpo che li attraversa si divide in 3.'},
};
function abOff(){return !R||R.pvp||R.net||MPX||R.tut||R.cnet==='guest';}
function abS(){if(!R)return null;if(!R.ab){const k=S.model||'stealth';R.ab={k,def:ABIL[k]||ABIL.stealth,cd:5,a:0,t:0,trail:[],crys:null};}return R.ab;}
function abDir(){return R.hd!=null?R.hd:(R.aim||0);}
function abUse(auto){const A=abS();if(!A||abOff()||A.def.passive)return false;if(A.cd>0||A.a>0){if(!auto)toast(A.def.e+' '+A.def.n+': pronta tra '+Math.ceil(A.cd)+' s');return false;}
  const st=R.st,k=A.k;A.t=0;A.cd=A.def.cd;A.waved=0;
  if(k==='stealth'){A.a=3;}
  else if(k==='cruiser'){A.a=0.5;const h=abDir();for(const s of [-1,1])for(let i=0;i<6;i++){const a=h+s*Math.PI/2+(i-2.5)*0.22;R.proj.push({k:'b',x:R.tx+Math.cos(a)*14,y:R.ty+Math.sin(a)*14,h:40,vx:Math.cos(a)*430,vy:Math.sin(a)*430,dmg:st.dmg*0.6,pierce:st.pierce,hitS:new Set(),l:1.2,tgh:true});}}
  else if(k==='saucer'){A.a=2.4;}
  else if(k==='delta'){A.a=4;A.dir=abDir();}
  else if(k==='battle'){A.a=4;A.sh=st.maxHp*0.4;A.shT=10;}
  else if(k==='leviathan'){A.a=1.4;for(const e of R.enemies){if(e.dead)continue;const dur=e.d.boss?1.2:2.5;if(!(e.abStun>0))e.abSp=e.sp;e.sp=0;e.abStun=dur;e.atkT=Math.max(e.atkT||0,dur);e.abCrack=R.t+6;}}
  else if(k==='sovereign'){A.a=6;}
  R.banner={t:({stealth:'MANTELLO!',cruiser:'BORDATA!',saucer:'RAGGIO!',delta:'SCATTO!',battle:'FORTEZZA!',leviathan:'RUGGITO!',sovereign:'PRISMA!'})[k]||A.def.n.toUpperCase(),c:A.def.c,l:1.3};try{sfx('big');}catch(e){}R.shake=Math.max(R.shake||0,5);ring(R.tx,R.ty,70,A.def.c);burst(R.tx,R.ty,A.def.c,16,30);try{buzz(30);}catch(e){}
  return true;}
function abWant(A){const st=R.st,near=r=>R.enemies.filter(e=>!e.dead&&dist(e.x,e.y,R.tx,R.ty)<r).length,boss=R.enemies.some(e=>!e.dead&&e.d.boss),hp=R.hp/st.maxHp;
  switch(A.k){case 'stealth':return hp<0.5||near(80)>=5;case 'cruiser':return near(st.range)>=5;case 'saucer':return near(180)>=6;case 'delta':return near(st.range)>=4;
    case 'battle':return hp<0.6||R.proj.filter(p=>p.k==='e'&&dist(p.x,p.y,R.tx,R.ty)<120).length>=3;case 'leviathan':return boss||near(st.range*1.2)>=8;case 'sovereign':return boss||near(st.range)>=4;}return false;}
function abTick(dt){const A=abS();if(!A)return;
  for(const e of R.enemies)if(e.abStun>0){e.abStun-=dt;if(e.abStun<=0&&e.abSp!=null){e.sp=e.abSp;e.abSp=null;}}
  if(abOff())return;const st=R.st,k=A.k;if(A.cd>0)A.cd-=dt;const was=A.a>0;if(A.a>0){A.a-=dt;A.t+=dt;}
  if(k==='stealth'){if(was&&A.a<=0)A.crit=1;for(const p of R.proj)if(p.k==='b'&&!p.abSeen){p.abSeen=1;if(A.crit&&A.a<=0){A.crit=0;p.dmg*=3;p.big=1;txt(R.tx,R.ty,'CRITICO ×3','#d9b8ff',15,70);}}}
  if(k==='saucer'&&A.a>0){if(A.t<2){for(const e of R.enemies){if(e.dead||e.d.boss)continue;const d=dist(e.x,e.y,R.tx,R.ty);if(d<180&&d>30){e.x+=(R.tx-e.x)/d*150*dt;e.y+=(R.ty-e.y)/d*150*dt;}}}
    else if(!A.waved){A.waved=1;ring(R.tx,R.ty,200,'#ffffff');ring(R.tx,R.ty,150,'#5ff1ff');burst(R.tx,R.ty,'#5ff1ff',30,20);R.shake=Math.max(R.shake,9);try{sfx('boom');}catch(e){}for(const e of R.enemies)if(!e.dead&&dist(e.x,e.y,R.tx,R.ty)<200)hit(e,st.dmg*2.5);}}
  if(k==='delta'){if(A.a>0){if(A.t<0.6){R.tx+=Math.cos(A.dir)*280*dt;R.ty+=Math.sin(A.dir)*280*dt;A.trail.push({x:R.tx,y:R.ty,l:2});}R.fireT-=dt*st.aspd*0.5;}
    for(const p of A.trail)p.l-=dt;A.trail=A.trail.filter(p=>p.l>0);if(A.trail.length)for(const e of R.enemies){if(e.dead)continue;if(A.trail.some(p=>dist(p.x,p.y,e.x,e.y)<18))hit(e,st.dmg*2.5*dt,true);}}
  if(k==='battle'){if(A.sh>0){A.shT-=dt;if(A.shT<=0)A.sh=0;}if(A.a>0)for(const p of R.proj)if(p.k==='e'&&dist(p.x,p.y,R.tx,R.ty)<55){p.k='b';p.vx*=-1.6;p.vy*=-1.6;p.dmg=st.dmg*1.5;p.hitS=new Set();p.pierce=0;p.l=1.2;p.tgh=true;p.h=40;p.abSeen=1;}}
  if(k==='sovereign'){if(A.a>0){A.crys=[0,1,2].map(i=>{const a=R.t*1.6+i*2.094;return [R.tx+Math.cos(a)*48,R.ty+Math.sin(a)*48];});const add=[];
      for(const p of R.proj){if(p.k!=='b'||p.abSplit||p.l<=0)continue;for(const [x,y] of A.crys)if(dist(p.x,p.y,x,y)<15){const a=Math.atan2(p.vy,p.vx),v=Math.hypot(p.vx,p.vy);for(const da of [-0.5,0,0.5])add.push({k:'b',x,y,h:p.h,vx:Math.cos(a+da)*v,vy:Math.sin(a+da)*v,dmg:p.dmg,pierce:p.pierce,hitS:new Set(),l:0.9,tgh:true,abSplit:1,abSeen:1});p.l=0;break;}}
      R.proj.push(...add);}else A.crys=null;}
  if(R.auto&&A.cd<=0&&A.a<=0&&!A.def.passive&&abWant(A))abUse(true);}
function abRevive(){if(!R||abOff()||R.over)return false;const A=abS();if(!A||A.k!=='phoenix'||R.abRev||R.hp>0)return false;R.abRev=1;const st=R.st;R.hp=st.maxHp*0.5;
  ring(R.tx,R.ty,200,'#ffd54a');ring(R.tx,R.ty,140,'#ff5a00');burst(R.tx,R.ty,'#ffb44a',50,40);R.banner={t:'🔥 RINASCITA 🔥',c:'#ffd54a',l:1.8};R.shake=16;R.flash=0.6;try{sfx('big');}catch(e){}A.fire=1.2;
  for(const e of R.enemies){if(e.dead)continue;const d=dist(e.x,e.y,R.tx,R.ty);if(d<200){hit(e,st.dmg*3);const a=Math.atan2(e.y-R.ty,e.x-R.tx);e.x+=Math.cos(a)*70;e.y+=Math.sin(a)*70;}}return true;}
(function abHooks(){
  const _up=update;update=function(dt){_up(dt);try{if(R&&!R.over&&!R.paused)abTick(dt);if(R&&R.ab&&R.ab.fire>0)R.ab.fire-=dt;}catch(e){}};
  const _er=endRun;endRun=function(force){if(!force&&R&&R.hp<=0&&abRevive())return;return _er(force);};
  const _dt=damageTower;damageTower=function(dmg,src){const A=R&&R.ab;if(A&&A.sh>0&&dmg>0&&!abOff()){const a=Math.min(A.sh,dmg);A.sh-=a;dmg-=a;R.tSh=(R.tSh||0)+a;}return _dt(dmg,src);};
  const _hit=hit;hit=function(e,amt,nc){if(e&&e.abCrack>R.t)amt*=1.3;return _hit(e,amt,nc);};
  const _tg=tgtFor;tgtFor=function(e){const A=R&&R.ab;if(A&&A.k==='stealth'&&A.a>0&&!abOff()){const a=(e.ph||0)*3+R.t*0.8;return {x:e.x+Math.cos(a)*90,y:e.y+Math.sin(a)*90,p:0};}return _tg(e);};
  const _dtb=drawTowerBig;drawTowerBig=function(rot,col,od,sf,t,o){const A=R&&R.ab;if(A&&A.k==='stealth'&&A.a>0&&!(o&&o.pos)&&!abOff()){g.save();g.globalAlpha*=0.22+0.08*Math.sin(t*20);_dtb(rot,col,od,sf,t,o);g.restore();return;}return _dtb(rot,col,od,sf,t,o);};
  const _dr=draw;draw=function(){_dr();try{abDraw();}catch(e){}};})();
function abDraw(){const A=R&&R.ab;if(!A||abOff())return;const t=R.t,X=R.tx,Y=R.ty,C=A.def.c;g.save();
  if(A.k==='stealth'&&A.a>0){g.setLineDash([5,7]);g.lineDashOffset=-t*30;groundCircle(X,Y,34+Math.sin(t*6)*3,4,C,null,2,40);g.setLineDash([]);}
  if(A.k==='saucer'&&A.a>0){g.globalCompositeOperation='lighter';if(A.t<2){for(let i=0;i<3;i++){const r=180*(1-((A.t*1.3+i/3)%1));g.globalAlpha=0.6*r/180;groundCircle(X,Y,r,2,C,null,2.5,48);}g.globalAlpha=0.3;const p0=proj(X,0,Y),p1=proj(X,90,Y);g.strokeStyle=C;g.lineWidth=10*p0[2];g.beginPath();g.moveTo(p0[0],p0[1]);g.lineTo(p1[0],p1[1]);g.stroke();}
    else{const r=(A.t-2)*500;g.globalAlpha=Math.max(0,1-r/220);groundCircle(X,Y,r,3,'#ffffff','rgba(95,241,255,.12)',5,64);}}
  if(A.k==='delta'&&A.trail.length>1){g.globalCompositeOperation='lighter';g.lineCap='round';for(let i=1;i<A.trail.length;i++){const a=A.trail[i-1],b=A.trail[i],p=proj(a.x,6,a.y),q=proj(b.x,6,b.y);g.globalAlpha=Math.min(1,b.l/1.2);g.strokeStyle='#ffb43a';g.lineWidth=10*q[2];g.beginPath();g.moveTo(p[0],p[1]);g.lineTo(q[0],q[1]);g.stroke();g.strokeStyle='#fff3c0';g.lineWidth=3*q[2];g.stroke();}}
  if(A.k==='delta'&&A.a>0&&A.t>=0.6){g.globalAlpha=0.5+0.3*Math.sin(t*12);groundCircle(X,Y,30,2,C,null,2,32);}
  if(A.k==='battle'&&(A.sh>0||A.a>0)){g.globalCompositeOperation='lighter';const al=A.a>0?0.7+0.3*Math.sin(t*10):0.45;const pts=[];for(let i=0;i<=6;i++){const a=i*Math.PI/3+t*0.5;pts.push(proj(X+Math.cos(a)*50,24,Y+Math.sin(a)*50));}
    g.globalAlpha=al;g.strokeStyle=C;g.lineWidth=2.5;g.beginPath();pts.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));g.stroke();g.globalAlpha=al*0.18;g.fillStyle=C;g.fill();}
  if(A.k==='leviathan'){if(A.a>0&&A.t<1.2){g.globalCompositeOperation='lighter';for(let i=0;i<3;i++){const r=(A.t+i*0.15)*300;g.globalAlpha=Math.max(0,1-r/320);groundCircle(X,Y,r,3,C,null,4,64);}}
    g.globalAlpha=1;for(const e of R.enemies)if(e.abStun>0&&!e.dead){for(let i=0;i<3;i++){const a=t*4+i*2.094;orb(e.x+Math.cos(a)*e.d.r,(e.d.h||20)+14,e.y+Math.sin(a)*e.d.r,2,'#bff4ff',true);}}}
  if(A.k==='sovereign'&&A.crys){g.globalCompositeOperation='lighter';for(const [x,y] of A.crys){const p=proj(x,30,y),s=p[2]*9;g.save();g.translate(p[0],p[1]);g.rotate(t*2);g.fillStyle=C;g.shadowColor=C;g.shadowBlur=16;g.beginPath();g.moveTo(0,-s*1.4);g.lineTo(s*0.8,0);g.lineTo(0,s*1.4);g.lineTo(-s*0.8,0);g.closePath();g.fill();g.fillStyle='#fff';g.beginPath();g.arc(0,0,s*0.25,0,7);g.fill();g.restore();}}
  if(A.k==='phoenix'&&A.fire>0){g.globalCompositeOperation='lighter';const r=(1.2-A.fire)*260;g.globalAlpha=Math.max(0,A.fire/1.2);groundCircle(X,Y,r,4,'#ffd54a','rgba(255,120,0,.15)',6,64);}
  g.restore();}
// ---- pulsante abilità ----
function abBtnTap(){const A=abS();if(!A)return;if(A.def.passive){toast(A.def.e+' '+A.def.n+': '+(R.abRev?'già usata in questa partita':'pronta, si attiva da sola'));return;}abUse(false);}
setInterval(()=>{try{let b=$('abBtn');const wrap=$('cv')&&$('cv').parentNode;if(!wrap)return;
  if(!b){b=document.createElement('button');b.id='abBtn';b.innerHTML='<i class="abRing"></i><span class="abIc"></span><b class="abCd"></b><small class="abNm"></small>';b.onclick=abBtnTap;wrap.appendChild(b);}
  const on=R&&!R.over&&!abOff()&&$('battle').classList.contains('on');if(!on){b.style.display='none';return;}const A=abS();b.style.display='';b.style.setProperty('--c',A.def.c);
  b.querySelector('.abIc').textContent=A.def.e;b.querySelector('.abNm').textContent=A.def.n;const cdb=b.querySelector('.abCd');
  if(A.def.passive){const used=!!R.abRev;b.classList.toggle('ready',!used);b.classList.toggle('used',used);b.style.setProperty('--p',used?0:100);cdb.textContent=used?'✓':'';}
  else{const p=A.a>0?100:Math.max(0,100*(1-A.cd/A.def.cd));b.style.setProperty('--p',p);const ready=A.cd<=0&&A.a<=0;b.classList.toggle('ready',ready);b.classList.toggle('act',A.a>0);cdb.textContent=ready||A.a>0?'':Math.ceil(A.cd);}}catch(e){}},100);
// ---- abilità nella scheda Modello della personalizzazione ----
(function(){const _rt=renderTower;renderTower=function(){_rt();try{document.querySelectorAll('#twModels .skin').forEach((el,i)=>{const m=MODELS[i],a=m&&ABIL[m.id];if(a&&!el.querySelector('.abTag'))el.insertAdjacentHTML('beforeend',`<span class="abTag" style="--c:${a.c}">${a.e} ${a.n}</span>`);});
  const b=$('cuTry');const md=TW_TRYM||S.model||'stealth',a=ABIL[md];let inf=$('cuAbil');if(!inf){const h=document.querySelector('.cuHero');if(h){h.insertAdjacentHTML('beforeend','<div id="cuAbil"></div>');inf=$('cuAbil');}}
  if(inf&&a){inf.style.setProperty('--c',a.c);inf.innerHTML=`<b>${a.e} ${a.n}</b><span>${a.passive?'PASSIVA':'⏱ '+a.cd+' s'}</span><small>${a.d}</small>`;inf.style.display=TWV.tab==='model'?'':'none';}}catch(e){}};
  const _ct=cuTab;cuTab=function(k){_ct(k);const inf=$('cuAbil');if(inf)inf.style.display=k==='model'?'':'none';};})();

// ======================= INTRO CINEMATOGRAFICA (stile tripla A) =======================
// Sostituisce la vecchia intro: marchio NABBINATOR'S STUDIO, la Frattura, la nave, battaglia e titolo DESTROY.
function aaaAssets(){const out={};const mk=(Wd,Ht,f)=>{const c=document.createElement('canvas');c.width=Wd;c.height=Ht;const og=g,oc={...CAM},oR=R,osx=shX,osy=shY;R=null;shX=shY=0;g=c.getContext('2d');try{f();}catch(e){}g=og;Object.assign(CAM,oc);R=oR;shX=osx;shY=osy;return c;};
  const md=S.model||'stealth';
  out.ship=mk(700,560,()=>{CAM.SX=350;CAM.SY=400;CAM.F=585*7;drawTower(1.57,'#5ff1ff',false,0,2.1,{noPad:1,shots:1,aim:-1.57,hpLv:0,mods:[],model:md,skin:S.skin,thr:1});});
  out.ship2=mk(700,560,()=>{CAM.SX=350;CAM.SY=400;CAM.F=585*7;drawTower(0,'#5ff1ff',false,0,2.1,{noPad:1,shots:1,aim:0,hpLv:0,mods:[],model:md,skin:S.skin,thr:1});});
  out.rival=mk(700,560,()=>{CAM.SX=350;CAM.SY=400;CAM.F=585*7;drawTower(1.57,'#ffb44a',false,0,2.1,{noPad:1,shots:1,aim:-1.57,hpLv:0,mods:[],model:md==='delta'?'cruiser':'delta',skin:'inferno',thr:1});});
  for(const k of ['basic','fast','tank'])out['e_'+k]=mk(260,260,()=>{CAM.SX=130;CAM.SY=150;CAM.F=585*4.5;drawShip(k,CX,CY,Math.PI/2,1.3,4,ENEMY[k].col,Math.min(1.5,ENEMY[k].r*1.6/(SDR[k]||11)));});
  return out;}
function aaaIntro(){if($('aaa'))return;const I=aaaAssets();try{AU.mode='pause';}catch(e){}
  const box=document.createElement('div');box.id='aaa';box.innerHTML='<canvas></canvas><button id="aaaSkip">SALTA ⏭</button><div id="aaaSnd">🔊 Tocca per l\'audio</div>';document.body.appendChild(box);
  let done=false;const seen=!!S.cineSeen;
  function finish(){if(done)return;done=true;run=false;box.classList.add('out');setTimeout(()=>box.remove(),650);S.cineSeen=1;save();try{clearInterval(ISint);IS=null;}catch(e){}try{AU.mode='menu';if(AU.c)AU.next=AU.c.currentTime+0.1;AU.step=0;}catch(e){}}

const cv=box.querySelector('canvas'),g=cv.getContext('2d');let W,H,D;
function fit(){D=Math.min(2,devicePixelRatio||1);W=innerWidth;H=innerHeight;cv.width=W*D;cv.height=H*D;g.setTransform(D,0,0,D,0,0);}addEventListener('resize',fit);fit();
const END=43.5;let T0=null,AC=null,MG=null,run=false;
const cl=(x,a,b)=>Math.max(a,Math.min(b,x)),sm=x=>{x=cl(x,0,1);return x*x*(3-2*x);},ease=x=>1-Math.pow(1-cl(x,0,1),3),R=(i)=>{const s=Math.sin(i*127.1+311.7)*43758.5453;return s-Math.floor(s);};
// ---------- SCENA ----------
const STARS=Array.from({length:260},(_,i)=>({x:R(i)*2-1,y:R(i+500)*2-1,z:R(i+900)*1+0.05,c:R(i+77)}));
const SUBS=[[4.2,6.4,'2187'],[6.6,8.9,'Il cielo si incrinò.'],[10.2,13.8,'Dal Vuoto arrivarono loro.'],[15.2,16.9,'Un\'ultima nave.'],[17.4,19.6,'Un solo pilota.'],[20.6,22.6,'Sfida i tuoi amici.'],[22.9,25.2,'Chi è il più forte?']];
let FX=[];
function stars(t,speed,tint){const cx=W/2,cy=H/2,F=Math.max(W,H)*0.6;for(const s of STARS){s.z-=speed*0.016;if(s.z<0.03){s.z=1;s.x=R(s.c*999+t)*2-1;s.y=R(s.c*777+t)*2-1;}
  const x=cx+s.x/s.z*F*0.5,y=cy+s.y/s.z*F*0.5,r=(1-s.z)*2.2;if(x<-10||x>W+10||y<-10||y>H+10)continue;const px=cx+s.x/(s.z+speed*0.03)*F*0.5,py=cy+s.y/(s.z+speed*0.03)*F*0.5;
  g.strokeStyle=s.c<0.3?(tint||'#9fd8ff'):'#fff';g.globalAlpha=Math.min(1,(1-s.z)*1.4);g.lineWidth=Math.max(0.6,r);g.beginPath();g.moveTo(px,py);g.lineTo(x,y);g.stroke();}g.globalAlpha=1;}
function nebula(t,a,c1,c2){g.save();g.globalAlpha=a*0.38;g.globalCompositeOperation='lighter';for(let i=0;i<5;i++){const x=W*(0.2+0.6*R(i+3))+Math.sin(t*0.1+i)*30,y=H*(0.2+0.6*R(i+9))+Math.cos(t*0.08+i)*30,r=Math.max(W,H)*(0.35+0.2*R(i));const gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,i%2?c1:c2);gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(0,0,W,H);}g.restore();}
function bars(k){const h=H*0.1*k;g.fillStyle='#000';g.fillRect(0,0,W,h);g.fillRect(0,H-h,W,h);}
function sub(t){for(const [a,b,s] of SUBS){if(t<a||t>b)continue;const k=Math.min(1,(t-a)*3,(b-t)*3),n=Math.min(s.length,Math.floor((t-a)*28));g.save();g.globalAlpha=k;g.textAlign='center';
  const big=s==='2187';g.font=(big?'34px':'19px')+" 'Russo One',sans-serif";g.letterSpacing=big?'12px':'2px';g.fillStyle=big?'#ffd54a':'#e9e3ff';g.shadowColor=big?'#ffb020':'#8f6bff';g.shadowBlur=14;g.fillText(big?s:s.slice(0,n),W/2,H*0.86);g.restore();}}
function glow(x,y,r,c,a){const gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,c);gr.addColorStop(1,'rgba(0,0,0,0)');g.globalAlpha=a==null?1:a;g.fillStyle=gr;g.beginPath();g.arc(x,y,r,0,7);g.fill();g.globalAlpha=1;}
function flare(x,y,s,c){g.save();g.globalCompositeOperation='lighter';glow(x,y,60*s,c,0.8);g.globalAlpha=0.6;const gr=g.createLinearGradient(x-W,y,x+W,y);gr.addColorStop(0,'rgba(0,0,0,0)');gr.addColorStop(0.5,c);gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(x-W,y-1.5*s,W*2,3*s);
  for(let i=1;i<4;i++){glow(W/2+(W/2-x)*i*0.5,H/2+(H/2-y)*i*0.5,14*s*i*0.6,c,0.15);}g.restore();}
function boom(x,y,c,n,sp){for(let i=0;i<n;i++){const a=R(i+x)*7+Math.random(),v=(40+Math.random()*sp);FX.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,l:0.6+Math.random()*0.6,m:1.2,c});}FX.push({ring:1,x,y,l:0.5,m:0.5,c,rs:n>40?1:0.45});}
function fx(dt){g.save();g.globalCompositeOperation='lighter';for(const f of FX){f.l-=dt;if(f.ring){const k=1-f.l/f.m;g.strokeStyle=f.c;g.globalAlpha=f.l/f.m;g.lineWidth=4*(1-k)+1;g.beginPath();g.arc(f.x,f.y,10+k*90*(f.rs||1),0,7);g.stroke();continue;}
  f.x+=f.vx*dt;f.y+=f.vy*dt;f.vx*=0.97;f.vy*=0.97;g.globalAlpha=Math.max(0,f.l/f.m);g.fillStyle=f.c;g.fillRect(f.x-1.5,f.y-1.5,3,3);}g.restore();FX=FX.filter(f=>f.l>0);}
function img(k,x,y,w,a,rot){const im=I[k];if(!im)return;const h=w*im.height/im.width;g.save();g.globalAlpha=a==null?1:a;g.translate(x,y);if(rot)g.rotate(rot);g.drawImage(im,-w/2,-h/2,w,h);g.restore();}
let shake=0,flash=0,lastT=0,firedBooms={};
function once(id,f){if(!firedBooms[id]){firedBooms[id]=1;f();}}
function frame(now){if(!run||done)return;requestAnimationFrame(frame);let t=(now-T0)/1000;const dt=Math.min(0.05,t-lastT);lastT=t;if(t>END+30){t=END+30;}
  g.setTransform(D,0,0,D,0,0);g.fillStyle='#000';g.fillRect(0,0,W,H);
  const sx=(Math.random()-.5)*shake,sy=(Math.random()-.5)*shake;shake*=0.9;g.save();g.translate(sx,sy);const S=Math.min(W,H)/400;
  // ----- S0 marchio studio -----
  if(t<3.6){const k=t;stars(t,0.05);for(let i=0;i<80;i++){const a=i*0.0785*1+R(i)*0.3,r0=Math.max(W,H)*(0.6+R(i+3)*0.4),p=ease(k/1.6),r=r0*(1-p)+40*S;glow(W/2+Math.cos(a)*r,H/2+Math.sin(a)*r,3*S,'#7ff6ff',0.8*(1-Math.max(0,k-2.4)));}
    const a=sm((k-1.3)/0.6)*(1-sm((k-2.9)/0.6));g.save();g.globalAlpha=a;g.translate(W/2,H/2-20*S);g.strokeStyle='#7ff6ff';g.lineWidth=3*S;g.shadowColor='#5ff1ff';g.shadowBlur=20;g.beginPath();for(let i=0;i<=6;i++){const an=i*Math.PI/3+Math.PI/6;g.lineTo(Math.cos(an)*34*S,Math.sin(an)*34*S);}g.stroke();
    glow(0,0,22*S,'#ffffff',1);g.textAlign='center';g.fillStyle='#e9fbff';g.font=`${Math.min(15*S,W/19)}px 'Russo One',sans-serif`;g.letterSpacing=`${Math.min(5*S,W/80)}px`;g.fillText('NABBINATOR\'S STUDIO',0,70*S);g.font=`${9*S}px system-ui`;g.letterSpacing=`${4*S}px`;g.fillStyle='#9a90c8';g.fillText('PRESENTA',0,90*S);g.restore();
    if(k>1.3&&k<1.5)flash=Math.max(flash,0.3);}
  // ----- S1 spazio e pianeta -----
  else if(t<9){const k=t-3.6;nebula(t,0.5*sm(k/2),'rgba(80,40,200,.45)','rgba(20,120,200,.35)');stars(t,0.18+k*0.02);
    const py=H*1.15-ease(k/5)*H*0.1,pr=W*0.95;const gr=g.createRadialGradient(W/2,py,pr*0.6,W/2,py,pr*1.05);gr.addColorStop(0,'#03060f');gr.addColorStop(0.92,'#0a2a4a');gr.addColorStop(0.97,'#5fd8ff');gr.addColorStop(1,'rgba(95,216,255,0)');g.fillStyle=gr;g.beginPath();g.arc(W/2,py,pr*1.05,0,7);g.fill();
    for(let i=0;i<30;i++){const a=Math.PI*1.2+R(i)*Math.PI*0.6,rr=pr*(0.7+R(i+5)*0.25);glow(W/2+Math.cos(a)*rr,py+Math.sin(a)*rr,2*S,'#ffd27a',0.6+0.4*Math.sin(t*3+i));}
    if(k>3){const c=sm((k-3)/2);g.save();g.globalCompositeOperation='lighter';g.strokeStyle=`rgba(255,80,160,${c})`;g.lineWidth=2*S;g.shadowColor='#ff3d9a';g.shadowBlur=18;g.beginPath();let x=W*0.5,y=0;g.moveTo(x,y);for(let i=1;i<9;i++){x=W*0.5+(R(i+40)-.5)*W*0.25;y=H*0.5*c*i/8;g.lineTo(x,y);}g.stroke();g.restore();}}
  // ----- S2 la Frattura e lo sciame -----
  else if(t<14.5){const k=t-9;once('b9',()=>{shake=18;flash=0.8;});if(k>3&&k<3.1)once('b12',()=>{shake=16;flash=0.5;});
    nebula(t,0.6,'rgba(160,20,90,.4)','rgba(90,20,200,.4)');stars(t,0.25,'#ff9ad0');
    const op=ease(k/1.2)*(1+0.05*Math.sin(t*6)),cx=W/2,cy=H*0.36,rw=W*0.22*op,rh=H*0.3*op;g.save();g.globalCompositeOperation='lighter';
    g.beginPath();for(let i=0;i<=24;i++){const a=i/24*Math.PI*2,j=1+(R(i+Math.floor(t*8))-.5)*0.25;g.lineTo(cx+Math.cos(a)*rw*j*(0.4+0.6*Math.abs(Math.sin(a))),cy+Math.sin(a)*rh*j);}g.closePath();
    const gr=g.createRadialGradient(cx,cy,0,cx,cy,rh);gr.addColorStop(0,'#ffffff');gr.addColorStop(0.15,'#ff5ab4');gr.addColorStop(0.5,'#6a1a9a');gr.addColorStop(1,'rgba(40,0,60,0)');g.fillStyle=gr;g.fill();g.restore();
    if(k>1.2){const e=sm((k-1.2)/0.8);g.save();g.globalAlpha=e;g.translate(cx,cy);const er=rw*0.55;g.fillStyle='#120018';g.beginPath();g.ellipse(0,0,er,er*0.55,0,0,7);g.fill();const ig=g.createRadialGradient(0,0,0,0,0,er*0.5);ig.addColorStop(0,'#fff3c0');ig.addColorStop(0.3,'#ff3d6e');ig.addColorStop(1,'rgba(120,0,40,0)');g.fillStyle=ig;g.beginPath();g.arc(Math.sin(t*1.3)*er*0.15,0,er*0.5,0,7);g.fill();g.fillStyle='#000';g.beginPath();g.ellipse(Math.sin(t*1.3)*er*0.15,0,er*0.07,er*0.4,0,0,7);g.fill();g.restore();}
    if(k>1.8){const n=60;for(let i=0;i<n;i++){const st=1.8+R(i)*3.4;if(k<st)continue;const q=(k-st)/2.2;if(q>1)continue;const a=(R(i+20)-.5)*2.4,sc=0.15+q*q*2.2,x=cx+Math.sin(a)*q*W*0.8,y=cy+Math.cos(a)*0+q*q*H*0.7*(0.6+R(i+33)*0.6);
      img(['e_basic','e_fast','e_tank'][i%3],x,y,48*S*sc,Math.min(1,q*4)*(1-Math.max(0,q-0.85)*6.6));}}
    flare(cx,cy,S*(1+0.3*Math.sin(t*9)),'#ff5ab4');}
  // ----- S3 la nave dell'eroe -----
  else if(t<20){const k=t-14.5;once('b145',()=>{flash=1;shake=14;});if(k>2.5)once('b17',()=>{flash=0.8;shake=12;});
    nebula(t,0.45,'rgba(30,80,200,.4)','rgba(95,241,255,.25)');stars(t,k<2.5?1.4:0.6);
    if(k<2.5){const p=ease(k/2.3),x=-W*0.3+p*W*1.0,y=H*0.48+Math.sin(k*2)*10;for(let i=0;i<14;i++){g.strokeStyle='rgba(127,246,255,.35)';g.lineWidth=1.5;const yy=H*(0.3+R(i)*0.4),xx=(W*R(i+9)-k*W*2.2*(1+R(i)))%W;g.beginPath();g.moveTo(xx+W,yy);g.lineTo(xx+W+80*S,yy);g.stroke();}
      img('ship2',x,y,W*0.9,1);flare(x+W*0.27,y,S*0.7,'#7ff6ff');}
    else{const q=k-2.5,p=ease(q/3),sc=0.25+p*1.35,y=H*0.62-p*H*0.12;g.save();g.globalCompositeOperation='lighter';glow(W/2,y+W*0.28*sc,W*0.5*sc,'rgba(95,241,255,.5)',0.8);g.restore();img('ship',W/2,y,W*0.9*sc,1);flare(W/2,y-W*0.17*sc,S*(0.6+p),'#ffffff');}}
  // ----- S4 montaggio di battaglia -----
  else if(t<25.6){const k=t-20,cut=Math.floor(k/1.1),ck=k-cut*1.1,slow=k>3&&k<4.4?0.35:1;nebula(t,0.5,cut%2?'rgba(200,40,80,.4)':'rgba(60,40,220,.4)','rgba(20,140,220,.3)');stars(t,0.5*slow);
    if(ck<0.08)flash=Math.max(flash,0.35);const duel=cut%2===1,sx2=W*(duel?0.5:0.7),sy2=H*0.68;img('ship',sx2,sy2,W*0.45,1,duel?0:-0.25);
    if(duel){const rx=W*0.5+Math.sin(t*2.2)*W*0.22,ry=H*0.24;img('rival',rx,ry,W*0.42,1,Math.PI);g.save();g.textAlign='center';g.font=`${12*S}px 'Russo One',sans-serif`;g.fillStyle='#ffb44a';g.fillText('AMICO',rx,ry-60*S);g.fillStyle='#7ff6ff';g.fillText('TU',sx2,sy2+70*S);g.restore();
      const fp=(k*slow*3)%1;g.save();g.globalCompositeOperation='lighter';g.lineWidth=4*S;if(fp<0.18){g.strokeStyle='#7ff6ff';g.shadowColor='#5ff1ff';g.shadowBlur=14;g.beginPath();g.moveTo(sx2,sy2-30*S);g.lineTo(rx,ry+20*S);g.stroke();}else if(fp>0.5&&fp<0.68){g.strokeStyle='#ffb44a';g.shadowColor='#ff8a1f';g.shadowBlur=14;g.beginPath();g.moveTo(rx,ry+30*S);g.lineTo(sx2,sy2-20*S);g.stroke();}g.restore();
      if(fp<0.03)boom(rx,ry,'#ffb44a',16,160);if(fp>0.5&&fp<0.53)boom(sx2,sy2-10*S,'#7ff6ff',16,160);}
    for(let i=0;i<(duel?0:6);i++){const ex=W*(0.15+0.7*R(i+cut*13)),ey=H*(0.12+0.35*R(i+cut*7))+Math.sin(t*2+i)*10;if(R(i+cut*3)<0.75)img(['e_basic','e_fast','e_tank'][(i+cut)%3],ex,ey,60*S,1,Math.PI);
      const fire=((k*slow*2.4+i*0.37)%1);if(fire<0.12){g.save();g.globalCompositeOperation='lighter';g.strokeStyle='#7ff6ff';g.lineWidth=4*S;g.shadowColor='#5ff1ff';g.shadowBlur=14;g.beginPath();g.moveTo(sx2,sy2-30*S);g.lineTo(ex,ey);g.stroke();g.strokeStyle='#fff';g.lineWidth=1.5*S;g.stroke();g.restore();if(Math.random()<0.25){boom(ex,ey,i%2?'#ffb44a':'#ff5ab4',26,200);shake=Math.max(shake,8);}}}
    fx(dt*slow);if(k>3&&k<4.4){g.fillStyle='rgba(120,200,255,.06)';g.fillRect(0,0,W,H);}}
  // ----- S5 titolo -----
  else{const k=t-25.6;nebula(t,0.35*sm((k-2)/2),'rgba(90,40,220,.4)','rgba(255,60,150,.25)');stars(t,0.08);
    const L='DESTROY',ls=[0.3,0.65,1.0,1.35,1.7,2.05,2.4],fs=Math.min(W*0.16,92),gap=fs*0.78,x0=W/2-gap*3,y=H*0.42;
    const mv=sm((k-5.2)/0.8)*(1-sm((k-14.2)/0.8)),tsc=1-0.45*mv;g.save();g.translate(W/2,y-(y-H*0.13)*mv);g.scale(tsc,tsc);g.translate(-W/2,-y);
    for(let i=0;i<7;i++){const q=k-ls[i];if(q<0)continue;once('L'+i,()=>{shake=i===6?24:10;flash=i===6?1:0.35;boom(x0+i*gap,y-fs*0.3,i===6?'#ffd54a':'#7ff6ff',i===6?60:18,i===6?380:160);});
      const sc=1+Math.max(0,1-q/0.18)*2.2,al=Math.min(1,q/0.12);g.save();g.translate(x0+i*gap,y);g.scale(sc,sc);g.globalAlpha=al;g.textAlign='center';g.font=`${fs}px 'Russo One',sans-serif`;
      for(let d=8;d>0;d--){g.fillStyle=`rgb(${20+d*4},${10+d*3},${60+d*8})`;g.fillText(L[i],d*0.4,d*0.9);}
      const gr=g.createLinearGradient(0,-fs*0.8,0,fs*0.1);gr.addColorStop(0,'#ffffff');gr.addColorStop(0.45,'#7ff6ff');gr.addColorStop(0.55,'#2a6bff');gr.addColorStop(1,'#ff5ab4');g.fillStyle=gr;g.shadowColor='#45e9ff';g.shadowBlur=18+10*Math.sin(t*4);g.fillText(L[i],0,0);
      if(k>3){const sw=((t*0.7)%2.2)-0.6;const sg=g.createLinearGradient(-fs+sw*fs*3,-fs,sw*fs*3,0);sg.addColorStop(0,'rgba(255,255,255,0)');sg.addColorStop(0.5,'rgba(255,255,255,.85)');sg.addColorStop(1,'rgba(255,255,255,0)');g.shadowBlur=0;g.fillStyle=sg;g.fillText(L[i],0,0);}
      g.restore();}
    if(k>2.4){const q=ease((k-2.4)/0.6);g.save();g.globalCompositeOperation='lighter';g.strokeStyle=`rgba(255,213,74,${1-q})`;g.lineWidth=6;g.beginPath();g.ellipse(W/2,y-fs*0.3,q*W*0.9,q*W*0.25,0,0,7);g.stroke();g.restore();}
    if(k>2.9){const q=ease((k-2.9)/0.5),bw=Math.min(W*0.8,360);g.save();g.translate(W/2,y+fs*0.62);g.scale(q,1);g.fillStyle='#ff3d6e';g.beginPath();g.moveTo(-bw/2,-18);g.lineTo(bw/2,-18);g.lineTo(bw/2-14,18);g.lineTo(-bw/2+14,18);g.closePath();g.fill();g.fillStyle='#a0103a';g.fillRect(-bw/2+14,18,bw-28,5);
      g.fillStyle='#fff';g.font=`${Math.min(22,bw/12)}px 'Russo One',sans-serif`;g.textAlign='center';g.textBaseline='middle';g.letterSpacing='5px';g.fillText('BATTILI TUTTI!',0,1);g.restore();}
    g.restore();
    // ---- VS: tu contro un amico ----
    if(k>5.5&&k<10.6){const a=ease((k-5.5)/0.5)*(1-sm((k-10.1)/0.5)),cy=H*0.5,sl=(1-ease((k-5.5)/0.6))*W*0.6;g.save();g.globalAlpha=a;
      const lg=g.createLinearGradient(0,0,W*0.55,0);lg.addColorStop(0,'rgba(69,233,255,.28)');lg.addColorStop(1,'rgba(69,233,255,0)');g.fillStyle=lg;g.beginPath();g.moveTo(0,cy-H*0.2);g.lineTo(W*0.58,cy-H*0.2);g.lineTo(W*0.42,cy+H*0.2);g.lineTo(0,cy+H*0.2);g.fill();
      const rg=g.createLinearGradient(W,0,W*0.45,0);rg.addColorStop(0,'rgba(255,140,40,.3)');rg.addColorStop(1,'rgba(255,140,40,0)');g.fillStyle=rg;g.beginPath();g.moveTo(W,cy-H*0.2);g.lineTo(W*0.58,cy-H*0.2);g.lineTo(W*0.42,cy+H*0.2);g.lineTo(W,cy+H*0.2);g.fill();
      img('ship',W*0.22-sl,cy+Math.sin(t*2)*6,W*0.4,1,0.45);img('rival',W*0.78+sl,cy+Math.cos(t*2)*6,W*0.4,1,Math.PI-0.45);
      g.textAlign='center';g.font=`${Math.min(16,W/22)}px 'Russo One',sans-serif`;g.letterSpacing='3px';g.fillStyle='#7ff6ff';g.fillText('TU',W*0.25-sl,cy+H*0.15);g.fillStyle='#ffb44a';g.fillText('AMICO',W*0.75+sl,cy+H*0.15);
      const cu=Math.round(Math.min(1,Math.max(0,(k-6.4)/1.2))*1240);g.font=`${Math.min(13,W/28)}px 'Russo One',sans-serif`;g.letterSpacing='1px';g.fillStyle='#ffd54a';g.fillText('🏆 '+cu,W*0.25-sl,cy+H*0.15+20);g.fillText('🏆 '+Math.round(cu*0.96),W*0.75+sl,cy+H*0.15+20);
      if(k>6.2){const q=k-6.2;once('vs',()=>{shake=20;flash=0.7;boom(W/2,cy,'#ffd54a',50,320);});const sc=1+Math.max(0,1-q/0.2)*2.5;g.save();g.translate(W/2,cy);g.scale(sc,sc);g.font=`${Math.min(64,W/6)}px 'Russo One',sans-serif`;g.letterSpacing='0px';
        for(let d=6;d>0;d--){g.fillStyle='#5a1020';g.fillText('VS',d*0.5,d);}const vg2=g.createLinearGradient(0,-40,0,10);vg2.addColorStop(0,'#fff6c0');vg2.addColorStop(1,'#ff8a1f');g.fillStyle=vg2;g.shadowColor='#ffb020';g.shadowBlur=24;g.fillText('VS',0,18);g.restore();
        g.save();g.globalCompositeOperation='lighter';g.strokeStyle='rgba(255,240,180,.8)';g.lineWidth=2;g.beginPath();g.moveTo(W*0.58,cy-H*0.2);for(let j=1;j<6;j++)g.lineTo(W*(0.58-0.16*j/6)+(Math.random()-.5)*12,cy-H*0.2+H*0.4*j/6);g.lineTo(W*0.42,cy+H*0.2);g.stroke();g.restore();}
      if(k>7.2){const q=ease((k-7.2)/0.5);g.globalAlpha=a*q;g.font=`${Math.min(15,W/24)}px 'Russo One',sans-serif`;g.letterSpacing='3px';g.fillStyle='#fff';g.fillText('1 VS 1 ONLINE · 3 MINUTI',W/2,cy+H*0.27);g.font=`${Math.min(12,W/30)}px system-ui`;g.letterSpacing='1px';g.fillStyle='#cfc6ef';g.fillText('potenziati, poi il varco si apre: vince il più forte',W/2,cy+H*0.27+20);}
      g.restore();}
    // ---- caratteristiche del gioco ----
    if(k>10.4&&k<14.5){const C=[['🚀','8 MODELLI DI NAVE','ognuno con un\'abilità unica'],['💎','SKIN E COLPI','personalizza ogni dettaglio'],['🏆','CLASSIFICA DI OGGI','scala la vetta ogni giorno']];
      for(let j=0;j<3;j++){const st=10.4+j*1.3,q=k-st;if(q<0||q>1.5)continue;once('c'+j,()=>{shake=8;flash=0.2;});const x=W/2+(1-ease(q/0.3))*W-ease(Math.max(0,q-1.15)/0.35)*W,cy=H*0.52,cw=Math.min(W*0.82,340),ch=110;
        g.save();g.translate(x,cy);const bg=g.createLinearGradient(-cw/2,0,cw/2,0);bg.addColorStop(0,'rgba(42,29,110,.92)');bg.addColorStop(1,'rgba(20,12,56,.92)');g.fillStyle=bg;g.strokeStyle=['#7ff6ff','#ff7be5','#ffd54a'][j];g.lineWidth=2;g.shadowColor=g.strokeStyle;g.shadowBlur=18;
        g.beginPath();g.moveTo(-cw/2+16,-ch/2);g.lineTo(cw/2,-ch/2);g.lineTo(cw/2-16,ch/2);g.lineTo(-cw/2,ch/2);g.closePath();g.fill();g.stroke();g.shadowBlur=0;
        g.font='44px sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(C[j][0],-cw/2+52,0);g.textAlign='left';g.font=`${Math.min(18,W/20)}px 'Russo One',sans-serif`;g.letterSpacing='2px';g.fillStyle='#fff';g.fillText(C[j][1],-cw/2+94,-12);
        g.font=`${Math.min(12.5,W/30)}px system-ui`;g.letterSpacing='0px';g.fillStyle='#cfc6ef';g.fillText(C[j][2],-cw/2+94,14);g.restore();}}
    if(k>14.4)once('fin',()=>{shake=22;flash=0.8;boom(W/2,y-fs*0.3,'#ffd54a',70,420);});
    if(k>15.1){const q=ease((k-15.1)/0.5);g.save();g.globalAlpha=q;g.textAlign='center';g.font=`${Math.min(20,W/18)}px 'Russo One',sans-serif`;g.letterSpacing='2px';g.fillStyle='#ffd54a';g.shadowColor='#ffb020';g.shadowBlur=16+8*Math.sin(t*5);g.fillText('⚔️ SFIDA I TUOI AMICI',W/2,H*0.62);g.shadowBlur=0;g.font=`${Math.min(13,W/28)}px system-ui`;g.letterSpacing='1px';g.fillStyle='#cfc6ef';g.fillText('PvP online 1 vs 1 · chi è il più forte?',W/2,H*0.62+24);g.restore();}
    if(k>16){g.save();g.globalAlpha=0.5+0.5*Math.sin(t*4);g.textAlign='center';g.font="14px 'Russo One',sans-serif";g.letterSpacing='4px';g.fillStyle='#e9e3ff';g.fillText('TOCCA PER GIOCARE',W/2,H*0.8);g.restore();}
    if(Math.random()<0.5)FX.push({x:Math.random()*W,y:H+5,vx:(Math.random()-.5)*20,vy:-40-Math.random()*60,l:2.5,m:2.5,c:Math.random()<0.5?'#ffd54a':'#ff5ab4'});fx(dt);}
  g.restore();
  // letterbox, sottotitoli, flash, grana
  const lb=t<25.6?1:Math.max(0,1-(t-25.6)*1.5);bars(lb);sub(t);
  if(flash>0){g.fillStyle=`rgba(255,255,255,${flash})`;g.fillRect(0,0,W,H);flash=Math.max(0,flash-dt*2.5);}
  if(t>25.4&&t<25.65){g.fillStyle='#000';g.fillRect(0,0,W,H);}
  const vg=g.createRadialGradient(W/2,H/2,Math.min(W,H)*0.35,W/2,H/2,Math.max(W,H)*0.75);vg.addColorStop(0,'rgba(0,0,0,0)');vg.addColorStop(1,'rgba(0,0,0,.6)');g.fillStyle=vg;g.fillRect(0,0,W,H);
  g.globalAlpha=0.05;for(let i=0;i<40;i++){g.fillStyle=Math.random()<0.5?'#fff':'#000';g.fillRect(Math.random()*W,Math.random()*H,1.5,1.5);}g.globalAlpha=1;
  if(t>END+1.2)finish();}

  // ---- musica: lo stesso tema del gioco (La min · Fa · Do · Sol, 136 bpm) che cresce strato dopo strato ----
  const IBPM=136,SX=60/IBPM/4;let IS=null,ISint=null;
  function iStep(s,t,T){const M=AU.mus,bar=Math.floor(s/16)%4,i=s%16,tr=KEY[S.sector||1]||0,chord=PROG[bar].map(n=>n+tr),root=ROOT[bar]+tr;
    if(T>=41.5){if(!IS.fin){IS.fin=1;for(const n of chord){osc('sawtooth',mf(n),t,3,0.03,M,null,2400);osc('sawtooth',mf(n)*1.006,t,3,0.022,M,null,2400);osc('square',mf(n+24),t,2.2,0.02,M,null,3000);}osc('sine',mf(root-12),t,3,0.3,M);noise(t,2,0.14,M,'highpass',6000);}return;}
    const A=T<3.5?0:T<9?1:T<14.5?2:T<20?3:T<25.45?4:T>=31&&T<31.8?6:5;
    if(A===6){if(i%2===0)osc('square',mf(chord[ARP[i]]+12),t,SX*0.9,0.045,M,null,1500+(T-31)*3000);noise(t,0.07,0.08+0.3*(T-31),M,'bandpass',1500+(T-31)*3000);if(i===0){for(const n of chord)osc('sawtooth',mf(n),t,SX*8,0.02,M,null,1200);}return;}
    if(i===0){const v=A<=1?0.03:0.02,cut=A<=1?700+T*160:2200;for(const n of chord){osc('sawtooth',mf(n),t,SX*16,v,M,null,cut);osc('sawtooth',mf(n)*1.006,t,SX*16,v*0.75,M,null,cut);}}
    if(A>=1&&i%8===0)osc('sine',mf(root-12),t,SX*7,0.2,M);
    if(A===0&&i%4===2)osc('triangle',mf(chord[(s>>2)%4]+24),t,SX*3,0.035,M);
    if(A===1&&i%2===0)osc('triangle',mf(chord[ARP[i]]+12),t,SX*1.5,0.04,M,null,1800);
    if(A>=2){const k=A===2?(i===0||i===8):(i%4===0||(A>=4&&i===14));if(k)osc('sine',A>=4?175:160,t,0.28,0.9,M,40);}
    if(A>=3&&(i===4||i===12))noise(t,0.14,0.36,M,'bandpass',1800);
    if(A>=3&&i%2===1)noise(t,0.04,0.13,M,'highpass',8000);
    if(A>=4&&i%2===0&&i%4!==0)noise(t,0.025,0.07,M,'highpass',9500);
    if(A>=2){const on=A>=4||i%2===0;if(on){const n=root+((A>=4?i%4>=2:i%4===2)?12:0);osc('sawtooth',mf(n),t,SX*(A>=4?0.95:1.8),0.21,M,null,1100+A*420);}}
    if(A>=3){const n=chord[ARP[i]]+12;osc('square',mf(n),t,SX*0.9,0.05,M,null,3000+A*500);if(A>=5)osc('sawtooth',mf(n+12)*1.004,t,SX*0.7,0.025,M,null,5000);}
    if(A>=4&&MEL[i]>=0){const n=chord[MEL[i]]+24;osc('square',mf(n),t,SX*1.6,0.04,M,null,4000);if(A>=5)osc('triangle',mf(n+12),t,SX*1.2,0.022,M);}
    if(A>=4&&i===0&&bar===0)noise(t,0.9,0.13,M,'highpass',6000);
    if(A===4&&T>23.6){const k=Math.min(1,(T-23.6)/1.85);if(k>0.5||i%2===0)noise(t,0.07,0.06+0.22*k,M,'bandpass',1500+k*2500);}}
  function iHit(t,big){const M=AU.mus;noise(t,big?0.9:0.45,big?0.5:0.32,M,'lowpass',big?800:1200);osc('sine',big?80:110,t,big?0.9:0.4,big?0.8:0.55,M,28);}
  function music(){if(IS||!AU.c||AU.c.state!=='running'||!S.opt.music)return;const c=AU.c,now=(performance.now()-T0)/1000,base=c.currentTime-now;
    IS={base,step:Math.max(0,Math.floor(now/SX)),next:0};IS.next=base+IS.step*SX;if(IS.next<c.currentTime)IS.next+=SX,IS.step++;
    for(const x of [9,14.5,20])if(x>now)iHit(base+x,false);[25.9,26.25,26.6,26.95,27.3,27.65].forEach(x=>{if(x>now)iHit(base+x,false);});if(28>now)iHit(base+28,true);for(const [x,bg] of [[31.8,1],[36.0,0],[37.3,0],[38.6,0],[40.0,1]])if(x>now)iHit(base+x,!!bg);
    for(const x of [14.0,19.5])if(x>now)noise(base+x,0.5,0.14,AU.mus,'bandpass',2500);
    ISint=setInterval(()=>{if(done||!IS){clearInterval(ISint);return;}while(IS.next<c.currentTime+0.12){const T=IS.next-IS.base;
        if(T>=25.45&&T<28){IS.step=0;IS.next=IS.base+28;continue;}if(T>END+0.5){clearInterval(ISint);return;}iStep(IS.step,IS.next,T);IS.next+=SX;IS.step++;}},25);
    const sn=$('aaaSnd');if(sn)sn.style.opacity=0;}
  function unlock(){try{auInit();AU.mode='pause';if(AU.c&&AU.c.state!=='running')AU.c.resume().then(music).catch(()=>{});music();}catch(e){}}
  T0=performance.now();lastT=0;run=true;requestAnimationFrame(frame);unlock();
  const tap=e=>{if(e.target.id==='aaaSkip')return;unlock();const t=(performance.now()-T0)/1000;if(t>40.4)finish();};
  box.addEventListener('click',tap);box.addEventListener('touchend',tap,{passive:true});
  const sk=$('aaaSkip');sk.onclick=e=>{e.stopPropagation();try{auInit();sfx('click');}catch(_){}finish();};if(seen)sk.classList.add('show');else setTimeout(()=>sk.classList.add('show'),4000);
  setTimeout(()=>{const s=$('aaaSnd');if(s&&!IS&&S.opt.music)s.style.opacity=1;},900);}
(function(){const old=$('cine');if(old){old.style.display='none';const sn=$('cineSnd');if(sn)sn.remove();}setTimeout(aaaIntro,30);})();

// ======================= PUBBLICITÀ ADMOB (app Android) =======================
// Gli annunci veri AdMob funzionano solo dentro l'app Android (WebView con Google Mobile Ads registrato).
// Sul web (GitHub Pages) resta l'annuncio simulato. Se un annuncio vero non è disponibile, il giocatore
// riceve comunque la ricompensa con l'annuncio simulato.
const ADMOB={pub:'ca-pub-2439349628224095',app:'ca-app-pub-2439349628224095~9592810098',rewarded:'ca-app-pub-2439349628224095/3957340037',interstitial:'',speed:'ca-app-pub-2439349628224095/7625122305',test:true}; // l'unità 7625122305 è «Velocità x2» (con premio); nessuna interstitial ancora creata
const IS_APP=/[?&]app=android/.test(location.search)||/; wv\)/.test(navigator.userAgent)||!!window.DESTROY_APP;
(function admobInit(){if(!IS_APP||AD_CFG.client)return;Object.assign(AD_CFG,{client:ADMOB.pub,admobRewarded:ADMOB.rewarded,admobInterstitial:ADMOB.interstitial,test:ADMOB.test});
  try{const s=document.createElement('script');s.async=true;s.crossOrigin='anonymous';s.src='https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client='+ADMOB.pub;s.setAttribute('data-ad-client',ADMOB.pub);s.setAttribute('data-ad-frequency-hint','120s');
    if(ADMOB.test)s.setAttribute('data-adbreak-test','on');s.setAttribute('data-admob-rewarded-slot',ADMOB.rewarded);if(ADMOB.interstitial)s.setAttribute('data-admob-interstitial-slot',ADMOB.interstitial);document.head.appendChild(s);
    window.adsbygoogle=window.adsbygoogle||[];window.adBreak=window.adConfig=function(o){adsbygoogle.push(o);};adConfig({preloadAdBreaks:'on',sound:'on',onReady:()=>{AD_REAL=true;}});}catch(e){}})();
(function(){const _sr=showRewardedAd;showRewardedAd=function(onReward,label){if(!AD_REAL)return _sr(onReward,label);if(adBusy)return;adBusy=true;let st=null,got=false;
  try{adBreak({type:'reward',name:'ricompensa',beforeAd:()=>{st=adPauseGame();},afterAd:()=>{if(st)adResumeGame(st);},beforeReward:show=>show(),adDismissed:()=>{},adViewed:()=>{got=true;},
    adBreakDone:info=>{adBusy=false;if(got){try{sfx('badge');}catch(e){}onReward();return;}if(info&&info.breakStatus==='dismissed')return;AD_REAL=false;try{_sr(onReward,label);}finally{AD_REAL=true;}}});}
  catch(e){adBusy=false;AD_REAL=false;try{_sr(onReward,label);}finally{AD_REAL=true;}}};})();

// ======================= COOPERATIVA ONLINE (2 telefoni) =======================
// Chi crea/accetta la stanza come "a" è l'host: simula la partita completa (nemici, danni, monete).
// L'altro (guest) muove la sua navicella, la manda all'host e riceve 8 volte al secondo lo stato del mondo.
// Le monete e i potenziamenti sono condivisi: gli acquisti del guest vengono eseguiti dall'host.
const openCoopLocal=window.openCoop;
window.openCoop=function(){sfx('click');netCancel(true);NET.mode='coop';NET.sec=NET.sec||1;
  modal(`<div class="ru" style="font-size:24px">🤝 Cooperativa</div>
  <p class="small" style="margin:4px 0 10px">In squadra contro il Vuoto: le navi nemiche attaccano tutti e due, difendetevi a vicenda!</p>
  <ul class="small coopRules"><li>Ognuno gioca dal suo telefono, in tempo reale</li><li>Monete e potenziamenti in comune</li><li>Chi cade viene rianimato se il compagno gli sta vicino 2,5 secondi</li><li>+1 🏆 ogni 2 ondate e +10 per ogni boss</li></ul>
  <p class="small" style="margin:6px 0 0">Galassia:</p>${mpSecPick('coN')}
  <button class="b3 red goMain" style="width:100%" onclick="NET.sec=mpSecVal('coN');netQuick('coop')">🔎 Cerca un compagno</button>
  <div class="row" style="gap:8px;margin-top:10px"><button class="b3 cyan" style="flex:1" onclick="NET.sec=mpSecVal('coN');netHost('coop')">👥 Crea stanza</button><button class="b3" style="flex:1" onclick="NET.mode='coop';netJoinAsk()">🔑 Entra con codice</button></div>
  <button class="lbOpen" style="margin-top:10px" onclick="openLb('coop')"><span>🏆 Classifica Cooperativa</span><span class="lbOpenB">${cupsBadge('coop')}</span></button>
  <button class="b3" style="width:100%;margin-top:10px" onclick="hideModal();setTimeout(()=>openCoopLocal(),60)">📱 Stesso telefono <span class="small">· 2 giocatori, uno schermo</span></button>
  <button class="b3" style="width:100%;margin-top:10px" onclick="openMulti()">‹ Indietro</button>`);
  setTimeout(()=>{const r=$('coN');if(r)r.querySelectorAll('.mpSec').forEach(b=>b.classList.toggle('on',+b.dataset.s===NET.sec));},0);};
const CN={snap:null,snapAt:0,snapN:0,emap:{},g:null,gAt:0,nid:0,buys:{},sendT:null,overAt:0,ft:[0,0],lastBn:'',left:false};
function coopNetBegin(id,me,room){netCloseStreams();Object.assign(CN,{snap:null,snapAt:performance.now(),snapN:0,emap:{},g:null,gAt:performance.now(),nid:0,buys:{},overAt:0,ft:[0,0],lastBn:'',left:false});
  NET.room=id;NET.me=me;NET.mode='coop';NET.state='play';NET.opName=me?room.na:room.nb;
  hideModal();startRun({coop:true,sec:room.sec||1});R.cnet=me===0?'host':'guest';R.banner={t:'🤝 IN SQUADRA CON '+String(NET.opName||'').toUpperCase().slice(0,12),c:'#ffd54a',l:2.4};
  const bs=$('bSpeed');if(bs)bs.style.display='none';
  if(R.cnet==='host'){
    netStream(`rooms/${id}/g`,(ty,p,d)=>{if(p==='/'){if(d)CN.g=d;}else if(CN.g)CN.g[p.slice(1)]=d;CN.gAt=performance.now();});
    netStream(`rooms/${id}/buy`,(ty,p,d)=>{const add=(k,v)=>{if(!v||CN.buys[k])return;CN.buys[k]=1;if(R&&!R.over){const before=R.L[v.id]||0;buy(v.id,true);if((R.L[v.id]||0)>before){const it=SHOP.find(x=>x.id===v.id);R.banner={t:'🛒 '+String(NET.opName||'P2').slice(0,10)+': '+(it?it.n:v.id),c:'#ffb44a',l:1.3};}}};
      if(p==='/'){if(d)Object.entries(d).forEach(([k,v])=>add(k,v));}else add(p.slice(1),d);});
  }else{
    R.spawnT=1e9;R.spawnQ=[];R.enemies=[];
    netStream(`rooms/${id}/s`,(ty,p,d)=>{if(p==='/'&&d){CN.snap=d;CN.snapAt=performance.now();CN.snapN++;}});
  }
  clearInterval(CN.sendT);CN.sendT=setInterval(coopNetSend,R.cnet==='host'?125:100);}
function coopNetSend(){if(NET.state!=='play'||!R||!R.cnet){clearInterval(CN.sendT);return;}const room=NET.room;
  if(R.cnet==='guest'){if(R.over)return;const p=R.p2;rt(`rooms/${room}/g`,'PUT',{x:Math.round(p.x),y:Math.round(p.y),a:+(p.aim||0).toFixed(2),t:SV}).catch(()=>{});return;}
  const r2=v=>Math.round(v);const E=[];for(const e of R.enemies){if(e.dead)continue;if(!e._nid)e._nid=++CN.nid;E.push([e._nid,e.k,r2(e.x),r2(e.y),r2(e.hp),r2(e.maxHp),e.lv||0,e.elite?1:0]);if(E.length>=90)break;}
  const p=R.p2,snap={x:r2(R.tx),y:r2(R.ty),h:r2(R.hp),mh:r2(R.st.maxHp),d1:R.down1?1:0,r1:+(R.rev1||0).toFixed(2),a:+(R.aim||0).toFixed(2),ph:r2(p.hp),pd:p.down?1:0,pr:+(p.rev||0).toFixed(2),
    w:R.wave,wk:R.waveKill,wt:R.waveTot,c:r2(R.coins),k:R.kills,bk:R.bossK,L:R.L,e:E,bn:R.banner?R.banner.t:'',bc:R.banner?R.banner.c:'',over:R.over?1:0,t:SV};
  rt(`rooms/${room}/s`,'PUT',snap).catch(()=>{});
  if(R.over){if(!CN.overAt)CN.overAt=Date.now();if(Date.now()-CN.overAt>5000){clearInterval(CN.sendT);NET.state='idle';netCloseStreams();setTimeout(()=>rt(`rooms/${room}`,'DELETE').catch(()=>{}),3000);}}}
// host: applica la posizione del compagno dopo ogni aggiornamento
function coopHostApply(dt){const p=R.p2,g=CN.g;if(CN.left)return;
  if(performance.now()-CN.gAt>10000){CN.left=true;if(!p.down){p.down=true;p.hp=0;}R.banner={t:'📡 '+String(NET.opName||'Il compagno').slice(0,12)+' si è disconnesso',c:'#ff8a3a',l:2.5};return;}
  if(g&&!p.down){const k=Math.min(1,dt*14);p.x+=(g.x-p.x)*k;p.y+=(g.y-p.y)*k;}}
// guest: niente simulazione, solo il mondo ricevuto dall'host + la propria navicella
function coopGuestTick(dt){const s=CN.snap,p=R.p2;R.t+=dt;if(R.over)return;const wp=$('wavePrev');if(wp&&wp.style.display!=='none')wp.style.display='none';
  if(!p.down){const mv=moveUnit(R.drag2,dt);if(mv){let nx=p.x+mv[0],ny=p.y+mv[1];if(!R.down1)[nx,ny]=leash(nx,ny,R.tx,R.ty);p.x=nx;p.y=ny;}}
  if(performance.now()-CN.snapAt>10000)return coopGuestEnd(null,true);
  if(s){const k=Math.min(1,dt*12);R.tx+=(s.x-R.tx)*k;R.ty+=(s.y-R.ty)*k;R.aim=s.a;R.hp=s.h;R.st.maxHp=s.mh;R.down1=!!s.d1;R.rev1=s.r1;p.hp=s.ph;p.down=!!s.pd;p.rev=s.pr;
    R.wave=s.w;R.waveKill=s.wk;R.waveTot=s.wt;if(R.coins!==s.c)shopDirty=true;R.coins=s.c;R.kills=s.k;R.bossK=s.bk;
    const Ls=JSON.stringify(s.L||{});if(Ls!==CN.Ls){CN.Ls=Ls;R.L=s.L||{};const mh=R.st.maxHp;R.st=calc();R.st.maxHp=mh;shopDirty=true;}
    if(s.bn&&s.bn!==CN.lastBn){CN.lastBn=s.bn;R.banner={t:s.bn,c:s.bc||'#ffd54a',l:1.6};}else if(!s.bn)CN.lastBn='';
    if(CN.appliedN!==CN.snapN){CN.appliedN=CN.snapN;const seen={};
      for(const a of s.e||[]){const [id,kk,x,y,hp,mh,lvl,el]=a;seen[id]=1;let e=CN.emap[id];
        if(!e&&ENEMY[kk]){spawn(kk,x,y,mh);e=R.enemies[R.enemies.length-1];e._nid=id;e.lv=lvl;e.elite=!!el;e.sp=0;CN.emap[id]=e;}
        if(e){e._tx=x;e._ty=y;if(hp<e.hp)e.hit=0.12;e.hp=hp;e.maxHp=mh;}}
      for(const id in CN.emap)if(!seen[id]){const e=CN.emap[id];delete CN.emap[id];e.dead=true;try{burst(e.x,e.y,(e.d&&e.d.col)||'#ff6a5a',14,26);sfx('boom');}catch(_){}}
      R.enemies=R.enemies.filter(e=>!e.dead);}
    if(s.over)return coopGuestEnd(s,false);}
  for(const e of R.enemies){if(e._tx==null)continue;const k=Math.min(1,dt*10);e.x+=(e._tx-e.x)*k;e.y+=(e._ty-e.y)*k;if(e.hit>0)e.hit-=dt;}
  // colpi solo visivi delle due navicelle (i danni veri li calcola l'host)
  const shooters=[[R.tx,R.ty,R.down1,0],[p.x,p.y,p.down,1]];
  for(const [x,y,down,i] of shooters){if(down)continue;CN.ft[i]-=dt*R.st.aspd;if(CN.ft[i]>0)continue;let best=null,bd=R.st.range;for(const e of R.enemies){const d=dist(e.x,e.y,x,y);if(d<bd){bd=d;best=e;}}
    if(best){CN.ft[i]=1;const a=Math.atan2(best.y-y,best.x-x);if(i)p.aim=a;R.proj.push({k:'b',x:x+Math.cos(a)*14,y:y+Math.sin(a)*14,h:40,vx:Math.cos(a)*430,vy:Math.sin(a)*430,l:bd/430,vis:1,hitS:new Set()});}else CN.ft[i]=0;}
  for(const q of R.proj){q.x+=q.vx*dt;q.y+=q.vy*dt;q.l-=dt;}R.proj=R.proj.filter(q=>q.l>0);
  for(const f of R.fx){f.l-=dt;if(f.t==='txt')f.h+=26*dt;if(f.t==='p'&&!f.nog){f.x+=f.vx*dt;f.y+=f.vy*dt;f.vh-=420*dt;f.h+=f.vh*dt;if(f.h<0){f.h=0;f.vh*=-0.4;f.vx*=0.6;f.vy*=0.6;}}}
  R.fx=R.fx.filter(f=>f.l>0);if(R.fx.length>200)R.fx.splice(0,R.fx.length-200);
  if(R.banner){R.banner.l-=dt;if(R.banner.l<=0)R.banner=null;}if(R.shake>0)R.shake=Math.max(0,R.shake-dt*30);}
function coopGuestEnd(s,lost){if(R.over)return;R.over=true;clearInterval(CN.sendT);NET.state='idle';netCloseStreams();AU.mode='menu';
  try{afkInit();S.afk.last=Math.min(Date.now(),S.afk.last+(Date.now()-(S.afk.runStart||Date.now())));S.afk.runStart=0;}catch(e){}
  const w=s?s.w:R.wave,bk=s?s.bk:R.bossK,k=s?s.k:R.kills;let cupsHtml='';
  if(!lost){cupsInit();const cOld=S.cups.coop,cd=Math.floor(w/2)+bk*10;S.cups.coopN++;cupsAdd('coop',cd);cupsHtml=cupsGain('coop',cd,cOld);}
  S.st.kills+=k;save();sfx(lost?'lose':'badge');
  modal(`<div class="goBox"><div class="goTag">COOPERATIVA ONLINE · CON ${esc(String(NET.opName||'').slice(0,14))}</div><div class="goTitle">${lost?'COLLEGAMENTO PERSO':'PARTITA FINITA'}</div>
    ${lost?'<div class="small" style="color:#ffd54a">L\'host non risponde più: la partita è stata interrotta.</div>':''}
    <div class="pvpScore"><div style="color:#5ff1ff"><small>ONDATA</small><b>${w}</b></div><span>·</span><div style="color:#ffb44a"><small>ABBATTUTI</small><b>${k}</b></div></div>${cupsHtml}
    <button class="b3 red goMain" onclick="hideModal();toMenu('sHome');openCoop()">🤝 Gioca ancora</button><button class="b3 goMain" onclick="hideModal();toMenu('sHome')">🏠 Home</button></div>`);}
(function coopHooks(){
  const _up=update;update=function(dt){if(R&&R.cnet==='guest'){try{coopGuestTick(dt);}catch(e){}return;}_up(dt);if(R&&R.cnet==='host'&&!R.over){try{coopHostApply(dt);}catch(e){}}};
  const _buy=buy;buy=function(id,silent){if(R&&R.cnet==='guest'){const it=SHOP.find(s=>s.id===id);if(!it||R.coins<cost(it))return;rt(`rooms/${NET.room}/buy`,'POST',{id,t:SV}).catch(()=>{});try{sfx('buy');}catch(e){}toast('🛒 '+it.n+' → in arrivo');return;}return _buy(id,silent);};
  // uscita dalla partita (pausa → esci): avvisa il compagno chiudendo gli invii
  const _er=endRun;endRun=function(force){if(R&&R.cnet==='guest'&&!R.over){R.over=true;clearInterval(CN.sendT);NET.state='idle';netCloseStreams();return _er(true);}return _er(force);};})();

// ======================= CLASSIFICA PVP IN HOME =======================
// Il riquadro classifica della Home ha due schede: «Oggi» (campagna) e «PvP» (coppe).
DLB.tab='day';DLB.pvp=null;DLB.pvpT=0;
async function dlbLoadPvp(force){if(!force&&DLB.pvp&&Date.now()-DLB.pvpT<60000)return DLB.pvp;try{await lbSubmit('pvp');const l=await lbTop('pvp');DLB.pvp=l.map(p=>({uid:p.uid,name:p.name,wave:p.cups}));DLB.pvpT=Date.now();DLB.perr=0;}catch(e){DLB.perr=1;}return DLB.pvp;}
function dlbSetTab(t,ev){if(ev)ev.stopPropagation();DLB.tab=t;try{sfx('click');}catch(e){}if(t==='pvp')dlbLoadPvp().then(dlbCard);dlbCard();}
(function(){const _card=dlbCard;dlbCard=function(){if(DLB.tab!=='pvp'){_card();const c=$('dlbCard');if(c&&!c.querySelector('.dlbTabs'))c.querySelector('.dlbHead').insertAdjacentHTML('afterend',dlbTabsHtml());return;}
    let c=$('dlbCard');if(!c){_card();c=$('dlbCard');if(!c)return;}cupsInit();const L=DLB.pvp,myI=L?L.findIndex(p=>p.uid===FB.uid):-1,lg=league(S.cups.pvp);
    let body;if(!L)body=`<div class="dlbEmpty">${DLB.perr?dlbErrMsg(1):'<span class="dlbSpin"></span> Caricamento…'}</div>`;else if(!L.length)body=`<div class="dlbEmpty">⚔️ Nessuno in classifica PvP.<br><b>Vinci una sfida online e prendi il primo posto!</b></div>`;else body=dlbPodium(L).replace(/🌊/g,'🏆')+(myI>2?dlbRow(L[myI],myI).replace('<small>ONDATA</small>','<small>COPPE</small>'):'');
    c.innerHTML=`<div class="dlbGlow"></div><div class="dlbHead"><div class="dlbTitle"><span class="dlbTro">⚔️</span><div><b>CLASSIFICA PVP</b><small>Coppe vinte nelle sfide online</small></div></div><span class="dlbT">${lg.ic} ${lg.n}</span></div>${dlbTabsHtml()}${body}
      <div class="dlbFoot"><div class="dlbStat"><small>LE TUE COPPE</small><b>🏆 ${fmt(S.cups.pvp)}</b></div><div class="dlbStat"><small>POSIZIONE</small><b>${myI>=0?'#'+(myI+1):'—'}</b></div><div class="dlbMore">Vedi tutti ›</div></div>`;
    c.onclick=()=>DLB.tab==='pvp'?openLb('pvp'):openDailyLb();};})();
function dlbTabsHtml(){return `<div class="dlbTabs"><button class="${DLB.tab!=='pvp'?'on':''}" onclick="dlbSetTab('day',event)">🌊 Oggi</button><button class="${DLB.tab==='pvp'?'on':''}" onclick="dlbSetTab('pvp',event)">⚔️ PvP</button></div>`;}

// ======================= v1.7 · VERSIONE DEL GIOCO =======================
const GAME_VER='1.9.0',GAME_BUILD='26.11.2026';
// ======================= CAMPAGNA CON TRAMA: capitoli, missioni, briefing e debriefing =======================
// 3 capitoli (uno per galassia) da 5 missioni. Ogni missione ha un obiettivo da completare in una sola partita.
// Stato salvato in S.camp = {i: indice missione corrente, done:{id:1}, deb: id del debriefing da mostrare, init:1}
const WHO={nucleo:{n:'NUCLEO',ic:'💠',c:'#5ff1ff'},venn:{n:'DOTT.SSA VENN',ic:'👩‍🔬',c:'#ff7be5'},log:{n:'REGISTRO DI VENN',ic:'📼',c:'#ffd54a'},occhio:{n:"L'OCCHIO",ic:'👁️',c:'#ff3355'}};
const CHAP={1:{n:'La Frattura',r:'I',ic:'🌍',c:'#5ff1ff',tag:"L'ultima luce si accende"},2:{n:'Le Fucine di Magma',r:'II',ic:'🌋',c:'#ffb44a',tag:'Il fuoco ricorda'},3:{n:"L'Occhio del Vuoto",r:'III',ic:'🌀',c:'#ff5ab4',tag:'Ciò che guarda, divora'}};
const CAMP=[
 {id:'m1',ch:1,sec:1,t:'Risveglio',who:'nucleo',obj:{k:'wave',n:5},rw:{f:60},
  b:["Custode... mi senti? Sono il NUCLEO, l'ultima luce di questo mondo.","La tua mente ora è collegata alla navicella. Trascina il dito per muoverti: le armi sparano da sole.","Le Schegge escono dalla Frattura. Resisti fino all'ondata 5."],
  go:'Collegamento stabile. Arrivano, Custode!',win:'Ondata 5 superata. Sapevo di poter contare su di te.',
  dw:'log',d:["REGISTRO 1 — «Se stai ascoltando, il Nucleo ha trovato un Custode. Bene.»","«Ogni Scheggia distrutta lascia un frammento ◇. Il Nucleo li usa per evolvere: non sprecarli.»"],
  tip:{t:'Apri 🧬 Evoluzioni e spendi i frammenti ◇ su Danno e Vita: ogni nodo ti rende più forte in tutte le partite future.',go:'sTree',b:'🧬 Apri Evoluzioni'}},
 {id:'m2',ch:1,sec:1,t:'Prima linea',who:'nucleo',obj:{k:'kills',n:150},rw:{f:120},
  b:['I frammenti stanno già cambiando la navicella. Lo sento.','In battaglia guadagni monete ¤: apri la tendina ⚙️ POTENZIA in basso per migliorare armi e scudi durante la partita.','Dimostra cosa sai fare: distruggi 150 Schegge in una sola partita.'],
  go:'Monete in arrivo: usale subito nella tendina POTENZIA!',win:'150 Schegge in polvere. La Frattura ha sentito il colpo.',
  dw:'log',d:["REGISTRO 2 — «Le Schegge non pensano. Seguono la luce come falene. Per questo non si fermano mai.»","«Ho costruito il Nucleo per resistere. Il Custode per contrattaccare.»"],
  tip:{t:'In battaglia, quando lampeggia ⬆ POTENZIA!, toccalo: hai monete per un potenziamento. Più potenzi presto, più lontano arrivi.'}},
 {id:'m3',ch:1,sec:1,t:'Il Frantumatore',who:'nucleo',obj:{k:'boss',n:1},rw:{f:200,n:2},
  b:['Allarme. Una massa enorme si muove dentro la Frattura.',"Lo chiamano il Frantumatore: un Signore della Frattura. Arriverà all'ondata 10.",'Abbattilo e porta a casa il suo cuore.'],
  go:"Tieni duro fino all'ondata 10: lui arriverà.",boss:'Eccolo! Concentra il fuoco sul Frantumatore!',win:'Il Frantumatore è caduto!',
  dw:'nucleo',d:["Dentro il Frantumatore c'era un nucleo. Simile a me.",'I Signori della Frattura sono Nuclei antichi, corrotti dal Vuoto. Altri Custodi... hanno perso.','Io non lo permetterò. Noi non lo permetteremo.'],
  tip:{t:'Hai ottenuto nuclei ✦, la moneta più rara: usali per i nodi speciali delle Evoluzioni, come le nuove galassie.',go:'sTree',b:'🧬 Apri Evoluzioni'}},
 {id:'m4',ch:1,sec:1,t:'Echi nel segnale',who:'nucleo',obj:{k:'wave',n:15},rw:{f:300},
  b:['Ricevo un segnale dal cuore della Frattura. È debole, distorto.','Più a fondo andiamo, più diventa chiaro. Ma le ondate saranno più feroci.',"Raggiungi l'ondata 15."],
  go:'Sto ascoltando il segnale... tienili lontani!',win:'Segnale agganciato. Lo sto decodificando...',
  dw:'log',d:["REGISTRO 7 (corrotto) — «...l'energia del Vuoto è infinita. Se solo potessi... aprire... una porta...»","«...nessuno deve sapere che...» [registrazione interrotta]"],
  tip:{t:'La 📡 Raccolta AFK in Home accumula frammenti anche quando non giochi: ricordati di riscuoterla ogni giorno.'}},
 {id:'m5',ch:1,sec:1,t:'Oltre la Frattura',who:'nucleo',obj:{k:'wave',n:20},rw:{f:400,n:3},
  b:['Il segnale viene da oltre Andromeda, dalle antiche Fucine.',"Per aprire la rotta mi serve energia: spingiti fino all'ondata 20.",'Poi sblocca la Galassia Sombrero nelle Evoluzioni.'],
  go:'Carico la rotta. Ogni ondata ci avvicina.',win:'Rotta calcolata. Le Fucine di Magma ci aspettano.',
  dw:'nucleo',d:['Andromeda resiste, grazie a te.','Ma il Vuoto non si ferma a un solo cielo. La Galassia Sombrero brucia: lì il segnale è più forte.','Laggiù le Schegge sono forgiate nel fuoco. Preparati.'],
  tip:{t:'Acquista il nodo Ⅱ Sombrero (3 ✦) nelle 🧬 Evoluzioni per iniziare il Capitolo II.',go:'sTree',b:'🧬 Sblocca Sombrero'}},
 {id:'m6',ch:2,sec:2,t:'Terra rovente',who:'nucleo',obj:{k:'wave',n:5},rw:{f:600},
  b:['Galassia Sombrero. Temperatura dello scafo: critica.','Qui i nemici sono 12 volte più resistenti, ma i frammenti valgono 5 volte di più.',"Resisti fino all'ondata 5 e fissa una testa di ponte."],
  go:'Calore in aumento. Resisti, Custode!',win:'Testa di ponte stabilita nelle Fucine.',
  dw:'log',d:["REGISTRO 12 — «Il secondo Nucleo scalderà le città per mille anni. Lo chiamerò Fucina.»","«Il Consiglio dice che è troppo potente. Il Consiglio ha paura del futuro.»"],
  tip:{t:"Se un'ondata è troppo dura torna in Andromeda a raccogliere frammenti e potenzia l'albero: ogni evoluzione resta per sempre."}},
 {id:'m7',ch:2,sec:2,t:'Forgiati nel fuoco',who:'nucleo',obj:{k:'kills',n:400},rw:{f:900,n:1},
  b:['Le Schegge di Sombrero si muovono in sciami.','Ogni sciame abbattuto indebolisce la presa del Vuoto sulle Fucine.','Distruggi 400 nemici in una sola partita.'],
  go:'Sciami in avvicinamento da ogni lato!',win:'Le Fucine tremano. Qualcosa laggiù si è svegliato.',
  dw:'nucleo',d:['Ho finito di analizzare il segnale.','È una voce umana.','...È la voce della Dott.ssa Venn.'],
  tip:{t:"Ogni modello di nave ha un'abilità speciale unica: provali nella pagina 🚀 Navicella.",go:'sTower',b:'🚀 Apri Navicella'}},
 {id:'m8',ch:2,sec:2,t:'La Regina di Magma',who:'nucleo',obj:{k:'boss',n:1},rw:{f:1200,n:3},
  b:['La Regina di Magma ci ha visti. Era il secondo Nucleo della Venn, quello che doveva scaldare le città.',"Ora brucia solo per distruggere. Arriverà all'ondata 10.",'Liberala, Custode.'],
  go:'La Regina ci osserva dal magma...',boss:'La Regina emerge dal magma! Colpiscila senza sosta!',win:'La Regina si è spenta... finalmente in pace.',
  dw:'nucleo',d:['Prima di spegnersi, la Regina ha trasmesso una sola frase.','«Lei ci ha usati. Lei ha aperto la porta.»','Custode... credo che parlasse della Dott.ssa Venn.'],
  tip:{t:'I boss tornano ogni 10 ondate, sempre più forti e numerosi: più boss abbatti in una partita, più nuclei ✦ guadagni.'}},
 {id:'m9',ch:2,sec:2,t:'Il cuore della Fucina',who:'nucleo',obj:{k:'time',n:360},rw:{f:1500},
  b:['Il cuore della Fucina è instabile. Se esplode, la rotta verso il segnale si chiude.','Devo stabilizzarlo, ma mi serve tempo.','Proteggimi per 6 minuti in una sola partita.'],
  go:'Stabilizzazione avviata. Non lasciarli avvicinare!',win:'Cuore della Fucina stabilizzato.',
  dw:'log',d:["REGISTRO 21 — «Ha funzionato. La porta si è aperta e l'energia è infinita, come avevo calcolato.»","«Ma qualcosa ha risposto dall'altra parte. Qualcosa che ha FAME.»"],
  tip:{t:"Il nodo ⏩ Salto delle Evoluzioni ti fa iniziare le partite da ondate più avanzate: risparmi tempo e guadagni di più.",go:'sTree',b:'🧬 Apri Evoluzioni'}},
 {id:'m10',ch:2,sec:2,t:'La voce nel Vuoto',who:'nucleo',obj:{k:'wave',n:25},rw:{f:2500,n:5},
  b:['La rotta verso il segnale è aperta: porta al Vortice, dove la realtà finisce.',"Devo caricare il salto. Raggiungi l'ondata 25.",'Poi sblocca la Galassia Vortice nelle Evoluzioni.'],
  go:'Salto in carica... 25 ondate, Custode.',win:'Salto carico. Il Vortice ci chiama.',
  dw:'venn',d:['...Custode. Finalmente riesco a raggiungerti.',"Sono Ilaria Venn. Sono viva... o qualcosa del genere. Sono intrappolata nel Vuoto da quando l'ho aperto.","Vieni nel Vortice. Ti spiegherò tutto. Sbrigati: l'Occhio ti sta guardando."],
  tip:{t:'Acquista il nodo Ⅲ Vortice (10 ✦) nelle 🧬 Evoluzioni per iniziare il Capitolo III.',go:'sTree',b:'🧬 Sblocca Vortice'}},
 {id:'m11',ch:3,sec:3,t:'Nel Vortice',who:'venn',obj:{k:'wave',n:5},rw:{f:5000},
  b:['Sei arrivato. Qui non esistono terra né cielo: solo il Vuoto.',"Sono stata io ad aprire la Frattura. Volevo un'energia infinita per il mondo: ho liberato una fame infinita.","Resisti fino all'ondata 5. Devo capire se sei abbastanza forte."],
  go:'Mostrami di cosa sei capace, Custode.',win:'Sei forte. Più di tutti quelli prima di te.',
  dw:'venn',d:['Il Nucleo ti ha detto che i Signori della Frattura sono Nuclei corrotti. È vero.','Li ho costruiti io. Tutti.','E il Vuoto me li ha presi, uno dopo l’altro.'],
  tip:{t:'Nel Vortice i nemici sono ×150 ma i premi ×25: la galassia migliore per i frammenti, se sei abbastanza forte.'}},
 {id:'m12',ch:3,sec:3,t:'Silenzio',who:'nucleo',obj:{k:'kills',n:800},rw:{f:8000,n:2},
  b:['Custode, non fidarti ciecamente di lei.',"Ma su una cosa ha ragione: l'Occhio si nutre della nostra luce.",'Spegni le sue sentinelle: distruggi 800 nemici in una sola partita.'],
  go:'Sentinelle ovunque. Spegnile tutte.',win:"Silenzio. L'Occhio è rimasto solo.",
  dw:'venn',d:["Lo senti, il silenzio? L'Occhio è nervoso.",'Il cuore del Vuoto batte dietro di lui. Se lo distruggi, la Frattura si chiude per sempre.','Ma io sono dentro il Vuoto, Custode. Se si chiude... sparisco con lui.'],
  tip:{t:'Sfida gli altri Custodi: la 🏆 Classifica di oggi in Home premia chi arriva più lontano in campagna.'}},
 {id:'m13',ch:3,sec:3,t:"L'Occhio si apre",who:'venn',obj:{k:'boss',n:1},rw:{f:12000,n:5},
  b:["Eccolo: l'Occhio del Vuoto. Il mio primo Nucleo. Il mio errore più grande.","Arriverà all'ondata 10. Non guardarlo troppo a lungo.",'Chiudilo, Custode.'],
  go:"L'Occhio si sta svegliando...",boss:"TU... SEI SOLO UN'ALTRA LUCE DA SPEGNERE.",bossWho:'occhio',win:"L'Occhio si è chiuso!",
  dw:'venn',d:["L'Occhio è chiuso. Ora il cuore del Vuoto è scoperto.",'Lo sento battere, Custode. Come il tuo. Come il mio.','Sulla tua navicella ho inciso un comando, il giorno in cui l’ho costruita. Sai già qual è.'],
  tip:{t:"Completa l'albero delle evoluzioni: ogni nodo ti avvicina al comando finale.",go:'sTree',b:'🧬 Apri Evoluzioni'}},
 {id:'m14',ch:3,sec:3,t:'Ultima frontiera',who:'nucleo',obj:{k:'wave',n:30},rw:{f:20000},
  b:['Il cuore del Vuoto si difende con tutto ciò che ha.','Le ondate non finiranno finché non lo raggiungiamo.',"Raggiungi l'ondata 30. Io sono con te, Custode."],
  go:'Sono con te. Fino alla fine.',win:'Il cuore del Vuoto è a portata di tiro.',
  dw:'log',d:["REGISTRO 0, il più vecchio — «Se un giorno il Vuoto si aprirà, servirà qualcuno abbastanza coraggioso da chiuderlo.»","«Non io: io avrò paura. Ho inciso il comando sullo scafo, così il Custode non dovrà chiedermelo.»"],
  tip:{t:"Ultima missione: raggiungi l'ondata 40 nel Vortice. Potenzia tutto quello che puoi."}},
 {id:'m15',ch:3,sec:3,t:'DESTROY',who:'venn',obj:{k:'wave',n:40},rw:{f:40000,n:15},
  b:['È il momento. Il cuore del Vuoto è davanti a te.','Non esitare per me. Ho aperto io questa porta: è giusto che si chiuda con me dentro.',"Raggiungi l'ondata 40 e pronuncia il comando."],
  go:'Pronuncia il comando, Custode.',win:'DESTROY.',
  dw:'venn',d:['Grazie, Custode.','La Frattura si sta chiudendo. Le Schegge si spengono una dopo l’altra e il cielo... il cielo torna intero.','Il Nucleo continuerà a brillare. Ricostruisci il mondo. E se il Vuoto tornasse... sai cosa fare.'],
  tip:{t:"Campagna completata! Ora la sfida è infinita: batti i tuoi record, scala la 🏆 Classifica di oggi e sfida gli altri Custodi nell'⚔️ Arena PvP."}}
];
function campS(){if(!S.camp)S.camp={i:0,done:{},deb:null};const c=S.camp;
  if(!c.init){c.init=1;// giocatori esistenti: le missioni di ondata/boss già superate col record vengono recuperate (senza premio)
    while(c.i<CAMP.length){const m=CAMP[c.i],b=S.best[m.sec]||0;const ok=(m.obj.k==='wave'&&b>=m.obj.n)||(m.obj.k==='boss'&&b>=11);if(!ok)break;c.done[m.id]=2;c.i++;}}
  return c;}
const campCur=()=>CAMP[campS().i]||null;
const campLocked=m=>m&&m.sec>1&&!T('sector'+m.sec);
function objTxt(o,short){const n=o.n;if(o.k==='wave')return short?`Ondata ${n}`:`Raggiungi l'ondata ${n}`;if(o.k==='kills')return short?`${n} nemici`:`Distruggi ${n} nemici in una partita`;
  if(o.k==='boss')return short?'Sconfiggi il boss':"Sconfiggi il boss dell'ondata 10";if(o.k==='time')return short?`Resisti ${n/60} min`:`Resisti ${n/60} minuti in una partita`;return '';}
function objProg(m){if(!R)return 0;const o=m.obj;if(o.k==='wave')return Math.min(1,R.wave/o.n);if(o.k==='kills')return Math.min(1,R.kills/o.n);if(o.k==='boss')return Math.min(1,(R.bossK||0)/o.n);if(o.k==='time')return Math.min(1,R.t/o.n);return 0;}
function objCount(m){const o=m.obj;if(o.k==='wave')return `${Math.min(R.wave,o.n)}/${o.n}`;if(o.k==='kills')return `${Math.min(R.kills,o.n)}/${o.n}`;if(o.k==='boss')return `${Math.min(R.bossK||0,o.n)}/${o.n}`;if(o.k==='time'){const s=Math.min(R.t,o.n)|0;return `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')} / ${o.n/60}:00`;}return '';}
const rwHtml=rw=>(rw.f?`<span class="rwF">+${fmt(rw.f)} ◇</span>`:'')+(rw.n?`<span class="rwN">+${rw.n} ✦</span>`:'');
const chapMis=ch=>CAMP.filter(m=>m.ch===ch);
function campCardHtml(){const c=campS(),m=campCur();
  if(!m){return `<div class="cpHead" style="--cc:#ffd54a"><div class="cpIc">🏆</div><div class="cpHT"><small>CAMPAGNA COMPLETATA</small><b>Assalto infinito</b></div><button class="cpLog" onclick="campLog()">📜 Diario</button></div>
    <div class="cpMis"><div class="cpObj">Il Vuoto è chiuso, ma le Schegge tornano sempre. Batti il tuo record e scala la classifica di oggi!</div></div>`;}
  const ch=CHAP[m.ch],ms=chapMis(m.ch),k=ms.indexOf(m),lock=campLocked(m),st=SECT[m.sec];
  return `<div class="cpHead" style="--cc:${ch.c}"><div class="cpIc">${ch.ic}</div><div class="cpHT"><small>CAPITOLO ${ch.r} · ${st.s.toUpperCase()}</small><b>${ch.n}</b></div><button class="cpLog" onclick="campLog()">📜 Diario</button></div>
   <div class="cpSteps" style="--cc:${ch.c}">${ms.map((x,i)=>`<i class="${c.done[x.id]?'ok':i===k?'cur':''}">${c.done[x.id]?'✓':i+1}</i>`).join('<b></b>')}</div>
   <div class="cpMis" style="--cc:${ch.c}"><div class="cpMt"><small>MISSIONE ${k+1}/${ms.length}</small><b>${m.t}</b></div>
    <div class="cpObj">🎯 ${objTxt(m.obj)}</div><div class="cpRw"><small>Ricompensa</small>${rwHtml(m.rw)}</div>
    ${lock?`<div class="cpLock">🔒 Per continuare sblocca la <b>${st.n}</b> nelle 🧬 Evoluzioni</div>`:''}</div>`;}
function campRender(){const el=$('campBody');if(!el)return;el.innerHTML=campCardHtml();const m=campCur(),pb=$('playBtn');if(!pb)return;
  if(!m)pb.innerHTML='<span class="mIc">▶</span><span class="mTx">ASSALTO INFINITO<small id="skipInfo"></small></span>';
  else if(campLocked(m))pb.innerHTML='<span class="mIc">🧬</span><span class="mTx">SBLOCCA LA GALASSIA<small id="skipInfo"></small></span>';
  else pb.innerHTML=`<span class="mIc">▶</span><span class="mTx">GIOCA MISSIONE<small id="skipInfo">${SECT[m.sec].n}</small></span>`;}
function campPlay(){const m=campCur();if(!m){startRun();return;}if(campLocked(m)){sfx('click');go('sTree');toast('🔒 Acquista il nodo della '+SECT[m.sec].n);return;}campBrief(m);}
function campFree(){sfx('click');startRun();}
// --- briefing con testo che si scrive da solo ---
let BRT=null;
function typeLines(el,lines,done){clearInterval(BRT);let li=0,ci=0;el.innerHTML='';let p=null;
  const fin=()=>{clearInterval(BRT);BRT=null;el.innerHTML=lines.map(l=>`<p>${l}</p>`).join('');if(done)done();};el.onclick=fin;
  BRT=setInterval(()=>{if(!el.isConnected){clearInterval(BRT);return;}if(li>=lines.length)return fin();if(!p){p=document.createElement('p');el.appendChild(p);}
    ci+=2;p.textContent=lines[li].slice(0,ci);if(ci%6===0)try{sfx('click');}catch(e){}if(ci>=lines[li].length){li++;ci=0;p=null;}},28);}
function whoHtml(w){const x=WHO[w]||WHO.nucleo;return `<div class="brPort" style="--wc:${x.c}"><span>${x.ic}</span></div><div class="brTx"><b style="color:${x.c}">${x.n}</b><div class="brLines" id="brLines"></div></div>`;}
function campBrief(m){sfx('click');const ch=CHAP[m.ch],ms=chapMis(m.ch),k=ms.indexOf(m),first=k===0;
  modal(`<div class="brief" style="--cc:${ch.c}">
    ${first?`<div class="brChapBig"><small>CAPITOLO ${ch.r}</small><b>${ch.n.toUpperCase()}</b><i>${ch.tag}</i></div>`:`<div class="brChap">CAPITOLO ${ch.r} · ${ch.n.toUpperCase()}</div>`}
    <div class="brTitle"><small>MISSIONE ${k+1}/${ms.length}</small>${m.t}</div>
    <div class="brComm">${whoHtml(m.who)}</div>
    <div class="brObj"><span>🎯</span><div><small>OBIETTIVO</small><b>${objTxt(m.obj)}</b><i>${SECT[m.sec].n} · puoi continuare a giocare anche dopo averlo completato</i></div></div>
    <div class="brRw"><small>RICOMPENSA</small>${rwHtml(m.rw)}</div>
    <button class="b3 red goMain" onclick="campGo()">🚀 PARTI</button><button class="goLink" onclick="hideModal()">Più tardi</button></div>`);
  setTimeout(()=>{const el=$('brLines');if(el)typeLines(el,m.b);},first?700:150);}
function campGo(){const m=campCur();hideModal();clearInterval(BRT);if(m){S.sector=m.sec;save();}startRun();}
// --- comunicazioni radio durante la partita ---
let COMMQ=[],COMMT=null;
function comm(w,txt,dur){if(!R||R.over)return;COMMQ.push([w,txt,dur||4.5]);if(!COMMT)commNext();}
function commNext(){const B=$('battle');if(!B||!R||!COMMQ.length){COMMT=null;const e=$('comm');if(e)e.classList.remove('on');return;}
  let e=$('comm');if(!e){e=document.createElement('div');e.id='comm';B.appendChild(e);}
  const [w,txt,dur]=COMMQ.shift(),x=WHO[w]||WHO.nucleo;e.style.setProperty('--wc',x.c);e.innerHTML=`<span class="cmP">${x.ic}</span><div><b>${x.n}</b><p>${txt}</p></div>`;e.classList.remove('on');void e.offsetWidth;try{battleLayout();}catch(er){}e.classList.add('on');
  try{sfx('click');}catch(er){}COMMT=setTimeout(()=>{e.classList.remove('on');COMMT=setTimeout(commNext,350);},dur*1000);}
function misPill(){if(!R||!R.mis)return;let p=$('misPill');const top=document.querySelector('#battle .bTop');if(!top)return;
  if(!p){p=document.createElement('div');p.id='misPill';p.onclick=()=>{const m=CAMP.find(x=>x.id===R.mis.id);if(m)comm(m.who,m.b[m.b.length-1],5);};top.appendChild(p);}
  const m=CAMP.find(x=>x.id===R.mis.id);if(!m)return;const pr=R.mis.done?1:objProg(m);
  const cls=R.mis.done?'done':'';if(p.className!==cls)p.className=cls;p.style.setProperty('--cc',CHAP[m.ch].c);
  const hh=R.mis.done?`<span>✓</span><b>${m.t}</b><small>completata · continua a farmare</small>`:`<span>🎯</span><b>${objTxt(m.obj,true)}</b><small>${objCount(m)}</small><i style="width:${Math.round(pr*100)}%"></i>`;if(p._h!==hh){p._h=hh;p.innerHTML=hh;}}
function misTick(){if(!R||!R.mis||R.over)return;const m=CAMP.find(x=>x.id===R.mis.id);if(!m)return;
  if(!R.mis.done){const pr=objProg(m);R.mis.p=pr;
    if(pr>=1)campComplete(m);
    else{if(pr>=0.5&&!R.mis.half&&m.obj.k!=='boss'){R.mis.half=1;comm(m.who,['Siamo a metà, Custode. Continua così!','Metà dell\'obiettivo raggiunto. Non mollare!'][Math.random()*2|0]);}
      if(R.waveBoss&&m.boss&&R.mis.bw!==R.wave){R.mis.bw=R.wave;comm(m.bossWho||m.who,m.boss,5);}}}
  if(R.hp<R.st.maxHp*0.25&&!R.mis.low){R.mis.low=1;comm('nucleo','Scafo critico! Allontanati dai nemici e potenzia la Vita!',4);}
  misPill();}
function campComplete(m){const c=campS();R.mis.done=true;c.done[m.id]=1;if(CAMP[c.i]&&CAMP[c.i].id===m.id)c.i++;c.deb=m.id;
  if(m.rw.f){S.frag+=m.rw.f;S.st.fragTot+=m.rw.f;}if(m.rw.n)S.nuc+=m.rw.n;save();
  R.banner={t:'✓ COMPLETATA',c:'#7dff6a',l:2.4,s:m.t+' · '+(m.rw.f?'+'+fmt(m.rw.f)+' ◇ ':'')+(m.rw.n?'+'+m.rw.n+' ✦':''),sc:'#ffd54a'};
  try{sfx('badge');buzz([60,40,60]);}catch(e){}comm(m.who,m.win,4);setTimeout(()=>comm('nucleo','Ricompensa ricevuta. Puoi continuare a combattere per altri frammenti, o tornare alla base per il rapporto.',5),300);}
// --- debriefing al ritorno in Home ---
function campDebrief(){const c=campS();if(R||!c.deb)return;const m=CAMP.find(x=>x.id===c.deb);c.deb=null;save();if(!m)return;
  const ch=CHAP[m.ch],nx=campCur(),endCh=!nx||nx.ch!==m.ch,tipBtn=m.tip.go?`<button class="b3 cyan goMain" onclick="hideModal();go('${m.tip.go}')">${m.tip.b||'Vai'}</button>`:'';
  modal(`<div class="brief deb" style="--cc:${ch.c}">
   ${endCh?`<div class="brChapBig done"><small>${nx?'CAPITOLO '+ch.r+' COMPLETATO':'CAMPAGNA COMPLETATA'}</small><b>${ch.n.toUpperCase()}</b><i>${nx?'Nuovo capitolo: '+CHAP[nx.ch].n:'Il Vuoto è chiuso'}</i></div>`:`<div class="brChap">✓ MISSIONE COMPLETATA</div>`}
   <div class="brTitle"><small>RAPPORTO DI MISSIONE</small>${m.t}</div>
   <div class="brComm">${whoHtml(m.dw)}</div>
   <div class="brRw"><small>OTTENUTO</small>${rwHtml(m.rw)}</div>
   <div class="brTip"><span>💡</span><p>${m.tip.t}</p></div>${tipBtn}
   ${nx?`<button class="b3 red goMain" onclick="campPlay()">▶ Prossima: ${nx.t}</button>`:''}<button class="goLink" onclick="hideModal();renderHome()">Chiudi</button></div>`);
  setTimeout(()=>{const el=$('brLines');if(el)typeLines(el,m.d);},endCh?700:200);try{sfx('badge');}catch(e){}}
function campLog(){sfx('click');const c=campS();let h='';
  for(const k of [1,2,3]){const ch=CHAP[k];h+=`<div class="clCh" style="--cc:${ch.c}"><span>${ch.ic}</span><b>Capitolo ${ch.r} · ${ch.n}</b></div>`;
    for(const m of chapMis(k)){const d=c.done[m.id],cur=campCur()===m;h+=`<button class="clM ${d?'ok':cur?'cur':'lock'}" style="--cc:${ch.c}" ${d?`onclick="campReread('${m.id}')"`:cur?`onclick="campPlay()"`:''}><span>${d?'✓':cur?'▶':'🔒'}</span><div><b>${d||cur?m.t:'???'}</b><small>${d?(d===2?'recuperata':'completata')+' · tocca per rileggere':cur?objTxt(m.obj):'Missione bloccata'}</small></div></button>`;}}
  modal(`<div class="clBox"><div class="ru" style="font-size:22px">📜 Diario di campagna</div><div class="small">${Object.keys(c.done).length}/${CAMP.length} missioni completate</div><div class="clList">${h}</div><button class="b3 goMain" onclick="hideModal()">Chiudi</button></div>`);}
function campReread(id){const m=CAMP.find(x=>x.id===id);if(!m)return;const ch=CHAP[m.ch];
  modal(`<div class="brief deb" style="--cc:${ch.c}"><div class="brChap">CAPITOLO ${ch.r} · ${ch.n.toUpperCase()}</div><div class="brTitle"><small>MISSIONE</small>${m.t}</div>
   <div class="brComm">${whoHtml(m.who)}</div><div class="brComm" id="brC2"></div><button class="b3 goMain" onclick="campLog()">‹ Diario</button></div>`);
  const el=$('brLines');if(el)el.innerHTML=m.b.map(l=>`<p>${l}</p>`).join('');const c2=$('brC2');if(c2){c2.innerHTML=whoHtml(m.dw).replace('id="brLines"','');c2.querySelector('.brLines').innerHTML=m.d.map(l=>`<p>${l}</p>`).join('');}}
// aggancio alla partita
(function(){const _sr=startRun;startRun=function(mpo){_sr.apply(this,arguments);try{COMMQ=[];clearTimeout(COMMT);COMMT=null;const e=$('comm');if(e)e.classList.remove('on');const p=$('misPill');if(p)p.remove();
  if(!mpo&&R&&!R.tut){const m=campCur();if(m&&R.sec===m.sec&&!campLocked(m)){R.mis={id:m.id};setTimeout(()=>{if(R&&R.mis)comm(m.who,m.go,4);},1400);misPill();}}
  perfRunStart();}catch(e){console.error(e);}};})();
(function(){const _fr=finishRun;finishRun=function(){const mi=R&&R.mis,m=mi&&CAMP.find(x=>x.id===mi.id),cnt=m&&!mi.done?objCount(m):'';_fr.apply(this,arguments);
  try{if(m){const box=document.querySelector('#ovBox .goBox .goTitle');if(box)box.insertAdjacentHTML('afterend',mi.done?`<div class="goMis ok">📖 Missione completata: <b>${m.t}</b><small>Rapporto disponibile in Home</small></div>`:`<div class="goMis">🎯 ${m.t}: <b>${cnt}</b><small>${objTxt(m.obj)} · riprova!</small></div>`);}}catch(e){}};})();
// impaginazione in battaglia: niente pannelli sovrapposti (anteprima ondata sotto la barra, radio in basso)
function battleLayout(){const B=$('battle');if(!B||!R)return;const br=B.getBoundingClientRect(),bt=B.querySelector('.bTop');
  let top=0;if(bt){const bar=bt.querySelector('.wavebar')||bt;let y=bar.getBoundingClientRect().bottom;const mp=$('misPill');if(mp&&mp.offsetParent)y=Math.max(y,mp.getBoundingClientRect().bottom);top=y-br.top+6;}
  const wp=$('wavePrev');if(wp&&top){const v=top+'px';if(wp.style.top!==v)wp.style.top=v;}
  const cm=$('comm');if(cm){let bottom=br.bottom;for(const id of ['upHint','upDrawer','abBtn','dmUi']){const el=$(id);if(el&&el.offsetParent){const r=el.getBoundingClientRect();if(r.height>0&&r.top<bottom&&r.top>br.top+br.height*0.45)bottom=r.top;}}
    const v=Math.max(top+70,bottom-br.top-cm.offsetHeight-10)+'px';if(cm.style.top!==v)cm.style.top=v;}}
setInterval(()=>{try{misTick();battleLayout();}catch(e){}},300);

// ======================= HOME: ogni elemento ha il suo spazio =======================
function homeLayout(){const H=$('sHome');if(!H||H.dataset.v17)return;H.dataset.v17=1;
  const top=H.querySelector('.topbar'),afk=$('afkCard'),hero=H.querySelector('.homeHero'),sec=$('secCard'),mode=H.querySelector('.modeRow'),pb=$('playBtn'),mp=$('mpBtn');
  H.querySelectorAll('.homeBtn').forEach(b=>{if((b.getAttribute('onclick')||'').indexOf('sTower')>=0)b.style.display='none';});// doppione della barra in basso
  // posta in alto
  const right=top.children[1];const mb=document.createElement('button');mb.id='mailBtn';mb.className='mailBtn';mb.onclick=openMail;mb.innerHTML='📬<i id="mailDot"></i>';top.insertBefore(mb,right);
  // account nel riquadro del profilo
  const chipTx=top.querySelector('.chip > div:last-child');if(chipTx&&!$('hAcc')){const a=document.createElement('div');a.id='hAcc';a.className='hAcc';chipTx.appendChild(a);}
  const avW=$('hAv');if(avW&&!$('hAvB')){const b=document.createElement('span');b.id='hAvB';b.className='hAvB';avW.appendChild(b);}
  // AFK subito sotto la barra
  const sl=(ic,t)=>{const d=document.createElement('div');d.className='hSec';d.innerHTML=`<span>${ic}</span>${t}`;return d;};
  top.after(afk);
  // campagna
  const cc=document.createElement('div');cc.id='campCard';cc.className='campCard';cc.innerHTML='<div id="campBody"></div><div class="cpAct"></div><div class="cpFree"></div>';
  hero.after(cc);cc.before(sl('📖','CAMPAGNA'));
  cc.querySelector('.cpAct').appendChild(pb);pb.setAttribute('onclick','campPlay()');pb.classList.add('cpPlay');
  const fr=cc.querySelector('.cpFree');fr.appendChild(sec);const fb=document.createElement('button');fb.className='cpFreeB';fb.innerHTML='⚔️ Partita libera';fb.onclick=campFree;fr.appendChild(fb);
  // multigiocatore
  cc.after(mode);mode.before(sl('🎮','MULTIGIOCATORE'));mode.classList.add('mpRow');
  if(mp)mp.innerHTML='<span class="mIc">⚔️</span><span class="mTx">ARENA ONLINE<small>PvP 1 vs 1 · Cooperativa · Amici · Chat</small></span><span class="mpGo">›</span>';
  // classifiche
  let dc=$('dlbCard');if(!dc){dc=document.createElement('div');dc.id='dlbCard';dc.className='dlbCard';dc.onclick=()=>openLb(DLB.tab==='pvp'?'pvp':'day');}
  mode.after(dc);dc.before(sl('🏆','CLASSIFICHE'));dc.onclick=()=>openLb(DLB.tab==='pvp'?'pvp':'day');
  afk.before(sl('⏳','EDIZIONE AFK'));}
function accProv(){const a=acctInfo();if(!a)return null;return a.prov||'email';}
const PROV={google:{n:'Google',ic:'<span class="pvG">G</span>'},facebook:{n:'Facebook',ic:'<span class="pvF">f</span>'},email:{n:'Email',ic:'<span class="pvE">✉</span>'}};
function homeExtras(){const p=accProv(),a=$('hAcc'),b=$('hAvB');
  if(a)a.innerHTML=p?`${PROV[p].ic}<span>${PROV[p].n} · salvato nel cloud</span>`:'<span class="pvGuest">!</span><span>Ospite · tocca per collegarti</span>';
  if(b){b.className='hAvB '+(p||'guest');b.innerHTML=p?PROV[p].ic:'';}
  mailBadge();campRender();}
(function(){const _rh=renderHome;renderHome=function(){_rh.apply(this,arguments);try{homeLayout();homeExtras();}catch(e){console.error(e);}};
  const _go=go;go=function(id){const r=_go.apply(this,arguments);try{if(id==='sHome'){const c=S.camp;if(c&&c.deb)setTimeout(campDebrief,450);mailFetch();}}catch(e){}return r;};})();
// ======================= CASELLA DI POSTA (comunicazioni alla comunità) =======================
// Messaggi locali + messaggi dal server (Firestore: collezione "news", campi t, b, ic, ts, nuc, frag).
const MAIL_LOCAL=[
 {id:'p190',ic:'⭐',t:'Novità della versione 1.9: Maestria delle navi',from:"NABBINATOR'S STUDIO",ts:'2026-11-26',
  b:"Ogni nave ora ha il suo livello (fino al 50) che sale giocando con lei.\n\n• Ogni livello: +0,5% danno e scafo per quella nave\n• Componenti Cannoni, Corazza e Reattore da potenziare con i frammenti\n• Abilità fino al rango VI (ricarica più rapida)\n• Aure di maestria Bronzo, Argento, Oro e Prisma\n• Nuclei ogni 5 livelli\n• Al livello 50: ASCESA, una stella ★ con +3% permanente, e si ricomincia\n\nLa trovi in 🚀 Navicella → ⭐ Maestria."},
 {id:'p180',ic:'⚔️',t:'Novità della versione 1.8',from:"NABBINATOR'S STUDIO",ts:'2026-11-25b',
  b:"• 🛡 Fazioni: scegli tra Ordine del Nucleo, Legione della Fucina e Figli del Vuoto\n• 🏰 Gilde online: solo membri della tua fazione, livelli, chat e vantaggi giornalieri\n• 🔥 Fenice, Leviatano e Sovrano completamente ridisegnati (ora acquistabili anche con i nuclei)\n• 🌑 Nuova skin Mitica ECLISSE\n• 🪪 Nuova carta del giocatore con stendardi, cornici e titoli\n• ⚔️ PvP: niente più monete nella raccolta. Completa i contratti (serie di uccisioni, raffiche, taglie) e scegli potenziamenti a tempo per il deathmatch"},
 {id:'w17',ic:'🎁',t:'Benvenuto, Custode!',from:"NABBINATOR'S STUDIO",ts:'2026-11-24',nuc:3,
  b:"Grazie per difendere il Nucleo insieme a noi!\n\nIn questa casella riceverai le comunicazioni della comunità: novità, eventi, manutenzioni e regali.\n\nEcco un piccolo regalo di benvenuto per iniziare: 3 nuclei ✦."},
 {id:'p170',ic:'🆕',t:'Novità della versione 1.7',from:"NABBINATOR'S STUDIO",ts:'2026-11-24',
  b:"• 📖 La campagna ora ha una trama: 3 capitoli e 15 missioni con briefing e rapporti\n• 🏟 Arene PvP: un colosseo intergalattico diverso per ogni lega\n• 🏆 Classifiche rinnovate con il cammino delle arene\n• 📬 Casella di posta\n• 👤 Profilo rinnovato con accesso Google e Facebook\n• ⚡ Grafica più fluida: la risoluzione si adatta al tuo telefono"}];
let MAIL={list:null,t:0,busy:false};
function mailS(){if(!S.mail)S.mail={rd:{},got:{}};return S.mail;}
async function mailFetch(force){if(MAIL.busy||(!force&&Date.now()-MAIL.t<300000))return;MAIL.busy=true;
  try{const res=await fsReq(':runQuery',{method:'POST',body:JSON.stringify({structuredQuery:{from:[{collectionId:'news'}],orderBy:[{field:{fieldPath:'ts'},direction:'DESCENDING'}],limit:30}})});
    MAIL.list=res.filter(x=>x.document).map(x=>{const f=x.document.fields,sv=k=>f[k]&&(f[k].stringValue||f[k].integerValue||f[k].timestampValue)||'';
      return {id:'n_'+x.document.name.split('/').pop(),ic:sv('ic')||'📢',t:sv('t')||'Comunicazione',b:String(sv('b')).replace(/\\n/g,'\n'),from:sv('from')||'Team Destroy',ts:sv('ts'),nuc:+sv('nuc')||0,frag:+sv('frag')||0};});MAIL.t=Date.now();}
  catch(e){MAIL.t=Date.now()-240000;}finally{MAIL.busy=false;mailBadge();}}
function mailAll(){const l=(MAIL.list||[]).concat(MAIL_LOCAL);return l.sort((a,b)=>String(b.ts).localeCompare(String(a.ts)));}
const mailGift=m=>(m.nuc||m.frag)&&!mailS().got[m.id];
function mailBadge(){const d=$('mailDot');if(!d)return;const s=mailS(),n=mailAll().filter(m=>!s.rd[m.id]||mailGift(m)).length;d.textContent=n||'';d.style.display=n?'flex':'none';}
const mailDate=ts=>{const d=new Date(ts);return isNaN(d)?'':d.toLocaleDateString('it-IT',{day:'2-digit',month:'short'});};
function openMail(){sfx('click');mailFetch();const s=mailS(),L=mailAll();
  modal(`<div class="mlBox"><div class="mlHead"><span>📬</span><div><b>Posta</b><small>Comunicazioni dalla comunità di Destroy</small></div></div>
   <div class="mlList">${L.map(m=>`<button class="mlIt ${s.rd[m.id]?'':'new'}" onclick="mailOpen('${m.id}')"><span class="mlIc">${m.ic}</span><div><b>${esc(m.t)}</b><small>${esc(m.from)} · ${mailDate(m.ts)}</small></div>${mailGift(m)?'<span class="mlGift">🎁</span>':s.rd[m.id]?'':'<span class="mlNew">NUOVO</span>'}</button>`).join('')||'<div class="small">Nessun messaggio</div>'}</div>
   <button class="b3 goMain" onclick="hideModal()">Chiudi</button></div>`);}
function mailOpen(id){const m=mailAll().find(x=>x.id===id);if(!m)return;mailS().rd[id]=1;save();mailBadge();sfx('click');
  modal(`<div class="mlBox"><div class="mlRead"><span class="mlIc big">${m.ic}</span><b>${esc(m.t)}</b><small>${esc(m.from)} · ${mailDate(m.ts)}</small></div>
   <div class="mlBody">${esc(m.b).replace(/\n/g,'<br>')}</div>
   ${(m.nuc||m.frag)?(mailGift(m)?`<button class="b3 red goMain" onclick="mailClaim('${id}')">🎁 Riscatta ${m.nuc?m.nuc+' ✦ ':''}${m.frag?fmt(m.frag)+' ◇':''}</button>`:'<div class="mlGot">✓ Regalo già riscattato</div>'):''}
   <button class="b3 goMain" onclick="openMail()">‹ Posta</button></div>`);}
function mailClaim(id){const m=mailAll().find(x=>x.id===id),s=mailS();if(!m||s.got[id])return;s.got[id]=1;if(m.nuc)S.nuc+=m.nuc;if(m.frag){S.frag+=m.frag;}save();sfx('badge');toast('🎁 Regalo riscattato!');mailOpen(id);try{renderHome();}catch(e){}}
// ======================= ACCESSO CON GOOGLE E FACEBOOK =======================
// Flusso OAuth a reindirizzamento (niente SDK esterni): il token torna nell'indirizzo e viene scambiato con
// Firebase Auth (accounts:signInWithIdp). Se il giocatore è ospite, l'account viene collegato allo stesso uid.
// Gli ID client si possono inserire qui oppure in Firestore: config/auth { google: "...", facebook: "..." }.
const AUTH_CFG={google:'',facebook:''};let AUTH_LOADED=false;
async function authCfg(){if(AUTH_LOADED)return AUTH_CFG;try{const d=await fsReq('/config/auth');const f=d.fields||{};if(f.google&&f.google.stringValue)AUTH_CFG.google=f.google.stringValue;if(f.facebook&&f.facebook.stringValue)AUTH_CFG.facebook=f.facebook.stringValue;AUTH_LOADED=true;}catch(e){}return AUTH_CFG;}
const oauthRedirect=()=>location.origin+location.pathname;
async function oauthStart(prov){sfx('click');
  if(typeof IS_APP!=='undefined'&&IS_APP){modal(`<div class="accBox"><div style="font-size:42px">${prov==='google'?'🟦':'📘'}</div><div class="ru" style="font-size:20px">Accesso con ${PROV[prov].n}</div><p class="small">Nell'app Android l'accesso con ${PROV[prov].n} arriva con il prossimo aggiornamento. Per ora collega la tua <b>email</b>: i progressi saranno salvati allo stesso modo e potrai aggiungere ${PROV[prov].n} in seguito.</p><button class="b3 red goMain" onclick="openAccount()">✉ Collega email</button><button class="goLink" onclick="hideModal()">Chiudi</button></div>`);return;}
  if(location.protocol==='file:'||/claudeusercontent|claude\.ai/.test(location.host)){toast('Accesso disponibile nella versione online del gioco');return;}
  toast('Collegamento a '+PROV[prov].n+'…');const cfg=await authCfg(),id=cfg[prov];
  if(!id){modal(`<div class="accBox"><div style="font-size:42px">🔧</div><div class="ru" style="font-size:20px">Accesso con ${PROV[prov].n} in attivazione</div><p class="small">Stiamo completando l'attivazione dell'accesso con ${PROV[prov].n}. Nel frattempo puoi salvare i progressi collegando la tua email.</p><button class="b3 red goMain" onclick="openAccount()">✉ Collega email</button><button class="goLink" onclick="hideModal()">Chiudi</button></div>`);return;}
  save();const st=prov+'.'+Math.random().toString(36).slice(2),nonce=Math.random().toString(36).slice(2);try{localStorage.setItem('destroy_oauth',st);}catch(e){}
  const ru=encodeURIComponent(oauthRedirect());
  location.href=prov==='google'?`https://accounts.google.com/o/oauth2/v2/auth?client_id=${encodeURIComponent(id)}&redirect_uri=${ru}&response_type=id_token&scope=openid%20email%20profile&nonce=${nonce}&state=${st}&prompt=select_account`
    :`https://www.facebook.com/v19.0/dialog/oauth?client_id=${encodeURIComponent(id)}&redirect_uri=${ru}&response_type=token&scope=public_profile,email&state=${st}`;}
async function oauthFinish(prov,tok){modal(`<div class="accBox"><div class="netRadar"><i></i><i></i><i></i><span>${prov==='google'?'G':'f'}</span></div><div class="ru" style="font-size:20px">Accesso con ${PROV[prov].n}…</div></div>`);
  try{await fbAuth();const body={postBody:(prov==='google'?'id_token=':'access_token=')+encodeURIComponent(tok)+'&providerId='+(prov==='google'?'google.com':'facebook.com'),requestUri:oauthRedirect(),returnSecureToken:true,returnIdpCredential:true};
    const guest=!acctInfo();if(guest&&FB.tok)body.idToken=FB.tok;
    let j=await idt('accounts:signInWithIdp',body),existing=false;
    if(j.errorMessage==='FEDERATED_USER_ID_ALREADY_LINKED'||j.errorMessage==='EMAIL_EXISTS'){delete body.idToken;j=await idt('accounts:signInWithIdp',body);existing=true;}
    if(j.needConfirmation)throw new Error('Questa email è già collegata con un altro metodo di accesso: entra con quello.');
    if(j.errorMessage)throw new Error(j.errorMessage);
    fbSetSession(j);localStorage.setItem(ACC_K,JSON.stringify({email:j.email||'',prov,name:j.displayName||'',photo:j.photoUrl||''}));
    if(S.prof&&(!S.prof.name||S.prof.name==='Giocatore')&&j.displayName){S.prof.name=String(j.displayName).split(' ')[0].slice(0,16);save();}
    const cs=existing?await cloudLoad():null;
    if(cs){const d=cs.data;modal(`<div class="accBox"><div class="accHero"><div class="accAv">☁️</div><div><div class="goTag">SALVATAGGIO TROVATO</div><b>${esc((d.prof&&d.prof.name)||'Giocatore')}</b></div></div>
      <div class="accOk">◇ ${fmt(d.frag||0)} frammenti · ✦ ${d.nuc||0} nuclei<br><small>Salvato il ${cs.t?new Date(cs.t).toLocaleString('it-IT'):'—'}</small></div>
      <p class="small">Caricarlo su questo telefono? I dati attuali verranno <b>sostituiti</b>.</p>
      <button class="b3 red goMain" onclick='cloudApply(${JSON.stringify(d).replace(/'/g,"&#39;")})'>Carica i miei progressi</button>
      <button class="b3 goMain" onclick="cloudSave(true).then(()=>{toast('Tenuti i dati di questo telefono');hideModal();go('sProfile');})">Tieni quelli di questo telefono</button></div>`);return;}
    await cloudSave(true);sfx('badge');hideModal();toast('✅ Collegato con '+PROV[prov].n+': progressi al sicuro!');go('sProfile');}
  catch(e){modal(`<div class="accBox"><div style="font-size:42px">⚠️</div><div class="ru" style="font-size:20px">Accesso non riuscito</div><p class="small">${esc(accErr(e))}</p><button class="b3 goMain" onclick="hideModal()">Chiudi</button></div>`);}}
(function(){const h=location.hash;if(!h||h.indexOf('state=')<0)return;const q=new URLSearchParams(h.slice(1)),st=q.get('state');let saved='';try{saved=localStorage.getItem('destroy_oauth')||'';}catch(e){}
  if(!st||st!==saved)return;try{localStorage.removeItem('destroy_oauth');history.replaceState(null,'',location.pathname+location.search);}catch(e){}
  const prov=st.split('.')[0],tok=q.get('id_token')||q.get('access_token');if(!tok){setTimeout(()=>toast('Accesso annullato'),1500);return;}
  setTimeout(()=>oauthFinish(prov,tok),1800);})();
// ======================= PROFILO GIOCATORE =======================
function profLayout(){const P=$('sProfile');if(!P||P.dataset.v17)return;P.dataset.v17=1;const old=P.querySelector('.card');if(old)old.classList.add('profOld');
  const hero=document.createElement('div');hero.id='profHero';P.insertBefore(hero,P.firstChild);
  const acc=document.createElement('div');acc.id='profAcc';hero.after(acc);
  const ver=document.createElement('div');ver.id='profVer';ver.className='profVer';P.insertBefore(ver,P.querySelector('.nav'));
  P.querySelectorAll('.card').forEach(c=>{if(c.querySelector('#pStats'))c.classList.add('profStatsC');if(c.querySelector('#pBadges'))c.classList.add('profBadgesC');});}
function profRender(){profLayout();const L=level(),got=BADGES.filter(b=>S.badges[b.id]);cupsInit();const c=S.cups.pvp|0,lg=league(c),li=LEAGUES.indexOf(lg),bw=Math.max(S.best[1]||0,S.best[2]||0,S.best[3]||0),cs=campS();
  const h=$('profHero');if(h){h.style.setProperty('--lc',lg.c);
   h.innerHTML=`<div class="phBan" style="background-image:url(${arenaThumb(li)})"><span class="phLg">${lg.ic} ${ARENAS[li].n}</span><button class="phMail" onclick="openMail()">📬</button></div>
   <div class="phAvW" onclick="nextAvatar()"><div class="phRing" style="--p:${(100*L.cur/L.need).toFixed(1)}"></div><div class="phAv">${AVATARS[S.prof.av%AVATARS.length]}</div><span class="phLv">${L.lv}</span><span class="phEd">✎</span></div>
   <input class="phName" maxlength="16" value="${esc(S.prof.name)}" onchange="setName(this.value);profRender()">
   <div class="phTitle">« ${got.length?got[got.length-1].n:'Recluta'} »</div>
   <div class="phXp"><div><i style="width:${100*L.cur/L.need}%"></i></div><small>Livello ${L.lv} · ${fmt(L.cur)} / ${fmt(L.need)} XP</small></div>
   <div class="phChips"><div><b style="color:${lg.c}">🏆 ${fmt(c)}</b><small>Coppe PvP</small></div><div><b>🌊 ${bw}</b><small>Miglior ondata</small></div><div><b>📖 ${Object.keys(cs.done).length}/${CAMP.length}</b><small>Campagna</small></div><div><b>🏅 ${got.length}</b><small>Badge</small></div></div>`;}
  profAccRender();
  const v=$('profVer');if(v)v.innerHTML=`<b>DESTROY: battili tutti!</b><span>Versione ${GAME_VER} · build ${GAME_BUILD}</span><small>© 2026 NABBINATOR'S STUDIO · Tutti i diritti riservati</small>`;}
function profAccRender(){const a=$('profAcc');if(a){const p=accProv(),ai=acctInfo(),last=+localStorage.getItem('destroy_cs')||0;
   a.innerHTML=p?`<div class="paHead"><span class="paIc ${p}">${PROV[p].ic}</span><div><small>ACCOUNT COLLEGATO</small><b>${PROV[p].n}</b><i>${esc(ai.email||ai.name||'')}</i></div><span class="paOk">☁️</span></div>
     <div class="paNote">✅ Progressi salvati nel cloud${last?' · ultimo salvataggio '+new Date(last).toLocaleString('it-IT',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}):''}</div>
     <div class="paRow"><button class="paB" onclick="accSaveNow()">☁️ Salva ora</button><button class="paB ghost" onclick="accLogoutAsk()">Esci</button></div>`
    :`<div class="paHead"><span class="paIc guest">👤</span><div><small>PROFILO OSPITE</small><b>Progressi solo su questo telefono</b><i>Collega un account per non perderli mai</i></div></div>
     <button class="paLogin g" onclick="oauthStart('google')"><span class="pvG">G</span>Accedi con Google</button>
     <button class="paLogin f" onclick="oauthStart('facebook')"><span class="pvF">f</span>Accedi con Facebook</button>
     <button class="paLogin e" onclick="openAccount()"><span class="pvE">✉</span>Usa la tua email</button>`;}}
(function(){const _rp=renderProfile;renderProfile=function(){_rp.apply(this,arguments);try{profRender();}catch(e){console.error(e);}};})();
// ======================= PRESTAZIONI =======================
// 1) la pulsazione a ritmo di musica cambiava una variabile CSS sulla radice del documento a ogni frame
//    (ricalcolo dello stile di tutta la pagina): ora agisce solo sulla schermata visibile, max 30 volte al secondo.
// 2) risoluzione dinamica della battaglia: se il telefono scende sotto ~42 fps la risoluzione si abbassa
//    a scatti di 0,25 (fino a 1x) e risale quando torna fluido; il livello giusto viene ricordato.
let BEAT={t:0,host:null,v:-1};
beatFrame=function(now){requestAnimationFrame(beatFrame);const dt=Math.min(0.05,(now-beatLast)/1000||0);beatLast=now;
  if(AU.c&&AU.mode!=='pause'&&S.opt.music){const ct=AU.c.currentTime;while(AU.kq.length&&AU.kq[0][0]<=ct){AU.pulse=Math.max(AU.pulse,AU.kq.shift()[1]);}}else AU.kq.length=0;
  AU.pulse*=Math.exp(-dt*7);if(AU.pulse<0.01)AU.pulse=0;musUpdate();
  if(now-BEAT.t<33)return;BEAT.t=now;
  const host=R?$('battle'):document.getElementById(curScreen);if(!host)return;
  if(host!==BEAT.host){if(BEAT.host){BEAT.host.style.removeProperty('--beat');BEAT.host.style.removeProperty('--glow');}BEAT.host=host;BEAT.v=-1;}
  const v=(R&&PERF.low)?0:Math.round(AU.pulse*20)/20;if(v!==BEAT.v){BEAT.v=v;host.style.setProperty('--beat',v);host.style.setProperty('--glow',(6+v*22)+'px');}};
try{document.documentElement.style.removeProperty('--beat');document.documentElement.style.removeProperty('--glow');}catch(e){}
const PERF={ema:16,lowT:0,hiT:0,last:0,low:false,max:Math.min(2,devicePixelRatio||1)};
function perfSetDpr(d){d=Math.max(1,Math.min(PERF.max,Math.round(d*4)/4));if(cv._d===d)return;cv._d=d;cv.width=Math.round(VW*d);cv.height=Math.round(VH*d);try{localStorage.setItem('destroy_dpr',String(d));}catch(e){}}
function perfRunStart(){PERF.ema=16;PERF.lowT=PERF.hiT=0;PERF.low=false;const sd=+localStorage.getItem('destroy_dpr');if(sd)perfSetDpr(sd);}
(function perfLoop(now){requestAnimationFrame(perfLoop);const dt=now-(PERF.last||now);PERF.last=now;if(!R||R.paused||R.over||document.hidden||dt>250||dt<=0)return;
  PERF.ema+=(dt-PERF.ema)*0.06;const d=cv._d||1;
  if(PERF.ema>24){PERF.lowT+=dt;PERF.hiT=0;}else if(PERF.ema<15.5){PERF.hiT+=dt;PERF.lowT=0;}else{PERF.lowT=Math.max(0,PERF.lowT-dt);PERF.hiT=0;}
  if(PERF.lowT>1500){PERF.lowT=0;if(d>1){perfSetDpr(d-0.25);PERF.ema=18;}else PERF.low=true;}
  else if(PERF.hiT>9000){PERF.hiT=0;PERF.low=false;if(d<PERF.max)perfSetDpr(d+0.25);}
  if(PERF.low&&R.fx&&R.fx.length>140)R.fx.splice(0,R.fx.length-140);})(performance.now());

// ======================= ARENE PVP: un colosseo intergalattico per ogni lega =======================
const ARENAS=[
 {n:'Colosseo di Ruggine',s:'Deserti rossi di Marte',sky:['#2c0e08','#070203'],st:'#5a3424',st2:'#7a4a30',ac:'#ff8a3d',fl:['#3a2218','#1a0c08'],fx:'planet',pc:['#ff7a4a','#5a1a0a']},
 {n:'Arena del Gelo',s:'Luna ghiacciata di Europa',sky:['#0a1a30','#02060e'],st:'#3e4e66',st2:'#5a7090',ac:'#bfe8ff',fl:['#203048','#0a1222'],fx:'ring',pc:['#dff4ff','#3a6a9a']},
 {n:'Anfiteatro Solare',s:'In orbita attorno a una stella',sky:['#2a1804','#080400'],st:'#6a5220',st2:'#8a6c2c',ac:'#ffd54a',fl:['#3a2c10','#1a1204'],fx:'sun',pc:['#fff3b0','#ff9a1a']},
 {n:'Cupola di Cristallo',s:'Fra i cristalli di Titano',sky:['#03202a','#01080c'],st:'#24525e',st2:'#347684',ac:'#7fe7ff',fl:['#123a44','#06161c'],fx:'crystal',pc:['#9ff4ff','#1a6a7a']},
 {n:'Colosseo Nebulare',s:'Nel cuore di una nebulosa',sky:['#180a32','#05020e'],st:'#3e2a6a',st2:'#5a3e92',ac:'#b48bff',fl:['#261a48','#0e081e'],fx:'nebula',pc:['#e0c8ff','#5a2ab0']},
 {n:'Trono del Vuoto',s:'Sull’orlo di un buco nero',sky:['#14030f','#020001'],st:'#3a1030',st2:'#5a1a4a',ac:'#ff5ab4',fl:['#2a0a22','#0e020a'],fx:'hole',pc:['#ffd0ec','#ff2a8a']}];
function arenaPaint(c,w,h,ai,full){const A=ARENAS[ai]||ARENAS[0],r=rnd(777+ai*131),cx=w/2,cy=h*(full?0.6:0.62),rx=w*0.46,ry=h*(full?0.24:0.22);
  // cielo
  let gr=c.createLinearGradient(0,0,0,h);gr.addColorStop(0,A.sky[0]);gr.addColorStop(1,A.sky[1]);c.fillStyle=gr;c.fillRect(0,0,w,h);
  c.globalCompositeOperation='lighter';
  for(let i=0;i<(full?220:90);i++){c.globalAlpha=0.25+r()*0.6;c.fillStyle=r()>0.85?A.ac:'#fff';const z=r()>0.95?1.6:0.8;c.fillRect(r()*w,r()*h*0.6,z,z);}c.globalAlpha=1;
  const fx=w*0.78,fy=h*0.14,fr=Math.min(w,h)*0.11;
  if(A.fx==='nebula'||A.fx==='crystal'){for(let i=0;i<6;i++){const x=r()*w,y=r()*h*0.45,R2=w*(0.15+r()*0.2);gr=c.createRadialGradient(x,y,0,x,y,R2);gr.addColorStop(0,(i%2?A.ac:A.pc[1])+'55');gr.addColorStop(1,'#0000');c.fillStyle=gr;c.fillRect(x-R2,y-R2,R2*2,R2*2);}}
  if(A.fx==='sun'){gr=c.createRadialGradient(fx,fy,0,fx,fy,fr*3.2);gr.addColorStop(0,'#fffbe0');gr.addColorStop(0.18,A.pc[1]+'ee');gr.addColorStop(1,'#0000');c.fillStyle=gr;c.fillRect(fx-fr*3.2,fy-fr*3.2,fr*6.4,fr*6.4);}
  if(A.fx==='hole'){gr=c.createRadialGradient(fx,fy,fr*0.6,fx,fy,fr*2.6);gr.addColorStop(0,A.pc[1]+'cc');gr.addColorStop(1,'#0000');c.fillStyle=gr;c.fillRect(fx-fr*3,fy-fr*3,fr*6,fr*6);
    c.strokeStyle=A.pc[0];c.lineWidth=fr*0.22;c.globalAlpha=0.8;c.beginPath();c.ellipse(fx,fy,fr*2.2,fr*0.42,-0.2,0,7);c.stroke();c.globalAlpha=1;}
  c.globalCompositeOperation='source-over';
  if(A.fx==='planet'||A.fx==='ring'){gr=c.createRadialGradient(fx-fr*0.4,fy-fr*0.4,fr*0.1,fx,fy,fr);gr.addColorStop(0,A.pc[0]);gr.addColorStop(1,A.pc[1]);c.fillStyle=gr;c.beginPath();c.arc(fx,fy,fr,0,7);c.fill();
    if(A.fx==='ring'){c.strokeStyle=A.pc[0]+'aa';c.lineWidth=fr*0.12;c.beginPath();c.ellipse(fx,fy,fr*1.9,fr*0.42,-0.35,0,7);c.stroke();}}
  if(A.fx==='hole'){c.fillStyle='#000';c.beginPath();c.arc(fx,fy,fr*0.6,0,7);c.fill();}
  if(A.fx==='crystal'){for(let i=0;i<7;i++){const x=w*0.05+r()*w*0.9,y=h*0.32+r()*h*0.1,s=10+r()*26;c.fillStyle=A.ac+'55';c.strokeStyle=A.ac;c.lineWidth=1;c.beginPath();c.moveTo(x,y-s*1.8);c.lineTo(x+s*0.4,y);c.lineTo(x-s*0.4,y);c.closePath();c.fill();c.stroke();}}
  // gradinate (dall'esterno verso l'interno)
  const N=full?8:6,step=w*0.065;
  for(let k=N;k>=1;k--){const kx=rx+k*step,ky=ry+k*step*0.62,kc=cy-k*h*0.016;
    c.fillStyle=k%2?A.st:A.st2;c.beginPath();c.ellipse(cx,kc,kx,ky,0,0,7);c.fill();
    c.strokeStyle='#0006';c.lineWidth=1.5;c.beginPath();c.ellipse(cx,kc,kx,ky,0,0,7);c.stroke();
    // pubblico
    const n=full?90+k*14:40+k*6;for(let i=0;i<n;i++){const a=r()*Math.PI*2,f=0.84+r()*0.13,x=cx+Math.cos(a)*kx*f,y=kc+Math.sin(a)*ky*f;if(y<0||y>h)continue;
      const cc=r();c.fillStyle=cc<0.25?A.ac:cc<0.45?'#ff3d6a':cc<0.65?'#45e9ff':cc<0.8?'#ffffff':'#ffd54a';c.globalAlpha=0.55+r()*0.45;c.fillRect(x,y,full?2.2:1.6,full?2.6:1.8);}c.globalAlpha=1;}
  // muro esterno con archi e pilastri (lato lontano)
  {const kx=rx+(N+0.6)*step,ky=ry+(N+0.6)*step*0.62,kc=cy-(N+0.6)*h*0.016,hh=h*0.07;
   for(let i=0;i<=26;i++){const a=Math.PI+i/26*Math.PI,x=cx+Math.cos(a)*kx,y=kc+Math.sin(a)*ky;c.fillStyle=A.st2;c.fillRect(x-4,y-hh,8,hh);
     if(i<26){const a2=Math.PI+(i+0.5)/26*Math.PI,x2=cx+Math.cos(a2)*kx,y2=kc+Math.sin(a2)*ky;c.fillStyle=A.ac+'99';c.beginPath();c.ellipse(x2,y2-hh*0.55,3.2,hh*0.3,0,0,7);c.fill();}}
   c.fillStyle=A.st;c.beginPath();c.ellipse(cx,kc-hh,kx,ky,0,Math.PI,Math.PI*2);c.lineTo(cx+kx+6,kc-hh-4);c.lineWidth=6;c.strokeStyle=A.st;c.stroke();
   // stendardi
   for(let i=1;i<8;i++){const a=Math.PI+i/8*Math.PI,x=cx+Math.cos(a)*kx,y=kc+Math.sin(a)*ky-hh;c.fillStyle=i%2?A.ac:'#ff3d6a';c.beginPath();c.moveTo(x-6,y);c.lineTo(x+6,y);c.lineTo(x,y+hh*0.9);c.closePath();c.fill();}
   // torri dei riflettori
   for(const s of [-1,1]){const x=cx+s*kx*0.86,y=kc-ky*0.5;c.fillStyle='#0008';c.fillRect(x-2,y-hh*1.6,4,hh*2.2);c.globalCompositeOperation='lighter';
     gr=c.createRadialGradient(x,y-hh*1.6,0,x,y-hh*1.6,w*0.08);gr.addColorStop(0,'#ffffff');gr.addColorStop(0.2,A.ac+'aa');gr.addColorStop(1,'#0000');c.fillStyle=gr;c.fillRect(x-w*0.08,y-hh*1.6-w*0.08,w*0.16,w*0.16);c.globalCompositeOperation='source-over';}}
  // campo di battaglia
  gr=c.createRadialGradient(cx,cy,0,cx,cy,rx);gr.addColorStop(0,A.fl[0]);gr.addColorStop(1,A.fl[1]);c.fillStyle=gr;c.beginPath();c.ellipse(cx,cy,rx,ry,0,0,7);c.fill();
  c.save();c.beginPath();c.ellipse(cx,cy,rx,ry,0,0,7);c.clip();c.strokeStyle=A.ac+'22';c.lineWidth=1;
  for(let i=1;i<6;i++){c.beginPath();c.ellipse(cx,cy,rx*i/6,ry*i/6,0,0,7);c.stroke();}
  for(let i=0;i<16;i++){const a=i/16*Math.PI*2;c.beginPath();c.moveTo(cx,cy);c.lineTo(cx+Math.cos(a)*rx,cy+Math.sin(a)*ry);c.stroke();}
  c.fillStyle='#45e9ff10';c.fillRect(0,0,cx,h);c.fillStyle='#ffb44a10';c.fillRect(cx,0,w,h);c.restore();
  c.strokeStyle=A.ac;c.lineWidth=2.5;c.shadowColor=A.ac;c.shadowBlur=12;c.beginPath();c.ellipse(cx,cy,rx,ry,0,0,7);c.stroke();c.shadowBlur=0;
  // vignettatura
  gr=c.createRadialGradient(cx,h*0.55,Math.min(w,h)*0.3,cx,h*0.55,Math.max(w,h)*0.75);gr.addColorStop(0,'#0000');gr.addColorStop(1,'#000a');c.fillStyle=gr;c.fillRect(0,0,w,h);}
const ARTH={};
function arenaThumb(ai){if(ARTH[ai])return ARTH[ai];try{const c=document.createElement('canvas');c.width=360;c.height=170;arenaPaint(c.getContext('2d'),360,170,ai,false);ARTH[ai]=c.toDataURL('image/jpeg',0.82);}catch(e){ARTH[ai]='';}return ARTH[ai];}
// sfondo della battaglia PvP: il colosseo della lega (la più alta fra i due giocatori nel PvP online)
let ARC={key:'',c:null};
function arenaIdx(){cupsInit();let c=S.cups.pvp|0;try{if(R&&R.net&&NET.opInfo&&NET.opInfo.c)c=Math.max(c,NET.opInfo.c|0);}catch(e){}return LEAGUES.indexOf(league(c));}
function arenaGround(cw,ch){if(R.arenaI==null){R.arenaI=arenaIdx();R.arT=0;}const ai=R.arenaI,A=ARENAS[ai],key=ai+'_'+cw+'_'+ch;
  if(ARC.key!==key){ARC.key=key;ARC.c=document.createElement('canvas');ARC.c.width=cw*2;ARC.c.height=ch*2;const c=ARC.c.getContext('2d');c.scale(2,2);arenaPaint(c,cw,ch,ai,true);}
  const t=performance.now()/1000;g.drawImage(ARC.c,shX-4,shY-4,cw+8,ch+8);
  // fasci di luce dei riflettori e flash del pubblico
  g.save();g.globalCompositeOperation='lighter';
  for(const s of [-1,1]){const x0=cw/2+s*cw*0.52,y0=ch*0.2,a=Math.PI/2+s*0.5+Math.sin(t*0.6+s)*0.35,L=ch*0.9,sp=0.11;
    const gr=g.createLinearGradient(x0,y0,x0+Math.cos(a)*L,y0+Math.sin(a)*L);gr.addColorStop(0,A.ac+'55');gr.addColorStop(1,A.ac+'00');g.fillStyle=gr;
    g.beginPath();g.moveTo(x0+shX,y0+shY);g.lineTo(x0+Math.cos(a-sp)*L+shX,y0+Math.sin(a-sp)*L+shY);g.lineTo(x0+Math.cos(a+sp)*L+shX,y0+Math.sin(a+sp)*L+shY);g.closePath();g.fill();}
  g.fillStyle='#fff';for(let i=0;i<5;i++){const a=Math.PI+Math.random()*Math.PI,f=1.25+Math.random()*0.5;g.globalAlpha=Math.random();g.fillRect(cw/2+Math.cos(a)*cw*0.46*f+shX,ch*0.6+Math.sin(a)*ch*0.24*f-ch*0.05+shY,2,2);}
  g.globalAlpha=1;g.restore();
  // campo nel mondo: anelli che si muovono con la telecamera
  const mx=R.pvMid!=null?R.pvMid:R.tx,mz=R.pvZ!=null?R.pvZ:R.ty,pu=0.5+0.5*Math.sin(t*3);
  groundCircle(mx,mz,430,0,A.ac+(pu>0.5?'aa':'77'),null,3,64);groundCircle(mx,mz,300,0,A.ac+'33',null,1.5,48);groundCircle(mx,mz,70,0,A.ac+'88',A.ac+'14',2,32);
  // presentazione dell'arena
  R.arT=(R.arT||0)+1/60;if(R.arT<3.2){const a=Math.min(1,R.arT*2,(3.2-R.arT)*2);g.save();g.globalAlpha=a;g.textAlign='center';g.fillStyle='#000a';g.fillRect(0,ch*0.34,cw,70);
    g.font="13px 'Russo One',sans-serif";g.fillStyle=A.ac;g.fillText(LEAGUES[ai].ic+' ARENA '+(ai+1)+' · LEGA '+LEAGUES[ai].n.toUpperCase(),cw/2,ch*0.34+22);
    g.font="24px 'Russo One',sans-serif";g.fillStyle='#fff';g.shadowColor=A.ac;g.shadowBlur=14;g.fillText(A.n.toUpperCase(),cw/2,ch*0.34+50);g.restore();}}
(function(){const _dg=drawGround;drawGround=function(cw,ch,sec){if(R&&(R.net||R.pvp)){try{return arenaGround(cw,ch);}catch(e){console.error(e);}}return _dg.apply(this,arguments);};})();
// ======================= CLASSIFICHE (cuore del gioco) =======================
function lbPod(L,unit){const ord=[1,0,2];return `<div class="dlbPod">${ord.map(i=>{const p=L[i];if(!p)return `<div class="dlbP p${i} empty"><div class="dlbPA">?</div><div class="dlbPB"><b>${i+1}</b></div></div>`;const me=p.uid===FB.uid;
  return `<div class="dlbP p${i}${me?' me':''}">${i===0?'<div class="dlbCrown">👑</div>':''}<div class="dlbPA" style="--h:${dlbHue(p.uid)}">${dlbIni(p.name)}</div><div class="dlbPN">${dlbEsc(p.name)}</div><div class="dlbPB"><span>${DLB_MED[i]}</span><b>${unit(p)}</b></div></div>`;}).join('')}</div>`;}
function lbRowX(p,i,unit,lab,extra){const me=p.uid===FB.uid;return `<div class="dlbRow${me?' me':''}${i<3?' top'+i:''}"><span class="dlbPos">${i<3?DLB_MED[i]:'#'+(i+1)}</span><span class="dlbAv" style="--h:${dlbHue(p.uid)}">${dlbIni(p.name)}</span><span class="dlbName">${dlbEsc(p.name)}${me?' <small>TU</small>':''}${extra?extra(p):''}</span><span class="dlbW"><small>${lab}</small>${unit(p)}</span></div>`;}
function lbRoad(c){const li=LEAGUES.indexOf(league(c));return `<div class="lbRoad">${LEAGUES.map((x,i)=>`<div class="lbAr ${i<li?'past':i===li?'cur':'lock'}" style="--lc:${x.c}"><div class="lbArImg" style="background-image:url(${arenaThumb(i)})">${i>li?'<span>🔒</span>':''}</div><b>${x.ic} ${ARENAS[i].n}</b><small>${i===li?'SEI QUI':fmt(x.m)+' 🏆'}</small></div>`).join('')}</div>`;}
function openLb(tab){if(tab)LB_TAB=tab;if(['pvp','coop','day'].indexOf(LB_TAB)<0)LB_TAB='pvp';cupsInit();sfx('click');const mode=LB_TAB;
  const tabs=`<div class="lbTabs3"><button class="${mode==='pvp'?'on':''}" onclick="openLb('pvp')">⚔️ PvP</button><button class="${mode==='coop'?'on':''}" onclick="openLb('coop')">🤝 Coop</button><button class="${mode==='day'?'on':''}" onclick="openLb('day')">🌊 Oggi</button></div>`;
  let head='';
  if(mode==='day'){const m=dlbMine();head=`<div class="lbHero day"><div class="lbHT"><small>CAMPAGNA · SI AZZERA TRA ${dlbLeft()}</small><b>Classifica di oggi</b><i>Ondata più alta raggiunta oggi</i></div><div class="lbHS"><b>${m.w?'🌊 '+m.w:'—'}</b><small>il tuo record</small></div></div>`;}
  else{const c=S.cups[mode]|0,l=league(c),li=LEAGUES.indexOf(l),nx=nextLeague(c),fr=nx?(c-l.m)/(nx.m-l.m):1;
    head=`<div class="lbHero" style="--lc:${l.c};background-image:linear-gradient(180deg,#0000 30%,#05020ee6),url(${arenaThumb(li)})"><div class="lbHT"><small>${mode==='pvp'?'ARENA '+(li+1)+' · '+ARENAS[li].s.toUpperCase():'COOPERATIVA'}</small><b>${l.ic} ${mode==='pvp'?ARENAS[li].n:'Lega '+l.n}</b>
      <div class="lbBar"><i style="width:${fr*100}%"></i></div><i>${nx?`${fmt(nx.m-c)} coppe per ${nx.ic} ${nx.n}`:'Lega massima raggiunta!'}</i></div><div class="lbHS"><b>🏆 ${fmt(c)}</b><small>coppe</small></div></div>
      <div class="lbStats">${mode==='pvp'?`<span><b>${S.cups.pvpW}</b>Vittorie</span><span><b>${S.cups.pvpL}</b>Sconfitte</span><span><b>${S.cups.pvpW+S.cups.pvpL?Math.round(100*S.cups.pvpW/(S.cups.pvpW+S.cups.pvpL))+'%':'—'}</b>Vinte</span><span><b>${fmt(S.cups.bestPvp)}</b>Record</span>`:`<span><b>${S.cups.coopN}</b>Partite</span><span><b>${fmt(S.cups.bestCoop)}</b>Record</span>`}</div>
      ${mode==='pvp'?`<div class="lbSub">🏟 Cammino delle arene</div>${lbRoad(c)}`:''}`;}
  modal(`<div class="lbBox2">${tabs}${head}<div class="lbSub">🌍 Classifica mondiale</div><div id="lbList2" class="dlbFull"><div class="dlbEmpty"><span class="dlbSpin"></span> Caricamento…</div></div>
    ${mode==='pvp'?'<button class="b3 red goMain" onclick="openPvp()">⚔️ Gioca PvP online</button>':mode==='coop'?'<button class="b3 cyan goMain" onclick="openCoop()">🤝 Gioca in cooperativa</button>':'<button class="b3 red goMain" onclick="hideModal();campPlay()">▶ Gioca la campagna</button>'}
    <button class="b3 goMain" onclick="hideModal()">Chiudi</button></div>`);
  setTimeout(()=>{const r=document.querySelector('.lbAr.cur');if(r)r.scrollIntoView({inline:'center',block:'nearest'});},60);
  const done=(L,unit,lab,extra,err)=>{const el=$('lbList2');if(!el||LB_TAB!==mode)return;if(!L){el.innerHTML=`<div class="dlbEmpty">${err}</div>`;return;}if(!L.length){el.innerHTML='<div class="dlbEmpty">🚀 Nessuno in classifica: prendi il primo posto!</div>';return;}
    const me=L.findIndex(p=>p.uid===FB.uid);el.innerHTML=lbPod(L,unit)+L.slice(3).map((p,i)=>lbRowX(p,i+3,unit,lab,extra)).join('')+(me<0&&mode!=='day'?lbRowX({uid:FB.uid,name:S.prof.name,cups:S.cups[mode]|0},49,unit,lab,extra).replace('#50','50+'):'');};
  if(mode==='day'){dlbSubmit().then(()=>dlbLoad(true)).then(L=>{done(L,p=>'🌊 '+p.wave,'ONDATA',p=>` <i class="lbSec">${['','🌌','🪐','🌀'][p.sec]||''}</i>`,dlbErrMsg());try{dlbCard();}catch(e){}});}
  else lbSubmit(mode).then(()=>lbTop(mode)).then(L=>done(L,p=>'🏆 '+fmt(p.cups),'COPPE',p=>` <i class="lbSec">${league(p.cups).ic}</i>`)).catch(()=>done(null,0,0,0,'📡 Server non raggiungibile in questo momento. Le tue coppe restano salvate.'));}
openDailyLb=function(){openLb('day');};

(function(){const s=document.createElement('style');s.id='v17css';s.textContent=`
/* ---- HOME ---- */
#sHome{gap:8px}
#sHome .hSec{display:flex;align-items:center;gap:6px;font-family:'Russo One',sans-serif;font-size:11px;letter-spacing:2px;color:#9fe8ffcc;margin:6px 4px -2px}
#sHome .hSec span{font-size:13px}
#sHome .hSec:after{content:'';flex:1;height:1px;background:linear-gradient(90deg,#45e9ff55,transparent)}
#hCup{display:none!important}
#sHome .topbar{gap:8px}
#sHome .topbar .chip{flex:1;min-width:0}
#sHome .topbar .chip>div:last-child{min-width:0;flex:1}
.hAcc{display:flex;align-items:center;gap:5px;font-size:10px;color:#ffffffd0;margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.hAcc span:last-child{overflow:hidden;text-overflow:ellipsis}
#hAv{position:relative}
.hAvB{position:absolute;right:-5px;bottom:-5px;width:18px;height:18px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:11px;box-shadow:0 0 0 2px #2a0d4d}
.hAvB.guest{display:none}
.pvG,.pvF,.pvE,.pvGuest{display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px;border-radius:50%;font:900 11px/1 Arial,sans-serif;flex:none}
.pvG{background:#fff;color:#4285f4}.pvF{background:#1877f2;color:#fff;font-size:12px}.pvE{background:#ffd54a;color:#3a2400;font-size:9px}.pvGuest{background:#ff4d6d;color:#fff}
.hAvB .pvG,.hAvB .pvF,.hAvB .pvE{width:18px;height:18px}
.mailBtn{position:relative;width:46px;height:46px;flex:none;border-radius:14px;border:1px solid #45e9ff55;background:linear-gradient(160deg,#20306a,#120c34);font-size:22px;box-shadow:0 4px 0 #070a20,0 0 14px #45e9ff22;color:#fff;cursor:pointer}
.mailBtn i{position:absolute;top:-6px;right:-6px;min-width:18px;height:18px;padding:0 4px;box-sizing:border-box;border-radius:9px;background:#ff2d6f;color:#fff;font:700 11px/18px sans-serif;font-style:normal;display:none;align-items:center;justify-content:center;box-shadow:0 0 10px #ff2d6f;animation:mlPulse 1.6s infinite}
@keyframes mlPulse{50%{transform:scale(1.15)}}
#sHome .homeHero{height:170px}
.campCard{position:relative;border-radius:20px;padding:12px;background:linear-gradient(160deg,rgba(30,26,80,.9),rgba(10,8,30,.95));border:1px solid #45e9ff33;box-shadow:0 8px 24px #0008,inset 0 1px 0 #ffffff14;overflow:hidden}
.cpHead{display:flex;align-items:center;gap:10px}
.cpIc{width:46px;height:46px;border-radius:14px;display:flex;align-items:center;justify-content:center;font-size:26px;background:radial-gradient(circle at 30% 30%,var(--cc),#0000 75%),#0006;box-shadow:0 0 18px color-mix(in srgb,var(--cc) 45%,transparent);flex:none}
.cpHT{flex:1;min-width:0}.cpHT small{display:block;font-size:10px;letter-spacing:1.5px;color:var(--cc);font-weight:700}.cpHT b{font-family:'Russo One',sans-serif;font-size:18px;color:#fff}
.cpLog{border:1px solid #ffffff22;background:#ffffff10;color:#fff;border-radius:10px;padding:6px 8px;font-size:11px;cursor:pointer;flex:none}
.cpSteps{display:flex;align-items:center;margin:10px 2px 8px}
.cpSteps i{width:22px;height:22px;border-radius:50%;display:flex;align-items:center;justify-content:center;font:700 10px sans-serif;font-style:normal;background:#ffffff12;color:#ffffff88;border:1px solid #ffffff22;flex:none}
.cpSteps i.ok{background:var(--cc);color:#05020e;border-color:var(--cc)}
.cpSteps i.cur{background:#05020e;color:#fff;border:2px solid var(--cc);box-shadow:0 0 12px var(--cc);animation:cpCur 1.4s infinite}
@keyframes cpCur{50%{box-shadow:0 0 2px var(--cc)}}
.cpSteps b{flex:1;height:2px;background:#ffffff1a;margin:0 3px}
.cpMis{background:#0006;border:1px solid #ffffff14;border-left:3px solid var(--cc);border-radius:12px;padding:9px 10px}
.cpMt small{font-size:10px;letter-spacing:1px;color:#ffffff99}.cpMt b{display:block;font-family:'Russo One',sans-serif;font-size:16px}
.cpObj{font-size:13px;margin-top:4px;color:#e8f6ff}
.cpRw{display:flex;align-items:center;gap:6px;margin-top:6px;flex-wrap:wrap}.cpRw small{font-size:10px;color:#ffffff88;letter-spacing:1px;text-transform:uppercase}
.rwF,.rwN{font-weight:700;font-size:12px;padding:2px 8px;border-radius:8px}.rwF{background:#45e9ff22;color:#7ff3ff}.rwN{background:#ff7be522;color:#ff9be9}
.cpLock{margin-top:8px;font-size:12px;color:#ffd54a}
.cpAct{margin-top:10px}
.cpAct .cpPlay{width:100%;min-height:62px!important}
.cpFree{display:flex;gap:8px;align-items:flex-start;margin-top:8px}
.cpFree #secCard{flex:1;margin:0!important;min-width:0}
.cpFreeB{flex:none;border:1px solid #ffffff22;background:#ffffff0e;color:#fff;border-radius:14px;padding:12px 10px;font-size:12px;cursor:pointer;font-family:inherit}
.mpRow #mpBtn{width:100%;flex-direction:row!important;justify-content:flex-start;gap:12px;min-height:64px;text-align:left;padding:10px 16px}
.mpRow #mpBtn .mTx{align-items:flex-start;flex:1}.mpRow #mpBtn .mIc{font-size:30px}.mpGo{font-size:28px;opacity:.8}
/* ---- BRIEFING ---- */
.brief{display:flex;flex-direction:column;gap:10px;text-align:left}
.brChap{font-size:11px;letter-spacing:2px;color:var(--cc);font-weight:700;text-align:center}
.brChapBig{text-align:center;padding:14px 8px;border-radius:16px;background:radial-gradient(ellipse at 50% 0,color-mix(in srgb,var(--cc) 40%,transparent),#0000 70%),#0006;border:1px solid color-mix(in srgb,var(--cc) 50%,transparent);animation:brIn .7s ease-out}
.brChapBig small{display:block;font-size:11px;letter-spacing:4px;color:var(--cc)}.brChapBig b{display:block;font-family:'Russo One',sans-serif;font-size:24px;margin:4px 0;text-shadow:0 0 18px var(--cc)}.brChapBig i{font-size:12px;color:#ffffffb0}
@keyframes brIn{from{opacity:0;transform:scale(.85);letter-spacing:8px}}
.brTitle{font-family:'Russo One',sans-serif;font-size:22px;text-align:center}.brTitle small{display:block;font-family:sans-serif;font-size:10px;letter-spacing:2px;color:#ffffff88}
.brComm{display:flex;gap:10px;align-items:flex-start;background:#0008;border:1px solid #ffffff18;border-radius:14px;padding:10px}
.brPort{width:52px;height:52px;flex:none;border-radius:14px;display:flex;align-items:center;justify-content:center;font-size:28px;background:radial-gradient(circle,color-mix(in srgb,var(--wc) 35%,transparent),#0000 70%),#0a0820;border:1px solid var(--wc);box-shadow:0 0 14px color-mix(in srgb,var(--wc) 45%,transparent);position:relative;overflow:hidden}
.brPort:after{content:'';position:absolute;inset:0;background:repeating-linear-gradient(0deg,#0000 0 2px,#0003 2px 3px);animation:scan 3s linear infinite}
@keyframes scan{to{background-position:0 30px}}
.brTx{flex:1;min-width:0}.brTx b{font-size:11px;letter-spacing:1.5px}
.brLines{min-height:66px;font-size:13.5px;line-height:1.4;color:#eef}.brLines p{margin:4px 0}
.brObj{display:flex;gap:10px;align-items:center;background:linear-gradient(90deg,color-mix(in srgb,var(--cc) 22%,transparent),#0000);border:1px solid color-mix(in srgb,var(--cc) 45%,transparent);border-radius:14px;padding:10px}
.brObj span{font-size:26px}.brObj small{font-size:10px;letter-spacing:2px;color:var(--cc)}.brObj b{display:block;font-size:15px}.brObj i{display:block;font-size:11px;color:#ffffff99;font-style:normal;margin-top:2px}
.brRw{display:flex;align-items:center;gap:8px;justify-content:center}.brRw small{font-size:10px;letter-spacing:2px;color:#ffffff88}
.brTip{display:flex;gap:8px;align-items:flex-start;background:#ffd54a14;border:1px solid #ffd54a44;border-radius:12px;padding:10px;font-size:13px}.brTip span{font-size:20px}.brTip p{margin:0}
.brChapBig.done b{color:#ffd54a}
/* in battaglia */
#comm{position:absolute;left:10px;right:10px;top:110px;z-index:30;display:flex;gap:10px;align-items:center;padding:8px 10px;border-radius:14px;background:linear-gradient(90deg,#05020ef2,#0b0820d9);border:1px solid var(--wc);box-shadow:0 0 16px color-mix(in srgb,var(--wc) 40%,transparent);transform:translateY(-12px);opacity:0;transition:.3s;pointer-events:none}
#comm.on{transform:none;opacity:1}
#comm .cmP{font-size:24px;width:38px;height:38px;flex:none;border-radius:10px;display:flex;align-items:center;justify-content:center;background:#ffffff10;border:1px solid var(--wc)}
#comm b{font-size:10px;letter-spacing:1.5px;color:var(--wc)}#comm p{margin:1px 0 0;font-size:12.5px;line-height:1.3;color:#fff}
#misPill{position:relative;display:flex;align-items:center;gap:6px;margin:4px auto 0;max-width:92%;padding:4px 10px;border-radius:12px;background:#05020ecc;border:1px solid color-mix(in srgb,var(--cc) 60%,transparent);font-size:11.5px;overflow:hidden;pointer-events:auto;cursor:pointer}
#misPill b{white-space:nowrap}#misPill small{margin-left:auto;color:var(--cc);font-weight:700;white-space:nowrap}
#misPill i{position:absolute;left:0;bottom:0;height:2px;background:var(--cc);box-shadow:0 0 8px var(--cc);transition:width .3s}
#misPill.done{border-color:#7dff6a;background:#0a2a10cc}#misPill.done small{color:#7dff6a;font-weight:400}
.goMis{margin:6px 0;padding:8px;border-radius:12px;background:#ffffff0d;border:1px solid #ffffff22;font-size:13px}.goMis small{display:block;font-size:11px;color:#ffffff99}.goMis.ok{border-color:#7dff6a88;background:#7dff6a14;color:#c8ffc0}
.clBox{display:flex;flex-direction:column;gap:8px}.clList{display:flex;flex-direction:column;gap:6px;max-height:58vh;overflow:auto;text-align:left}
.clCh{display:flex;gap:8px;align-items:center;margin-top:6px;color:var(--cc);font-family:'Russo One',sans-serif;font-size:14px}
.clM{display:flex;gap:10px;align-items:center;border:1px solid #ffffff18;background:#ffffff08;border-radius:12px;padding:8px 10px;color:#fff;text-align:left;font-family:inherit;cursor:pointer}
.clM span{width:26px;height:26px;flex:none;border-radius:50%;display:flex;align-items:center;justify-content:center;background:#ffffff14;font-size:12px}
.clM.ok span{background:var(--cc);color:#05020e}.clM.cur{border-color:var(--cc);box-shadow:0 0 10px color-mix(in srgb,var(--cc) 35%,transparent)}.clM.lock{opacity:.45}
.clM b{display:block;font-size:13px}.clM small{font-size:11px;color:#ffffffa0}
/* ---- POSTA ---- */
.mlBox{display:flex;flex-direction:column;gap:10px;text-align:left}
.mlHead{display:flex;gap:10px;align-items:center}.mlHead>span{font-size:34px}.mlHead b{font-family:'Russo One',sans-serif;font-size:22px;display:block}.mlHead small{font-size:12px;color:#ffffffa0}
.mlList{display:flex;flex-direction:column;gap:6px;max-height:58vh;overflow:auto}
.mlIt{display:flex;gap:10px;align-items:center;border:1px solid #ffffff18;background:#ffffff08;border-radius:14px;padding:10px;color:#fff;text-align:left;font-family:inherit;cursor:pointer}
.mlIt.new{border-color:#45e9ff77;background:linear-gradient(90deg,#45e9ff18,#0000)}
.mlIt div{flex:1;min-width:0}.mlIt b{display:block;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.mlIt small{font-size:11px;color:#ffffff99}
.mlIc{width:40px;height:40px;flex:none;border-radius:12px;background:#ffffff12;display:flex;align-items:center;justify-content:center;font-size:22px}.mlIc.big{width:64px;height:64px;font-size:36px;margin:0 auto 6px}
.mlGift{font-size:22px;animation:mlPulse 1.4s infinite}.mlNew{font-size:9px;font-weight:700;background:#ff2d6f;padding:2px 6px;border-radius:6px}
.mlRead{text-align:center}.mlRead b{display:block;font-family:'Russo One',sans-serif;font-size:20px}.mlRead small{font-size:11px;color:#ffffff99}
.mlBody{background:#0007;border:1px solid #ffffff18;border-radius:12px;padding:12px;font-size:14px;line-height:1.5;max-height:46vh;overflow:auto}
.mlGot{text-align:center;color:#7dff6a;font-size:13px}
/* ---- PROFILO ---- */
#sProfile .profOld{display:none!important}
#profHero{position:relative;border-radius:22px;overflow:hidden;background:linear-gradient(180deg,#160e36,#0a0620);border:1px solid color-mix(in srgb,var(--lc) 50%,transparent);box-shadow:0 10px 30px #000a,0 0 24px color-mix(in srgb,var(--lc) 20%,transparent);text-align:center;padding-bottom:12px}
.phBan{height:118px;background-size:cover;background-position:center;position:relative}
.phBan:after{content:'';position:absolute;inset:0;background:linear-gradient(180deg,#0000 40%,#160e36)}
.phLg{position:absolute;left:10px;top:10px;z-index:1;font-size:11px;font-weight:700;padding:4px 9px;border-radius:10px;background:#05020ecc;border:1px solid var(--lc);color:var(--lc)}
.phMail{position:absolute;right:10px;top:8px;z-index:1;border:0;background:#05020ecc;border-radius:10px;font-size:18px;padding:4px 8px;cursor:pointer}
.phAvW{position:relative;width:104px;height:104px;margin:-62px auto 4px;z-index:2;cursor:pointer}
.phRing{position:absolute;inset:0;border-radius:50%;background:conic-gradient(var(--lc) calc(var(--p)*1%),#ffffff1a 0);padding:4px;box-shadow:0 0 22px color-mix(in srgb,var(--lc) 50%,transparent)}
.phAv{position:absolute;inset:6px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#3a2a7a,#120a30);display:flex;align-items:center;justify-content:center;font-size:52px;box-shadow:inset 0 0 0 3px #0a0620}
.phLv{position:absolute;left:50%;bottom:-8px;transform:translateX(-50%);background:linear-gradient(180deg,#ffd54a,#ff9a1a);color:#2a1400;font:900 13px/1 'Russo One',sans-serif;padding:4px 10px;border-radius:10px;box-shadow:0 3px 0 #7a4400}
.phEd{position:absolute;right:2px;top:4px;width:24px;height:24px;border-radius:50%;background:#45e9ff;color:#05020e;font-size:13px;display:flex;align-items:center;justify-content:center}
.phName{display:block;margin:12px auto 0;width:80%;text-align:center;font-family:'Russo One',sans-serif;font-size:22px;color:#fff;background:transparent;border:0;border-bottom:1px dashed #ffffff33;padding:2px}
.phTitle{color:#ffd54a;font-family:'Russo One',sans-serif;font-size:13px;margin-top:4px}
.phXp{margin:8px 18px 0}.phXp div{height:8px;border-radius:5px;background:#ffffff14;overflow:hidden}.phXp i{display:block;height:100%;background:linear-gradient(90deg,#45e9ff,#b07bff);box-shadow:0 0 10px #45e9ff}.phXp small{font-size:11px;color:#ffffffa0}
.phChips{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin:10px 10px 0}
.phChips div{background:#ffffff0b;border:1px solid #ffffff16;border-radius:12px;padding:7px 2px}.phChips b{display:block;font-size:13px;white-space:nowrap}.phChips small{font-size:9.5px;color:#ffffff99}
#profAcc{border-radius:18px;padding:12px;background:linear-gradient(160deg,#141a44,#0a0a24);border:1px solid #45e9ff33;display:flex;flex-direction:column;gap:8px}
.paHead{display:flex;gap:10px;align-items:center;text-align:left}.paHead div{flex:1;min-width:0}.paHead small{font-size:10px;letter-spacing:1.5px;color:#9fe8ff}.paHead b{display:block;font-size:15px}.paHead i{display:block;font-size:12px;color:#ffffffa0;font-style:normal;overflow:hidden;text-overflow:ellipsis}
.paIc{width:44px;height:44px;flex:none;border-radius:14px;display:flex;align-items:center;justify-content:center;background:#ffffff12;font-size:22px}.paIc .pvG,.paIc .pvF,.paIc .pvE{width:30px;height:30px;font-size:18px}
.paOk{font-size:24px}.paNote{font-size:12px;color:#c8ffc0;text-align:left}
.paRow{display:flex;gap:8px}.paB{flex:1;border:1px solid #45e9ff55;background:#45e9ff18;color:#fff;border-radius:12px;padding:10px;font-family:inherit;font-size:13px;cursor:pointer}.paB.ghost{background:transparent;border-color:#ffffff33;flex:.5}
.paLogin{display:flex;align-items:center;justify-content:center;gap:10px;width:100%;border-radius:12px;padding:12px;font:700 14px/1 sans-serif;cursor:pointer;border:0}
.paLogin span{width:22px;height:22px;font-size:15px}
.paLogin.g{background:#fff;color:#1f1f1f}.paLogin.f{background:#1877f2;color:#fff}.paLogin.f .pvF{background:#fff;color:#1877f2}.paLogin.e{background:#ffffff12;color:#fff;border:1px solid #ffffff2a}
.profStatsC #pStats{display:grid;grid-template-columns:1fr 1fr;gap:6px}
.profStatsC #pStats>*{background:#ffffff09;border:1px solid #ffffff14;border-radius:12px;padding:8px 10px!important;margin:0!important;display:flex;flex-direction:column-reverse;gap:2px;text-align:left}
.profStatsC #pStats>* *{text-align:left!important}
.profVer{text-align:center;padding:14px 0 6px;display:flex;flex-direction:column;gap:2px;opacity:.75}.profVer b{font-family:'Russo One',sans-serif;font-size:13px}.profVer span{font-size:12px;color:#9fe8ff}.profVer small{font-size:10px;color:#ffffff88;letter-spacing:1px}
/* ---- CLASSIFICHE ---- */
.lbBox2{display:flex;flex-direction:column;gap:10px;text-align:left}
.lbTabs3{display:flex;gap:4px;background:#0008;border-radius:14px;padding:4px}
.lbTabs3 button{flex:1;border:0;border-radius:10px;padding:10px 4px;background:transparent;color:#ffffffb0;font:700 13px/1 sans-serif;cursor:pointer}
.lbTabs3 button.on{background:linear-gradient(180deg,#ffd54a,#ff9a1a);color:#2a1400;box-shadow:0 3px 0 #7a4400}
.lbHero{position:relative;display:flex;align-items:flex-end;gap:10px;min-height:128px;padding:12px;border-radius:18px;background-size:cover;background-position:center;border:1px solid color-mix(in srgb,var(--lc,#ffd54a) 60%,transparent);box-shadow:0 0 22px color-mix(in srgb,var(--lc,#ffd54a) 25%,transparent);overflow:hidden}
.lbHero.day{background:radial-gradient(ellipse at 20% 0,#ffd54a44,#0000 60%),radial-gradient(ellipse at 90% 100%,#45e9ff33,#0000 60%),#0a0620;min-height:96px}
.lbHT{flex:1;min-width:0}.lbHT small{font-size:9.5px;letter-spacing:1.5px;color:var(--lc,#ffd54a);font-weight:700}.lbHT b{display:block;font-family:'Russo One',sans-serif;font-size:20px;text-shadow:0 2px 6px #000}.lbHT i{display:block;font-size:11px;color:#ffffffc0;font-style:normal;margin-top:3px}
.lbHT .lbBar{height:7px;border-radius:4px;background:#0009;overflow:hidden;margin-top:6px}.lbHT .lbBar i{display:block;height:100%;margin:0;background:var(--lc);box-shadow:0 0 8px var(--lc)}
.lbHS{text-align:center;background:#05020ecc;border:1px solid #ffffff22;border-radius:14px;padding:8px 10px}.lbHS b{display:block;font-family:'Russo One',sans-serif;font-size:18px;white-space:nowrap}.lbHS small{font-size:10px;color:#ffffff99}
.lbStats{display:flex;gap:6px}.lbStats span{flex:1;text-align:center;background:#ffffff0a;border:1px solid #ffffff16;border-radius:12px;padding:6px 2px;font-size:10px;color:#ffffff99}.lbStats b{display:block;font-size:15px;color:#fff}
.lbSub{font-family:'Russo One',sans-serif;font-size:12px;letter-spacing:1.5px;color:#9fe8ff;margin-top:2px}
.lbRoad{display:flex;gap:8px;overflow-x:auto;padding:2px 2px 8px;scroll-snap-type:x mandatory}
.lbAr{flex:0 0 118px;scroll-snap-align:center;border-radius:14px;background:#ffffff08;border:1px solid #ffffff18;padding:5px;text-align:center}
.lbAr.cur{border-color:var(--lc);box-shadow:0 0 14px color-mix(in srgb,var(--lc) 45%,transparent)}.lbAr.lock{opacity:.6}
.lbArImg{height:60px;border-radius:10px;background-size:cover;background-position:center;display:flex;align-items:center;justify-content:center;font-size:20px}
.lbAr.lock .lbArImg{filter:grayscale(.8) brightness(.6)}
.lbAr b{display:block;font-size:10.5px;margin-top:4px;line-height:1.2}.lbAr small{font-size:10px;color:var(--lc);font-weight:700}
.lbSec{font-style:normal;font-size:11px;opacity:.85}
`;document.head.appendChild(s);})();

// ======================= v1.8 · NAVI SPECIALI RIDISEGNATE + SKIN ECLISSE (150 ✦) =======================
// Disegno di una nave in un canvas qualsiasi (profilo, anteprime)
function shipRender(cvp,o){o=o||{};const d=Math.min(2,devicePixelRatio||1),W=Math.max(40,o.w||cvp.clientWidth),H=Math.max(40,o.h||cvp.clientHeight);
  if(cvp.width!==Math.round(W*d)||cvp.height!==Math.round(H*d)){cvp.width=Math.round(W*d);cvp.height=Math.round(H*d);}
  const og=g,old={...CAM},oR=R,osx=shX,osy=shY;g=cvp.getContext('2d');g.setTransform(1,0,0,1,0,0);const w=cvp.width,h=cvp.height;g.clearRect(0,0,w,h);
  R=null;shX=shY=0;const sc=Math.min(w/420,h/300)*(o.z||1);CAM.SX=w/2;CAM.SY=h*(o.cy||0.64);CAM.F=585*2.5*sc;
  try{drawTower(o.a==null?-0.6:o.a,'#5ff1ff',false,0,o.t||1,{shots:3,aim:o.a==null?-0.6:o.a,hpLv:15,skin:o.skin||S.skin,model:o.model||S.model||'stealth',noPad:o.noPad});}catch(e){}
  Object.assign(CAM,old);R=oR;shX=osx;shY=osy;g=og;}
(function(){
const FIRE=['#fff6d0','#ffe27a','#ffb020','#ff7a1a','#ff3d1a','#c8102e'];
const set=(id,o)=>{const m=MODELS.find(x=>x.id===id);if(m)Object.assign(m,o);};
// ---- FENICE: uccello di fuoco con ali di piume che battono, coda di fiamme, cresta e cuore incandescente ----
set('phoenix',{d:'Uccello di fuoco immortale',nose:24,draw:P=>{const{fh,acc,od,t}=P,fl=Math.sin(t*4.2);
  {const p=proj(P.TPX,fh-3,P.TPY);g.save();g.globalCompositeOperation='lighter';const gr=g.createRadialGradient(p[0],p[1],0,p[0],p[1],52*p[2]);gr.addColorStop(0,'rgba(255,170,60,.5)');gr.addColorStop(0.5,'rgba(255,80,20,.18)');gr.addColorStop(1,'rgba(255,40,0,0)');g.fillStyle=gr;g.beginPath();g.ellipse(p[0],p[1],52*p[2],34*p[2],0,0,7);g.fill();g.restore();}
  // coda: tre scie di fiamme ondeggianti
  for(const s of [-1,0,1])for(let i=11;i>=0;i--){const k=i/12,wv=Math.sin(t*5-i*0.55)*(1.5+i*0.7),p=P.Lp(-12-i*4.3,s*(1.5+i*1.9)+wv*(s?1:0.6));orb(p[0],fh+1.5+Math.sin(t*3+i)*1.2,p[1],(s?2.6:3.2)*(1-k*0.75)+0.4,FIRE[Math.min(5,1+(i>>1))],true);}
  // ali: 7 piume per lato, a ventaglio, che battono
  const FEA=[[1,0],[0.35,0.24],[-0.6,0.16],[-1,0],[-0.6,-0.16],[0.35,-0.24]];
  for(const sd of [1,-1])for(let k=6;k>=0;k--){const a=sd*(1.25+k*0.2+fl*(0.18+k*0.035)),len=11+k*2.4-(k>4?(k-4)*2:0),bx=1-k*1.6,by=sd*(4+k*0.6);
    const cx=bx+Math.cos(a)*len*0.95,cy=by+Math.sin(a)*len*0.95,p=P.Lp(cx,cy);
    prism(p[0],p[1],fh+0.6+k*0.25+Math.abs(fl)*0.8,1.3,FEA,len,P.ar+a,od?'#ffcf3a':FIRE[Math.min(5,1+(k>>1))],1,'#fff6d0',0.75);
    if(k%2===0){const tp=P.Lp(bx+Math.cos(a)*len*1.85,by+Math.sin(a)*len*1.85);orb(tp[0],fh+1.5+k*0.25,tp[1],1.3,'#ffe27a',true);}}
  // braccia delle ali
  for(const sd of [1,-1]){const p=P.Lp(1,sd*9);prism(p[0],p[1],fh+2.2,1.6,[[1,0],[0,0.18],[-1,0],[0,-0.18]],9,P.ar+sd*1.35+sd*fl*0.18,'#fff3c0',1,'#ffffff',0.7);}
  // corpo, collo, testa, becco
  mPart(P,-1,0,fh+1,4,[[1.5,0],[0.7,0.34],[-0.6,0.3],[-1.2,0],[-0.6,-0.3],[0.7,-0.34]],12,od?'#ffcf3a':'#ff8a1f','#fff3c0',0.72);
  mPart(P,0,0,fh+5,2.5,[[1.3,0],[0.4,0.3],[-0.9,0.2],[-0.9,-0.2],[0.4,-0.3]],9,'#ffc23a','#fff6d0',0.6);
  mPart(P,13,0,fh+5.5,3.6,[[1.3,0],[0.4,0.55],[-0.9,0.45],[-0.9,-0.45],[0.4,-0.55]],4.6,'#ffd54a','#fff6d0',0.6);
  mPart(P,18.6,0,fh+6.8,1.4,[[1,0],[-1,0.42],[-1,-0.42]],2.8,'#fff6d0','#ffffff',0.4);
  for(const sd of [1,-1]){const e=P.Lp(14.2,sd*2.2);orb(e[0],fh+8.4,e[1],1,acc,true);}
  // cresta di fiamme
  for(let i=0;i<4;i++){const p=P.Lp(10.5-i*2.4,0),hh=fh+10+i*1.6+Math.sin(t*9+i*1.7)*1.4;orb(p[0],hh,p[1],2.2-i*0.35,i<2?'#fff6d0':'#ffb020',true);}
  // cuore e braci che salgono
  {const p=P.Lp(1,0);orb(p[0],fh+7,p[1],3.4+Math.sin(t*6)*0.5,'#fff6d0',true);}
  for(let i=0;i<7;i++){const k=(t*0.7+i/7)%1,a=i*2.4,p=P.Lp(Math.cos(a)*14*(1-k*0.4),Math.sin(a)*20*(1-k*0.4));g.save();g.globalAlpha=1-k;orb(p[0],fh+4+k*34,p[1],1.5*(1-k)+0.4,k<0.4?'#ffe27a':'#ff5a1a',true);g.restore();}}});
// ---- LEVIATANO: serpente degli abissi corazzato che ondeggia, con pinne dorsali, luci bioluminescenti e fauci ----
set('leviathan',{d:'Serpente corazzato degli abissi',nose:26,draw:P=>{const{fh,od,t}=P,c=['#08283a','#0f6a78','#8ff6e6'],acc='#3dffd0',N=8,ST=7.8,W=[];
  {const p=proj(P.TPX,fh-3,P.TPY);g.save();g.globalCompositeOperation='lighter';const gr=g.createRadialGradient(p[0],p[1],0,p[0],p[1],60*p[2]);gr.addColorStop(0,'rgba(61,255,208,.42)');gr.addColorStop(0.55,'rgba(40,120,255,.14)');gr.addColorStop(1,'rgba(0,60,120,0)');g.fillStyle=gr;g.beginPath();g.ellipse(p[0],p[1],60*p[2],36*p[2],0,0,7);g.fill();g.restore();}
  for(let i=0;i<=N;i++)W.push(Math.sin(t*2.6-i*0.72)*(0.6+i*0.62));
  const DOR=[[1,0],[-1,0.16],[-1,-0.16]],HEX=ngon(6);
  // pinna caudale
  {const dx=14-N*ST,ang=Math.atan2(W[N-1]-W[N],ST);for(const sd of [1,-1]){const p=P.Lp(dx-5,W[N]+sd*3);prism(p[0],p[1],fh+1,1.4,[[1,0],[0.2,0.3],[-1,0.12],[-1,-0.12],[0.2,-0.3]],12,P.ar+ang+Math.PI+sd*0.55+Math.sin(t*2.6)*0.2,c[1],1,acc,0.8);}}
  for(let i=N;i>=1;i--){const dx=14-i*ST,wz=W[i],ang=Math.atan2(W[i-1]-wz,ST),r=12-i*0.8,p=P.Lp(dx,wz);
    prism(p[0],p[1],fh-1,4.5,HEX,r,P.ar+ang,od?'#ffcf3a':(i%2?c[0]:c[1]),1,acc+'88',0.85);
    prism(p[0],p[1],fh+2.5,1.8,HEX,r*0.72,P.ar+ang,c[2],1,'#ffffff55',0.8);
    const q=P.Lp(dx+1,wz);prism(q[0],q[1],fh+4.3,5.5-i*0.4,DOR,r*0.62,P.ar+ang,c[0],1,acc,0.08);
    const on=0.5+0.5*Math.sin(t*5-i*0.9);for(const sd of [1,-1]){const s2=P.Lp(dx,wz+sd*r*0.82);g.save();g.globalAlpha=0.35+on*0.65;orb(s2[0],fh+1.5,s2[1],1.6+on*0.8,i%3===0?'#c48bff':acc,true);g.restore();}}
  // pinne pettorali che remano
  for(const sd of [1,-1]){const p=P.Lp(10,W[0]+sd*12);prism(p[0],p[1],fh,1.6,[[1,0],[0.3,0.35],[-1,0.2],[-1,-0.2],[0.3,-0.35]],10,P.ar+sd*(2.1+Math.sin(t*3.2)*0.35),c[1],1,acc,0.75);}
  // testa: cranio, mandibola che si apre, corna, occhi
  const jaw=0.5+0.5*Math.sin(t*1.7),HD=[[1.5,0],[0.9,0.55],[-0.5,0.72],[-1,0.42],[-1,-0.42],[-0.5,-0.72],[0.9,-0.55]];
  mPart(P,22+jaw*1.6,0,fh-2.5,2.6,[[1.3,0],[0.6,0.5],[-1,0.55],[-1,-0.55],[0.6,-0.5]],7.5,c[0],acc+'99',0.8);
  {const m=P.Lp(26,0);orb(m[0],fh,m[1],2.6+jaw*1.8,acc,true);}
  mPart(P,20,0,fh,5,HD,12,od?'#ffcf3a':c[1],acc+'aa',0.78);mPart(P,19,0,fh+5,2,HD,8.6,c[2],'#ffffff66',0.7);
  for(const sd of [1,-1]){const h1=P.Lp(13,sd*6);prism(h1[0],h1[1],fh+6.5,2.2,[[1,0],[-1,0.25],[-1,-0.25]],8,P.ar+Math.PI+sd*0.45,'#e8e0d0',1,'#ffffff',0.3);
    const e=P.Lp(25.5,sd*5);orb(e[0],fh+6,e[1],2.2,acc,true);}}});
// ---- SOVRANO: trono di cristallo vivente con guglia, corona di frammenti orbitanti, aureola e riflessi prismatici ----
set('sovereign',{d:'Trono di cristallo vivente',nose:26,draw:P=>{const{fh,od,t}=P,acc='#c69bff',GD='#ffd54a',DIA=POLY.diamond;
  {const p=proj(P.TPX,fh-3,P.TPY);g.save();g.globalCompositeOperation='lighter';const gr=g.createRadialGradient(p[0],p[1],0,p[0],p[1],62*p[2]);gr.addColorStop(0,'rgba(255,213,74,.38)');gr.addColorStop(0.5,'rgba(198,155,255,.2)');gr.addColorStop(1,'rgba(198,155,255,0)');g.fillStyle=gr;g.beginPath();g.ellipse(p[0],p[1],62*p[2],38*p[2],0,0,7);g.fill();g.restore();}
  prism(P.TPX,P.TPY,fh-3,2.5,ngon(6),20,t*0.25,'#2a1a44',1,GD,0.85);
  mPart(P,0,0,fh,4,[[1.7,0],[0.3,0.58],[-1.1,0.5],[-1.4,0],[-1.1,-0.5],[0.3,-0.58]],17,od?'#ffcf3a':'#f6eaff',GD,0.6);
  for(const sd of [1,-1]){mPart(P,-4,sd*19,fh+1,2.6,[[1,0],[0.1,0.3],[-1,0],[0.1,-0.3]],19,'#e4d0ff',GD,0.3,sd*0.55);
    mPart(P,6,sd*11,fh+2,5,DIA,3.4,GD,'#ffffff',0.05,t*0.8*sd);}
  // guglia centrale con nucleo
  prism(P.TPX,P.TPY,fh+4,10,DIA,7,t*0.6,'#fbf4ff',1,GD,0);
  prism(P.TPX,P.TPY,fh+4,4,DIA,9.5,-t*0.4,'#e8d8ff',1,acc,0.4);
  orb(P.TPX,fh+7,P.TPY,3+Math.sin(t*4)*0.5,'#fff3c0',true);
  // corona di 6 frammenti prismatici
  for(let i=0;i<6;i++){const a=t*0.7+i*Math.PI/3,x=P.TPX+Math.cos(a)*31,y=P.TPY+Math.sin(a)*31,hh=fh+4+Math.sin(t*2+i)*2;prism(x,y,hh,7,DIA,3.4,a+t,i%2?GD:'#e4d0ff',1,'#ffffff',0);orb(x,hh+4,y,1.4,i%2?'#fff3c0':acc,true);}
  // aureola con rune
  {const hh=fh+13+Math.sin(t*2)*1.5;g.save();g.globalCompositeOperation='lighter';groundCircle(P.TPX,P.TPY,15,hh,GD,'rgba(255,213,74,.14)',2.4,40);g.setLineDash([3,5]);g.lineDashOffset=-t*20;groundCircle(P.TPX,P.TPY,19,hh+1,acc,null,1.3,40);g.restore();
   for(let i=0;i<6;i++){const a=-t*0.9+i*Math.PI/3;orb(P.TPX+Math.cos(a)*15,hh+1,P.TPY+Math.sin(a)*15,1.2,'#ffffff',true);}}
  // riflessi arcobaleno dalla punta
  {const p0=proj(P.TPX,fh+12,P.TPY);g.save();g.globalCompositeOperation='lighter';g.lineWidth=1.2;for(let i=0;i<5;i++){const a=t*0.5+i*1.256,p1=proj(P.TPX+Math.cos(a)*34,fh+6,P.TPY+Math.sin(a)*34);g.strokeStyle=hsl(i*72+t*60,100,70);g.globalAlpha=0.35+0.3*Math.sin(t*3+i);g.beginPath();g.moveTo(p0[0],p0[1]);g.lineTo(p1[0],p1[1]);g.stroke();}g.restore();}
  for(const sd of [1,-1])mEngine(P,-19,sd*5,fh+3,5,13);}});
// le tre navi speciali si possono anche comprare con i nuclei
const MCOST={phoenix:60,sovereign:90,leviathan:120};
for(const id in MCOST){const m=MODELS.find(x=>x.id===id);if(!m||m._v18)continue;m._v18=1;const r0=m.req;m.cost=MCOST[id];m.rt0='Solo con '+MCOST[id]+' ✦';
  if(!S.modelMig){S.modelsOwn=S.modelsOwn||{};try{if(r0())S.modelsOwn[id]=1;}catch(e){}}
  m.req=()=>!!(S.modelsOwn&&S.modelsOwn[id]);m.rt='✦ '+MCOST[id];}
if(!S.modelMig){S.modelMig=1;try{save();}catch(e){}}
})();
function buyModel(id){const m=MODELS.find(x=>x.id===id);if(!m||!m.cost)return;if(S.nuc<m.cost){toast('Servono '+m.cost+' ✦');try{openShop();}catch(e){}return;}
  modal(`<div class="accBox"><div class="small" style="color:#ffb020;font-weight:800;letter-spacing:1px">MODELLO SPECIALE</div><canvas id="bmCv" style="width:240px;height:170px;display:block;margin:0 auto"></canvas><div class="ru" style="font-size:24px">${m.n}</div><p class="small">${m.d}<br>Abilità: <b>${(ABIL[id]||{}).n||''}</b> · ${(ABIL[id]||{}).d||''}</p>
   <button class="b3 red goMain" onclick="buyModelOk('${id}')">Sblocca per ${m.cost} ✦</button><button class="goLink" onclick="hideModal()">Annulla</button></div>`);
  const cv=$('bmCv');let a=0;const loop=()=>{if(!cv.isConnected)return;a+=0.012;shipRender(cv,{model:id,a,t:performance.now()/1000,z:1.15,w:240,h:170});requestAnimationFrame(loop);};loop();}
function buyModelOk(id){const m=MODELS.find(x=>x.id===id);if(!m||S.nuc<m.cost)return;S.nuc-=m.cost;S.modelsOwn=S.modelsOwn||{};S.modelsOwn[id]=1;TW_TRYM=null;hideModal();try{pickModel(id);}catch(e){S.model=id;}save();sfx('badge');toast('🚀 '+m.n+' sbloccata!');renderTower();}
(function(){const _tb=cuTryBar;cuTryBar=function(){_tb.apply(this,arguments);try{const b=$('cuTry');if(TW_TRYM&&b){const m=MODELS.find(x=>x.id===TW_TRYM);if(m&&m.cost){b.querySelector('small').textContent='💎 '+m.rt0;const bt=document.createElement('button');bt.className='cuBuy';bt.textContent='Sblocca '+m.cost+' ✦';bt.onclick=()=>buyModel(m.id);b.insertBefore(bt,b.lastElementChild);}}}catch(e){}};})();
// ---- skin ECLISSE (150 ✦, Mitica): sole nero con corona di fiamme dorate, anello di accrescimento e singolarità ----
RAR.M={n:'Mitica',c:'#ff3d6e'};
if(!SKINS.find(k=>k.id==='eclipse')){SKINS.push({id:'eclipse',n:'ECLISSE',c:['#040308','#16110a','#3a2a10'],a:'#ffe2a0',cost:150,rar:'M',fx:'eclipse',e:'🌑'});const k=SKINS[SKINS.length-1];k.req=()=>!!(S.skinsOwn&&S.skinsOwn.eclipse);k.rt='✦ 150';}
function eclipseFx(t,X,Y,ph){const G='#ffd27a',W='#fff6d8';
  if(ph==='b'){g.save();g.globalCompositeOperation='lighter';
    // sole nero alle spalle con corona e raggi
    const c=proj(X,92,Y+10),r=19*c[2];
    for(let i=0;i<18;i++){const a=i*Math.PI/9+t*0.15,L=r*(1.5+0.45*Math.sin(t*2.3+i*1.9)),w=0.09;const gr=g.createLinearGradient(c[0],c[1],c[0]+Math.cos(a)*L,c[1]+Math.sin(a)*L);gr.addColorStop(0,'rgba(255,220,140,.55)');gr.addColorStop(1,'rgba(255,140,40,0)');g.fillStyle=gr;
      g.beginPath();g.moveTo(c[0]+Math.cos(a-w)*r,c[1]+Math.sin(a-w)*r);g.lineTo(c[0]+Math.cos(a)*L,c[1]+Math.sin(a)*L);g.lineTo(c[0]+Math.cos(a+w)*r,c[1]+Math.sin(a+w)*r);g.closePath();g.fill();}
    {const gr=g.createRadialGradient(c[0],c[1],r*0.9,c[0],c[1],r*1.9);gr.addColorStop(0,'rgba(255,246,216,.95)');gr.addColorStop(0.12,'rgba(255,200,100,.55)');gr.addColorStop(1,'rgba(255,120,30,0)');g.fillStyle=gr;g.beginPath();g.arc(c[0],c[1],r*1.9,0,7);g.fill();}
    g.globalCompositeOperation='source-over';g.fillStyle='#000';g.beginPath();g.arc(c[0],c[1],r*0.98,0,7);g.fill();
    g.globalCompositeOperation='lighter';{const a=t*0.8,bx=c[0]+Math.cos(a)*r,by=c[1]+Math.sin(a)*r,gr=g.createRadialGradient(bx,by,0,bx,by,r*0.6);gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(0.2,'rgba(255,230,170,.7)');gr.addColorStop(1,'rgba(255,200,100,0)');g.fillStyle=gr;g.beginPath();g.arc(bx,by,r*0.6,0,7);g.fill();}
    // sigillo a terra
    g.setLineDash([2,6]);g.lineDashOffset=t*14;groundCircle(X,Y,60,1,G,null,2,72);g.setLineDash([]);groundCircle(X,Y,50,1,'rgba(255,210,122,.5)','rgba(255,190,90,.05)',1.4,72);
    for(let i=0;i<8;i++){const a=i*Math.PI/4+t*0.2,p=proj(X+Math.cos(a)*55,1,Y+Math.sin(a)*55);g.fillStyle=W;g.globalAlpha=0.8;g.beginPath();g.arc(p[0],p[1],2*p[2],0,7);g.fill();}g.globalAlpha=1;
    for(let i=0;i<24;i++){const a=t*1.4+i*0.2618;if(Math.sin(a)>0)continue;orb(X+Math.cos(a)*44,24+Math.sin(a)*7,Y+Math.sin(a)*30,1.6,i%3?G:W,true);}
    g.restore();return;}
  for(let i=0;i<24;i++){const a=t*1.4+i*0.2618;if(Math.sin(a)<=0)continue;orb(X+Math.cos(a)*44,24+Math.sin(a)*7,Y+Math.sin(a)*30,1.6,i%3?G:W,true);}
  for(let i=0;i<8;i++){const k=(t*0.6+i/8)%1,a=i*0.785+t,r=48*(1-k);g.save();g.globalAlpha=k;orb(X+Math.cos(a)*r*0.7,90-k*4,Y+10+Math.sin(a)*r*0.3,1.2+k,W,true);g.restore();}
  if(R&&R.fx&&R.fx.length<380&&Math.random()<0.12)R.fx.push({t:'p',x:X+(Math.random()-.5)*36,y:Y+(Math.random()-.5)*36,h:4,vx:0,vy:0,vh:40,c:Math.random()<0.6?G:W,l:1,m:1,sz:2});}
(function(){const _sf=skinFx;skinFx=function(sk,t,X,Y,ph){if(sk&&sk.fx==='eclipse'){try{eclipseFx(t,X,Y,ph);}catch(e){}return;}return _sf(sk,t,X,Y,ph);};})();

(function(){const ord=['classic','laser','ring','comet','dart','plasma','star','bolt'],COST={plasma:20,star:25,bolt:30};SHOTS.sort((a,b)=>ord.indexOf(a.id)-ord.indexOf(b.id));for(const x of SHOTS)if(COST[x.id])x.cost=COST[x.id];
  if(!S.shotMig){S.shotMig=1;S.shotsOwn=S.shotsOwn||{};const cur=(S.shot&&S.shot.s)||'classic';if(COST[cur])S.shotsOwn[cur]=1;try{save();}catch(e){}}})();
let TW_SHOTTRY=null;
const shotOwned=id=>{const x=SHOTS.find(s=>s.id===id);return !x||!x.cost||!!(S.shotsOwn&&S.shotsOwn[id]);};
(function(){const _sc=shotCfg;shotCfg=function(){const c=_sc();if(TW_SHOTTRY&&!R&&curScreen==='sTower')return {s:TW_SHOTTRY,c:c.c};if(!shotOwned(c.s))c.s='classic';return c;};})();
function shotTap(id){sfx('click');if(shotOwned(id)){TW_SHOTTRY=null;S.shot=S.shot||{s:'classic',c:'auto'};S.shot.s=id;save();renderShots();return;}
  if(TW_SHOTTRY===id){shotBuy(id);return;}TW_SHOTTRY=id;renderShots();toast('👁 Prova di '+SHOTS.find(s=>s.id===id).n+' · tocca di nuovo per sbloccarlo');}
function shotBuy(id){const x=SHOTS.find(s=>s.id===id);if(!x)return;if(S.nuc<x.cost){toast('Servono '+x.cost+' ✦');try{openShop();}catch(e){}return;}
  modal(`<div class="accBox"><div style="font-size:46px">${x.e}</div><div class="goTag">STILE DEI COLPI</div><div class="ru" style="font-size:24px">${x.n}</div><p class="small">Cambia solo l'aspetto dei colpi, non la potenza.</p><button class="b3 red goMain" onclick="shotBuyOk('${id}')">Sblocca per ${x.cost} ✦</button><button class="goLink" onclick="hideModal()">Annulla</button></div>`);}
function shotBuyOk(id){const x=SHOTS.find(s=>s.id===id);if(!x||S.nuc<x.cost)return;S.nuc-=x.cost;S.shotsOwn=S.shotsOwn||{};S.shotsOwn[id]=1;TW_SHOTTRY=null;S.shot=S.shot||{s:'classic',c:'auto'};S.shot.s=id;save();hideModal();sfx('badge');toast(x.e+' '+x.n+' sbloccato!');renderShots();try{renderTower();}catch(e){}}
(function(){const _rs=renderShots;renderShots=function(){_rs.apply(this,arguments);try{const el=$('twShot');if(!el)return;const c=S.shot||{s:'classic'};
  el.innerHTML=SHOTS.map(s=>{const own=shotOwned(s.id),on=TW_SHOTTRY?TW_SHOTTRY===s.id:c.s===s.id;return `<button class="shotB ${on?'on':''} ${own?'':'paid'}" onclick="shotTap('${s.id}')"><span>${s.e}</span>${s.n}${own?'':`<em>${TW_SHOTTRY===s.id?'Sblocca ':''}${s.cost} ✦</em>`}</button>`;}).join('');}catch(e){}};})();
(function(){const _go=go;go=function(id){if(id!=='sTower')TW_SHOTTRY=null;return _go.apply(this,arguments);};})();

// ======================= v1.8 · FAZIONI =======================
// Scelta obbligatoria (una volta sola) all'inizio. Cambio solo a pagamento (50 ✦), mai dentro una gilda.
// Bonus piccolo e diverso per ogni fazione, così il PvP resta equilibrato.
const GAME_VER2=GAME_VER;
const FACS={
 nucleo:{n:'Ordine del Nucleo',sh:'ORDINE',c:'#45e9ff',c2:'#06324a',m:"Proteggiamo l'ultima luce.",d:'Fedeli al Nucleo dal primo giorno. Tengono la linea dove tutti gli altri cadono.',perk:'Scafo rinforzato',pv:'+6% scafo massimo',k:'hp'},
 fucina:{n:'Legione della Fucina',sh:'LEGIONE',c:'#ff8a2a',c2:'#4a1404',m:'Forgiati nel fuoco, colpiamo per primi.',d:'Nati nel magma di Sombrero. Per loro la miglior difesa è non lasciare nulla in piedi.',perk:'Cannoni roventi',pv:'+6% danno',k:'dmg'},
 vuoto:{n:'Figli del Vuoto',sh:'FIGLI',c:'#b06bff',c2:'#22083e',m:"Abbiamo guardato nell'Occhio.",d:'Sopravvissuti al Vortice. Veloci e imprevedibili: usano il Vuoto contro sé stesso.',perk:'Riflessi del Vuoto',pv:'+5% velocità di fuoco',k:'aspd'}};
const FAC_CHANGE=50;
function facCrest(id,sz){const f=FACS[id];if(!f)return '';const u='cr'+id+Math.random().toString(36).slice(2,6);
  const sym={nucleo:`<path d="M50 22 L57.5 45 L80 52 L57.5 59 L50 82 L42.5 59 L20 52 L42.5 45 Z" fill="#fff"/><circle cx="50" cy="52" r="6" fill="${f.c}"/>`,
    fucina:`<path d="M50 20 C61 35 71 44 67 61 C65 73 57 81 50 81 C40 81 31 73 32 61 C33 52 40 47 42 38 C46 47 48 52 53 55 C55 44 53 33 50 20 Z" fill="#fff"/><path d="M50 52 C55 58 58 63 56 69 C55 73 52 75 50 75 C46 75 43 72 44 67 C45 62 48 60 50 52Z" fill="${f.c}"/>`,
    vuoto:`<path d="M18 52 Q50 22 82 52 Q50 82 18 52 Z" fill="#fff"/><circle cx="50" cy="52" r="12" fill="${f.c2}"/><circle cx="50" cy="52" r="6" fill="${f.c}"/><circle cx="46" cy="48" r="2.2" fill="#fff"/>`}[id];
  return `<svg class="crest" width="${sz}" height="${sz*1.06}" viewBox="0 0 100 106"><defs><linearGradient id="${u}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${f.c}"/><stop offset="1" stop-color="${f.c2}"/></linearGradient></defs>
   <path d="M50 3 L94 17 V52 C94 79 74 96 50 103 C26 96 6 79 6 52 V17 Z" fill="#0b0716" stroke="#000" stroke-width="3"/>
   <path d="M50 9 L88 21 V52 C88 75 70 90 50 96 C30 90 12 75 12 52 V21 Z" fill="url(#${u})" stroke="#ffffff55" stroke-width="1.5"/>
   <path d="M50 9 L88 21 V36 L12 36 V21 Z" fill="#ffffff18"/>${sym}</svg>`;}
(function(){const _c=calc;calc=function(){const st=_c.apply(this,arguments);try{const f=FACS[S.fac];if(f){if(f.k==='hp'){st.maxHp*=1.06;if(st.shieldMax)st.shieldMax*=1.06;}else if(f.k==='dmg')st.dmg*=1.06;else if(f.k==='aspd')st.aspd=Math.min(12,st.aspd*1.05);}}catch(e){}return st;};})();
let FACSEL=null;
function facPick(change){if($('facPick'))return;FACSEL=null;const d=document.createElement('div');d.id='facPick';d.dataset.ch=change?1:'';
  const ids=Object.keys(FACS).filter(k=>!change||k!==S.fac);
  d.innerHTML=`<div class="fpTop"><small>${change?'CAMBIO FAZIONE · '+FAC_CHANGE+' ✦':'IL NUCLEO TI CHIAMA'}</small><b>${change?'Scegli la nuova fazione':'Scegli la tua fazione'}</b><p>${change?'Il cambio è immediato. Potrai cambiare di nuovo solo pagando.':'Combatterai al loro fianco e potrai unirti solo alle gilde della tua fazione. La scelta è <u>definitiva</u>.'}</p></div>
   <div class="fpList">${ids.map(k=>{const f=FACS[k];return `<button class="fpCard" data-k="${k}" style="--fc:${f.c};--fc2:${f.c2}" onclick="facSel('${k}')"><div class="fpCr">${facCrest(k,74)}</div><div class="fpTx"><b>${f.n}</b><i>«${f.m}»</i><p>${f.d}</p><span class="fpPerk">${f.perk} · ${f.pv}</span></div></button>`;}).join('')}</div>
   <button class="b3 red goMain fpGo" id="fpGo" disabled onclick="facConfirm()">Seleziona una fazione</button>${change?'<button class="goLink" onclick="facClose()">Annulla</button>':''}`;
  document.body.appendChild(d);try{sfx('big');}catch(e){}}
function facSel(k){FACSEL=k;sfx('click');document.querySelectorAll('.fpCard').forEach(c=>c.classList.toggle('on',c.dataset.k===k));const b=$('fpGo');b.disabled=false;b.textContent='⚔ Giura fedeltà: '+FACS[k].sh;b.style.setProperty('--fc',FACS[k].c);}
function facClose(){const d=$('facPick');if(d)d.remove();}
function facConfirm(){const k=FACSEL,d=$('facPick');if(!k||!d)return;const ch=!!d.dataset.ch;
  if(ch){if(S.guild&&S.guild.id){toast('Prima lascia la tua gilda');return;}if(S.nuc<FAC_CHANGE){toast('Servono '+FAC_CHANGE+' ✦');return;}S.nuc-=FAC_CHANGE;}
  S.fac=k;S.facT=Date.now();save();d.remove();sfx('badge');try{buzz([60,40,90]);}catch(e){}
  const f=FACS[k];modal(`<div class="facWel" style="--fc:${f.c};--fc2:${f.c2}">${facCrest(k,120)}<small>${ch?'NUOVA FAZIONE':'BENVENUTO, CUSTODE'}</small><b>${f.n}</b><i>«${f.m}»</i>
    <div class="facPerkBig"><span>Bonus di fazione</span><b>${f.perk}</b><em>${f.pv} in ogni partita</em></div>
    <p class="small">Ora puoi unirti a una <b>gilda</b> della tua fazione dalla Home.</p><button class="b3 red goMain" onclick="hideModal();renderHome()">Avanti</button></div>`);
  try{renderHome();}catch(e){}}
function facCheck(){try{if(S.fac||R||!S.introSeen||splashOn||$('facPick'))return;if(curScreen!=='sHome')return;if($('ov').style.display==='flex')return;const it=$('intro');if(it&&it.style.display&&it.style.display!=='none')return;if($('aaa')||$('i3'))return;facPick(false);}catch(e){}}
setInterval(facCheck,2500);
function facChangeAsk(){sfx('click');if(S.guild&&S.guild.id){modal(`<div class="accBox"><div style="font-size:40px">🛡</div><div class="ru" style="font-size:20px">Sei in una gilda</div><p class="small">Le gilde accettano solo membri della stessa fazione: per cambiare fazione devi prima lasciare <b>${esc(S.guild.n)}</b>.</p><button class="b3 goMain" onclick="hideModal()">Ok</button></div>`);return;}
  hideModal();facPick(true);}

// ======================= v1.8 · GILDE ONLINE =======================
// Firestore: guilds/{gid} {n,tag,fac,em,col,desc,xp,lv,mc,own,ownN,t}
//            guilds/{gid}/m/{uid} {n,pl,r,xp,j,a}     guilds/{gid}/c/{id} {n,uid,tx,r,t}
// Solo membri della stessa fazione. La gilda sale di livello fuori dalla battaglia (presenze e donazioni)
// e i vantaggi sono solo economici (raccolta AFK, forziere, posti): nessun potere extra in partita.
const FSN=`projects/${FB_CFG.projectId}/databases/(default)/documents`;
const fsv=v=>typeof v==='number'?(Number.isInteger(v)?{integerValue:String(v)}:{doubleValue:v}):typeof v==='boolean'?{booleanValue:v}:{stringValue:String(v)};
const fsObj=o=>{const f={};for(const k in o)f[k]=k==='t'||k==='j'||k==='a'?{timestampValue:o[k]}:fsv(o[k]);return f;};
const fsDoc=d=>{const o={},f=(d&&d.fields)||{};for(const k in f){const x=f[k];o[k]=x.integerValue!=null?+x.integerValue:x.doubleValue!=null?+x.doubleValue:x.booleanValue!=null?x.booleanValue:x.timestampValue||x.stringValue||'';}o._id=d&&d.name?d.name.split('/').pop():'';return o;};
const fsPatch=(path,o)=>fsReq(path+'?'+Object.keys(o).map(k=>'updateMask.fieldPaths='+k).join('&'),{method:'PATCH',body:JSON.stringify({fields:fsObj(o)})});
const fsInc=(path,o)=>fsReq(':commit',{method:'POST',body:JSON.stringify({writes:[{transform:{document:FSN+path,fieldTransforms:Object.keys(o).map(k=>({fieldPath:k,increment:fsv(o[k])}))}}]})});
const fsDel=path=>fsReq(path,{method:'DELETE'});
async function fsList(parent,coll,where,order,limit){const q={from:[{collectionId:coll}],limit:limit||50};if(where)q.where={fieldFilter:{field:{fieldPath:where[0]},op:'EQUAL',value:fsv(where[1])}};if(order)q.orderBy=[{field:{fieldPath:order[0]},direction:order[1]||'DESCENDING'}];
  const res=await fsReq((parent||'')+':runQuery',{method:'POST',body:JSON.stringify({structuredQuery:q})});return res.filter(x=>x.document).map(x=>fsDoc(x.document));}
const G_EMB=['⚔️','🛡️','🔥','💠','🌀','🐉','👑','☄️','🦅','💀','⚡','🌙'];
const G_COL=['#45e9ff','#ff8a2a','#b06bff','#ff3d6e','#7dff6a','#ffd54a','#ffffff','#4a7aff'];
const G_MAX=20,G_CREATE=10;
const gNeed=l=>Math.round(500*Math.pow(l,1.5));// xp per passare da l a l+1
function gLvl(xp){let l=1,acc=0;while(l<G_MAX&&xp>=acc+gNeed(l)){acc+=gNeed(l);l++;}return {lv:l,cur:xp-acc,need:l<G_MAX?gNeed(l):1};}
const gCap=lv=>Math.min(50,10+lv*2);
const G_PERKS=[{lv:2,ic:'📦',t:'Raccolta AFK +5%'},{lv:3,ic:'🎁',t:'Forziere giornaliero più ricco'},{lv:4,ic:'📦',t:'Raccolta AFK +10%'},{lv:5,ic:'✦',t:'Forziere: +1 nucleo al giorno'},
 {lv:7,ic:'📦',t:'Raccolta AFK +15%'},{lv:8,ic:'⏱',t:'Capienza AFK +30 minuti'},{lv:10,ic:'✦',t:'Forziere: +2 nuclei al giorno'},{lv:12,ic:'📦',t:'Raccolta AFK +20%'},
 {lv:15,ic:'✦',t:'Forziere: +3 nuclei al giorno'},{lv:18,ic:'📦',t:'Raccolta AFK +25%'},{lv:20,ic:'👑',t:'Stendardo di gilda leggendario'}];
const gAfkB=lv=>lv>=18?0.25:lv>=12?0.2:lv>=7?0.15:lv>=4?0.1:lv>=2?0.05:0;
const gChestN=lv=>lv>=15?3:lv>=10?2:lv>=5?1:0;
let GD={g:null,me:null,mem:[],chat:[],tab:'home',list:null,t:0,poll:null,busy:false};
const gToday=()=>{const d=new Date();return d.getFullYear()*10000+(d.getMonth()+1)*100+d.getDate();};
function gDay(){if(!S.gday||S.gday.d!==gToday())S.gday={d:gToday(),chk:0,don:0,nd:0,ch:0};return S.gday;}
const gMyLv=()=>S.guild&&S.guild.id?(S.guild.lv||1):0;
// vantaggi economici
(function(){const _r=afkRate;afkRate=function(){return _r.apply(this,arguments)*(1+gAfkB(gMyLv()));};const _c=afkCap;afkCap=function(){return _c.apply(this,arguments)+(gMyLv()>=8?30:0);};})();
const gDonCost=()=>Math.max(200,Math.round(afkRate()*20));
// ---- schermata ----
function gScreen(){let s=$('sGuild');if(!s){s=document.createElement('div');s.id='sGuild';s.className='screen';document.querySelector('.screen').parentNode.appendChild(s);}return s;}
async function openGuild(){if(!S.fac){facPick(false);return;}sfx('click');gScreen();go('sGuild');gRender();await gRefresh();}
(function(){const _go=go;go=function(id){const r=_go.apply(this,arguments);if(id!=='sGuild'){clearInterval(GD.poll);GD.poll=null;}return r;};})();
async function gRefresh(){if(GD.busy)return;GD.busy=true;try{
  if(S.guild&&S.guild.id){const gid=S.guild.id;let g;try{g=fsDoc(await fsReq('/guilds/'+gid));}catch(e){if(String(e.message).indexOf('404')>=0){gGone('La gilda è stata sciolta.');return;}throw e;}
    let me;try{me=fsDoc(await fsReq('/guilds/'+gid+'/m/'+FB.uid));}catch(e){if(String(e.message).indexOf('404')>=0){gGone('Non fai più parte di '+g.n+'.');return;}throw e;}
    GD.g=g;GD.me=me;const L=gLvl(g.xp||0);S.guild={id:gid,n:g.n,tag:g.tag,em:g.em,col:g.col,lv:L.lv};save();
    GD.mem=(await fsList('/guilds/'+gid,'m',null,['xp'],60));gChatLoad();
    fsPatch('/guilds/'+gid+'/m/'+FB.uid,{n:S.prof.name,pl:level().lv,a:fsNow()}).catch(()=>{});
    if(!GD.poll)GD.poll=setInterval(()=>{if(curScreen==='sGuild'&&GD.tab==='chat')gChatLoad();},4000);}
  else{GD.list=(await fsList('','guilds',['fac',S.fac],null,60)).sort((a,b)=>(b.xp||0)-(a.xp||0));}
  GD.err='';}catch(e){GD.err='📡 Server non raggiungibile. Riprova tra poco.';}finally{GD.busy=false;if(curScreen==='sGuild')gRender();}}
function gGone(msg){S.guild=null;save();GD.g=null;GD.busy=false;toast('🛡 '+msg);gRefresh();}
const gCrest=(em,col,sz)=>`<div class="gCrest" style="--gc:${G_COL[col]||G_COL[0]};width:${sz}px;height:${sz*1.1}px;font-size:${sz*0.46}px"><span>${G_EMB[em]||G_EMB[0]}</span></div>`;
function gRender(){const s=gScreen();const f=FACS[S.fac]||FACS.nucleo;s.style.setProperty('--fc',f.c);
  const head=`<div class="gTopBar"><button class="gBack" onclick="go('sHome')">‹</button><div class="gTT"><small>${f.n.toUpperCase()}</small><b>Gilda</b></div>${facCrest(S.fac,34)}</div>`;
  if(!(S.guild&&S.guild.id)){const L=GD.list;
    s.innerHTML=head+`<div class="gHero none"><div class="gHeroTx"><b>Unisciti a una gilda</b><p>Combatti con i Custodi della tua fazione, fai salire di livello la gilda con presenze e donazioni e sblocca vantaggi per tutti.</p></div></div>
     <div class="gRow2"><input id="gSearch" placeholder="Cerca per nome o sigla…" oninput="gRender2()"><button class="gNew" onclick="gCreateForm()">＋ Crea</button></div>
     <div id="gList" class="gList"></div>`;gRender2();return;}
  const g=GD.g;if(!g){s.innerHTML=head+`<div class="gList"><div class="dlbEmpty">${GD.err||'<span class="dlbSpin"></span> Caricamento della gilda…'}</div></div>`;return;}
  const L=gLvl(g.xp||0),boss=g.own===FB.uid,dd=gDay();
  s.innerHTML=head+`<div class="gHero" style="--gc:${G_COL[g.col]||G_COL[0]}">${gCrest(g.em,g.col,78)}<div class="gHeroTx"><small>[${esc(g.tag)}] · ${g.mc||GD.mem.length}/${gCap(L.lv)} membri</small><b>${esc(g.n)}</b>
     <div class="gLv"><span>LV ${L.lv}</span><div><i style="width:${L.lv>=G_MAX?100:100*L.cur/L.need}%"></i></div><em>${L.lv>=G_MAX?'MAX':fmt(L.cur)+'/'+fmt(L.need)}</em></div></div></div>
   <div class="gTabs">${[['home','🏠 Gilda'],['chat','💬 Chat'],['mem','👥 Membri']].map(([k,n])=>`<button class="${GD.tab===k?'on':''}" onclick="GD.tab='${k}';gRender();${k==='chat'?'gChatLoad()':''}">${n}</button>`).join('')}</div>
   <div class="gBody">${GD.tab==='home'?gHomeHtml(g,L,dd,boss):GD.tab==='chat'?gChatHtml():gMemHtml(g,boss)}</div>`;
  if(GD.tab==='chat'){const b=s.querySelector('.gChat');if(b)b.scrollTop=b.scrollHeight;}}
function gRender2(){const el=$('gList');if(!el)return;if(GD.err){el.innerHTML=`<div class="dlbEmpty">${GD.err}</div>`;return;}if(!GD.list){el.innerHTML='<div class="dlbEmpty"><span class="dlbSpin"></span> Cerco le gilde della tua fazione…</div>';return;}
  const q=(($('gSearch')||{}).value||'').toLowerCase(),L=GD.list.filter(g=>!q||String(g.n).toLowerCase().includes(q)||String(g.tag).toLowerCase().includes(q));
  el.innerHTML=L.length?L.map(g=>{const lv=gLvl(g.xp||0).lv,full=(g.mc||0)>=gCap(lv);return `<div class="gItem">${gCrest(g.em,g.col,46)}<div class="gIt"><b>${esc(g.n)} <small>[${esc(g.tag)}]</small></b><span>LV ${lv} · ${g.mc||0}/${gCap(lv)} membri</span>${g.desc?`<i>${esc(g.desc)}</i>`:''}</div><button ${full?'disabled':''} onclick="gJoin('${g._id}')">${full?'Piena':'Entra'}</button></div>`;}).join('')
   :`<div class="dlbEmpty">${q?'Nessuna gilda trovata.':'Nessuna gilda nella tua fazione: fondane una tu!'}</div>`;}
function gHomeHtml(g,L,dd,boss){const cost=gDonCost(),chest=Math.round(afkRate()*30*(1+L.lv*0.1)),cn=gChestN(L.lv);
  return `${g.desc?`<div class="gDesc">${esc(g.desc)}</div>`:''}
   <div class="gSec">Attività di oggi <small>fanno salire di livello la gilda</small></div>
   <div class="gActs">
    <button class="gAct ${dd.chk?'done':''}" ${dd.chk?'disabled':''} onclick="gCheckIn()"><span>📍</span><b>Presenza</b><small>${dd.chk?'Fatto ✓':'Gratis · +40 XP'}</small></button>
    <button class="gAct ${dd.don>=3?'done':''}" ${dd.don>=3?'disabled':''} onclick="gDonate('f')"><span>◇</span><b>Dona frammenti</b><small>${dd.don>=3?'Fatto ✓':fmt(cost)+' ◇ · +60 XP ('+(3-dd.don)+'/3)'}</small></button>
    <button class="gAct ${dd.nd>=10?'done':''}" ${dd.nd>=10?'disabled':''} onclick="gDonate('n')"><span>✦</span><b>Dona 1 nucleo</b><small>${dd.nd>=10?'Limite raggiunto':'+100 XP ('+(10-dd.nd)+'/10)'}</small></button>
    <button class="gAct chest ${dd.ch?'done':''}" ${dd.ch?'disabled':''} onclick="gChest()"><span>🎁</span><b>Forziere</b><small>${dd.ch?'Domani ✓':'+'+fmt(chest)+' ◇'+(cn?' +'+cn+' ✦':'')}</small></button>
   </div>
   <div class="gSec">Vantaggi di gilda <small>validi fuori dalla battaglia</small></div>
   <div class="gPerks">${G_PERKS.map(p=>`<div class="gPerk ${L.lv>=p.lv?'on':''}"><span>${p.ic}</span><b>${p.t}</b><em>LV ${p.lv}</em></div>`).join('')}</div>
   <div class="gBtns">${boss?`<button class="paB" onclick="gEditForm()">✎ Modifica gilda</button>`:''}<button class="paB ghost" onclick="gLeaveAsk()">Lascia la gilda</button></div>`;}
function gMemHtml(g,boss){const R2={capo:'👑 Capo',vice:'⭐ Vice',membro:'Membro'};
  return `<div class="gMem">${GD.mem.map((m,i)=>{const me=m._id===FB.uid,on=m.a&&Date.now()-Date.parse(m.a)<600000;return `<div class="gM ${me?'me':''}"><span class="gMp">${i+1}</span><span class="dlbAv" style="--h:${dlbHue(m._id)}">${dlbIni(m.n)}${on?'<i class="gOn"></i>':''}</span>
    <div class="gMt"><b>${esc(m.n||'Custode')}${me?' <small>TU</small>':''}</b><span>${R2[m.r]||'Membro'} · Lv ${m.pl||1}</span></div><div class="gMx"><b>${fmt(m.xp||0)}</b><small>XP donati</small></div>
    ${boss&&!me?`<button class="gMb" onclick="gManage('${m._id}')">⋯</button>`:''}</div>`;}).join('')}</div>`;}
function gChatHtml(){return `<div class="gChat">${GD.chat.length?GD.chat.map(c=>`<div class="gC ${c.uid===FB.uid?'me':''}"><b>${esc(c.n)}</b><p>${esc(c.tx)}</p><small>${c.t?new Date(c.t).toLocaleTimeString('it-IT',{hour:'2-digit',minute:'2-digit'}):''}</small></div>`).join(''):'<div class="dlbEmpty">Nessun messaggio. Saluta la tua gilda!</div>'}</div>
  <div class="gSend"><input id="gMsg" maxlength="160" placeholder="Scrivi alla gilda…" onkeydown="if(event.key==='Enter')gSend()"><button onclick="gSend()">➤</button></div>`;}
async function gChatLoad(){if(!(S.guild&&S.guild.id))return;try{const L=await fsList('/guilds/'+S.guild.id,'c',null,['t'],40);const nw=L.reverse();const ch=JSON.stringify(nw.map(c=>c._id))!==JSON.stringify(GD.chat.map(c=>c._id));GD.chat=nw;if(ch&&curScreen==='sGuild'&&GD.tab==='chat'){const inp=$('gMsg'),v=inp&&inp.value,foc=inp&&document.activeElement===inp;gRender();const i2=$('gMsg');if(i2){i2.value=v||'';if(foc)i2.focus();}}}catch(e){}}
async function gSend(){const i=$('gMsg');if(!i)return;const tx=i.value.trim();if(!tx)return;i.value='';try{await fsReq('/guilds/'+S.guild.id+'/c',{method:'POST',body:JSON.stringify({fields:fsObj({n:S.prof.name,uid:FB.uid,tx:tx.slice(0,160),t:fsNow()})})});sfx('click');gChatLoad();}catch(e){toast('Messaggio non inviato');}}
async function gAddXp(n){const gid=S.guild.id;await fsInc('/guilds/'+gid,{xp:n});await fsInc('/guilds/'+gid+'/m/'+FB.uid,{xp:n});if(GD.g){GD.g.xp=(GD.g.xp||0)+n;const old=S.guild.lv,L=gLvl(GD.g.xp);if(L.lv>old){S.guild.lv=L.lv;fsPatch('/guilds/'+gid,{lv:L.lv}).catch(()=>{});setTimeout(()=>{modal(`<div class="accBox">${gCrest(GD.g.em,GD.g.col,90)}<div class="goTag">LA GILDA È SALITA DI LIVELLO</div><div class="ru" style="font-size:30px">LV ${L.lv}</div><p class="small">${(G_PERKS.find(p=>p.lv===L.lv)||{t:'Più posti per nuovi membri'}).t}</p><button class="b3 red goMain" onclick="hideModal()">Grande!</button></div>`);sfx('badge');},300);}}
  const me=GD.mem.find(m=>m._id===FB.uid);if(me)me.xp=(me.xp||0)+n;save();gRender();}
async function gCheckIn(){const d=gDay();if(d.chk)return;d.chk=1;save();try{await gAddXp(40);toast('📍 Presenza registrata · +40 XP gilda');}catch(e){d.chk=0;save();toast('📡 Riprova tra poco');}}
async function gDonate(k){const d=gDay();if(k==='f'){if(d.don>=3)return;const c=gDonCost();if(S.frag<c){toast('Servono '+fmt(c)+' ◇');return;}S.frag-=c;d.don++;save();try{await gAddXp(60);toast('◇ Donazione inviata · +60 XP gilda');}catch(e){S.frag+=c;d.don--;save();toast('📡 Riprova tra poco');}}
  else{if(d.nd>=10)return;if(S.nuc<1){toast('Non hai nuclei');return;}S.nuc--;d.nd++;save();try{await gAddXp(100);toast('✦ Donazione inviata · +100 XP gilda');}catch(e){S.nuc++;d.nd--;save();toast('📡 Riprova tra poco');}}
  try{renderHome();}catch(e){}}
function gChest(){const d=gDay();if(d.ch)return;const L=gLvl((GD.g&&GD.g.xp)||0),f=Math.round(afkRate()*30*(1+L.lv*0.1)),n=gChestN(L.lv);d.ch=1;S.frag+=f;S.st.fragTot+=f;S.nuc+=n;save();sfx('badge');
  modal(`<div class="accBox"><div style="font-size:56px">🎁</div><div class="goTag">FORZIERE DI GILDA</div><div class="accOk" style="font-size:18px">+${fmt(f)} ◇${n?' · +'+n+' ✦':''}</div><p class="small">Torna domani per un altro forziere. Più sale la gilda, più è ricco.</p><button class="b3 red goMain" onclick="hideModal()">Ritira</button></div>`);gRender();}
async function gJoin(gid){const g=(GD.list||[]).find(x=>x._id===gid);if(!g)return;if(g.fac!==S.fac){toast('Questa gilda è di un\'altra fazione');return;}const lv=gLvl(g.xp||0).lv;if((g.mc||0)>=gCap(lv)){toast('Gilda piena');return;}
  try{await fsPatch('/guilds/'+gid+'/m/'+FB.uid,{n:S.prof.name,pl:level().lv,r:'membro',xp:0,j:fsNow(),a:fsNow()});await fsInc('/guilds/'+gid,{mc:1});
    S.guild={id:gid,n:g.n,tag:g.tag,em:g.em,col:g.col,lv};save();sfx('badge');toast('🛡 Benvenuto in '+g.n+'!');GD.tab='home';
    fsReq('/guilds/'+gid+'/c',{method:'POST',body:JSON.stringify({fields:fsObj({n:'⚑ Sistema',uid:'sys',tx:S.prof.name+' è entrato nella gilda!',t:fsNow()})})}).catch(()=>{});gRefresh();}
  catch(e){toast('📡 Non riesco a entrare, riprova');}}
let GF={em:0,col:0};
function gCreateForm(edit){const g=edit&&GD.g;GF={em:g?g.em:Math.floor(Math.random()*G_EMB.length),col:g?g.col:Object.keys(FACS).indexOf(S.fac)};sfx('click');
  modal(`<div class="gForm"><div class="ru" style="font-size:22px">${edit?'Modifica gilda':'Fonda una gilda'}</div>
   <div class="gFPrev" id="gFPrev">${gCrest(GF.em,GF.col,70)}</div>
   <label>Nome<input id="gFn" maxlength="20" value="${g?esc(g.n):''}" placeholder="Es. Guardiani di Andromeda"></label>
   <label>Sigla (2-4 lettere)<input id="gFt" maxlength="4" value="${g?esc(g.tag):''}" placeholder="GDA" style="text-transform:uppercase"></label>
   <label>Descrizione<input id="gFd" maxlength="80" value="${g?esc(g.desc||''):''}" placeholder="Attivi ogni giorno, PvP e campagna"></label>
   <div class="gFl">Emblema</div><div class="gEmb">${G_EMB.map((e,i)=>`<button class="${i===GF.em?'on':''}" onclick="GF.em=${i};gFUpd(this,'.gEmb')">${e}</button>`).join('')}</div>
   <div class="gFl">Colore</div><div class="gCol">${G_COL.map((c,i)=>`<button class="${i===GF.col?'on':''}" style="background:${c}" onclick="GF.col=${i};gFUpd(this,'.gCol')"></button>`).join('')}</div>
   <button class="b3 red goMain" onclick="${edit?'gEditSave()':'gCreate()'}">${edit?'Salva':'Fonda per '+G_CREATE+' ✦'}</button><button class="goLink" onclick="hideModal()">Annulla</button></div>`);}
function gFUpd(b,sel){document.querySelectorAll(sel+' button').forEach(x=>x.classList.remove('on'));b.classList.add('on');$('gFPrev').innerHTML=gCrest(GF.em,GF.col,70);sfx('click');}
function gEditForm(){gCreateForm(true);}
function gFVals(){const n=($('gFn').value||'').trim(),tag=($('gFt').value||'').trim().toUpperCase().replace(/[^A-Z0-9]/g,''),desc=($('gFd').value||'').trim();
  if(n.length<3){toast('Nome troppo corto');return null;}if(tag.length<2){toast('Sigla di almeno 2 lettere');return null;}return {n,tag,desc};}
async function gCreate(){const v=gFVals();if(!v)return;if(S.nuc<G_CREATE){toast('Servono '+G_CREATE+' ✦');return;}
  try{await fbAuth();const gid=(v.tag+'-'+Math.random().toString(36).slice(2,8)).toLowerCase();
    await fsPatch('/guilds/'+gid,{n:v.n,tag:v.tag,desc:v.desc,fac:S.fac,em:GF.em,col:GF.col,xp:0,lv:1,mc:1,own:FB.uid,ownN:S.prof.name,t:fsNow()});
    await fsPatch('/guilds/'+gid+'/m/'+FB.uid,{n:S.prof.name,pl:level().lv,r:'capo',xp:0,j:fsNow(),a:fsNow()});
    S.nuc-=G_CREATE;S.guild={id:gid,n:v.n,tag:v.tag,em:GF.em,col:GF.col,lv:1};save();hideModal();sfx('badge');toast('🛡 Gilda fondata!');GD.tab='home';gRefresh();}
  catch(e){toast('📡 Non riesco a creare la gilda, riprova');}}
async function gEditSave(){const v=gFVals();if(!v)return;try{await fsPatch('/guilds/'+S.guild.id,{n:v.n,tag:v.tag,desc:v.desc,em:GF.em,col:GF.col});hideModal();toast('Gilda aggiornata');gRefresh();}catch(e){toast('📡 Riprova');}}
function gLeaveAsk(){const boss=GD.g&&GD.g.own===FB.uid,alone=GD.mem.length<=1;
  modal(`<div class="accBox"><div style="font-size:40px">🚪</div><div class="ru" style="font-size:20px">Lasciare ${esc(S.guild.n)}?</div><p class="small">${boss?(alone?'Sei l\'unico membro: la gilda verrà <b>sciolta</b>.':'Sei il capo: il comando passerà al membro che ha donato di più.'):'Potrai entrare in un\'altra gilda della tua fazione.'}</p><button class="b3 red goMain" onclick="gLeave()">Lascia</button><button class="goLink" onclick="hideModal()">Annulla</button></div>`);}
async function gLeave(){const gid=S.guild.id,g=GD.g,boss=g&&g.own===FB.uid,others=GD.mem.filter(m=>m._id!==FB.uid);hideModal();
  try{if(boss&&!others.length){await fsDel('/guilds/'+gid+'/m/'+FB.uid);await fsDel('/guilds/'+gid);}
    else{if(boss){const nx=others.sort((a,b)=>(b.xp||0)-(a.xp||0))[0];await fsPatch('/guilds/'+gid,{own:nx._id,ownN:nx.n||''});await fsPatch('/guilds/'+gid+'/m/'+nx._id,{r:'capo'});}
      await fsDel('/guilds/'+gid+'/m/'+FB.uid);await fsInc('/guilds/'+gid,{mc:-1});
      fsReq('/guilds/'+gid+'/c',{method:'POST',body:JSON.stringify({fields:fsObj({n:'⚑ Sistema',uid:'sys',tx:S.prof.name+' ha lasciato la gilda.',t:fsNow()})})}).catch(()=>{});}
    S.guild=null;GD.g=null;GD.mem=[];GD.chat=[];save();toast('Hai lasciato la gilda');gRefresh();}catch(e){toast('📡 Riprova tra poco');}}
function gManage(uid){const m=GD.mem.find(x=>x._id===uid);if(!m)return;
  modal(`<div class="accBox"><div class="ru" style="font-size:20px">${esc(m.n)}</div><p class="small">${m.r==='vice'?'Vice capo':'Membro'} · ${fmt(m.xp||0)} XP donati</p>
   <button class="b3 goMain" onclick="gRole('${uid}','${m.r==='vice'?'membro':'vice'}')">${m.r==='vice'?'Rimuovi da vice':'⭐ Nomina vice'}</button>
   <button class="b3 goMain" onclick="gBoss('${uid}')">👑 Cedi il comando</button><button class="b3 red goMain" onclick="gKick('${uid}')">Espelli</button><button class="goLink" onclick="hideModal()">Annulla</button></div>`);}
async function gRole(uid,r){hideModal();try{await fsPatch('/guilds/'+S.guild.id+'/m/'+uid,{r});gRefresh();}catch(e){toast('📡 Riprova');}}
async function gBoss(uid){hideModal();const m=GD.mem.find(x=>x._id===uid);try{await fsPatch('/guilds/'+S.guild.id,{own:uid,ownN:m.n||''});await fsPatch('/guilds/'+S.guild.id+'/m/'+uid,{r:'capo'});await fsPatch('/guilds/'+S.guild.id+'/m/'+FB.uid,{r:'vice'});gRefresh();}catch(e){toast('📡 Riprova');}}
async function gKick(uid){hideModal();try{await fsDel('/guilds/'+S.guild.id+'/m/'+uid);await fsInc('/guilds/'+S.guild.id,{mc:-1});toast('Membro espulso');gRefresh();}catch(e){toast('📡 Riprova');}}
// card in Home
function gHomeCard(){const el=$('guildCard');if(!el)return;const dd=gDay();
  if(!S.fac){el.innerHTML='<div class="gHc"><span class="gHi">🛡</span><div><b>Gilde</b><small>Scegli prima la tua fazione</small></div></div>';return;}
  if(S.guild&&S.guild.id){const todo=(!dd.chk?1:0)+(!dd.ch?1:0);el.innerHTML=`<div class="gHc">${gCrest(S.guild.em,S.guild.col,44)}<div><b>${esc(S.guild.n)} <small>[${esc(S.guild.tag)}]</small></b><small>LV ${S.guild.lv||1} · ${FACS[S.fac].n}</small></div>${todo?`<span class="gTodo">${todo}</span>`:''}<span class="mpGo">›</span></div>`;}
  else el.innerHTML=`<div class="gHc"><span class="gHi">🛡</span><div><b>Trova una gilda</b><small>Solo Custodi della ${FACS[S.fac].n}</small></div><span class="mpGo">›</span></div>`;}

// ======================= v1.8 · PROFILO: carta del giocatore =======================
const PC_FR=[{id:'iron',n:'Ferro',lv:1,c:'#8a93a6'},{id:'bronze',n:'Bronzo',lv:5,c:'#cd7f32'},{id:'silver',n:'Argento',lv:10,c:'#d8e2ee'},{id:'gold',n:'Oro',lv:20,c:'#ffcc33'},{id:'crystal',n:'Cristallo',lv:30,c:'#7fe7ff'},{id:'legend',n:'Leggenda',lv:40,c:'#ff4d8a'}];
function pcS(){if(!S.pc)S.pc={ban:'fac',fr:'iron',tt:''};return S.pc;}
const SVGI={trophy:'<path d="M7 4h10v4a5 5 0 0 1-10 0zM7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3M12 13v4M8 21h8M9 17h6"/>',
 wave:'<path d="M2 15c3 0 3-3 6-3s3 3 6 3 3-3 6-3M2 20c3 0 3-3 6-3s3 3 6 3 3-3 6-3M6 9a6 6 0 0 1 11-3"/>',
 book:'<path d="M4 5a2 2 0 0 1 2-2h13v15H6a2 2 0 0 0-2 2zM4 20V5M8 7h7M8 11h5"/>',
 medal:'<circle cx="12" cy="15" r="5"/><path d="M8 3l4 7 4-7M12 13v3"/>',
 skull:'<path d="M5 11a7 7 0 0 1 14 0v4h-3v4H8v-4H5z"/><circle cx="9.5" cy="11" r="1.4"/><circle cx="14.5" cy="11" r="1.4"/>',
 crown:'<path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z"/>',
 rocket:'<path d="M12 2c3 2 5 6 5 10l-2 4H9l-2-4c0-4 2-8 5-10zM9 16l-3 3M15 16l3 3M12 9v.01"/>',
 shield:'<path d="M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z"/>',
 sword:'<path d="M14 4h6v6L9 21l-3-3zM5 15l4 4M3 21l3-3"/>'};
const ico=(k,s)=>`<svg class="ico" width="${s||18}" height="${s||18}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${SVGI[k]}</svg>`;
function pcBanUrl(){const b=pcS().ban;if(b&&b.indexOf('ar')===0){const i=+b.slice(2);return arenaThumb(i);}return '';}
function pcTitle(){const got=BADGES.filter(b=>S.badges[b.id]),t=pcS().tt;const b=t&&got.find(x=>x.id===t);return b?b.n:(got.length?got[got.length-1].n:'Recluta');}
let PCA={raf:0,a:-0.7};
function pcAnim(){cancelAnimationFrame(PCA.raf);const cv=$('pcShip');if(!cv)return;const loop=()=>{if(curScreen!=='sProfile'||!cv.isConnected)return;PCA.a+=0.008;shipRender(cv,{a:PCA.a,t:performance.now()/1000,z:1.55,cy:0.66,noPad:true});PCA.raf=requestAnimationFrame(loop);};loop();}
profRender=function(){profLayout();const L=level(),pc=pcS(),fr=PC_FR.find(x=>x.id===pc.fr)||PC_FR[0];cupsInit();const c=S.cups.pvp|0,lg=league(c),f=FACS[S.fac],cs=campS(),got=BADGES.filter(b=>S.badges[b.id]),bw=Math.max(S.best[1]||0,S.best[2]||0,S.best[3]||0);
  const h=$('profHero');if(h){h.className='pcCard';h.style.setProperty('--fc',f?f.c:'#45e9ff');h.style.setProperty('--fc2',f?f.c2:'#06324a');h.style.setProperty('--fr',fr.c);const bu=pcBanUrl();
   h.innerHTML=`<div class="pcBan ${bu?'img':'fac'}" ${bu?`style="background-image:url(${bu})"`:''}><div class="pcHatch"></div>${f?`<div class="pcCr">${facCrest(S.fac,54)}</div>`:''}<div class="pcLg"><b>${fmt(c)}</b><span>${lg.ic} ${lg.n.toUpperCase()}</span></div></div>
    <div class="pcMid"><div class="pcPort fr-${fr.id}"><canvas id="pcShip"></canvas><span class="pcLv"><b>${L.lv}</b></span></div>
     <div class="pcId"><input class="pcName" maxlength="16" value="${esc(S.prof.name)}" onchange="setName(this.value);profRender()"><div class="pcTitle">${esc(pcTitle())}</div>
      <div class="pcGuild" onclick="openGuild()">${S.guild&&S.guild.id?`${ico('shield',14)} <b>[${esc(S.guild.tag)}]</b> ${esc(S.guild.n)}`:`${ico('shield',14)} Senza gilda`}</div>${typeof msS==='function'?`<div class="pcGuild" onclick="go('sTower');setTimeout(()=>{cuTab('ms');msRender()},80)">${ico('rocket',14)} <b>${msName(S.model||'stealth')}</b> LV ${msS().lv}${msS().st?' <span style="color:#ffd54a">★'+msS().st+'</span>':''}</div>`:''}</div></div>
    <div class="pcXp"><span>LV ${L.lv}</span><div><i style="width:${100*L.cur/L.need}%"></i></div><span>${fmt(L.cur)}/${fmt(L.need)}</span></div>
    <div class="pcStats"><div>${ico('trophy')}<b>${fmt(c)}</b><small>Coppe</small></div><div>${ico('wave')}<b>${bw}</b><small>Record</small></div><div>${ico('book')}<b>${Object.keys(cs.done).length}<i>/${CAMP.length}</i></b><small>Missioni</small></div><div>${ico('medal')}<b>${got.length}<i>/${BADGES.length}</i></b><small>Badge</small></div></div>
    <button class="pcEdit" onclick="pcCustom()">PERSONALIZZA CARTA</button>`;pcAnim();}
  // fazione
  let fp=$('profFac');if(!fp){fp=document.createElement('div');fp.id='profFac';$('profAcc').before(fp);}
  fp.className='pcPanel';fp.innerHTML=f?`<div class="pcPh">FAZIONE</div><div class="pfRow" style="--fc:${f.c}">${facCrest(S.fac,58)}<div><b>${f.n}</b><i>«${f.m}»</i><span>${f.perk} · ${f.pv}</span></div></div><button class="pcSmall" onclick="facChangeAsk()">Cambia fazione · ${FAC_CHANGE} ✦</button>`
    :`<div class="pcPh">FAZIONE</div><button class="pcSmall" onclick="facPick(false)">Scegli la tua fazione</button>`;
  profAccRender();const a=$('profAcc');if(a){a.classList.add('pcPanel');if(!a.querySelector('.pcPh'))a.insertAdjacentHTML('afterbegin','<div class="pcPh">ACCOUNT</div>');}
  const v=$('profVer');if(v)v.innerHTML=`<b>DESTROY: battili tutti!</b><span>Versione ${GAME_VER2} · build ${GAME_BUILD}</span><small>© 2026 NABBINATOR'S STUDIO · Tutti i diritti riservati</small>`;};
function pcCustom(){sfx('click');const pc=pcS(),L=level();cupsInit();const best=Math.max(S.cups.pvp|0,S.cups.bestPvp|0),bl=LEAGUES.indexOf(league(best)),got=BADGES.filter(b=>S.badges[b.id]);
  const bans=[{id:'fac',n:'Fazione',ok:true,st:`background:linear-gradient(135deg,${(FACS[S.fac]||FACS.nucleo).c},${(FACS[S.fac]||FACS.nucleo).c2})`}].concat(ARENAS.map((A,i)=>({id:'ar'+i,n:A.n,ok:i<=bl,req:LEAGUES[i].ic+' '+fmt(LEAGUES[i].m),st:`background-image:url(${arenaThumb(i)})`})));
  modal(`<div class="pcCus"><div class="ru" style="font-size:22px">Personalizza la carta</div>
   <div class="pcPh">STENDARDO</div><div class="pcBans">${bans.map(b=>`<button class="${pc.ban===b.id?'on':''} ${b.ok?'':'lock'}" style="${b.st}" ${b.ok?`onclick="pcS().ban='${b.id}';save();pcCustom();profRender()"`:''}><span>${b.ok?b.n:'🔒 '+b.req}</span></button>`).join('')}</div>
   <div class="pcPh">CORNICE</div><div class="pcFrs">${PC_FR.map(x=>{const ok=L.lv>=x.lv;return `<button class="${pc.fr===x.id?'on':''} ${ok?'':'lock'}" ${ok?`onclick="pcS().fr='${x.id}';save();pcCustom();profRender()"`:''}><i class="fr-${x.id}"></i><span>${x.n}</span><small>${ok?'':'LV '+x.lv}</small></button>`;}).join('')}</div>
   <div class="pcPh">TITOLO</div><div class="pcTts">${got.length?got.map(b=>`<button class="${pc.tt===b.id?'on':''}" onclick="pcS().tt='${b.id}';save();pcCustom();profRender()">${b.n}</button>`).join(''):'<span class="small">Sblocca badge per ottenere nuovi titoli</span>'}</div>
   <p class="small">Il ritratto è la tua navicella: cambia modello e colori nella pagina 🚀 Navicella.</p>
   <button class="b3 goMain" onclick="hideModal()">Fatto</button></div>`);}
// Home: ritratto della nave nel riquadro in alto, fazione e card gilda
(function(){const _he=homeExtras;homeExtras=function(){try{const av=$('hAv');if(av){av.textContent='';const c=document.createElement('canvas');c.className='hShip';av.appendChild(c);const b=document.createElement('span');b.id='hAvB';b.className='hAvB';av.appendChild(b);av.classList.add('hasShip');}}catch(e){}
  _he.apply(this,arguments);try{
  const c=document.querySelector('#hAv canvas');if(c)shipRender(c,{w:46,h:46,a:-0.7,t:1,z:2.3,cy:0.62,noPad:true});
  const hn=$('hName');if(hn&&S.fac){let fe=$('hFac');if(!fe){fe=document.createElement('span');fe.id='hFac';hn.parentNode.appendChild(fe);}fe.innerHTML=facCrest(S.fac,13)+' '+FACS[S.fac].sh;fe.style.color=FACS[S.fac].c;}
  let gc=$('guildCard');const mp=document.querySelector('#sHome .mpRow');if(!gc&&mp){gc=document.createElement('div');gc.id='guildCard';gc.className='guildCard';gc.onclick=openGuild;mp.after(gc);const sl=document.createElement('div');sl.className='hSec';sl.innerHTML='<span>🛡</span>GILDA';gc.before(sl);}
  gHomeCard();}catch(e){console.error(e);}};})();

// ======================= v1.8 · PvP: ARSENALE TATTICO =======================
// Nei 90 s di raccolta niente più monete: si completano CONTRATTI (serie di uccisioni, raffiche, taglie).
// Ogni contratto completato fa scegliere un potenziamento offensivo o difensivo, che va nell'arsenale.
// Nel deathmatch si tocca il potenziamento per attivarlo: dura pochi secondi (countdown), poi si esaurisce.
const ARS={
 over:{t:'o',ic:'⚔',n:'Sovraccarico',d:'Colpi ×1,6 di danno',dur:12,c:'#ff4d6d'},
 burst:{t:'o',ic:'⚡',n:'Raffica',d:'Cadenza ×1,8',dur:10,c:'#ffd54a'},
 fan:{t:'o',ic:'✴',n:'Salva tripla',d:'3 colpi a ventaglio',dur:10,c:'#ff8a2a'},
 scope:{t:'o',ic:'◎',n:'Mirino lungo',d:'Gittata ×1,5',dur:15,c:'#ff6bd6'},
 shield:{t:'d',ic:'⛨',n:'Scudo',d:'Danno subito −60%',dur:10,c:'#45e9ff'},
 aegis:{t:'d',ic:'⬡',n:'Egida',d:'Annulla i prossimi 3 colpi',dur:14,c:'#b06bff'},
 nano:{t:'d',ic:'✚',n:'Nanoriparazione',d:'Ripara il 45% dello scafo',dur:8,c:'#7dff6a'}};
const ARS_O=['over','burst','fan','scope'],ARS_D=['shield','aegis','nano'];
const CONTR=[{k:'streak',n:5,t:'SERIE ×5',d:'5 uccisioni senza farti colpire'},{k:'rapid',n:5,w:5,t:'RAFFICA',d:'5 uccisioni in 5 secondi'},{k:'bounty',t:'TAGLIA',d:'Abbatti la nave bersaglio'},
 {k:'streak',n:10,t:'SERIE ×10',d:'10 uccisioni senza farti colpire'},{k:'rapid',n:8,w:6,t:'FURIA',d:'8 uccisioni in 6 secondi'},{k:'bounty',t:'TAGLIA',d:'Abbatti la nave bersaglio'},{k:'streak',n:15,t:'SERIE ×15',d:'15 uccisioni senza farti colpire'},{k:'rapid',n:10,w:6,t:'MASSACRO',d:'10 uccisioni in 6 secondi'}];
const arsMax=()=>R&&R.net?4:3;
function arsInit(n){R.ars=[];for(let i=0;i<n;i++)R.ars.push({ci:0,st:0,tm:[],slots:[],act:{},aeg:0,done:0,ch:null,lh:null});}
function arsP(i){if(!R||!R.ars)return null;return R.ars[i];}
const arsOn=(i,k)=>{const a=arsP(i);return !!(a&&a.act[k]>0);};
function arsPos(i){return i?[R.p2.x,R.p2.y]:[R.tx,R.ty];}
function arsCur(a){return CONTR[Math.min(a.ci,CONTR.length-1)];}
function arsProg(a,now){const c=arsCur(a);if(c.k==='streak')return a.st/c.n;if(c.k==='rapid')return a.tm.filter(t=>now-t<=c.w).length/c.n;return 0;}
function arsKill(e,i){const a=arsP(i);if(!a||R.pvpPh!==1)return;const c=arsCur(a),now=R.t;
  if(c.k==='streak'){a.st++;if(a.st>=c.n)arsDone(i);}
  else if(c.k==='rapid'){a.tm.push(now);a.tm=a.tm.filter(t=>now-t<=c.w);if(a.tm.length>=c.n)arsDone(i);}
  else if(c.k==='bounty'&&e.bty===i+1)arsDone(i);}
function arsDone(i){const a=arsP(i);a.done++;a.ci++;a.st=0;a.tm=[];const [x,y]=arsPos(i);ring(x,y,90,'#ffd54a');sfx('badge');try{buzz([40,30,60]);}catch(e){}
  txt(x,y,'CONTRATTO!','#ffd54a',14,80);
  if(a.slots.length>=arsMax()){txt(x,y-20,'arsenale pieno','#ff8a8a',11,60);return;}
  const o=ARS_O[Math.random()*ARS_O.length|0],d=ARS_D[Math.random()*ARS_D.length|0];
  if(R.net)a.ch={o,d,t:7};else{a.slots.push(a.done%2?o:d);}}
function arsPick(i,k){const a=arsP(i);if(!a||!a.ch)return;a.slots.push(k);a.ch=null;sfx('click');const [x,y]=arsPos(i);txt(x,y,'+'+ARS[k].n,ARS[k].c,12,60);}
function arsUse(i,si){const a=arsP(i);if(!a)return;if(R.pvpPh!==2){toast('Gli arsenali si attivano nel deathmatch');return;}const k=a.slots[si];if(!k)return;a.slots.splice(si,1);a.act[k]=(a.act[k]||0)+ARS[k].dur;if(k==='aegis')a.aeg=3;
  const [x,y]=arsPos(i);ring(x,y,80,ARS[k].c);txt(x,y,ARS[k].n.toUpperCase(),ARS[k].c,14,80);sfx('big');try{buzz(40);}catch(e){}}
// danno subito da un colpo dell'avversario (con scudo ed egida)
function arsHit(i,dmg){const a=arsP(i);if(!a)return dmg;if(a.act.aegis>0&&a.aeg>0){a.aeg--;if(a.aeg<=0)a.act.aegis=0;const [x,y]=arsPos(i);ring(x,y,40,ARS.aegis.c);return 0;}if(a.act.shield>0)return dmg*0.4;return dmg;}
const arsRate=i=>arsOn(i,'burst')?1.8:1,arsDm=i=>arsOn(i,'over')?1.6:1,arsRange=i=>arsOn(i,'scope')?1.5:1;
function arsTick(dt){if(!R||!R.ars)return;const n=R.ars.length;
  for(let i=0;i<n;i++){const a=R.ars[i];for(const k in a.act){if(a.act[k]>0){a.act[k]-=dt;if(a.act[k]<=0){a.act[k]=0;if(k==='aegis')a.aeg=0;}}}
    if(a.act.nano>0){const mx=i?(R.st2||R.st).maxHp:R.st.maxHp;if(i)R.p2.hp=Math.min(mx,R.p2.hp+mx*0.45/ARS.nano.dur*dt);else if(!R.down1)R.hp=Math.min(mx,R.hp+mx*0.45/ARS.nano.dur*dt);}
    if(a.ch){a.ch.t-=dt;if(a.ch.t<=0)arsPick(i,a.ch.o);}
    // colpito dai nemici durante la raccolta: la serie si azzera
    const hp=i?R.p2.hp:R.hp;if(a.lh!=null&&hp<a.lh-0.5&&R.pvpPh===1&&a.st>0){a.st=0;const [x,y]=arsPos(i);txt(x,y,'serie persa','#ff6b7f',11,50);}a.lh=hp;
    // taglia: segna la nave più robusta dalla propria parte
    if(R.pvpPh===1&&arsCur(a).k==='bounty'){if(!R.enemies.some(e=>!e.dead&&e.bty===i+1)){let best=null;for(const e of R.enemies){if(e.dead||e.bty)continue;if(n>1&&(i?e.x<R.pvMid:e.x>R.pvMid))continue;if(!best||e.maxHp>best.maxHp)best=e;}if(best)best.bty=i+1;}}}}
(function(){const _rw=reward;reward=function(e){if(R&&(R.pvp||R.net)&&R.pvpPh>=1&&R.ars){let i=0;if(R.pvp&&!R.net){const d0=dist(e.x,e.y,R.tx,R.ty),d1=dist(e.x,e.y,R.p2.x,R.p2.y);i=d1<d0?1:0;}arsKill(e,i);return;}return _rw.apply(this,arguments);};})();
// ---- disegno ----
function arsSlotRects(i){const out=[];if(R.net){const bw=56,bh=56,gap=8,n=4,x0=(VW-(bw*n+gap*(n-1)))/2;for(let j=0;j<n;j++)out.push({i,j,x:x0+j*(bw+gap),y:VH-bh-14,w:bw,h:bh});}
  else{const bw=50,bh=50,gap=6;for(let j=0;j<3;j++)out.push({i,j,x:i?VW-12-(3-j)*(bw+gap)+gap:12+j*(bw+gap),y:VH-bh-12,w:bw,h:bh});}return out;}
function arsChoiceRects(){const w=150,h=92,gap=10,x0=(VW-(w*2+gap))/2,y=VH-56-14-h-82;return [{k:'o',x:x0,y,w,h},{k:'d',x:x0+w+gap,y,w,h}];}
function arsHitTest(sx,sy){if(!R||!R.ars)return false;const n=R.ars.length;
  if(R.net){const a=R.ars[0];if(a.ch)for(const b of arsChoiceRects())if(sx>=b.x&&sx<=b.x+b.w&&sy>=b.y&&sy<=b.y+b.h){arsPick(0,b.k==='o'?a.ch.o:a.ch.d);return true;}}
  for(let i=0;i<n;i++)for(const b of arsSlotRects(i))if(sx>=b.x&&sx<=b.x+b.w&&sy>=b.y&&sy<=b.y+b.h){arsUse(i,b.j);return true;}return false;}
function arsDraw(t){if(!R||!R.ars)return;const n=R.ars.length,ph=R.pvpPh,now=R.t;
  // taglia: anello dorato sul bersaglio
  for(const e of R.enemies)if(!e.dead&&e.bty){const p=proj(e.x,e.d.h*0.5+8,e.y);g.save();g.strokeStyle=e.bty===1?'#5ff1ff':'#ffd54a';g.lineWidth=2;g.setLineDash([4,4]);g.lineDashOffset=-t*20;g.beginPath();g.arc(p[0],p[1],(e.d.r+10)*p[2],0,7);g.stroke();g.setLineDash([]);
    g.font="bold 10px 'Russo One',sans-serif";g.textAlign='center';g.fillStyle='#ffd54a';g.fillText('◎ TAGLIA',p[0],p[1]-(e.d.r+14)*p[2]);g.restore();}
  for(let i=0;i<n;i++){const a=R.ars[i],pc=n>1?(i?'#ffb44a':'#5ff1ff'):'#5ff1ff';
    // effetti attivi: aura sulla nave
    const [x,y]=arsPos(i);let k2=0;for(const k in a.act)if(a.act[k]>0){const p=proj(x,84+k2*14,y);g.save();g.font="bold 11px 'Russo One',sans-serif";g.textAlign='center';g.lineWidth=3;g.strokeStyle='#000';const s=ARS[k].ic+' '+Math.ceil(a.act[k]);g.strokeText(s,p[0],p[1]);g.fillStyle=ARS[k].c;g.fillText(s,p[0],p[1]);g.restore();k2++;
      if(k==='shield'||k==='aegis'){const q=proj(x,24,y);g.save();g.globalCompositeOperation='lighter';g.strokeStyle=ARS[k].c;g.globalAlpha=0.55+0.25*Math.sin(t*8);g.lineWidth=2.5;g.beginPath();g.ellipse(q[0],q[1],34*q[2],26*q[2],0,0,7);g.stroke();g.restore();}}
    // contratto in corso (solo raccolta)
    if(ph===1){const c=arsCur(a),pr=Math.min(1,arsProg(a,now)),w=n>1?150:220,cx=n>1?(i?VW-12-w:12):(VW-w)/2,cy=arsSlotRects(i)[0].y-(n>1?50:64);g.save();g.fillStyle='rgba(8,4,20,.86)';rr(cx,cy,w,40,10);g.fill();g.strokeStyle=pc+'aa';g.lineWidth=1.5;g.stroke();
      g.textBaseline='middle';g.textAlign='left';g.font="bold 9px 'Russo One',sans-serif";g.fillStyle='#ffd54a';g.fillText('CONTRATTO · '+c.t,cx+9,cy+10);g.font="10px sans-serif";g.fillStyle='#fff';
      const cnt=c.k==='streak'?a.st+'/'+c.n:c.k==='rapid'?a.tm.filter(t2=>now-t2<=c.w).length+'/'+c.n:'◎';g.fillText(c.d.length>(n>1?24:40)?c.d.slice(0,n>1?23:39)+'…':c.d,cx+9,cy+23);g.textAlign='right';g.font="bold 11px 'Russo One',sans-serif";g.fillStyle=pc;g.fillText(cnt,cx+w-8,cy+10);
      g.fillStyle='rgba(255,255,255,.12)';g.fillRect(cx+9,cy+32,w-18,3);g.fillStyle='#ffd54a';g.fillRect(cx+9,cy+32,(w-18)*pr,3);g.restore();}
    // arsenale
    const rs=arsSlotRects(i);if(n===1){g.save();g.textAlign='center';g.font="bold 10px 'Russo One',sans-serif";g.lineWidth=3;g.strokeStyle='#000';const s=ph===1?'ARSENALE · si attiva nel deathmatch':'ARSENALE · tocca per attivare';g.strokeText(s,VW/2,rs[0].y-8);g.fillStyle=ph===1?'#a99ad8':'#ffd54a';g.fillText(s,VW/2,rs[0].y-8);g.restore();}
    for(const b of rs){const k=a.slots[b.j],u=k&&ARS[k];g.save();g.fillStyle='rgba(10,6,26,.9)';rr(b.x,b.y,b.w,b.h,12);g.fill();g.strokeStyle=u?(ph===2?u.c:u.c+'88'):'rgba(255,255,255,.14)';g.lineWidth=u&&ph===2?2.5:1.5;if(u&&ph===2&&Math.sin(t*6+b.j)>0.3){g.shadowColor=u.c;g.shadowBlur=10;}g.stroke();g.shadowBlur=0;
      g.textAlign='center';g.textBaseline='middle';if(u){g.font=`${b.w*0.4}px sans-serif`;g.fillStyle=u.c;g.fillText(u.ic,b.x+b.w/2,b.y+b.h*0.4);g.font="bold 8px 'Russo One',sans-serif";g.fillStyle='#fff';g.fillText(u.t==='o'?'ATT':'DIF',b.x+b.w/2,b.y+b.h-10);}
      else{g.font="14px sans-serif";g.fillStyle='rgba(255,255,255,.18)';g.fillText('+',b.x+b.w/2,b.y+b.h/2);}g.restore();}
    // scelta del potenziamento (online)
    if(a.ch&&R.net){const L=arsChoiceRects();g.save();g.textAlign='center';g.font="bold 12px 'Russo One',sans-serif";g.lineWidth=4;g.strokeStyle='#000';g.strokeText('CONTRATTO COMPLETATO · SCEGLI',VW/2,L[0].y-10);g.fillStyle='#ffd54a';g.fillText('CONTRATTO COMPLETATO · SCEGLI',VW/2,L[0].y-10);g.restore();
      for(const b of L){const k=b.k==='o'?a.ch.o:a.ch.d,u=ARS[k];g.save();g.fillStyle='rgba(10,6,26,.95)';rr(b.x,b.y,b.w,b.h,14);g.fill();g.strokeStyle=u.c;g.lineWidth=2.5;g.stroke();g.textAlign='center';g.textBaseline='middle';
        g.font="bold 8px 'Russo One',sans-serif";g.fillStyle=b.k==='o'?'#ff6b7f':'#45e9ff';g.fillText(b.k==='o'?'OFFENSIVO':'DIFENSIVO',b.x+b.w/2,b.y+12);g.font='24px sans-serif';g.fillStyle=u.c;g.fillText(u.ic,b.x+b.w/2,b.y+34);
        g.font="bold 12px 'Russo One',sans-serif";g.fillStyle='#fff';g.fillText(u.n,b.x+b.w/2,b.y+56);g.font="10px sans-serif";g.fillStyle='#cfc6ef';g.fillText(u.d+' · '+u.dur+'s',b.x+b.w/2,b.y+72);
        g.fillStyle='rgba(255,255,255,.12)';g.fillRect(b.x+10,b.y+b.h-8,b.w-20,3);g.fillStyle=u.c;g.fillRect(b.x+10,b.y+b.h-8,(b.w-20)*Math.max(0,a.ch.t/7),3);g.restore();}}}}
// ---- PvP sullo stesso telefono: sostituisce monete e pulsanti con contratti e arsenale ----
(function(){const _sp=startPvp;startPvp=function(sec){_sp.apply(this,arguments);arsInit(2);R.banner={t:'⚔️ FASE 1 · RACCOLTA',c:'#ffd54a',l:2.6,s:'Completa i contratti: ottieni potenziamenti!',sc:'#fff3c0'};};})();
pvpBtnHit=function(sx,sy){if(!R||!R.pvp||R.net)return false;return arsHitTest(sx,sy);};
pvpTick=function(dt){if(!R.pvp||R.over)return;R.pvpT-=dt;const st=R.st;pvpStats();arsTick(dt);
  if(R.pvpPh===1&&R.pvpT<=PVP_DM){R.pvpPh=2;R.pvOpen=0;R.spawnQ=[];for(const e of R.enemies)if(!e.dead){e.dead=true;burst(e.x,e.y,e.d.col,10,e.d.h/2);}R.enemies=[];R.loot=[];R.pups=[];
    R.banner={t:'💥 IL VARCO SI APRE!',c:'#ff3d5e',l:2.4,s:'DEATHMATCH · attiva l\'arsenale!',sc:'#ffd0d8'};R.flash=0.8;R.shake=16;sfx('boss');buzz([120,60,200]);}
  if(R.pvpPh===2)R.pvOpen=Math.min(1,(R.pvOpen||0)+dt/1.4);
  if(R.pvpPh===1){R.tx=Math.min(R.tx,R.pvMid-14);R.p2.x=Math.max(R.p2.x,R.pvMid+14);}
  const P=[{x:R.tx,y:R.ty,dn:R.down1},{x:R.p2.x,y:R.p2.y,dn:R.p2.down}];
  if(R.pvpPh===2)for(let i=0;i<2;i++){const S2=i?R.st2:R.st;R.duel[i]-=dt*S2.aspd*0.7*arsRate(i);const me=P[i],op=P[1-i];if(me.dn||op.dn||R.duel[i]>0)continue;const d=dist(me.x,me.y,op.x,op.y);if(d>st.range*1.25*arsRange(i)){R.duel[i]=0;continue;}
    R.duel[i]=1;const a=Math.atan2(op.y-me.y,op.x-me.x),dm=arsDm(i);for(const da of arsOn(i,'fan')?[-0.2,0,0.2]:[0])R.pvShots.push({x:me.x+Math.cos(a+da)*16,y:me.y+Math.sin(a+da)*16,vx:Math.cos(a+da)*330,vy:Math.sin(a+da)*330,l:1.4*arsRange(i),o:i,dm});if(i===0)R.aim=a;else R.p2.aim=a;sfx('shoot');}
  R.pvShots=R.pvShots.filter(s=>{s.l-=dt;s.x+=s.vx*dt;s.y+=s.vy*dt;const tg=P[1-s.o];if(!tg.dn&&dist(s.x,s.y,tg.x,tg.y)<18){const dmg=arsHit(1-s.o,R.pvBase.maxHp*0.06*s.dm);if(dmg>0){if(s.o===0)damageP2(dmg);else{R.hp-=dmg;R.hurt=0.15;R.shake=Math.max(R.shake,3);sfx('hurt');}}burst(s.x,s.y,s.o?'#ffb44a':'#5ff1ff',6,30);return false;}return s.l>0;});
  const ko=(who)=>{if(R.pvpPh===2){const w=1-who;R.pvpS[w]++;R.banner={t:(w?'P2':'P1')+' ABBATTE '+(who?'P2':'P1')+'!',c:w?'#ffb44a':'#5ff1ff',l:1.6,s:R.pvpS[0]+' – '+R.pvpS[1]};sfx('big');buzz([60,40,60]);R.shake=10;}
    else R.banner={t:(who?'P2':'P1')+' ABBATTUTO',c:'#ff8a3a',l:1.4,s:'rientra tra 3 secondi'};};
  if(R.hp<=0&&!R.down1){R.down1=true;R.hp=0;R.drag=null;R.resp1=PVP_RESP;burst(R.tx,R.ty,'#5ff1ff',40,40);ko(0);}
  if(R.p2.hp<=0&&!R.p2.down){R.p2.down=true;R.p2.hp=0;R.drag2=null;R.resp2=PVP_RESP;burst(R.p2.x,R.p2.y,'#ffb44a',40,40);ko(1);}
  if(R.down1){R.resp1-=dt;if(R.resp1<=0){R.down1=false;R.hp=R.st.maxHp;ring(R.tx,R.ty,80,'#5ff1ff');}}
  if(R.p2.down){R.resp2-=dt;if(R.resp2<=0){R.p2.down=false;R.p2.hp=R.st2.maxHp;ring(R.p2.x,R.p2.y,80,'#ffb44a');}}
  if(R.pvpT<=0)pvpEnd();};
pvpDraw=function(t){if(!R.pvp)return;
  for(const s of R.pvShots){const p=proj(s.x,40,s.y),c=s.o?'#ffb44a':'#5ff1ff';g.save();g.globalCompositeOperation='lighter';const gr=g.createRadialGradient(p[0],p[1],0,p[0],p[1],9*p[2]);gr.addColorStop(0,'#fff');gr.addColorStop(0.4,c);gr.addColorStop(1,c+'00');g.fillStyle=gr;g.beginPath();g.arc(p[0],p[1],9*p[2],0,7);g.fill();g.restore();}
  for(const [dn,x,y,r,c] of [[R.down1,R.tx,R.ty,R.resp1,'#5ff1ff'],[R.p2.down,R.p2.x,R.p2.y,R.resp2,'#ffb44a']])if(dn){const p=proj(x,30,y);g.save();g.font="bold 16px 'Russo One',sans-serif";g.textAlign='center';g.lineWidth=4;g.strokeStyle='#000';const m='rientro '+Math.ceil(r);g.strokeText(m,p[0],p[1]);g.fillStyle=c;g.fillText(m,p[0],p[1]);g.restore();}
  const ph=R.pvpPh,left=ph===1?R.pvpT-PVP_DM:R.pvpT,m=Math.max(0,Math.ceil(left)),tm=Math.floor(m/60)+':'+String(m%60).padStart(2,'0');
  g.save();g.translate(VW/2,30);g.fillStyle='rgba(8,4,20,.85)';rr(-110,-22,220,48,14);g.fill();g.strokeStyle=ph===1?'rgba(255,213,74,.5)':'rgba(255,61,94,.7)';g.lineWidth=1.5;g.stroke();
  g.textAlign='center';g.textBaseline='middle';g.font="bold 9px 'Russo One',sans-serif";g.fillStyle=ph===1?'#ffd54a':'#ff3d5e';g.fillText(ph===1?'FASE 1 · RACCOLTA':'DEATHMATCH',0,-12);
  g.font="20px 'Russo One',sans-serif";g.fillStyle=m<=10&&Math.sin(t*10)>0?'#ff3d5e':'#fff';g.fillText(tm,0,8);
  g.font="22px 'Russo One',sans-serif";g.fillStyle='#5ff1ff';g.fillText(R.pvpS[0],-78,6);g.fillStyle='#ffb44a';g.fillText(R.pvpS[1],78,6);
  g.font="bold 9px 'Russo One',sans-serif";g.fillStyle='#5ff1ff';g.fillText('P1',-78,-12);g.fillStyle='#ffb44a';g.fillText('P2',78,-12);g.restore();
  if(ph===1&&left<=5&&left>0){g.save();g.textAlign='center';g.font=`${Math.round(46+((left%1))*20)}px 'Russo One',sans-serif`;g.globalAlpha=0.85;g.lineWidth=6;g.strokeStyle='#000';g.strokeText(Math.ceil(left),VW/2,VH*0.42);g.fillStyle='#ff3d5e';g.fillText(Math.ceil(left),VW/2,VH*0.42);g.restore();}
  arsDraw(t);};
(function(){const _pe=pvpEnd;pvpEnd=function(){_pe.apply(this,arguments);try{document.querySelectorAll('#ovBox .goBox .small').forEach(el=>{if(el.textContent.indexOf('Potenziamenti')===0&&R.ars)el.textContent=`Contratti completati · P1 ${R.ars[0].done} · P2 ${R.ars[1].done}`;});}catch(e){}};})();

setInterval(()=>{try{const el=$('bCoinW');if(el){const h=!!(R&&R.ars&&!R.over);if(el.style.display!==(h?'none':''))el.style.display=h?'none':'';}}catch(e){}},300);

// ======================= v1.8 · BILANCIAMENTO DELL'ALBERO E DELL'ECONOMIA =======================
// 1) I rami principali hanno livelli in più, sbloccati dalle galassie (tetto I→II→III): il Vortice
//    rendeva fino a 25× ma l'albero costava in tutto ~30.000 ◇, quindi si finiva in poche partite.
// 2) Oltre il livello base i costi crescono più in fretta: l'albero resta un obiettivo per settimane.
// 3) La raccolta AFK vale meno del gioco attivo (prima poteva superarlo): giocare conviene sempre.
// 4) Dall'ondata 30 i nemici diventano più duri: battere il record è una vera sfida.
const TIER={dmg:[25,35,45],hp:[25,35,45],coins:[25,35,45],frag:[20,27,35],aspd:[15,20,25],regen:[10,14,18],range:[10,12,14],troopDmg:[10,14,18]};
const TIER_STEEP=1.1;
const galTier=()=>T('sector3')?2:T('sector2')?1:0;
for(const id in TIER){const n=TN[id];if(!n||n._tier)continue;n._tier=1;const base=n.m,t=TIER[id],d0=n.d;
  Object.defineProperty(n,'max',{get:()=>t[galTier()],configurable:true});
  Object.defineProperty(n,'m',{get:()=>{const L=T(id),b0=t[0];if(L<b0)return base;return Math.pow(Math.pow(base,L)*Math.pow(TIER_STEEP,L-b0+1),1/L);},configurable:true});
  n.d=d0+` Tetto: ${t[0]} · ${t[1]} con Sombrero · ${t[2]} con Vortice.`;}
// AFK: circa il 15% del ritmo che tieni davvero in partita (minimo 30% e massimo 150% della stima dal record)
(function(){const _g=gAfkB;afkRate=function(){afkInit();let best=0;for(const k in S.best)best=Math.max(best,(S.best[k]||0)+(SEC_LV[k]||0));
  const fb=(0.4+best*0.06)*Math.pow(1.025,best)*(1+0.1*T('frag')),act=(S.afk.ema||0)*0.15;
  const base=Math.max(0.3,act>0?Math.min(Math.max(act,fb*0.3),fb*1.5):fb*0.6);return base*(1+_g(gMyLv()));};})();
// AFK: 1 nucleo ogni 2 ore piene (prima 1 all'ora)
afkPending=function(){const m=afkMin();return {m,f:Math.floor(afkRate()*m),xp:Math.floor(m*2),n:S.st.bosses>0?Math.floor(m/120):0};};
// pressione crescente: oltre l'ondata 30 la vita dei nemici cresce del 2% in più per ondata (non nel PvP)
(function(){const _sp=spawn;spawn=function(k,x,y,hpO){const r=_sp.apply(this,arguments);try{if(R&&!R.pvp&&!R.net&&!hpO&&R.wave>30){const e=R.enemies[R.enemies.length-1];if(e&&e.k===k){const f=Math.pow(1.02,R.wave-30);e.hp*=f;e.maxHp*=f;}}}catch(er){}return r;};})();

// ======================= v1.9 · MAESTRIA DELLE NAVI (progressione a lungo termine) =======================
// Ogni modello ha il suo livello (1→50) che sale giocando con quella nave: partite, boss, missioni, PvP.
// Livelli → bonus della nave, componenti da potenziare con i frammenti (pozzo infinito per i ◇),
// ranghi dell'abilità, aure di maestria, nuclei. Al livello 50: ASCESA (torna a 1 e guadagna una stella ★).
// I bonus valgono in campagna e cooperativa; nel PvP online tutti usano la nave standard.
const MS_MAX=50,MS_STARS=10;
const msNeed=L=>Math.round(150*Math.pow(L,1.3));
const MS_COMP=[{k:'w',n:'Cannoni',ic:'⚔',lv:3,c:'#ff6b7f',d:l=>`+${2*l}% danno`},{k:'a',n:'Corazza',ic:'⛨',lv:6,c:'#45e9ff',d:l=>`+${2*l}% scafo`},{k:'r',n:'Reattore',ic:'⚡',lv:9,c:'#ffd54a',d:l=>`+${l}% cadenza · −${(l*0.5).toFixed(1)}% ricarica abilità`}];
const msCompCost=L=>Math.round(300*Math.pow(1.13,L));
const MS_RANK=[5,15,25,35,45];
const MS_AURA=[{lv:20,n:'Bronzo',c:'#cd7f32'},{lv:30,n:'Argento',c:'#d8e2ee'},{lv:40,n:'Oro',c:'#ffcc33'},{lv:50,n:'Prisma',c:'prism'}];
const MS_NUC={5:2,10:3,15:3,20:5,25:5,30:6,35:6,40:8,45:8,50:10};
function msS(id){id=id||S.model||'stealth';if(!S.ms)S.ms={};if(!S.ms[id])S.ms[id]={lv:1,xp:0,st:0,c:{w:0,a:0,r:0}};return S.ms[id];}
const msRank=M=>1+MS_RANK.filter(l=>M.lv>=l).length;
function msAura(M){let a=null;for(const x of MS_AURA)if(M.lv>=x.lv)a=x;if(!a&&M.st>0)a=MS_AURA[0];return a;}
function msReward(L){const r=[];if(MS_NUC[L])r.push({ic:'✦',t:'+'+MS_NUC[L]+' nuclei',k:'n',v:MS_NUC[L]});const cp=MS_COMP.find(c=>c.lv===L);if(cp)r.push({ic:cp.ic,t:'Componente '+cp.n});
  const rk=MS_RANK.indexOf(L);if(rk>=0)r.push({ic:'✷',t:'Abilità rango '+['II','III','IV','V','VI'][rk]});const au=MS_AURA.find(a=>a.lv===L);if(au)r.push({ic:'◎',t:'Aura '+au.n});if(L===MS_MAX)r.push({ic:'★',t:'Ascesa disponibile'});return r;}
function msBonus(M){const k=1+0.03*M.st;return {dmg:(1+0.005*(M.lv-1))*k*(1+0.02*M.c.w),hp:(1+0.005*(M.lv-1))*k*(1+0.02*M.c.a),aspd:1+0.01*M.c.r,cd:Math.max(0.4,1-0.06*(msRank(M)-1)-0.005*M.c.r)};}
const msActive=()=>!(R&&(R.pvp||R.net||R.cnet||MPX));
(function(){const _c=calc;calc=function(){const st=_c.apply(this,arguments);try{if(R&&msActive()){const b=msBonus(msS(R.msShip||S.model));st.dmg*=b.dmg;st.maxHp*=b.hp;if(st.shieldMax)st.shieldMax*=b.hp;st.aspd=Math.min(12,st.aspd*b.aspd);}}catch(e){}return st;};})();
(function(){const _u=abUse;abUse=function(auto){const r=_u.apply(this,arguments);try{if(r&&R&&R.ab&&msActive())R.ab.cd*=msBonus(msS(R.ab.k)).cd;}catch(e){}return r;};})();
// XP
function msAddXp(id,xp){const M=msS(id),ups=[];xp=Math.round(xp);if(xp<=0)return {xp:0,ups};M.xp+=xp;
  while(M.lv<MS_MAX&&M.xp>=msNeed(M.lv)){M.xp-=msNeed(M.lv);M.lv++;const rw=msReward(M.lv);for(const r of rw)if(r.k==='n')S.nuc+=r.v;ups.push({lv:M.lv,rw});}
  if(M.lv>=MS_MAX)M.xp=Math.min(M.xp,msNeed(MS_MAX));save();return {xp,ups};}
const msName=id=>(MODELS.find(m=>m.id===id)||{n:id}).n;
function msLine(id,res){const M=msS(id),pr=M.lv>=MS_MAX?1:M.xp/msNeed(M.lv);
  return `<div class="msGo"><div class="msGoT"><b>🚀 ${msName(id)}</b><span>+${fmt(res.xp)} XP</span></div><div class="msGoB"><span>LV ${M.lv}${M.st?' '+'★'.repeat(Math.min(M.st,5)):''}</span><div><i style="width:${pr*100}%"></i></div></div>
   ${res.ups.length?`<div class="msGoUp">⬆ LIVELLO ${res.ups[res.ups.length-1].lv}! ${res.ups.flatMap(u=>u.rw).map(r=>r.ic+' '+r.t).join(' · ')||'+0,5% danno e scafo'}</div>`:''}</div>`;}
(function(){const _sr=startRun;startRun=function(mpo){_sr.apply(this,arguments);try{if(R)R.msShip=S.model||'stealth';}catch(e){}};})();
(function(){const _fr=finishRun;finishRun=function(){let id=null,xp=0;try{if(R&&!R.over&&!R.tut&&msActive()){id=R.msShip||S.model;const sm=R.sec===3?2:R.sec===2?1.5:1,prog=Math.max(0,R.wave-(R.startW||1));xp=R.kills<5?0:(R.kills+prog*15+(R.bossK||0)*150)*sm;}}catch(e){}
  // XP del profilo: niente punti per le ondate saltate con l'Iperspazio o per partite chiuse subito
  let pen=0;try{if(R&&!R.over){const w=R.wave,sw=R.startW||1;pen=R.kills===0?w*10:Math.max(0,sw-1)*10;}}catch(e){}
  _fr.apply(this,arguments);
  try{if(pen>0){S.prof.xp=Math.max(0,S.prof.xp-pen);save();document.querySelectorAll('#ovBox .goTile').forEach(t=>{const sp=t.querySelector('span'),b=t.querySelector('b');if(sp&&b&&/XP/.test(sp.textContent)){const v=parseInt(b.textContent.replace(/[^0-9]/g,''))||0;b.textContent='+'+Math.max(0,v-pen);}});}}catch(e){}try{if(id&&xp>0){const res=msAddXp(id,xp);const t=document.querySelector('#ovBox .goBox .goTitle');if(t)t.insertAdjacentHTML('afterend',msLine(id,res));if(res.ups.length){sfx('badge');}}}catch(e){console.error(e);}};})();
(function(){const _cc=campComplete;campComplete=function(m){_cc.apply(this,arguments);try{const r=msAddXp(R.msShip||S.model,400);if(r.ups.length)txt(R.tx,R.ty,'NAVE LV '+msS(R.msShip||S.model).lv+'!','#ffd54a',15,80);}catch(e){}};})();
(function(){const _pe=pvpEnd;pvpEnd=function(){_pe.apply(this,arguments);try{const r=msAddXp(S.model,200);const t=document.querySelector('#ovBox .goBox .goTitle');if(t)t.insertAdjacentHTML('afterend',msLine(S.model,r));}catch(e){}};
  const _ne=netEnd;netEnd=function(f){const was=(R&&R.over)||!(R&&R.pvpPh===2);_ne.apply(this,arguments);try{if(!was){const r=msAddXp(S.model,f?120:250);setTimeout(()=>{const t=document.querySelector('#ovBox .goBox .goTitle');if(t&&!document.querySelector('#ovBox .msGo'))t.insertAdjacentHTML('afterend',msLine(S.model,r));},60);}}catch(e){}};})();
// componenti e ascesa
function msUp(k){const id=S.model||'stealth',M=msS(id),cp=MS_COMP.find(c=>c.k===k);if(!cp||M.lv<cp.lv)return;const L=M.c[k],cap=M.lv*2;if(L>=cap){toast('Tetto raggiunto: fai salire di livello la nave');return;}
  const c=msCompCost(L);if(S.frag<c){toast('Servono '+fmt(c)+' ◇');return;}S.frag-=c;M.c[k]++;save();sfx('evolve');msRender();try{renderTower();}catch(e){}}
function msAscAsk(){const M=msS();if(M.lv<MS_MAX)return;modal(`<div class="accBox"><div style="font-size:52px">★</div><div class="goTag">ASCESA</div><div class="ru" style="font-size:24px">${msName(S.model)}</div>
  <p class="small">La nave torna al <b>livello 1</b> e guadagna una <b>stella</b> (${M.st+1}/${MS_STARS}): <b>+3% danno e scafo per sempre</b> per ogni stella. I componenti restano, ma per potenziarli ancora dovrai risalire di livello. Ogni ascesa riapre tutte le ricompense di livello, nuclei compresi.</p>
  <button class="b3 red goMain" onclick="msAsc()">★ Ascendi</button><button class="goLink" onclick="hideModal()">Più tardi</button></div>`);}
function msAsc(){const M=msS();if(M.lv<MS_MAX||M.st>=MS_STARS)return;M.st++;M.lv=1;M.xp=0;save();hideModal();sfx('big');try{buzz([80,40,120]);}catch(e){}toast('★ '+msName(S.model)+' è ascesa!');msRender();}
// aura di maestria sotto la nave
(function(){const _dt=drawTower;drawTower=function(rot,col,od,shieldF,t,o){try{const mine=R?(!o||!o.pos)&&msActive():(o&&o.hpLv===15);if(mine){const M=msS((o&&o.model)||(R&&R.msShip)||S.model),a=msAura(M);
   if(a){const X=o&&o.pos?o.pos[0]:R?R.tx:CX,Y=o&&o.pos?o.pos[1]:R?R.ty:CY,c=a.c==='prism'?hsl(t*90,100,65):a.c;g.save();g.globalCompositeOperation='lighter';g.setLineDash([5,7]);g.lineDashOffset=-t*24;groundCircle(X,Y,40,1,c,null,2.2,48);g.setLineDash([]);
     groundCircle(X,Y,46,1,c+'',null,1,48);g.globalAlpha=0.9;for(let i=0;i<Math.min(3,1+M.st);i++){const an=t*1.4+i*2.094;orb(X+Math.cos(an)*43,4,Y+Math.sin(an)*43,1.8,a.c==='prism'?hsl(t*90+i*120,100,70):c,true);}g.restore();}}}catch(e){}
  return _dt.apply(this,arguments);};})();
// ---- pagina Maestria nella Navicella ----
function msRender(){const el=$('msPane');if(!el)return;const id=S.model||'stealth',M=msS(id),b=msBonus(M),need=msNeed(M.lv),pr=M.lv>=MS_MAX?1:M.xp/need,ab=ABIL[id];
  let nx=null;for(let L=M.lv+1;L<=MS_MAX;L++){const r=msReward(L);if(r.length){nx={L,r};break;}}
  const track=[];for(let L=1;L<=MS_MAX;L++){const r=msReward(L),st=L<=M.lv?'ok':L===M.lv+1?'nx':'';track.push(`<div class="msN ${st} ${r.length?'big':''}" data-l="${L}"><b>${L}</b>${r.length?`<span>${r.map(x=>x.ic).join('')}</span>`:''}</div>`);}
  el.innerHTML=`<div class="msHead"><div class="msLv"><b>${M.lv}</b><small>LIVELLO</small></div><div class="msHT"><small>MAESTRIA</small><b>${msName(id)}</b><div class="msStars">${Array.from({length:MS_STARS},(_,i)=>`<i class="${i<M.st?'on':''}">★</i>`).join('')}</div>
     <div class="msXp"><div><i style="width:${pr*100}%"></i></div><span>${M.lv>=MS_MAX?'MAX':fmt(M.xp)+' / '+fmt(need)+' XP'}</span></div></div></div>
   <div class="msBon"><span>⚔ +${Math.round((b.dmg-1)*100)}%</span><span>⛨ +${Math.round((b.hp-1)*100)}%</span><span>⚡ +${Math.round((b.aspd-1)*100)}%</span><span>${ab?ab.e:'✷'} rango ${['I','II','III','IV','V','VI'][msRank(M)-1]}${ab&&!ab.passive?' · ricarica −'+Math.round((1-b.cd)*100)+'%':''}</span></div>
   ${nx?`<div class="msNext">Prossima ricompensa al <b>livello ${nx.L}</b>: ${nx.r.map(r=>r.ic+' '+r.t).join(' · ')}</div>`:''}
   <div class="msTrack" id="msTrack">${track.join('')}</div>
   <div class="skHead"><span class="ru">🔩 Componenti</span><small>tetto = livello nave × 2</small></div>
   <div class="msComps">${MS_COMP.map(cp=>{const L=M.c[cp.k],lock=M.lv<cp.lv,cap=M.lv*2,cost=msCompCost(L),ok=!lock&&L<cap&&S.frag>=cost;
     return `<div class="msC ${lock?'lock':''}" style="--cc:${cp.c}"><span class="msCi">${cp.ic}</span><div class="msCt"><b>${cp.n} <small>${lock?'si sblocca al livello '+cp.lv:'Lv '+L+' / '+cap}</small></b><i>${cp.d(L)}</i></div>
      ${lock?'<em>🔒</em>':`<button ${ok?'':'class="no"'} onclick="msUp('${cp.k}')">${L>=cap?'TETTO':fmt(cost)+' ◇'}</button>`}</div>`;}).join('')}</div>
   ${M.lv>=MS_MAX&&M.st<MS_STARS?`<button class="b3 red goMain msAscB" onclick="msAscAsk()">★ ASCESA · stella ${M.st+1}/${MS_STARS}</button>`:''}
   <div class="skHead"><span class="ru">🛸 Le tue navi</span></div>
   <div class="msAll">${MODELS.map(m=>{const X=msS(m.id),own=!m.req||m.req();return `<button class="msA ${m.id===id?'on':''} ${own?'':'lock'}" onclick="${own?`pickModel('${m.id}');msRender()`:`pickModel('${m.id}')`}"><b>${m.n}</b><span>LV ${X.lv}${X.st?' ★'+X.st:''}</span><i style="width:${(X.lv>=MS_MAX?1:X.xp/msNeed(X.lv))*100}%"></i></button>`;}).join('')}</div>
   <p class="small">La nave guadagna esperienza in ogni partita giocata con lei (nemici, ondate, boss · ×1,5 a Sombrero, ×2 nel Vortice), con le missioni (+400) e nel PvP.</p>`;
  setTimeout(()=>{const tr=$('msTrack'),cur=tr&&tr.querySelector('.msN.nx')||tr&&tr.querySelector('.msN.ok:last-of-type');if(tr&&cur)tr.scrollLeft=cur.offsetLeft-tr.clientWidth/2;},30);}
(function msBuild(){const tabs=document.querySelector('#sTower .cuTabs'),panel=document.querySelector('#sTower .cuPanel');if(!tabs||!panel||$('msPane'))return;
  const pane=document.createElement('div');pane.className='cuPane';pane.dataset.k='ms';pane.innerHTML='<div class="card" id="msPane"></div>';panel.insertBefore(pane,panel.children[1]||null);
  const mb=tabs.querySelector('[data-k="model"]');mb.insertAdjacentHTML('afterend','<button data-k="ms" onclick="cuTab(\'ms\');msRender()">⭐ Maestria</button>');})();
(function(){const _rt=renderTower;renderTower=function(){_rt.apply(this,arguments);try{if(TWV.tab==='ms')msRender();document.querySelectorAll('#twModels .skin').forEach((el,i)=>{const m=MODELS[i];if(!m)return;const X=msS(m.id);let tg=el.querySelector('.msTag');if(!tg){tg=document.createElement('span');tg.className='msTag';el.appendChild(tg);}tg.textContent='LV '+X.lv+(X.st?' ★'+X.st:'');});}catch(e){}};})();

// ======================= v1.9 · INTRO UFFICIALE "L'ULTIMO CUSTODE" (astrofisica, navi e nemici del gioco, 44 s) =======================
function introV3(){if($('i3'))return;try{AU.mode='pause';}catch(e){}const seen=!!S.cineSeen;const d=document.createElement('div');d.id='i3';d.innerHTML='<canvas id="i3c"></canvas><div id="i3cap"></div><div class="i3bars"><i></i><i></i></div><button id="i3s">SALTA ⏭</button>';document.body.appendChild(d);
  const cv=$('i3c'),c=cv.getContext('2d'),DP=Math.min(2,devicePixelRatio||1);let W=innerWidth,H=innerHeight;cv.width=W*DP;cv.height=H*DP;
  const T0=performance.now(),END=44,R1=rnd(11),off=document.createElement('canvas'),MY=S.model||'stealth';
  const E=x=>x<0?0:x>1?1:x*x*(3-2*x),EO=x=>x<0?0:x>1?1:1-Math.pow(1-x,3),L=(a,b,k)=>a+(b-a)*k;
  const mk=(w,h,f)=>{const o=document.createElement('canvas');o.width=w;o.height=h;f(o.getContext('2d'),w,h);return o;};
  // ---------- texture astrofisiche precalcolate ----------
  const neb=(pal,seed)=>mk(W,H,(x,w,h)=>{const r=rnd(seed);x.globalCompositeOperation='lighter';for(let i=0;i<70;i++){const px=r()*w,py=r()*h,rad=(0.08+r()*0.35)*Math.max(w,h),col=pal[i%pal.length],a=0.02+r()*0.07;const gr=x.createRadialGradient(px,py,0,px,py,rad);gr.addColorStop(0,col.replace('A',a));gr.addColorStop(1,col.replace('A',0));x.fillStyle=gr;x.fillRect(0,0,w,h);}
    x.globalCompositeOperation='source-over';for(let i=0;i<500;i++){const s=r();x.fillStyle=`rgba(255,255,255,${0.2+s*0.8})`;x.fillRect(r()*w,r()*h,s>0.97?2:1,s>0.97?2:1);}
    x.globalCompositeOperation='destination-out';for(let i=0;i<25;i++){const px=r()*w,py=r()*h,rad=(0.03+r()*0.1)*w;const gr=x.createRadialGradient(px,py,0,px,py,rad);gr.addColorStop(0,'rgba(0,0,0,.5)');gr.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=gr;x.fillRect(0,0,w,h);}});
  const NEB1=neb(['rgba(80,60,255,A)','rgba(255,60,160,A)','rgba(60,200,255,A)'],3),NEB2=neb(['rgba(255,120,40,A)','rgba(255,40,80,A)','rgba(120,40,200,A)'],9),NEB3=neb(['rgba(40,255,200,A)','rgba(60,120,255,A)','rgba(200,80,255,A)'],21);
  const GAL=mk(512,512,(x,w,h)=>{const r=rnd(5);x.globalCompositeOperation='lighter';const cx=w/2,cy=h/2;for(let i=0;i<9000;i++){const arm=i%3,t=r()*4.2,rr=8+t*52,a=t*1.15+arm*2.094+(r()-.5)*0.55/(t*0.5+0.4),px=cx+Math.cos(a)*rr+(r()-.5)*10,py=cy+Math.sin(a)*rr*0.42+(r()-.5)*5;
    x.fillStyle=t<1?'rgba(255,230,180,.5)':r()<0.15?'rgba(255,120,200,.6)':'rgba(150,190,255,.4)';x.fillRect(px,py,1.3,1.3);}const gr=x.createRadialGradient(cx,cy,0,cx,cy,60);gr.addColorStop(0,'rgba(255,240,210,.95)');gr.addColorStop(1,'rgba(255,200,120,0)');x.fillStyle=gr;x.fillRect(0,0,w,h);});
  // ---------- musica (120 bpm) ----------
  // musica: lo stesso tema del gioco (motore AU), con l'intensità guidata dalla scena; effetti sonori del gioco
  let A=null;INTRO_T=0;
  const unlockA=()=>{try{auInit();if(AU.c&&AU.c.state!=='running')AU.c.resume();}catch(e){}};
  // ---------- strumenti di scena ----------
  const cap=(txt,who)=>{const el=$('i3cap');if(el._t===txt)return;el._t=txt;el.innerHTML=txt?`${who?`<small>${who}</small>`:''}<span></span>`:'';if(!txt)return;const sp=el.querySelector('span');let i=0;clearInterval(el._iv);el._iv=setInterval(()=>{i+=2;sp.textContent=txt.slice(0,i);if(i>=txt.length)clearInterval(el._iv);},30);};
  const glow=(x,y,r,col,a)=>{if(r<=0)return;const gr=c.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,col);gr.addColorStop(1,'rgba(0,0,0,0)');c.globalAlpha=a==null?1:a;c.fillStyle=gr;c.beginPath();c.arc(x,y,r,0,7);c.fill();c.globalAlpha=1;};
  const word=(w,k,col)=>{const s=Math.min(W/4.4,104)*(1+0.25*(1-EO(k*2)));c.save();c.textAlign='center';c.textBaseline='middle';c.font=`${s}px 'Russo One',sans-serif`;c.globalAlpha=Math.min(1,k*5);c.shadowColor=col||'#5ff1ff';c.shadowBlur=30;c.fillStyle=col||'#fff';c.fillText(w,W/2,H/2);c.restore();};
  const shipAt=(model,skin,x,y,size,ang,t)=>{shipRender(off,{model,skin,a:ang,t,w:size,h:size*0.9,z:1.25,cy:0.6,noPad:true});c.drawImage(off,x-size/2,y-size*0.45,size,size*0.9);};
  const P=[],RINGS=[],NUMS=[],glowQ=[];let shake=0,flash=0;
  const burst=(x,y,col,n,v)=>{for(let i=0;i<n;i++){const a=R1()*6.28,s=(v||200)*(0.3+R1());P.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,l:0.5+R1()*0.6,c:R1()<0.3?'#fff':col,z:1+R1()*2.5});}};
  const ring=(x,y,col,max,w)=>RINGS.push({x,y,r:4,max:max||70,c:col,w:w||4,l:1});
  const boomAt=(x,y,col,big)=>{try{sfx(big?'big':'boom');}catch(e){}burst(x,y,col,big?60:22,big?380:220);burst(x,y,'#ffffff',big?16:6,120);ring(x,y,col,big?160:60,big?8:4);glowQ.push({x,y,r:big?110:45,c:col,l:0.35});shake=Math.max(shake,big?16:4);};
  const KINDS=['basic','fast','tank','ranged','dasher','gunship'],EIMG={};
  const eImg=k=>{if(EIMG[k])return EIMG[k];const o=document.createElement('canvas');o.width=o.height=128;const og=g,oc={...CAM},oR=R,osx=shX,osy=shY;try{g=o.getContext('2d');R=null;shX=shY=0;CAM.SX=64;CAM.SY=78;CAM.F=585*3.2;drawShip(k,CX,CY,Math.PI/2,1,6,ENEMY[k].col);}catch(e){}Object.assign(CAM,oc);R=oR;shX=osx;shY=osy;g=og;EIMG[k]=o;return o;};
  const foe=(x,y,k,s,hit,rot)=>{glow(x,y,s*1.5,'rgba(255,77,109,.28)');const im=eImg(k);c.save();c.translate(x,y);if(rot)c.rotate(rot);c.drawImage(im,-s,-s*1.2,s*2,s*2);c.restore();if(hit)glow(x,y,s*1.2,'rgba(255,255,255,.9)');};
  const bossCv=document.createElement('canvas');
  const bossDraw=(x,y,r,t,hit)=>{const sz=Math.round(r*2.4);if(bossCv.width!==sz){bossCv.width=bossCv.height=sz;}const og=g,oc={...CAM},oR=R,osx=shX,osy=shY;try{g=bossCv.getContext('2d');g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,sz,sz);R=null;shX=shY=0;CAM.SX=sz/2;CAM.SY=sz*0.58;CAM.F=585*sz/80;drawBoss({d:ENEMY.boss,x:CX,y:CY,rot:Math.PI/2+Math.sin(t*0.7)*0.25,sec:1},t,0,hit);}catch(e){}Object.assign(CAM,oc);R=oR;shX=osx;shY=osy;g=og;c.drawImage(bossCv,x-sz/2,y-sz*0.58,sz,sz);};
  const shard=(x,y,rot,col,s,hit)=>{glow(x,y,s*2.4,'rgba(255,77,109,.35)');c.save();c.translate(x,y);c.rotate(rot);c.fillStyle=hit?'#fff':col;c.strokeStyle='#fff';c.lineWidth=1;c.beginPath();c.moveTo(0,-s);c.lineTo(s*0.75,s*0.7);c.lineTo(-s*0.75,s*0.7);c.closePath();c.fill();c.globalAlpha=0.5;c.stroke();c.restore();};
  // simulazione di combattimento: la nave spara e i colpi COLPISCONO davvero
  let F=null;const fightInit=(n)=>{F={tg:Array.from({length:n},()=>({x:0.1+R1()*0.8,y:0.08+R1()*0.45,p:R1()*6,hp:1,hit:0,vx:(R1()-.5)*0.04,k:KINDS[R1()*KINDS.length|0]})),bul:[],cd:0};};
  const fightStep=(dt,sx,sy,rate,col)=>{F.cd-=dt;const live=F.tg.filter(q=>q.hp>0);if(F.cd<=0&&live.length){F.cd=rate;const tg=live[R1()*live.length|0],tx=tg.x*W,ty=tg.y*H,a=Math.atan2(ty-sy,tx-sx);F.bul.push({x:sx,y:sy-20,vx:Math.cos(a)*1100,vy:Math.sin(a)*1100,tg,c:col});}
    for(const q of F.tg){q.p+=dt*2;q.x+=q.vx*dt;if(q.x<0.05||q.x>0.95)q.vx*=-1;q.y+=dt*0.02;q.hit=Math.max(0,q.hit-dt);}
    F.bul=F.bul.filter(b=>{b.x+=b.vx*dt;b.y+=b.vy*dt;const tx=b.tg.x*W,ty=b.tg.y*H;if(b.tg.hp>0&&Math.hypot(b.x-tx,b.y-ty)<22){b.tg.hp=0;boomAt(tx,ty,'#ffb44a');const q=b.tg;setTimeout(()=>{q.hp=1;q.x=0.1+R1()*0.8;q.y=0.05+R1()*0.2;},650);return false;}
      if(b.tg.hp<=0){const a=Math.atan2(b.vy,b.vx);}return b.y>-30&&b.y<H+30&&b.x>-30&&b.x<W+30;});
    for(const q of F.tg)if(q.hp>0)foe(q.x*W,q.y*H+Math.sin(q.p)*4,q.k,20,q.hit>0);
    c.save();c.globalCompositeOperation='lighter';for(const b of F.bul){c.strokeStyle=b.c;c.lineWidth=4;c.lineCap='round';c.beginPath();c.moveTo(b.x,b.y);c.lineTo(b.x-b.vx*0.025,b.y-b.vy*0.025);c.stroke();c.strokeStyle='#fff';c.lineWidth=1.5;c.stroke();}c.restore();};
  // corpi celesti
  const planet=(x,y,r,t,burn)=>{glow(x,y,r*1.35,'rgba(90,170,255,.45)');const gr=c.createRadialGradient(x-r*0.4,y-r*0.4,r*0.1,x,y,r);gr.addColorStop(0,'#5aa0ff');gr.addColorStop(0.55,'#1a4a8a');gr.addColorStop(1,'#061428');c.fillStyle=gr;c.beginPath();c.arc(x,y,r,0,7);c.fill();
    c.save();c.beginPath();c.arc(x,y,r,0,7);c.clip();c.fillStyle='rgba(0,0,10,.75)';c.beginPath();c.ellipse(x+r*0.55,y+r*0.35,r*0.95,r*1.2,-0.6,0,7);c.fill();const r2=rnd(77);for(let i=0;i<120;i++){const a=r2()*6.28,d2=Math.sqrt(r2())*r,px=x+Math.cos(a)*d2,py=y+Math.sin(a)*d2;if(px-x+(py-y)*0.6>r*0.15){c.fillStyle=burn?`rgba(255,${80+r2()*120|0},30,${0.5+0.5*Math.sin(t*6+i)})`:'rgba(255,220,140,.8)';c.fillRect(px,py,burn?2.5:1.5,burn?2.5:1.5);}}c.restore();
    c.strokeStyle='rgba(140,200,255,.6)';c.lineWidth=2;c.beginPath();c.arc(x,y,r,0,7);c.stroke();
    c.strokeStyle='rgba(220,200,170,.5)';c.lineWidth=r*0.06;c.beginPath();c.ellipse(x,y,r*1.7,r*0.32,-0.25,Math.PI*0.06,Math.PI*0.94);c.stroke();};
  const blackHole=(x,y,r,t,k)=>{if(r<1)return;c.save();c.globalCompositeOperation='lighter';for(const s of [-1,1]){const gr=c.createLinearGradient(x,y,x+s*r*0.3,y-s*r*4);gr.addColorStop(0,'rgba(170,140,255,.7)');gr.addColorStop(1,'rgba(120,80,255,0)');c.fillStyle=gr;c.beginPath();c.moveTo(x-r*0.12,y);c.lineTo(x+s*r*0.3-r*0.5,y-s*r*4*k);c.lineTo(x+s*r*0.3+r*0.5,y-s*r*4*k);c.lineTo(x+r*0.12,y);c.closePath();c.fill();}
    for(let i=0;i<3;i++){c.strokeStyle=`rgba(255,${150+i*35},${80+i*50},${0.55-i*0.12})`;c.lineWidth=r*(0.28-i*0.07);c.beginPath();c.ellipse(x,y-r*0.05,r*1.05+i*r*0.06,r*1.0+i*r*0.05,0,Math.PI*1.04,Math.PI*1.96);c.stroke();}
    for(let i=0;i<5;i++){c.strokeStyle=`rgba(255,${120+i*25},${50+i*30},${0.7-i*0.1})`;c.lineWidth=r*(0.22-i*0.03);c.beginPath();c.ellipse(x,y,r*(1.9-i*0.18),r*(0.42-i*0.04),0,0,7);c.stroke();}
    for(let i=0;i<40;i++){const a=t*(1.4+i%3*0.3)+i*0.157,rr=r*(1.2+(i%5)*0.15),px=x+Math.cos(a)*rr*1.45,py=y+Math.sin(a)*rr*0.3;if(Math.sin(a)<0)continue;c.fillStyle='rgba(255,240,200,.9)';c.fillRect(px,py,2,2);}c.restore();
    c.fillStyle='#000';c.beginPath();c.arc(x,y,r*0.86,0,7);c.fill();c.strokeStyle='rgba(255,230,180,.95)';c.lineWidth=1.8;c.beginPath();c.arc(x,y,r*0.9,0,7);c.stroke();
    c.save();c.globalCompositeOperation='lighter';c.strokeStyle='rgba(255,170,90,.75)';c.lineWidth=r*0.16;c.beginPath();c.ellipse(x,y,r*1.9,r*0.42,0,0.02,Math.PI-0.02);c.stroke();c.restore();};
  const starCore=(x,y,r,t,pulse)=>{glow(x,y,r*3.2,'rgba(255,170,60,.25)');glow(x,y,r*1.6,'rgba(255,220,140,.6)');const gr=c.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,'#fffbe8');gr.addColorStop(0.6,'#ffd27a');gr.addColorStop(1,'#ff8a2a');c.fillStyle=gr;c.beginPath();c.arc(x,y,r*pulse,0,7);c.fill();
    if(r>8){c.save();c.beginPath();c.arc(x,y,r*pulse,0,7);c.clip();c.globalCompositeOperation='lighter';const r3=rnd(31);for(let i=0;i<70;i++){const a=r3()*6.28,d2=Math.sqrt(r3())*r,px=x+Math.cos(a)*d2,py=y+Math.sin(a)*d2;glow(px,py,r*0.09,`rgba(255,255,220,${0.15+0.15*Math.sin(t*3+i)})`);}c.restore();
    c.save();c.globalCompositeOperation='lighter';c.lineCap='round';for(let i=0;i<4;i++){const a=i*1.7+t*0.1,ph=(t*0.35+i*0.3)%1;c.strokeStyle=`rgba(255,120,40,${0.6*(1-ph)})`;c.lineWidth=r*0.05;c.beginPath();const ax=x+Math.cos(a)*r,ay=y+Math.sin(a)*r,bx=x+Math.cos(a+0.5)*r,by=y+Math.sin(a+0.5)*r,mx=x+Math.cos(a+0.25)*r*(1.3+ph*0.6),my=y+Math.sin(a+0.25)*r*(1.3+ph*0.6);c.moveTo(ax,ay);c.quadraticCurveTo(mx,my,bx,by);c.stroke();}c.restore();}};
  const bg=(img,a,dx,dy,z)=>{c.globalAlpha=a;const s=z||1.1;c.drawImage(img,-W*(s-1)/2+(dx||0),-H*(s-1)/2+(dy||0),W*s,H*s);c.globalAlpha=1;};
  const logoMk=()=>{const tw=Math.min(W*0.9,560),fs=tw/5.2,oc=document.createElement('canvas');oc.width=tw;oc.height=fs*1.3;const x=oc.getContext('2d');x.font=`${fs}px 'Russo One',sans-serif`;x.textAlign='center';x.textBaseline='middle';x.fillStyle='#fff';x.fillText('DESTROY',tw/2,fs*0.68);
    const dd=x.getImageData(0,0,oc.width,oc.height).data,Q=[];for(let y=0;y<oc.height;y+=4)for(let xx=0;xx<tw;xx+=4)if(dd[(y*oc.width+xx)*4+3]>128){Q.push({tx:W/2-tw/2+xx,ty:H/2-oc.height/2+y-20,a:R1()*6.28,v:0.5+R1()});}return {Q,fs,tw};};
  let logo=null,last=0,boss=null,duel=null,lastCut='',SH=[];
  function frame(){if(!$('i3'))return;const t=(performance.now()-T0)/1000;INTRO_T=t;const dt=Math.min(0.05,Math.max(0.001,t-last));last=t;if(t>END+0.3)return introV3End();requestAnimationFrame(frame);
    c.setTransform(DP,0,0,DP,0,0);c.fillStyle='#010006';c.fillRect(0,0,W,H);const cx=W/2,cy=H/2;shake*=Math.exp(-dt*9);flash*=Math.exp(-dt*7);
    c.save();if(shake>0.5)c.translate((R1()-.5)*shake,(R1()-.5)*shake);
    if(t<4){const k=E(t/2.5);bg(NEB1,k*0.9,-t*4,0,1.15);const px=W*0.7,py=H*0.32,a=t*6.3;c.save();c.globalCompositeOperation='lighter';for(const s of [0,Math.PI]){c.fillStyle='rgba(150,200,255,.12)';c.beginPath();c.moveTo(px,py);c.lineTo(px+Math.cos(a+s-0.05)*H,py+Math.sin(a+s-0.05)*H);c.lineTo(px+Math.cos(a+s+0.05)*H,py+Math.sin(a+s+0.05)*H);c.closePath();c.fill();}c.restore();glow(px,py,10+4*Math.abs(Math.sin(a)),'rgba(220,240,255,1)',k);
      cap('Anno zero dopo la Frattura.');}
    else if(t<13.2){bg(NEB2,E((t-4)/1.5)*0.55,-(t-4)*3,0,1.12);const pr=Math.min(W,H)*0.3,px=cx-W*0.08,py=H*0.66,burn=t>10,bx=W*0.78,by=H*0.22;let br=0;
      if(t>8.3){const k=E((t-8.3)/1.4);br=Math.min(W,H)*0.11*k;if(t<8.5){flash=0.45;shake=10;}blackHole(bx,by,br,t,k);}
      planet(px,py,pr,t,burn);
      if(t>9){if(SH.length<46&&R1()<0.7){const a=R1()*6.28;SH.push({x:bx+Math.cos(a)*br*1.5,y:by+Math.sin(a)*br*0.4,p:0,s:0.35+R1()*0.4,tx:px+(R1()-.5)*pr*1.2,ty:py+(R1()-.5)*pr*1.1,r:R1()*6,k:KINDS[R1()*3|0]});}
        SH=SH.filter(s=>{s.p+=dt*s.s;const k2=Math.min(1,s.p),mx=(s.x+s.tx)/2-60,my=(s.y+s.ty)/2,x=L(L(s.x,mx,k2),L(mx,s.tx,k2),k2),y=L(L(s.y,my,k2),L(my,s.ty,k2),k2);if(s.p>=1){if(Math.hypot(s.tx-px,s.ty-py)<pr)boomAt(s.tx,s.ty,'#ff7a2a');return false;}
          c.save();c.globalCompositeOperation='lighter';c.strokeStyle='rgba(255,80,120,.55)';c.lineWidth=2;c.beginPath();c.moveTo(x,y);c.lineTo(x+18,y-12);c.stroke();c.restore();foe(x,y,s.k,9,false,Math.atan2(s.ty-s.y,s.tx-s.x)-Math.PI/2);return true;});}
      cap(t<8.3?'Un mondo blu, sotto un cielo tranquillo.':'Poi il Vuoto si è aperto. E ha iniziato a divorarlo.');}
    else if(t<19){if(t<16.8){bg(NEB3,0.5,0,0,1.1);const k=E((t-13.2)/1),beat=1+0.05*Math.pow(Math.max(0,Math.sin((t-13)*Math.PI*2)),10);starCore(cx,cy-20,Math.min(W,H)*0.17*k,t,beat);cap(t<15?'Solo il Nucleo, una stella nata per proteggerlo, resiste ancora.':'«Custode... mi senti? Svegliati.»',t<15?'':'DOTT.SSA ILARIA VENN');}
      else{bg(NEB1,0.35,0,0,1.2);const k=E((t-16.8)/1.8),size=Math.min(W*1.2,520)*(0.7+k*0.5);shipAt(MY,S.skin,cx,cy+40,size,-1.57,t);glow(cx,cy+40+size*0.3,size*0.28*k,'rgba(95,241,255,.8)',k);cap('');}}
    else if(t<30){const cuts=[[19,20.6,'A'],[20.6,21.2,'DIFENDI'],[21.2,23.1,'B'],[23.1,23.7,'EVOLVI'],[23.7,25,'C'],[25,26.3,'D'],[26.3,27.6,'E'],[27.6,28.2,'DOMINA'],[28.2,30,'F']],cut=cuts.find(q=>t>=q[0]&&t<q[1]),k=(t-cut[0])/(cut[1]-cut[0]),ty=cut[2];
      if(lastCut!==ty){lastCut=ty;shake=4;if(ty==='A'||ty==='F')fightInit(ty==='F'?12:8);if(ty==='B'){boss={hit:0,cracks:[],y:-H*0.3,bb:[]};}if(ty==='C'||ty==='D'||ty==='E')fightInit(10);}cap('');
      if(ty==='A'||ty==='F'){bg(ty==='A'?NEB1:NEB3,0.7,0,-k*40,1.15);c.globalAlpha=0.5;c.drawImage(GAL,W*0.55,H*0.05,W*0.45,W*0.45);c.globalAlpha=1;const sx=cx+Math.sin(t*2)*W*0.15,sy=H*0.8;fightStep(dt,sx,sy,ty==='F'?0.07:0.11,'#5ff1ff');shipAt(MY,S.skin,sx,sy,Math.min(W*0.5,210),-1.57,t);
        if(ty==='F'&&k>0.7&&!frame.fb){frame.fb=1;for(const q of F.tg)if(q.hp>0){q.hp=0;boomAt(q.x*W,q.y*H,'#ffd54a',true);}flash=0.4;}}
      else if(ty==='B'){bg(NEB2,0.6,0,0,1.1);boss.y=L(-H*0.3,H*0.3,EO(Math.min(1,k*2.2)));const r=Math.min(W,H)*0.25,bx=cx,by=boss.y;boss.hit=Math.max(0,boss.hit-dt);glow(bx,by,r*1.7,'rgba(255,40,80,.35)');
        bossDraw(bx,by,r*1.3,t,boss.hit>0&&Math.floor(t*14)%4===0);c.save();c.globalCompositeOperation='lighter';c.strokeStyle='rgba(255,210,160,.8)';c.lineWidth=2;for(const cr of boss.cracks){c.beginPath();let x=bx,y=by;c.moveTo(x,y);for(let j2=0;j2<4;j2++){x+=Math.cos(cr+j2*0.3)*r*0.2;y+=Math.sin(cr+j2*0.3)*r*0.2;c.lineTo(x,y);}c.stroke();}c.restore();
        const sx=cx,sy=H*0.84;shipAt(MY,S.skin,sx,sy,Math.min(W*0.4,170),-1.57,t);if(k>0.35&&R1()<0.6)boss.bb.push({x:sx+(R1()-.5)*30,y:sy-30,vy:-1300});
        boss.bb=boss.bb.filter(b=>{b.y+=b.vy*dt;if(b.y<by+r*0.4){boss.hit=0.05;burst(b.x,by+r*0.4,'#ffd54a',6,200);glowQ.push({x:b.x,y:by+r*0.4,r:30,c:'rgba(255,220,120,.9)',l:0.15});NUMS.push({x:b.x+(R1()-.5)*40,y:by+r*0.3,t:'-'+(800+R1()*900|0),l:0.6});if(R1()<0.12)boss.cracks.push(R1()*6.28);return false;}
          c.save();c.globalCompositeOperation='lighter';c.strokeStyle='#5ff1ff';c.lineWidth=4;c.beginPath();c.moveTo(b.x,b.y);c.lineTo(b.x,b.y+30);c.stroke();c.restore();return true;});
        if(k>0.2){c.save();c.textAlign='center';c.font=`${Math.min(W/13,34)}px 'Russo One',sans-serif`;c.fillStyle='#ff3355';c.shadowColor='#ff3355';c.shadowBlur=18;c.fillText('IL FRANTUMATORE',cx,H*0.2);c.restore();}}
      else if(ty==='C'){bg(NEB2,0.6,0,0,1.1);fightStep(dt,cx,cy,9,'#ffb020');shipAt('phoenix','classic',cx,cy+20,Math.min(W*0.95,400),-1.57,t);const rr=k*Math.max(W,H)*0.75;c.save();c.globalCompositeOperation='lighter';c.strokeStyle=`rgba(255,160,40,${1-k})`;c.lineWidth=22*(1-k)+2;c.beginPath();c.arc(cx,cy,rr,0,7);c.stroke();c.restore();
        for(const q of F.tg)if(q.hp>0&&Math.hypot(q.x*W-cx,q.y*H-cy)<rr){q.hp=0;boomAt(q.x*W,q.y*H,'#ffb020');}}
      else if(ty==='D'){bg(NEB3,0.6,0,0,1.1);fightStep(dt,cx,cy,9,'#3dffd0');shipAt('leviathan','classic',cx,cy+20,Math.min(W*0.95,400),-1.57+Math.sin(t*3)*0.2,t);c.save();c.globalCompositeOperation='lighter';for(let i=0;i<3;i++){const kk=(k*1.5+i*0.25)%1;c.strokeStyle=`rgba(61,255,208,${1-kk})`;c.lineWidth=6;c.beginPath();c.ellipse(cx,cy,kk*W*0.8,kk*W*0.45,0,0,7);c.stroke();}c.restore();
        if(k>0.45)for(const q of F.tg)if(q.hp>0&&R1()<0.08){q.hp=0;boomAt(q.x*W,q.y*H,'#3dffd0');}}
      else if(ty==='E'){bg(NEB1,0.6,0,0,1.1);c.globalAlpha=0.7;c.drawImage(GAL,-W*0.1,H*0.02,W*0.6,W*0.6);c.globalAlpha=1;fightStep(dt,cx,cy,9,'#c69bff');shipAt('sovereign','classic',cx,cy+30,Math.min(W*0.95,400),-1.57+t*0.5,t);
        const live=F.tg.filter(q=>q.hp>0);c.save();c.globalCompositeOperation='lighter';live.slice(0,5).forEach((q,i)=>{c.strokeStyle=hsl(i*60+t*90,100,65);c.lineWidth=2.5;c.beginPath();c.moveTo(cx,cy-20);c.lineTo(q.x*W,q.y*H);c.stroke();});c.restore();if(R1()<0.15&&live.length){const q=live[0];q.hp=0;boomAt(q.x*W,q.y*H,'#c69bff');}}
      else word(ty,k,ty==='DOMINA'?'#ffd54a':'#fff');}
    else if(t<36.2){if(!frame.ar){frame.ar=document.createElement('canvas');frame.ar.width=720;frame.ar.height=1100;arenaPaint(frame.ar.getContext('2d'),720,1100,4,true);}const k=E((t-30)/0.8),iw=Math.max(W,H*0.66)*(1.2-0.1*k),ih=iw*1100/720;c.globalAlpha=k;c.drawImage(frame.ar,cx-iw/2,cy-ih*0.58,iw,ih);c.globalAlpha=0.55*k;c.drawImage(GAL,cx-W*0.35,H*0.02,W*0.7,W*0.7);c.globalAlpha=1;
      if(!duel)duel={hit:0,dead:0};const mv=Math.min(1,(t-30)/1),kcl=t>34.3?EO(Math.min(1,(t-34.3)/0.7)):0,lx=L(L(-W*0.3,W*0.22,EO(mv)),cx,kcl),rx=L(W*1.3,W*0.78,EO(mv)),yy=cy+60;
      shipAt(MY,S.skin,lx,yy,Math.min(W*0.5,200),0,t);if(!duel.dead)shipAt('cruiser','magma',rx,yy,Math.min(W*0.5,200),Math.PI,t);
      if(t>31){const kk=EO((t-31)/0.3),fade=t>32.6?Math.max(0,1-(t-32.6)*2):1;c.save();c.textAlign='center';c.textBaseline='middle';c.font=`${Math.min(W/3.5,120)*(1+(1-kk)*1.5)}px 'Russo One',sans-serif`;c.globalAlpha=kk*fade;c.fillStyle='#ffd54a';c.shadowColor='#ff3d6e';c.shadowBlur=30;c.fillText('VS',cx,cy-H*0.12);c.restore();}
      // colpi rapidi: raffica di 4 dardi, l'ultimo abbatte l'avversario
      if(t>32.9&&!duel.dead){for(let n=0;n<4;n++){const t0=32.9+n*0.12,p=(t-t0)/0.2;if(p<0||p>1)continue;const bx=L(lx+50,rx-30,p),by=yy-6+(n%2?6:-6);c.save();c.globalCompositeOperation='lighter';c.strokeStyle='rgba(95,241,255,.9)';c.lineWidth=4;c.beginPath();c.moveTo(Math.max(lx+50,bx-90),by);c.lineTo(bx,by);c.stroke();c.restore();glow(bx,by,16,'rgba(95,241,255,1)');c.fillStyle='#fff';c.beginPath();c.arc(bx,by,4,0,7);c.fill();}
        for(let n=0;n<3;n++){const t0=32.9+n*0.12;if(t>=t0+0.2&&!(duel['h'+n])){duel['h'+n]=1;boomAt(rx-20,yy-6,'#5ff1ff',false);NUMS.push({x:rx-30+n*12,y:yy-40-n*14,t:String(380+n*170),l:0.9});}}
        if(t>=32.9+3*0.12+0.2){duel.dead=1;boomAt(rx,yy,'#ffb44a',true);boomAt(rx+20,yy-20,'#ffd54a',true);flash=0.5;shake=10;NUMS.push({x:rx-20,y:yy-50,t:'K.O.',l:1.4,big:1});}}
      // il Clan: gli alleati della tua fazione arrivano al tuo fianco
      if(t>34.3){const kc=EO(Math.min(1,(t-34.3)/0.7)),sz=Math.min(W*0.32,130);
        if(!frame.cr){frame.cr=[];for(const id of ['nucleo','fucina','vuoto']){try{let sv=facCrest(id,120);if(sv&&!/xmlns=/.test(sv))sv=sv.replace('<svg','<svg xmlns="http://www.w3.org/2000/svg"');const im=new Image();im.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(sv);frame.cr.push([id,im]);}catch(e){}}}
        const al=[['phoenix','solare',-1],['sovereign','regale',1]];for(const [m,sk,sd] of al){const ax=L(cx+sd*W*0.9,cx+sd*sz*0.95,kc),ay=yy+sz*0.45;try{shipAt(m,S.skin,ax,ay,sz,0,t);}catch(e){}}
        const my=S.fac&&FACS[S.fac]?S.fac:null,n=frame.cr.length,cs=Math.min(W*0.2,86);frame.cr.forEach(([id,im],k)=>{const on=!my||id===my,x=cx+(k-(n-1)/2)*cs*1.25,y=H*0.24;c.globalAlpha=kc*(on?1:0.35);if(im.complete&&im.naturalWidth)c.drawImage(im,x-cs/2,y-cs/2,cs,cs);c.globalAlpha=1;});
        c.save();c.textAlign='center';c.textBaseline='middle';c.font=`${Math.min(W/6,64)}px 'Russo One',sans-serif`;c.globalAlpha=kc;c.fillStyle='#ffd54a';c.shadowColor='#ffb44a';c.shadowBlur=22;c.fillText('CLAN',cx,H*0.24+cs*0.85);c.restore();}
      cap(t<33.7?'':t<34.3?"Nell'Arena non esistono seconde possibilità.":'Scegli la tua fazione. Unisciti a un Clan. Non combatterai mai da solo.');}
    else{bg(NEB1,0.45,0,0,1.1);if(!logo)logo=logoMk();const sx=cx,sy=cy-20;
      if(t<39){const k=(t-36.2)/2.8,r=Math.min(W,H)*0.16*(1-E(k)*0.95);starCore(sx,sy,Math.max(2,r),t,1+0.05*Math.sin(t*30*k));c.save();c.globalCompositeOperation='lighter';for(let i=0;i<40;i++){const a=i*0.157+t,rr=(1-((t*0.8+i*0.03)%1))*Math.min(W,H)*0.5;c.fillStyle='rgba(255,200,140,.7)';c.fillRect(sx+Math.cos(a)*rr,sy+Math.sin(a)*rr,2,2);}c.restore();cap(t<38.4?'Ogni stella, prima o poi, esplode.':'');}
      else{if(!frame.sn){frame.sn=1;flash=0.8;shake=18;for(let i=0;i<3;i++)ring(sx,sy,['#ffffff','#ff9a3a','#ff5ab4'][i],Math.max(W,H)*(1+i*0.3),10-i*2);burst(sx,sy,'#ffb070',120,700);}
        const k=EO((t-39)/1.3),fs=logo.fs;for(const q of logo.Q){const ex=sx+Math.cos(q.a)*q.v*Math.max(W,H)*0.6*(1-k),ey=sy+Math.sin(q.a)*q.v*Math.max(W,H)*0.6*(1-k);c.fillStyle=k>0.97?'#ffffff':hsl(20+k*180,100,65);c.fillRect(L(ex,q.tx,k),L(ey,q.ty,k),3,3);}
        if(t>40.3){c.save();c.textAlign='center';c.textBaseline='middle';c.font=`${fs}px 'Russo One',sans-serif`;const gr=c.createLinearGradient(0,cy-fs/2,0,cy+fs/2);gr.addColorStop(0,'#ffffff');gr.addColorStop(0.45,'#ffd9a0');gr.addColorStop(0.55,'#ff7a3a');gr.addColorStop(1,'#ff3d9a');c.globalAlpha=E((t-40.3)/0.3);c.shadowColor='#ff9a3a';c.shadowBlur=25+10*Math.sin(t*6);c.fillStyle=gr;c.fillText('DESTROY',cx,cy-20+fs*0.06);c.restore();}
        if(t>40.9){const kk=EO((t-40.9)/0.25);c.save();c.textAlign='center';c.font=`${fs*0.34*(1+(1-kk)*1.2)}px 'Russo One',sans-serif`;c.globalAlpha=kk;c.fillStyle='#ffd54a';c.translate(cx,cy+fs*0.62);c.rotate(-0.04);c.fillText('BATTILI TUTTI!',0,0);c.restore();}
        if(t>41.8){c.globalAlpha=0.5+0.5*Math.sin(t*5);c.textAlign='center';c.font="13px 'Russo One',sans-serif";c.fillStyle='#fff';c.fillText('TOCCA PER GIOCARE',cx,H*0.84);c.globalAlpha=1;}}}
    c.save();c.globalCompositeOperation='lighter';for(let i=glowQ.length-1;i>=0;i--){const q=glowQ[i];q.l-=dt;if(q.l<=0){glowQ.splice(i,1);continue;}glow(q.x,q.y,q.r*(1.3-q.l),q.c,Math.min(1,q.l*2.5));}
    for(let i=RINGS.length-1;i>=0;i--){const q=RINGS[i];q.r+=(q.max-q.r)*dt*6;q.l-=dt*1.6;if(q.l<=0){RINGS.splice(i,1);continue;}c.strokeStyle=q.c;c.globalAlpha=q.l;c.lineWidth=q.w*q.l;c.beginPath();c.arc(q.x,q.y,q.r,0,7);c.stroke();}c.globalAlpha=1;
    for(let i=P.length-1;i>=0;i--){const p=P[i];p.l-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vx*=0.95;p.vy*=0.95;if(p.l<=0){P.splice(i,1);continue;}c.globalAlpha=Math.min(1,p.l*2);c.fillStyle=p.c;c.fillRect(p.x,p.y,p.z,p.z);}c.globalAlpha=1;c.restore();
    for(let i=NUMS.length-1;i>=0;i--){const n=NUMS[i];n.l-=dt;n.y-=dt*50;if(n.l<=0){NUMS.splice(i,1);continue;}c.save();c.globalAlpha=Math.min(1,n.l*3);c.textAlign='center';c.font=n.big?"40px 'Russo One',sans-serif":"bold 13px 'Russo One',sans-serif";c.lineWidth=n.big?6:3;c.strokeStyle='#000';c.strokeText(n.t,n.x,n.y);c.fillStyle=n.big?'#ffd54a':'#fff';c.fillText(n.t,n.x,n.y);c.restore();}
    c.restore();if(flash>0.02){c.fillStyle=`rgba(255,255,255,${flash})`;c.fillRect(0,0,W,H);}
    {let dip=0;for(const q of [4,13.2,19,30,36.2])dip=Math.max(dip,1-Math.abs(t-q)/0.45);for(const q of [20.6,21.2,23.1,23.7,25,26.3,27.6,28.2])dip=Math.max(dip,0.55*(1-Math.abs(t-q)/0.16));if(t<0.8)dip=Math.max(dip,1-t/0.8);if(dip>0){c.fillStyle=`rgba(1,0,6,${Math.min(1,dip)})`;c.fillRect(0,0,W,H);}}
    const vg=c.createRadialGradient(cx,cy,Math.min(W,H)*0.4,cx,cy,Math.max(W,H)*0.75);vg.addColorStop(0,'rgba(0,0,0,0)');vg.addColorStop(1,'rgba(0,0,0,.55)');c.fillStyle=vg;c.fillRect(0,0,W,H);}
  frame();const sk=$('i3s');sk.onclick=e=>{e.stopPropagation();introV3End();};if(!seen){sk.style.opacity=0;setTimeout(()=>{sk.style.opacity=1;},4000);}
  const hint=document.createElement('div');hint.id='i3snd';hint.textContent="🔊 Tocca per l'audio";d.appendChild(hint);try{if(AU.c&&AU.c.state==='running')hint.remove();}catch(e){}
  const tap=e=>{if(e.target.id==='i3s')return;unlockA();const h=$('i3snd');if(h)h.remove();if((performance.now()-T0)/1000>41.8)introV3End();};d.addEventListener('click',tap);d.addEventListener('touchend',tap,{passive:true});const early=()=>{if(!$('i3')){document.removeEventListener('pointerdown',early,true);document.removeEventListener('touchstart',early,true);return;}unlockA();const h=$('i3snd');if(h&&AU.c&&AU.c.state==='running')h.remove();};document.addEventListener('pointerdown',early,true);document.addEventListener('touchstart',early,{capture:true,passive:true});}
function introV3End(){const d=$('i3');if(!d)return;INTRO_T=null;const el=$('i3cap');if(el)clearInterval(el._iv);d.classList.add('out');setTimeout(()=>d.remove(),600);
  S.cineSeen=1;try{save();}catch(e){}try{AU.mode='menu';if(AU.c)AU.next=AU.c.currentTime+0.1;AU.step=0;}catch(e){}}
// l'intro ufficiale sostituisce quella precedente (anche dal pulsante "rivedi intro")
aaaIntro=function(){introV3();};
// all'avvio la vecchia intro era già in coda: la blocco e parte questa
(function(){if($('i3'))return;const old=$('aaa');
  // se net.js è arrivato tardi (file separato) la vecchia intro è già partita: la chiudo subito e parte questa
  if(old){const seen=S.cineSeen;old.style.display='none';try{const sk=$('aaaSkip');if(sk&&sk.onclick)sk.onclick({stopPropagation(){}});}catch(e){}try{old.remove();}catch(e){}S.cineSeen=seen;try{AU.mode='pause';}catch(e){}setTimeout(introV3,60);return;}
  const blk=document.createElement('div');blk.id='aaa';blk.style.display='none';document.body.appendChild(blk);setTimeout(()=>{blk.remove();introV3();},60);})();

let INTRO_T=null;
// la musica del gioco segue le scene: cresce con la progressione, si calma sul Nucleo, esplode nella battaglia e nel finale
function introMus(t){
  if(t<4)return {m:'game',tier:0,bpm:112};
  if(t<8.3)return {m:'game',tier:1,bpm:118};
  if(t<13.2)return {m:'game',tier:4,bpm:140};
  if(t<16.8)return {m:'game',tier:2,bpm:124};
  if(t<19)return {m:'game',tier:5,bpm:150};
  if(t<30)return {m:'game',tier:t>21&&t<23.5?8:7,bpm:160,boss:t>21&&t<23.5};
  if(t<36.2)return {m:'game',tier:8,bpm:164,boss:true};
  if(t<39)return {m:'game',tier:3,bpm:124,danger:true};
  return {m:'game',tier:8,bpm:164};}
(function(){const _mu=musUpdate;musUpdate=function(){if(INTRO_T==null||!$('i3'))return _mu.apply(this,arguments);const P=introMus(INTRO_T);AU.mode=P.m;AU.sec=1;AU.tier=P.tier||0;AU.lvl=(P.tier||0)/9;AU.boss=!!P.boss;AU.danger=!!P.danger;AU.bpm=P.bpm||130;AU.int=Math.min(3,Math.floor(AU.tier/2));};})();

// ======================= v2.1 · DUELLO MORTALE: il nuovo PvP (online 1 vs 1 e allenamento contro l'IA) =======================
// Niente farming: si combatte dal primo secondo. Arena circolare nel colosseo che si restringe (il Vuoto divora i bordi),
// colonne dietro cui ripararsi, colpi lenti e visibili da schivare, SCATTO con invulnerabilità, SUPER che si carica
// infliggendo danni, celle di potenza al centro da contendersi. Al meglio dei 3 round.
const DMC={R0:413,R1:105,shrinkA:12,shrinkB:42,hp:100,dmg:8,rate:0.42,spd:290,life:1.6,dashCd:2.4,dashT:0.2,dashV:900,supDmg:9,supN:11,cellT:9,zone:14};
function dmPillars(cx,cy){const P=[];for(let i=0;i<4;i++){const a=Math.PI/4+i*Math.PI/2;P.push({x:cx+Math.cos(a)*180,y:cy+Math.sin(a)*180,r:24});}P.push({x:cx-310,y:cy,r:20},{x:cx+310,y:cy,r:20});return P;}
function startDuel(){hideModal();try{startRun({sec:1,seed:(Date.now()%100000)+1,dm:true});}catch(e){console.error(e);}MPX=true;
  R.st=calc();R.st.maxHp=DMC.hp;R.st.regen=0;R.st.shieldMax=0;R.shield=0;R.hp=DMC.hp;R.spawnT=1e9;R.spawnQ=[];R.enemies=[];
  const cx=R.tx,cy=R.ty;R.pvMid=cx;R.pvZ=cy;R.arenaI=Math.min(5,LEAGUES.indexOf(league((S.cups&&S.cups.pvp)||0))+1);R.arT=0;
  R.dm={round:0,score:[0,0],t:0,ph:'pre',pt:0,rad:DMC.R0,cx,cy,shots:[],cells:[],cellT:DMC.cellT,pil:dmPillars(cx,cy),
    me:{dashCd:0,dashT:0,sup:0,buff:0,inv:0,hit:0},bot:{x:cx,y:cy-200,hp:DMC.hp,aim:0,cd:0.6,dashCd:1,dashT:0,dvx:0,dvy:0,sup:0,buff:0,inv:0,hit:0,str:1,strT:2,react:0}};
  pvpUi(true);dmUi(true);document.body.classList.add('dmOn');dmRound();}
function dmRound(){const D=R.dm;D.round++;D.t=0;D.ph='pre';D.pt=2.2;D.rad=DMC.R0;D.shots=[];D.cells=[];D.cellT=DMC.cellT;
  const sd=D.side||1;R.tx=D.cx;R.ty=D.cy+200*sd;R.vx=R.vz=0;R.hp=DMC.hp;R.down1=false;Object.assign(D.me,{dashCd:0,dashT:0,buff:0,inv:0});Object.assign(D.bot,{x:D.cx,y:D.cy-200*(D.side||1),hp:DMC.hp,dashCd:1,dashT:0,buff:0,inv:0,cd:0.8});
  D.cellN=0;R.banner={t:'ROUND '+D.round,c:'#ffd54a',l:2,s:D.score[0]+' – '+D.score[1],sc:'#fff'};try{sfx('wave');}catch(e){}}
(function(){const _nw=nextWave;nextWave=function(){if(R&&R.dm)return;return _nw.apply(this,arguments);};
  const _er=endRun;endRun=function(f){if(R&&R.dm){if(f){dmQuit();}return;}return _er.apply(this,arguments);};
  const _dg=drawGround;drawGround=function(cw,ch,sec){if(R&&R.dm){try{return arenaGround(cw,ch);}catch(e){}}return _dg.apply(this,arguments);};})();
function dmUi(on){let u=$('dmUi');if(!on){if(u)u.remove();document.body.classList.remove('dmOn');return;}if(u)return;u=document.createElement('div');u.id='dmUi';
  u.innerHTML='<button id="dmDash" onpointerdown="dmDash(0);event.stopPropagation()">💨<small>SCATTO</small></button><button id="dmSup" onpointerdown="dmSuper(0);event.stopPropagation()"><i id="dmSupF"></i><b>☄</b><small>SUPER</small></button>';$('battle').appendChild(u);}
function dmP(i){const D=R.dm;return i?D.bot:{x:R.tx,y:R.ty,...D.me};}
function dmDash(i){const D=R&&R.dm;if(!D||D.ph!=='fight')return;const s=i?D.bot:D.me;if(s.dashCd>0)return;s.dashCd=DMC.dashCd;s.dashT=DMC.dashT;s.inv=DMC.dashT+0.05;
  let dx,dy;if(i){dx=s.dvx;dy=s.dvy;}else{const v=Math.hypot(R.vx||0,R.vz||0);if(v>20){dx=R.vx/v;dy=R.vz/v;}else{const a=R.aim+Math.PI/2;dx=Math.cos(a);dy=Math.sin(a);}}s.dx=dx;s.dy=dy;
  const p=i?[s.x,s.y]:[R.tx,R.ty];burst(p[0],p[1],i?'#ffb44a':'#5ff1ff',12,20);try{sfx('shoot');}catch(e){}}
function dmSuper(i){const D=R&&R.dm;if(!D||D.ph!=='fight')return;const s=i?D.bot:D.me;if(s.sup<100)return;s.sup=0;const a0=i?Math.atan2(R.ty-s.y,R.tx-s.x):Math.atan2(D.bot.y-R.ty,D.bot.x-R.tx),x=i?s.x:R.tx,y=i?s.y:R.ty;
  for(let k=0;k<DMC.supN;k++){const a=a0+(k-(DMC.supN-1)/2)*0.09;D.shots.push({x:x+Math.cos(a)*18,y:y+Math.sin(a)*18,vx:Math.cos(a)*380,vy:Math.sin(a)*380,l:1.4,o:i,d:DMC.supDmg*(s.buff>0?1.35:1),big:1});}
  if(!i&&D.net)dmNetShot(D.shots.slice(-DMC.supN));
  R.banner={t:i?'SUPER NEMICA!':'SUPER!',c:i?'#ffb44a':'#5ff1ff',l:1};R.shake=8;ring(x,y,70,i?'#ffb44a':'#5ff1ff');try{sfx('big');buzz(40);}catch(e){}}
function dmBlocked(x,y){for(const p of R.dm.pil)if(dist(x,y,p.x,p.y)<p.r)return p;return null;}
function dmKeep(o,isMe){const D=R.dm;for(const p of D.pil){const d=dist(o.x,o.y,p.x,p.y),m=p.r+14;if(d<m){const a=Math.atan2(o.y-p.y,o.x-p.x);o.x=p.x+Math.cos(a)*m;o.y=p.y+Math.sin(a)*m;}}
  const d=dist(o.x,o.y,D.cx,D.cy),lim=DMC.R0+40;if(d>lim){const a=Math.atan2(o.y-D.cy,o.x-D.cx);o.x=D.cx+Math.cos(a)*lim;o.y=D.cy+Math.sin(a)*lim;}}
function dmTick(dt){const D=R.dm,me=D.me,bot=D.bot;if(!D||R.over)return;D.t+=dt;
  if(D.ph==='pre'){D.pt-=dt;if(D.net&&D.round===1)D.pt=Math.max(D.pt,(NET.startAt-srvNow())/1000);if(D.pt<=0){D.ph='fight';R.banner={t:'COMBATTI!',c:'#ff3d5e',l:0.9};try{sfx('boss');}catch(e){}}R.tx=D.cx;R.ty=D.cy+200*(D.side||1);if(D.net)dmNetTick(dt);return;}
  if(D.ph==='ko'){D.pt-=dt;if(D.net)dmNetTick(dt);if(D.pt<=0){if(Math.max(...D.score)>=2)return D.net?dmNetEnd(false):dmEnd();dmRound();}return;}
  // zona che si restringe
  const ft=D.t;D.rad=ft<DMC.shrinkA?DMC.R0:ft>DMC.shrinkB?DMC.R1:DMC.R0-(DMC.R0-DMC.R1)*(ft-DMC.shrinkA)/(DMC.shrinkB-DMC.shrinkA);
  for(const s of [me,bot]){s.dashCd=Math.max(0,s.dashCd-dt);s.inv=Math.max(0,s.inv-dt);s.buff=Math.max(0,s.buff-dt);s.hit=Math.max(0,s.hit-dt);}
  // io: movimento (joystick del gioco) + scatto + limiti
  if(me.dashT>0){me.dashT-=dt;R.tx+=me.dx*DMC.dashV*dt;R.ty+=me.dy*DMC.dashV*dt;}
  {const o={x:R.tx,y:R.ty};dmKeep(o,1);R.tx=o.x;R.ty=o.y;}
  // IA
  if(D.net)dmNetTick(dt);else dmBot(dt);if(R.over)return;
  // fuoco automatico verso l'avversario
  // velocità stimate per il tiro anticipato (l'auto-mira prevede dove sarà il bersaglio)
  for(const [o,x,y] of [[me,R.tx,R.ty],[bot,bot.x,bot.y]]){if(o._px!=null&&dt>0){const k=Math.min(1,dt*8);o.vx=(o.vx||0)+(((x-o._px)/dt)-(o.vx||0))*k;o.vy=(o.vy||0)+(((y-o._py)/dt)-(o.vy||0))*k;}o._px=x;o._py=y;}
  const fire=(i)=>{const s=i?bot:me,x=i?bot.x:R.tx,y=i?bot.y:R.ty,tg=i?me:bot,ld=i?0.55:0.9,d0=dist(x,y,i?R.tx:bot.x,i?R.ty:bot.y)/DMC.spd,ox=(i?R.tx:bot.x)+(tg.vx||0)*d0*ld,oy=(i?R.ty:bot.y)+(tg.vy||0)*d0*ld;s.cd=(s.cd||0)-dt;if(s.cd>0||s.dashT>0)return;const d=d0*DMC.spd;if(d>360)return;
    s.cd=DMC.rate;let a=Math.atan2(oy-y,ox-x);if(i)a+=(Math.random()-.5)*0.24;const sh={x:x+Math.cos(a)*16,y:y+Math.sin(a)*16,vx:Math.cos(a)*DMC.spd,vy:Math.sin(a)*DMC.spd,l:DMC.life,o:i,d:DMC.dmg*(s.buff>0?1.35:1)};D.shots.push(sh);if(!i&&D.net)dmNetShot([sh]);if(i)bot.aim=a;else R.aim=a;};
  fire(0);if(!D.net)fire(1);
  // colpi
  D.shots=D.shots.filter(s=>{s.l-=dt;s.x+=s.vx*dt;s.y+=s.vy*dt;const pl=dmBlocked(s.x,s.y);if(pl){burst(s.x,s.y,'#cfc6ef',4,30);return false;}
    const tg=s.o?{x:R.tx,y:R.ty,st:me}:{x:bot.x,y:bot.y,st:bot};if(dist(s.x,s.y,tg.x,tg.y)<(s.big?20:16)){if(tg.st.inv>0)return true;if(D.net&&!s.o){D.me.sup=Math.min(100,D.me.sup+s.d*1.4);bot.hit=0.15;}else dmHurt(s.o?0:1,s.d,s.o);burst(s.x,s.y,s.o?'#ffb44a':'#5ff1ff',8,30);return false;}return s.l>0;});
  // zona del Vuoto
  for(const i of (D.net?[0]:[0,1])){const x=i?bot.x:R.tx,y=i?bot.y:R.ty;if(dist(x,y,D.cx,D.cy)>D.rad)dmHurt(i,DMC.zone*dt,-1);}
  // celle di potenza al centro
  D.cellT-=dt;if(D.cellT<=0&&D.cells.length<1){D.cellT=DMC.cellT;D.cellN=(D.cellN||0)+1;const k=['dmg','heal','sup'][D.net?(D.round+D.cellN)%3:Math.random()*3|0];D.cells.push({x:D.cx,y:D.cy,k,t:0,id:D.round*100+D.cellN});R.banner={t:'⚡ CELLA DI POTENZA AL CENTRO',c:'#ffd54a',l:1.2};}
  D.cells=D.cells.filter(c=>{c.t+=dt;if(D.net&&NET.op.k===c.id)return false;for(const i of (D.net?[0]:[0,1])){const x=i?bot.x:R.tx,y=i?bot.y:R.ty,s=i?bot:me;if(dist(x,y,c.x,c.y)<24){if(c.k==='dmg')s.buff=6;else if(c.k==='heal'){if(i)bot.hp=Math.min(DMC.hp,bot.hp+30);else R.hp=Math.min(DMC.hp,R.hp+30);}else s.sup=Math.min(100,s.sup+50);
    if(!i)D.pk=c.id;txt(x,y,c.k==='dmg'?'DANNO +35%':c.k==='heal'?'+30 SCAFO':'SUPER +50%','#ffd54a',13,70);ring(x,y,60,'#ffd54a');try{sfx('badge');}catch(e){}return false;}}return true;});
  dmUiUpd();}
function dmHurt(i,amt,from){const D=R.dm;if(D.ph!=='fight')return;if(i===0){R.hp-=amt;D.me.hit=0.15;R.hurt=0.15;if(from>=0){R.shake=Math.max(R.shake,4);try{sfx('hurt');}catch(e){}D.bot.sup=Math.min(100,D.bot.sup+amt*1.4);}}
  else{D.bot.hp-=amt;D.bot.hit=0.15;if(from>=0)D.me.sup=Math.min(100,D.me.sup+amt*1.4);}
  if(R.hp<=0||(!D.net&&D.bot.hp<=0)){const w=R.hp<=0?1:0;if(D.net&&w){D.deaths++;dmNetSend(true);}D.score[w]++;D.ph='ko';D.pt=2.6;const x=w?R.tx:D.bot.x,y=w?R.ty:D.bot.y;burst(x,y,w?'#5ff1ff':'#ffb44a',60,50);R.shake=18;R.flash=0.6;R.slow=1;
    R.banner={t:'K.O.!',c:w?'#ffb44a':'#5ff1ff',l:2.2,s:(w?(D.net?(NET.opName||'L\'avversario'):'L\'IA')+' vince il round':'Hai vinto il round')+' · '+D.score[0]+' – '+D.score[1],sc:'#fff'};try{sfx('big');buzz([120,60,200]);}catch(e){}}}
function dmBot(dt){const D=R.dm,b=D.bot,me={x:R.tx,y:R.ty};const d=dist(b.x,b.y,me.x,me.y),a=Math.atan2(me.y-b.y,me.x-b.x);
  b.strT-=dt;if(b.strT<=0){b.str=-b.str;b.strT=1.2+Math.random()*1.8;}
  let vx=Math.cos(a+Math.PI/2)*b.str,vy=Math.sin(a+Math.PI/2)*b.str;const want=170;vx+=Math.cos(a)*(d-want)/80;vy+=Math.sin(a)*(d-want)/80;
  const dc=dist(b.x,b.y,D.cx,D.cy);if(dc>D.rad-50){const ac=Math.atan2(D.cy-b.y,D.cx-b.x);vx+=Math.cos(ac)*2.5;vy+=Math.sin(ac)*2.5;}
  if(D.cells.length){const c=D.cells[0],dcb=dist(b.x,b.y,c.x,c.y),dcm=dist(me.x,me.y,c.x,c.y);if(dcb<dcm*1.2){const ac=Math.atan2(c.y-b.y,c.x-b.x);vx+=Math.cos(ac)*2;vy+=Math.sin(ac)*2;}}
  // schivata: colpo in arrivo
  b.react-=dt;for(const s of D.shots){if(s.o!==0)continue;const rx=b.x-s.x,ry=b.y-s.y,sp=Math.hypot(s.vx,s.vy),along=(rx*s.vx+ry*s.vy)/sp;if(along<0||along>120)continue;const perp=Math.abs(rx*s.vy-ry*s.vx)/sp;
    if(s.see==null)s.see=Math.random()<0.5;if(perp<22&&s.see){const px=-s.vy/sp,py=s.vx/sp,sg=(rx*px+ry*py)>=0?1:-1;if(b.dashCd<=0&&b.react<=0&&Math.random()<0.3){b.dvx=px*sg;b.dvy=py*sg;dmDash(1);b.react=0.6;}else{vx+=px*sg*2.2;vy+=py*sg*2.2;}break;}}
  const m=Math.hypot(vx,vy)||1,sp=TSPD*0.95*Math.min(1,m);if(b.dashT>0){b.dashT-=dt;b.x+=b.dx*DMC.dashV*dt;b.y+=b.dy*DMC.dashV*dt;}else{b.x+=vx/m*sp*dt;b.y+=vy/m*sp*dt;}
  dmKeep(b);if(b.sup>=100&&d<300&&Math.random()<0.02)dmSuper(1);}
function dmUiUpd(){const D=R.dm,a=$('dmDash'),s=$('dmSup'),f=$('dmSupF');if(!a)return;a.classList.toggle('cd',D.me.dashCd>0);a.style.setProperty('--p',(1-D.me.dashCd/DMC.dashCd)*100+'%');
  s.classList.toggle('rdy',D.me.sup>=100);f.style.height=D.me.sup+'%';}
(function(){const _u=update;update=function(dt){_u.apply(this,arguments);try{if(R&&R.dm)dmTick(dt);}catch(e){console.error(e);}};
  const _dr=draw;draw=function(){_dr.apply(this,arguments);try{if(R&&R.dm)dmDraw();}catch(e){console.error(e);}};})();
function dmDraw(){const D=R.dm,t=R.t,b=D.bot;
  // zona: anello rosso pulsante e bordo del Vuoto
  g.save();g.globalCompositeOperation='lighter';groundCircle(D.cx,D.cy,D.rad,1,'#ff3d5e'+(Math.sin(t*6)>0?'ff':'aa'),'rgba(255,40,80,0)',3,72);g.setLineDash([8,8]);g.lineDashOffset=t*30;groundCircle(D.cx,D.cy,D.rad+12,1,'#ff3d5e66',null,2,72);g.setLineDash([]);g.restore();
  for(const p of D.pil){prism(p.x,p.y,0,46,ngon(6),p.r,0.3,'#3a2a5a',1,'#b48bff',0.85);orb(p.x,48,p.y,3,'#b48bff',true);}
  for(const c of D.cells){const col=c.k==='dmg'?'#ff4d6d':c.k==='heal'?'#7dff6a':'#45e9ff';const hh=26+Math.sin(c.t*4)*5;g.save();g.globalCompositeOperation='lighter';groundCircle(c.x,c.y,26+Math.sin(c.t*6)*4,1,col,'rgba(255,255,255,.05)',2,32);g.restore();orb(c.x,hh,c.y,8,col,true);}
  {const p=proj(b.x,0,b.y);if(b.inv>0)g.globalAlpha=0.5;drawTowerBig(t*1.5,'#ffb44a',false,0,t,{pos:[b.x,b.y],skin:'magma',shots:1,aim:b.aim,mods:[],hpLv:0,model:'cruiser'});g.globalAlpha=1;drawHpOver(b.x,b.y,Math.max(0,b.hp/DMC.hp),D.net?String(NET.opName||'').slice(0,8):'IA','#ffb44a',b.hit);if(b.buff>0){const q=proj(b.x,70,b.y);g.save();g.font="bold 11px 'Russo One',sans-serif";g.textAlign='center';g.fillStyle='#ff4d6d';g.fillText('⚔ +35%',q[0],q[1]);g.restore();}}
  for(const s of D.shots){const p=proj(s.x,40,s.y),c=s.o?'#ffb44a':'#5ff1ff',r=(s.big?11:8)*p[2];g.save();g.globalCompositeOperation='lighter';const gr=g.createRadialGradient(p[0],p[1],0,p[0],p[1],r);gr.addColorStop(0,'#fff');gr.addColorStop(0.35,c);gr.addColorStop(1,c+'00');g.fillStyle=gr;g.beginPath();g.arc(p[0],p[1],r,0,7);g.fill();g.restore();}
  if(D.me.inv>0){const q=proj(R.tx,24,R.ty);g.save();g.globalCompositeOperation='lighter';g.strokeStyle='#5ff1ff';g.lineWidth=2;g.beginPath();g.ellipse(q[0],q[1],30*q[2],22*q[2],0,0,7);g.stroke();g.restore();}
  // tabellone
  g.save();g.translate(VW/2,30);g.fillStyle='rgba(8,4,20,.88)';rr(-120,-22,240,48,12);g.fill();g.strokeStyle='rgba(255,61,94,.7)';g.lineWidth=1.5;g.stroke();g.textAlign='center';g.textBaseline='middle';
  g.font="bold 9px 'Russo One',sans-serif";g.fillStyle='#ff3d5e';g.fillText('DUELLO MORTALE · ROUND '+D.round,0,-12);g.font="22px 'Russo One',sans-serif";g.fillStyle='#5ff1ff';g.fillText(D.score[0],-40,8);g.fillStyle='#fff';g.fillText('–',0,8);g.fillStyle='#ffb44a';g.fillText(D.score[1],40,8);
  g.font="bold 8px 'Russo One',sans-serif";g.fillStyle='#5ff1ff';g.fillText('TU',-90,-2);g.fillStyle='#ffb44a';g.fillText(D.net?String(NET.opName||'').slice(0,8).toUpperCase():'IA',90,-2);g.restore();if(D.net){const lag=srvNow()-NET.opRecv;g.save();g.font="bold 9px sans-serif";g.textAlign='right';g.fillStyle=lag<600?'#7dff6a':lag<2500?'#ffd54a':'#ff3d5e';g.fillText(lag<600?'📶 online':lag<2500?'📶 lento':'📶 connessione…',VW-10,70);g.restore();}
  if(dist(R.tx,R.ty,D.cx,D.cy)>D.rad){g.save();const gr=g.createRadialGradient(VW/2,VH/2,VH*0.3,VW/2,VH/2,VH*0.7);gr.addColorStop(0,'rgba(255,0,60,0)');gr.addColorStop(1,'rgba(255,0,60,.45)');g.fillStyle=gr;g.fillRect(0,0,VW,VH);g.font="bold 13px 'Russo One',sans-serif";g.textAlign='center';g.fillStyle='#ff3d5e';g.fillText('⚠ SEI NEL VUOTO · TORNA DENTRO',VW/2,VH*0.2);g.restore();}
  if(D.t>DMC.shrinkA-3&&D.t<DMC.shrinkA){g.save();g.font="bold 13px 'Russo One',sans-serif";g.textAlign='center';g.fillStyle='#ff3d5e';g.fillText('IL VUOTO SI STRINGE TRA '+Math.ceil(DMC.shrinkA-D.t),VW/2,VH*0.2);g.restore();}}
function dmEnd(){const D=R.dm,win=D.score[0]>D.score[1];R.over=true;dmUi(false);try{sfx(win?'badge':'wave');}catch(e){}
  modal(`<div class="goBox"><div class="goTag">DUELLO MORTALE · ALLENAMENTO</div><div class="goTitle" style="color:${win?'#5ff1ff':'#ffb44a'}">${win?'VITTORIA!':'SCONFITTA'}</div>
   <div class="pvpScore"><div style="color:#5ff1ff"><small>TU</small><b>${D.score[0]}</b></div><span>–</span><div style="color:#ffb44a"><small>IA</small><b>${D.score[1]}</b></div></div>
   <button class="b3 red goMain" onclick="hideModal();pvpUi(false);toMenu('sHome');startDuel()">⚔️ Rivincita</button><button class="b3 goMain" onclick="hideModal();pvpUi(false);toMenu('sHome')">🏠 Home</button></div>`);}
function dmQuit(){if(!R||!R.dm)return;if(R.dm.net&&!R.over){R.dm.deaths=2;R.dm.score[1]=2;dmNetSend(true);return dmNetEnd(false);}R.over=true;dmUi(false);pvpUi(false);toMenu('sHome');}

// ---------- DUELLO MORTALE ONLINE ----------
// Ogni telefono muove la propria navicella e calcola i colpi che lo colpiscono; posizione, vita e round passano dal database in tempo reale.
function dmNetBegin(id,me,room){netCloseStreams();NET.room=id;NET.me=me;NET.seen={};NET.seq=0;NET.lastSend=0;NET.inFl=false;NET.op={x:0,y:0,h:DMC.hp,d:0,k:0,v:0,b:0,a:0};NET.opRecv=srvNow();NET.state='play';
  NET.opName=me?room.na:room.nb;NET.opCups=me?room.ca:room.cb;NET.startAt=(room.start||srvNow())+4000;
  startDuel();const D=R.dm;D.net=true;D.side=me?-1:1;D.deaths=0;D.pk=0;D.round=0;dmRound();document.body.classList.add('dmNet');
  netStream(`rooms/${id}/p${1-me}`,(ty,p,d)=>{if(!d&&p==='/')return;if(p==='/')Object.assign(NET.op,d);else NET.op[p.slice(1)]=d;NET.opRecv=srvNow();});
  netStream(`rooms/${id}/f${1-me}`,(ty,p,d)=>{const add=s=>{if(!s||NET.seen[s.i]||!R||!R.dm)return;NET.seen[s.i]=1;const dt=Math.max(0,(srvNow()-s.ts)/1000),life=s.big?1.4:DMC.life;if(dt>life)return;
      R.dm.shots.push({x:s.x+s.vx*dt,y:s.y+s.vy*dt,vx:s.vx,vy:s.vy,l:life-dt,o:1,d:s.d||DMC.dmg,big:s.big?1:0});};
    if(p==='/'){if(d)Object.values(d).forEach(add);}else if(ty==='patch'){Object.values(d||{}).forEach(add);}else add(d);});}
function dmNetSend(force){const D=R&&R.dm;if(!D||!D.net)return;if(NET.inFl&&!force)return;const now=srvNow();if(!force&&now-NET.lastSend<100)return;NET.lastSend=now;NET.inFl=true;
  rt(`rooms/${NET.room}/p${NET.me}`,'PUT',{x:Math.round(R.tx),y:Math.round(R.ty),a:+(R.aim||0).toFixed(2),h:Math.max(0,Math.round(R.hp)),d:D.deaths,k:D.pk||0,v:D.me.inv>0?1:0,b:D.me.buff>0?1:0,n:netName(),ts:now}).catch(()=>{}).finally(()=>{NET.inFl=false;});}
function dmNetShot(list){const up={},now=srvNow();for(const sh of list){const s={i:FB.uid.slice(0,4)+'_'+(++NET.seq),x:Math.round(sh.x),y:Math.round(sh.y),vx:Math.round(sh.vx),vy:Math.round(sh.vy),ts:now,d:+sh.d.toFixed(1),big:sh.big?1:0};up[NET.seq%24]=s;}
  rt(`rooms/${NET.room}/f${NET.me}`,'PATCH',up).catch(()=>{});}
function dmNetTick(dt){const D=R.dm,b=D.bot,op=NET.op,now=srvNow();
  if(op.x){if(!b._sync){b.x=op.x;b.y=op.y;b._sync=1;}b.x+=(op.x-b.x)*Math.min(1,dt*12);b.y+=(op.y-b.y)*Math.min(1,dt*12);}
  b.hp=op.h==null?DMC.hp:op.h;b.inv=op.v?0.1:0;b.buff=op.b?1:0;b.aim=op.a||0;
  const od=op.d|0;if(od>D.score[0]){D.score[0]=od;if(D.ph==='fight'){D.ph='ko';D.pt=2.6;burst(b.x,b.y,'#ffb44a',60,50);R.shake=18;R.flash=0.6;R.slow=1;
    R.banner={t:'K.O.!',c:'#5ff1ff',l:2.2,s:'Hai vinto il round · '+D.score[0]+' – '+D.score[1],sc:'#fff'};try{sfx('big');buzz([120,60,200]);}catch(e){}}}
  dmNetSend();
  if(now>NET.startAt+3000&&now-NET.opRecv>10000)dmNetEnd(true);}
function dmNetEnd(forfeit){const D=R&&R.dm;if(!D||R.over)return;dmUi(false);document.body.classList.remove('dmNet');R.net=true;R.pvpPh=2;R.pv=[{c:0,dmg:0,hp:0,spd:0}];R.myShots=[];R.netShots=[];NET.op.d=D.score[0];R.netD=D.score[1];R.st.maxHp=DMC.hp;try{netEnd(forfeit);}finally{R.net=false;}}
(function(){const _nb=netBegin;netBegin=function(id,me,room){if((room&&room.m||'pvp')==='pvp')return dmNetBegin(id,me,room);return _nb.apply(this,arguments);};
  const _pa=pause;pause=function(){if(R&&R.dm&&R.dm.net&&!R.over){modal(`<div class="ru" style="font-size:22px">Abbandonare il duello?</div><p class="small">Nel PvP online la partita non si mette in pausa. Se esci perdi il duello.</p><button class="b3 red" style="width:100%" onclick="hideModal();dmQuit()">🏳️ Abbandona</button><button class="b3" style="width:100%;margin-top:10px" onclick="hideModal()">⚔️ Continua a combattere</button>`);return;}return _pa.apply(this,arguments);};})();
openPvp=function(){sfx('click');netCancel(true);NET.mode='pvp';
  modal(`<div class="ru" style="font-size:24px">☠️ Duello mortale</div><p class="small" style="margin:4px 0 10px">PvP 1 vs 1: si combatte dal primo secondo. Al meglio dei 3 round.</p>
  <div class="pvpPh"><div><b style="color:#ff3d5e">ARENA CHE SI RESTRINGE</b><span>Il Vuoto divora i bordi: chi resta fuori perde scafo. Ripàrati dietro le colonne.</span></div><div><b style="color:#45e9ff">SCATTO E SUPER</b><span>Lo scatto ti rende intoccabile per un istante. Infliggi danni per caricare la SUPER, una raffica a ventaglio.</span></div><div><b style="color:#ffd54a">CELLE DI POTENZA</b><span>Al centro compaiono danno, scafo o carica super: contendetevele.</span></div></div>
  <ul class="small coopRules"><li>Navicella uguale per tutti: vince l'abilità</li><li>Vittoria +30 🏆 · Sconfitta −15</li><li>Se l'avversario si disconnette vinci a tavolino</li></ul>
  <button class="b3 red goMain" style="width:100%" onclick="netQuick('pvp')">🔎 Cerca avversario</button>
  <div class="row" style="gap:8px;margin-top:10px"><button class="b3 cyan" style="flex:1" onclick="netHost('pvp')">👥 Crea stanza</button><button class="b3" style="flex:1" onclick="NET.mode='pvp';netJoinAsk()">🔑 Entra con codice</button></div>
  <button class="b3" style="width:100%;margin-top:10px" onclick="hideModal();startDuel()">🤖 Allenamento contro l'IA</button>
  <button class="lbOpen" style="margin-top:10px" onclick="openLb('pvp')"><span>🏆 Classifica PvP</span><span class="lbOpenB">${cupsBadge('pvp')}</span></button>
  <button class="b3" style="width:100%;margin-top:10px" onclick="openMulti()">‹ Indietro</button>`);};
// ======================= v2.1 · ELIMINAZIONE ACCOUNT E DATI (richiesta da Google Play) =======================
function accDelAsk(){sfx('click');modal(`<div class="ru" style="font-size:22px">🗑️ Elimina account e dati</div>
  <p class="small" style="text-align:left;line-height:1.5">Verranno cancellati per sempre: il tuo profilo online, i salvataggi nel cloud, gli amici, la posta, i punteggi in classifica e l'iscrizione al clan. Anche i progressi su questo telefono verranno azzerati. <b>Non si può annullare.</b></p>
  <p class="small">Per confermare scrivi <b>ELIMINA</b></p><input id="accDelIn" class="inp" autocomplete="off" style="width:100%;text-align:center;text-transform:uppercase" placeholder="ELIMINA">
  <button class="b3 red" style="width:100%;margin-top:12px" onclick="accDelGo()">Elimina definitivamente</button><button class="b3" style="width:100%;margin-top:10px" onclick="hideModal()">Annulla</button>`);}
async function accDelGo(){const v=(($('accDelIn')||{}).value||'').trim().toUpperCase();if(v!=='ELIMINA'){toast('Scrivi ELIMINA per confermare');return;}
  modal(`<div class="ru" style="font-size:20px">Eliminazione in corso…</div><p class="small">Non chiudere il gioco.</p>`);
  const uid=FB.uid,del=p=>fsReq(p,{method:'DELETE'}).catch(()=>{});
  if(uid&&FB.tok){try{
    for(const sub of ['friends','inbox']){try{const r=await fsReq(`/players/${uid}/${sub}?pageSize=200`);const docs=(r&&r.documents)||[];for(const d of docs){const id=d.name.split('/').pop();await del(`/players/${uid}/${sub}/${id}`);if(sub==='friends')await del(`/players/${id}/friends/${uid}`);}}catch(e){}}
    if(S.guild&&S.guild.id)await del(`/guilds/${S.guild.id}/m/${uid}`);
    for(const p of [`/players/${uid}`,`/saves/${uid}`,`/lb_pvp/${uid}`,`/lb_coop/${uid}`,`/presence/${uid}`])await del(p);
    try{await del(`/lb_day/${dayKey()}/p/${uid}`);}catch(e){}
    await fetch('https://identitytoolkit.googleapis.com/v1/accounts:delete?key='+FB_CFG.apiKey,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({idToken:FB.tok})}).catch(()=>{});
  }catch(e){}}
  try{for(const k of Object.keys(localStorage))if(/^destroy/i.test(k)||k===ACC_K)localStorage.removeItem(k);}catch(e){}
  window.onbeforeunload=null;try{saveG=()=>{};save=()=>{};}catch(e){}
  modal(`<div class="ru" style="font-size:22px">Account eliminato</div><p class="small">I tuoi dati sono stati cancellati. Il gioco ripartirà da zero.</p><button class="b3" style="width:100%" onclick="location.reload()">OK</button>`);}
(function(){const _par=profAccRender;profAccRender=function(){_par.apply(this,arguments);const a=$('profAcc');if(a&&!$('accDelB')){const b=document.createElement('button');b.id='accDelB';b.className='accDelB';b.textContent='🗑️ Elimina account e dati';b.onclick=accDelAsk;a.appendChild(b);}};})();
// ======================= v2.1 · ACQUISTI IN-APP DEI NUCLEI (Google Play Billing, solo nell'app Android) =======================
const IAP_IDS=['nuc_10','nuc_60','nuc_150'];   // stesso ordine di PREMIUM; ID identici a quelli di Play Console
function iapOn(){try{return !!(window.DestroyBilling&&DestroyBilling.ready());}catch(e){return false;}}
function iapPrices(){try{return JSON.parse(DestroyBilling.prices()||'{}');}catch(e){return {};}}
function iapBuy(i){const id=IAP_IDS[i];if(!id)return;if(!iapOn()){toast('Acquisti disponibili nell\'app Android da Google Play');return;}sfx('click');try{DestroyBilling.buy(id);}catch(e){toast('Negozio non disponibile, riprova');}}
function iapGrant(id,token){const i=IAP_IDS.indexOf(id);if(i<0||!token)return;
  // i nuclei arrivano solo se l'app conferma che l'acquisto viene davvero da Google Play (sul sito non esiste)
  try{if(!window.DestroyBilling)return;if(typeof DestroyBilling.verify==='function'&&!DestroyBilling.verify(id,token))return;}catch(e){return;}if(!S.iapDone)S.iapDone=[];
  if(S.iapDone.includes(token)){try{DestroyBilling.consume(token);}catch(e){}return;}   // già consegnato: chiudo l'acquisto
  const q=PREMIUM[i].q;S.nuc+=q;S.iapDone.push(token);if(S.iapDone.length>40)S.iapDone=S.iapDone.slice(-40);
  S.st=S.st||{};S.st.iap=(S.st.iap||0)+1;save();try{if(typeof cloudSave==='function')cloudSave();}catch(e){}
  try{DestroyBilling.consume(token);}catch(e){}
  try{sfx('badge');}catch(e){}if(typeof shopRefresh==='function')try{shopRefresh();}catch(e){}
  modal(`<div class="ru nuc" style="font-size:24px">✦ Grazie!</div><div class="ru" style="font-size:34px;margin:8px 0">+${q} <span class="nuc">✦</span></div><p class="small">${PREMIUM[i].n} aggiunto ai tuoi Nuclei.</p><button class="b3" style="width:100%" onclick="hideModal();openShop()">Continua</button>`);}
function iapEvent(t,msg){if(t==='prices'){if($('ov')&&$('ov').style.display==='flex'&&$('ovBox').innerHTML.includes('✦ Nuclei'))try{openShop();}catch(e){}}
  else if(t==='pending')toast('Pagamento in attesa: i Nuclei arriveranno appena Google lo conferma');
  else if(t==='error')toast('Acquisto non riuscito'+(msg?': '+msg:''));}
(function(){const _os=openShop;openShop=function(){_os.apply(this,arguments);const box=$('ovBox');if(!box)return;
  const on=iapOn(),pr=on?iapPrices():{};let k=0;
  box.querySelectorAll('button[disabled]').forEach(b=>{if(b.textContent.trim()!=='In arrivo')return;const i=k++;const id=IAP_IDS[i];
    b.disabled=false;b.className='b3 red';b.style.minWidth='86px';
    if(on){b.textContent=pr[id]||PREMIUM[i].p;b.onclick=()=>iapBuy(i);}else{b.textContent=PREMIUM[i].p;b.onclick=()=>toast('Acquistabile nell\'app Android da Google Play');b.style.opacity='.6';}});};})();

// ======================= v2.2 · ERE COSMICHE: lo sfondo cambia ogni 10 ondate =======================
// Ogni 10 ondate (dopo il boss) la flotta "salta" in una nuova regione dello spazio:
// salto a curvatura, flash, nuovo tema + palette coordinata, banner dell'era e suono.
const ERAS=[
 {th:'classic',p:0,n:'Settore d\'origine',e:'🪐'},
 {th:'nebula', p:2,n:'Nebulosa Viola',e:'☁️'},
 {th:'rocks',  p:1,n:'Fascia di Asteroidi',e:'☄️'},
 {th:'aurora', p:3,n:'Aurora Siderale',e:'🌈'},
 {th:'nova',   p:4,n:'Cuore di Supernova',e:'💥'},
 {th:'hole',   p:5,n:'Orizzonte degli Eventi',e:'🕳️'}];
const ROMAN=['','I','II','III','IV','V','VI','VII','VIII','IX','X'];
function eraOk(){return R&&!R.net&&!R.pvp&&!R.dm&&!R.rngW;}
function eraStart(){const pk=S.bg||'classic';if(pk==='random')return Math.floor(Math.random()*ERAS.length);const i=ERAS.findIndex(e=>e.th===pk);return i<0?0:i;}
function eraIdx(w){return Math.floor(Math.max(0,(w||1)-1)/10);}
function eraInfo(n){const L=ERAS.length,b=(R.era0||0)+n,E=ERAS[b%L],cyc=Math.floor(n/L);return{E,cyc,pal:(E.p+cyc)%BGPAL.length};}
function eraApply(n,fx){const I=eraInfo(n);R.eraN=n;R.bgTheme=I.E.th;R.bgPal=BGPAL[I.pal];R.bgSeed=1+Math.floor(Math.random()*1e6);
  try{bgReset();}catch(e){}groundKey='';
  if(!fx)return;
  R.eraFx={t0:performance.now(),c:R.bgPal.c};
  const lo=n*10+1,hi=n*10+10;
  R.banner={t:'ERA '+(n+1)+(I.cyc?' · '+ROMAN[Math.min(10,I.cyc+1)]:''),c:R.bgPal.c[1],l:2.6,s:I.E.e+' '+I.E.n+' · ondate '+lo+'–'+hi,sc:'#ffffff'};
  try{sfx('evolve');}catch(e){}try{buzz([40,60,90]);}catch(e){}
  S.eras=S.eras||{};const k=I.E.th;if(!S.eras[k]){S.eras[k]=1;try{save();}catch(e){}}}
// avvio partita: era coerente con l'ondata di partenza (anche con le partenze avanzate)
(function(){const _sr=startRun;startRun=function(){const r=_sr.apply(this,arguments);try{if(eraOk()){R.era0=eraStart();eraApply(eraIdx(R.wave),false);}}catch(e){console.error(e);}return r;};})();
// nuova ondata: 11, 21, 31… = salto in una nuova era
(function(){const _nw=nextWave;nextWave=function(){const r=_nw.apply(this,arguments);try{if(eraOk()&&R.eraN!=null){const n=eraIdx(R.wave);if(n!==R.eraN)eraApply(n,true);}}catch(e){console.error(e);}return r;};})();
// salto a curvatura sopra lo sfondo (sotto navi e nemici)
(function(){const _dg=drawGround;drawGround=function(cw,ch,sec){const r=_dg.apply(this,arguments);
  try{const F=R&&R.eraFx;if(F){const k=(performance.now()-F.t0)/1000;if(k>1.6){R.eraFx=null;}else{
    const cx=cw/2,cy=ch*0.45,a=k<0.25?k/0.25:Math.max(0,1-(k-0.25)/1.35);
    g.save();g.globalCompositeOperation='lighter';
    for(let i=0;i<70;i++){const an=i*2.399,sp=(0.15+((i*37)%100)/100)*(1+k*3),r0=40+((k*900*sp)%(Math.max(cw,ch)));
      g.strokeStyle=F.c[i%3];g.globalAlpha=a*0.8;g.lineWidth=1+(i%3);g.beginPath();g.moveTo(cx+Math.cos(an)*r0,cy+Math.sin(an)*r0);g.lineTo(cx+Math.cos(an)*(r0+60+sp*90),cy+Math.sin(an)*(r0+60+sp*90));g.stroke();}
    const fl=k<0.35?1-Math.abs(k-0.18)/0.18:0;if(fl>0){g.globalAlpha=Math.min(1,fl)*0.9;g.fillStyle=F.c[1];g.fillRect(0,0,cw,ch);g.globalAlpha=Math.min(1,fl)*0.6;g.fillStyle='#fff';g.fillRect(0,0,cw,ch);}
    g.restore();}}}catch(e){}
  return r;};})();

try{BGT[0].d='Parte dal settore, nuova era ogni 10 ondate';BGT[1].d='Era iniziale a sorpresa, poi cambia ogni 10 ondate';for(const b of BGT.slice(2))b.d+=' · era iniziale';}catch(e){}

// ======================= v2.2 · HANGAR DELLA SCORTA: vita delle navicelle alleate + potenziamenti =======================
// In partita ogni navicella di scorta ha una barra vita: intercetta i colpi nemici, subisce gli speronamenti,
// può essere abbattuta e torna in volo dopo la riparazione. Sopravvivendo alle ondate diventa veterana (★).
// Nel menu, l'Hangar ha un albero tecnologico per ogni navicella (Difesa, Attacco/Motori, Gradi I-II-III) e i moduli comuni.
const HG_SQ=[
 {id:'tSoldier',n:'Caccia',ic:'🛩️',hp:0.15,req:'barracks',ranks:[
   {n:'Grilletto rapido',d:'+12% velocità di tiro'},{n:'Manovre evasive',d:'15% di schivare i colpi'},{n:'Proiettili perforanti',d:'Ogni colpo trapassa un nemico in più'}]},
 {id:'tGunner',n:'Cannonieri',ic:'🔫',hp:0.18,req:'barracks',ranks:[
   {n:'Canne lunghe',d:'+15% gittata'},{n:'Munizioni pesanti',d:'+20% danno'},{n:'Fuoco di sbarramento',d:'Abbatte un proiettile nemico vicino ogni 1,5 s'}]},
 {id:'tArty',n:'Bombardieri',ic:'💥',hp:0.13,req:'artillery',ranks:[
   {n:'Testate larghe',d:'+25% raggio dell\'esplosione'},{n:'Carica potenziata',d:'+20% danno'},{n:'Ricarica automatica',d:'+25% velocità di tiro'}]},
 {id:'tSniper',n:'Cecchini',ic:'🔭',hp:0.11,req:'snipers',ranks:[
   {n:'Ottica avanzata',d:'+15% gittata'},{n:'Colpo passante',d:'Trapassa un nemico in più'},{n:'Punto debole',d:'25% di colpo critico x3'}]},
 {id:'tCollector',n:'Raccoglitore',ic:'🧲',hp:0.14,req:'barracks',ranks:[
   {n:'Motori potenziati',d:'+25% velocità di volo'},{n:'Scafo rinforzato',d:'+40% vita'},{n:'Kit di riparazione',d:'Ogni raccolta ripara la scorta del 3%'}]}];
let HG_AIM=0.35;const HG_MAX=15;
const HG_MOD=[
 {id:'bay',ic:'🔧',n:'Baia di riparazione',max:6,b:40,m:1.45,d:l=>`Navicelle abbattute di nuovo in volo in ${hgRespawn(l).toFixed(1)} s`},
 {id:'nano',ic:'🧬',n:'Nanoriparatori',max:5,b:50,m:1.5,d:l=>`La scorta si ripara del ${(0.7+l*0.6).toFixed(1)}% al secondo fuori combattimento`},
 {id:'phoenix',ic:'🔥',n:'Protocollo Fenice',max:5,b:60,m:1.5,d:l=>l?`Quando una navicella cade esplode: ${l*150}% del danno della torre nel raggio`:'Quando una navicella cade, esplode danneggiando i nemici vicini'}];
// albero tecnologico di ogni navicella: Difesa · Attacco (o Motori per il Raccoglitore) · Gradi
const HG_NODES=[
 {k:'hull',c:0,r:0,ic:'🛡',n:'Corazza',max:15,b:40,m:1.35,d:()=>'+10% vita per livello'},
 {k:'shield',c:0,r:1,ic:'🔰',n:'Schermo',max:3,b:400,m:2.2,req:{hull:5},d:l=>'Blocca un colpo ogni '+[8,8,6,4][l]+' s'},
 {k:'regen',c:0,r:2,ic:'💉',n:'Autoriparazione',max:3,b:600,m:2,req:{shield:1},d:()=>'+0,5% vita al secondo anche in battaglia'},
 {k:'gun',c:1,r:0,ic:'⚔️',n:'Calibro',max:15,b:40,m:1.35,d:()=>'+8% danno per livello',cn:'Propulsori',cd:()=>'+8% velocità di volo'},
 {k:'rate',c:1,r:1,ic:'⏩',n:'Cadenza',max:5,b:250,m:1.6,req:{gun:5},d:()=>'+6% velocità di tiro',cn:'Turbo',cd:()=>'+6% velocità di volo'},
 {k:'range',c:1,r:2,ic:'🎯',n:'Gittata',max:5,b:300,m:1.6,req:{rate:1},d:()=>'+6% gittata',cn:'Calamita',cd:()=>'+6% valore delle monete raccolte'},
 {k:'r1',c:2,r:0,max:1,b:1000,m:1,req:{hull:5,gun:5},rk:0},
 {k:'r2',c:2,r:1,max:1,b:4000,m:1,req:{r1:1,hull:10,gun:10},rk:1},
 {k:'r3',c:2,r:2,max:1,b:12000,m:1,req:{r2:1,shield:1,rate:1},rk:2}];
const HG_RQN={hull:'Corazza',gun:'Calibro',shield:'Schermo',rate:'Cadenza',r1:'Grado I',r2:'Grado II'};
function hgS(){S.hg=S.hg||{u:{},m:{}};S.hg.u=S.hg.u||{};S.hg.m=S.hg.m||{};for(const q of HG_SQ){const u=S.hg.u[q.id]=S.hg.u[q.id]||{};for(const N of HG_NODES)u[N.k]=u[N.k]|0;
    if(!u._v2){u._v2=1;const t=u.hull+u.gun;if(t>=10)u.r1=1;if(t>=20)u.r2=1;if(t>=30)u.r3=1;}}return S.hg;}
function hgU(id){return hgS().u[id];}
function hgRank(id){const u=hgU(id);return (u.r1?1:0)+(u.r2?1:0)+(u.r3?1:0);}
function hgM(id){return hgS().m[id]|0;}
function hgNodeCost(N,l){return Math.ceil(N.b*Math.pow(N.m,l));}
function hgModCost(M,l){return Math.ceil(M.b*Math.pow(M.m,l));}
function hgRespawn(l){return 15*(1-0.1*(l==null?hgM('bay'):l));}
function hgUnlocked(q){return T(q.req)>0;}
function hgReqOk(id,N){const u=hgU(id);if(!N.req)return true;for(const k in N.req)if((u[k]|0)<N.req[k])return false;return true;}
function hgReqTxt(N){return N.req?Object.keys(N.req).map(k=>HG_RQN[k]+(N.req[k]>1?' Lv '+N.req[k]:'')).join(' + '):'';}
// statistiche di un reparto (albero, gradi, veterano)
function hgStat(id,vet){const u=hgU(id),r=hgRank(id),v=1+0.10*(vet|0),col=id==='tCollector';
  const s={hpM:(1+0.10*u.hull)*v,dmgM:(col?1:(1+0.08*u.gun))*v,rate:col?1:(1+0.06*u.rate),rng:col?1:(1+0.06*u.range),aoe:1,dodge:0,pierce:0,crit:0,flak:0,spd:col?(1+0.08*u.gun+0.06*u.rate):1,rep:0,val:col?0.06*u.range:0,
    shield:u.shield?[0,8,6,4][u.shield]:0,regen:0.005*u.regen};
  if(id==='tSoldier'){if(u.r1)s.rate*=1.12;if(u.r2)s.dodge=0.15;if(u.r3)s.pierce=1;}
  if(id==='tGunner'){if(u.r1)s.rng*=1.15;if(u.r2)s.dmgM*=1.2;if(u.r3)s.flak=1;}
  if(id==='tArty'){if(u.r1)s.aoe*=1.25;if(u.r2)s.dmgM*=1.2;if(u.r3)s.rate*=1.25;}
  if(id==='tSniper'){if(u.r1)s.rng*=1.15;if(u.r2)s.pierce=1;if(u.r3)s.crit=0.25;}
  if(id==='tCollector'){if(u.r1)s.spd*=1.25;if(u.r2)s.hpM*=1.4;if(u.r3)s.rep=0.03;}
  return s;}
function hgOn(){return R&&!R.net&&R.cnet!=='guest';}
function hgMaxHp(u){const q=HG_SQ.find(x=>x.id===u.id);return Math.max(8,R.st.maxHp*(q?q.hp:0.2)*hgStat(u.id,u.vet).hpM);}
function hgDamage(u,d){if(!u||u.dead||d<=0)return;const S0=hgStat(u.id,u.vet);if(S0.dodge&&Math.random()<S0.dodge){txt(u.x,u.y,'SCHIVATA','#9fd8ff',10,34);return;}
  if(S0.shield&&!(u.shT>0)){u.shT=S0.shield;ring(u.x,u.y,22,'#5ff1ff');txt(u.x,u.y,'SCHERMO','#5ff1ff',10,34);return;}
  u.hp-=d;R.trDmg=(R.trDmg||0)+d;u.hitF=0.15;u.calm=0;if(u.hp<=0)hgKill(u);}
function hgKill(u){u.dead=true;u.hp=0;const T0=TROOP[u.id];burst(u.x,u.y,T0.col,14,12);ring(u.x,u.y,40,T0.col);sfx('boom');
  const q=HG_SQ.find(x=>x.id===u.id);txt(u.x,u.y,(u.vet?'★'.repeat(u.vet)+' ':'')+(q?q.n:'Scorta')+' abbattuto','#ff8a8a',12,40);
  const ph=hgM('phoenix');if(ph){const rr=70;ring(u.x,u.y,rr,'#ffb44a');burst(u.x,u.y,'#ffb44a',18,10);for(const e of R.enemies)if(!e.dead&&dist(e.x,e.y,u.x,u.y)<rr)hit(e,R.st.dmg*1.5*ph,true);}
  R.trDead=R.trDead||[];R.troops=R.troops.filter(o=>o!==u);u.rsp=hgRespawn();u.vet=0;u.wv=0;R.trDead.push(u);R.trLost=(R.trLost||0)+1;}
// sostituisce l'aggiornamento della scorta: stessa formazione e mira di prima + vita, schivata, perk, veterani
(function(){const _tu=troopsUpdate;troopsUpdate=function(dt){if(!hgOn())return _tu(dt);
  const st=R.st;R.troops=R.troops||[];R.trDead=R.trDead||[];
  // riparazione delle navicelle abbattute
  for(let i=R.trDead.length-1;i>=0;i--){const u=R.trDead[i];u.rsp-=dt;if(u.rsp<=0){R.trDead.splice(i,1);if(lv(u.id)>R.troops.filter(o=>o.id===u.id).length){u.dead=false;u.x=R.tx;u.y=R.ty;u.hp=hgMaxHp(u);u.cd=0.5;u.calm=0;R.troops.push(u);ring(u.x,u.y,30,TROOP[u.id].col);}}}
  for(const id in TROOP){const n=lv(id);let have=R.troops.filter(u=>u.id===id).length+R.trDead.filter(u=>u.id===id).length;
    while(have<n){const u={id,x:R.tx+(Math.random()-.5)*40,y:R.ty+(Math.random()-.5)*40,a:0,cd:Math.random(),vet:0,wv:R.wave,calm:0};u.hp=hgMaxHp(u);R.troops.push(u);have++;}}
  const N=R.troops.length,nano=0.007+0.006*hgM('nano');
  R.troops.forEach((u,i)=>{const T0=TROOP[u.id],SS=hgStat(u.id,u.vet),mh=hgMaxHp(u);if(u.hp==null)u.hp=mh;if(u.hp>mh)u.hp=mh;
    u.calm=(u.calm||0)+dt;if(u.calm>3&&u.hp<mh)u.hp=Math.min(mh,u.hp+mh*nano*dt);if(u.hitF>0)u.hitF-=dt;if(u.shT>0)u.shT-=dt;if(SS.regen&&u.hp<mh)u.hp=Math.min(mh,u.hp+mh*SS.regen*dt);
    if(T0.collect){const sp0=u.x,sq0=u.y,had=u.tg;collectorTick(u,i,N,dt);if(SS.spd>1){u.x+= (u.x-sp0)*(SS.spd-1);u.y+=(u.y-sq0)*(SS.spd-1);}
      if(SS.val&&had&&!u.tg&&had.got&&!(had.k&&PUP[had.k])&&had.v)earn(had.v*SS.val,null,null,0,null,true);if(SS.rep&&had&&!u.tg&&had.got){for(const o of R.troops)o.hp=Math.min(hgMaxHp(o),o.hp+hgMaxHp(o)*SS.rep);}return;}
    const sa2=i/Math.max(1,N)*Math.PI*2+R.t*0.25,rad=72+(i%2)*22,ox=R.down1&&R.coop?R.p2.x:R.tx,oy=R.down1&&R.coop?R.p2.y:R.ty;
    const gx=ox+Math.cos(sa2)*rad,gy=oy+Math.sin(sa2)*rad,dd=dist(u.x,u.y,gx,gy);if(dd>2){const k=Math.min(1,160*dt/dd);u.x+=(gx-u.x)*k;u.y+=(gy-u.y)*k;}
    // fuoco di sbarramento: abbatte un proiettile nemico vicino
    if(SS.flak){u.fk=(u.fk||0)-dt;if(u.fk<=0){let b=null,bd=75;for(const p of R.proj)if(p.k==='e'&&p.l>0){const d0=dist(p.x,p.y,u.x,u.y);if(d0<bd){bd=d0;b=p;}}if(b){b.l=0;u.fk=1.5;bolt(u.x,u.y,18,b.x,b.y,b.h||20,T0.col);burst(b.x,b.y,T0.col,5,b.h||20);}}}
    const RNG=T0.rng*SS.rng;u.cd-=dt;let tg=null;const inR=R.enemies.filter(e=>!e.dead&&dist(e.x,e.y,u.x,u.y)<=RNG);
    if(inR.length)tg=u.id==='tSniper'?inR.reduce((a,b)=>b.hp>a.hp?b:a):nearest(inR,u.x,u.y);
    if(tg){u.a=Math.atan2(tg.y-u.y,tg.x-u.x);if(u.cd<=0){u.cd=T0.rate/(1+0.2*T('warlord'))/SS.rate;let dmg=st.dmg*T0.dmg*(1+0.04*lv(u.id))*(1+0.12*T("troopDmg"))*SS.dmgM;
      if(SS.crit&&Math.random()<SS.crit){dmg*=3;txt(tg.x,tg.y,'PUNTO DEBOLE','#c8a0ff',11,40);}
      if(T0.aoe){const fl=Math.max(0.5,dist(u.x,u.y,tg.x,tg.y)/260);R.proj.push({k:'s',x:u.x,y:u.y,h:20,sx:u.x,sy:u.y,tx:tg.x,ty:tg.y,vx:(tg.x-u.x)/fl,vy:(tg.y-u.y)/fl,l:fl,t0:fl,dmg,aoe:T0.aoe*SS.aoe});}
      else R.proj.push({k:'a',x:u.x,y:u.y,h:20,vx:Math.cos(u.a)*T0.v,vy:Math.sin(u.a)*T0.v,dmg,pierce:(u.id==='tSniper'?2:0)+SS.pierce,hitS:new Set(),l:RNG/T0.v+0.15,tgh:true,c:T0.col});
      if(u.id!=='tGunner'||Math.random()<0.3)sfx('shoot');}}
    else{const ta=Math.atan2(gy-u.y,gx-u.x);if(dd>4)u.a=ta;}});
  hgThreats(dt);};})();
// i nemici colpiscono la scorta: proiettili intercettati, speronamenti, mortai e kamikaze
function hgThreats(dt){if(!R.troops.length)return;const dfl=1-0.06*T('deflect');
  const al=R.troops.filter(u=>!u.dead);
  for(const p of R.proj){if(p.l<=0)continue;
    // una parte dei tiratori nemici prende di mira la scorta
    if(p.k==='e'&&!p.hgN){p.hgN=1;if(al.length&&!p.sn&&!p.boss&&Math.random()<HG_AIM){let u=null,bd=1e9;for(const o of al){const d1=dist(p.x,p.y,o.x,o.y);if(d1<bd){bd=d1;u=o;}}const d0=bd;if(u&&d0<320&&d0>1){const v=Math.hypot(p.vx,p.vy);p.vx=(u.x-p.x)/d0*v;p.vy=(u.y-p.y)/d0*v;}}}
    if(p.k==='e'){for(const u of R.troops){if(u.dead)continue;if(dist(p.x,p.y,u.x,u.y)<TROOP[u.id].r*UNIT_SC+5){hgDamage(u,p.dmg*dfl*(p.boss?0.5:1));p.l=0;burst(p.x,p.y,'#ff8a8a',4,18);break;}}}
    else if(p.k==='em'&&!p.hgT&&p.l<=dt*1.6){p.hgT=1;for(const u of R.troops.slice())if(dist(u.x,u.y,p.tx,p.ty)<34)hgDamage(u,p.dmg*dfl);}}
  for(const e of R.enemies){const D=e.d;
    if(e.dead){if(D.bomb&&!e.hgB){e.hgB=1;if(dist(e.x,e.y,R.tx,R.ty)<90)for(const u of R.troops.slice())if(dist(u.x,u.y,e.x,e.y)<60)hgDamage(u,e.dmg*0.6);}continue;}
    if(D.ranged)continue;for(const u of R.troops){if(u.dead)continue;const rr=(D.r||8)+TROOP[u.id].r*UNIT_SC+2;if(dist(e.x,e.y,u.x,u.y)<rr){hgDamage(u,e.dmg*0.8*dt*(D.boss?2:1));break;}}}}
// veterani: ogni ondata superata da una navicella in volo vale esperienza (★ a 3, 6, 10 ondate)
(function(){const _nw=nextWave;nextWave=function(){const r=_nw.apply(this,arguments);try{if(hgOn()&&R.troops)for(const u of R.troops){u.wv=(u.wv||0)+1;const v=u.wv>=10?3:u.wv>=6?2:u.wv>=3?1:0;if(v>(u.vet|0)){const f=u.hp/hgMaxHp(u);u.vet=v;u.hp=hgMaxHp(u)*f;txt(u.x,u.y,'★'.repeat(v)+' VETERANO','#ffd54a',12,40);}}}catch(e){console.error(e);}return r;};})();
// barre vita sopra le navicelle
(function(){const _dr=draw;draw=function(){const r=_dr.apply(this,arguments);try{if(R&&R.troops&&hgOn()&&R.troops.length){g.save();g.setTransform(cv._d,0,0,cv._d,0,0);
  for(const u of R.troops){if(u.dead)continue;const mh=hgMaxHp(u),f=Math.max(0,Math.min(1,u.hp/mh));const p=proj(u.x,34,u.y),w=Math.max(18,26*p[2]*1.6),hh=4,X=p[0]-w/2,Y=p[1];
    if(u.hitF>0){g.globalAlpha=1;}else g.globalAlpha=f<1?0.95:0.75;
    g.fillStyle='#000b';rr(X-1.5,Y-1.5,w+3,hh+3,3);g.fill();g.fillStyle=f>0.6?'#7dff6a':f>0.3?'#ffe14d':'#ff5a6e';rr(X,Y,w*f,hh,2);g.fill();
    if(u.vet){g.font="bold 9px 'Russo One',sans-serif";g.textAlign='center';g.fillStyle='#ffd54a';g.strokeStyle='#000';g.lineWidth=2.5;const s='★'.repeat(u.vet);g.strokeText(s,p[0],Y-3);g.fillText(s,p[0],Y-3);}}
  g.restore();}}catch(e){}return r;};})();
// ---------------- HANGAR (menu) ----------------
function hgSprite(id){const R0=R;try{const T0=TROOP[id];if(!R)R={camX:CX,camY:CY,tx:CX,ty:CY,t:0,fx:[]};let sp;try{sp=allySprite(T0,Math.round(SPR_DIRS*0.75)%SPR_DIRS);}finally{R=R0;}const c=document.createElement('canvas');c.width=72;c.height=60;const x=c.getContext('2d');const k=Math.min(64/sp.c.width,54/sp.c.height)*1.9;x.drawImage(sp.c,36-sp.c.width*k/2,32-sp.c.height*k/2,sp.c.width*k,sp.c.height*k);return c.toDataURL();}catch(e){R=R0;return '';}}
const HG_IMG={};
function hgSqCard(q){const u=hgU(q.id),r=hgRank(q.id),ok=hgUnlocked(q),T0=TROOP[q.id],s=hgStat(q.id,0);
  if(HG_IMG[q.id]==null)HG_IMG[q.id]=hgSprite(q.id);const img=HG_IMG[q.id]?`<img src="${HG_IMG[q.id]}" alt="">`:`<span>${q.ic}</span>`;
  if(!ok)return `<div class="hgCard off" style="--c:${T0.col}"><div class="hgPic">${img}</div><div class="hgBody"><div class="hgN">${q.n} <small>🔒</small></div><div class="hgD">Sbloccalo in 🧬 Evoluzioni</div></div></div>`;
  const tot=HG_NODES.reduce((a,N)=>a+(u[N.k]|0),0),mx=HG_NODES.reduce((a,N)=>a+N.max,0),can=HG_NODES.some(N=>(u[N.k]|0)<N.max&&hgReqOk(q.id,N)&&S.frag>=hgNodeCost(N,u[N.k]|0));
  return `<button class="hgCard tap" style="--c:${T0.col}" onclick="hgShip('${q.id}')"><div class="hgPic">${img}<div class="hgRk">${r?'★'.repeat(r):'—'}</div></div><div class="hgBody">
    <div class="hgN">${q.n}<small>Grado ${['—','I','II','III'][r]}</small></div>
    <div class="hgSt"><span>❤️ ${Math.round(q.hp*100*s.hpM)}% vita torre</span>${q.id==='tCollector'?`<span>💨 +${Math.round((s.spd-1)*100)}% velocità</span>`:`<span>⚔️ +${Math.round((s.dmgM-1)*100)}% danno</span>`}</div>
    <div class="hgBar"><i style="width:${Math.round(tot/mx*100)}%"></i><span>Albero ${tot}/${mx}</span></div>
    <div class="hgOpen">${can?'<b class="hgDot">▲</b> Potenziamento disponibile · ':''}Statistiche e albero ›</div></div></button>`;}
function openHangar(){if(R)return;sfx('click');hgS();
  const mods=HG_MOD.map(M=>{const l=hgM(M.id),c=hgModCost(M,l),mx=l>=M.max;return `<button class="hgMod${mx?' mx':S.frag<c?' no':''}" onclick="hgBuyMod('${M.id}')"><span class="hgMi">${M.ic}</span><span class="hgMt"><b>${M.n} <i>${l}/${M.max}</i></b><small>${M.d(l)}</small></span><em>${mx?'MAX':'◇ '+fmt(c)}</em></button>`;}).join('');
  modal(`<div class="hgM"><div class="hgHead"><div><div class="goTag">La tua flotta</div><div class="hgTitle">🛸 Hangar della Scorta</div></div><span class="pill frag">◇ ${fmt(S.frag)}</span></div>
    <p class="hgSub">Tocca una navicella per vedere le sue statistiche e il suo albero tecnologico. In partita ha una barra vita: chi sopravvive alle ondate diventa <b>veterano ★</b> (+10% danno e vita per stella).</p>
    <div class="hgScroll"><div class="hgList">${HG_SQ.map(hgSqCard).join('')}</div><div class="hgSec">Moduli dell'hangar · valgono per tutta la scorta</div><div class="hgMods">${mods}</div></div>
    <button class="b3" style="width:100%;margin-top:10px" onclick="hideModal()">Chiudi</button></div>`);}
// scheda della navicella: statistiche attuali + albero tecnologico
function hgShip(id){sfx('click');const q=HG_SQ.find(x=>x.id===id),T0=TROOP[id],u=hgU(id),s=hgStat(id,0),r=hgRank(id),col=id==='tCollector';
  if(HG_IMG[id]==null)HG_IMG[id]=hgSprite(id);
  const wl=1+0.2*T('warlord'),td=1+0.12*T('troopDmg');
  const st=col?[['❤️','Vita',Math.round(q.hp*100*s.hpM)+'% della torre'],['💨','Velocità di volo',Math.round((300)*s.spd)+' (+'+Math.round((s.spd-1)*100)+'%)'],['🧲','Raggio di raccolta','150 + 40 per navicella'],['💰','Valore raccolto','+'+Math.round(s.val*100)+'%'],
      ['🔰','Schermo',s.shield?'1 colpo ogni '+s.shield+' s':'—'],['💉','Riparazione',s.regen?'+'+(s.regen*100).toFixed(1)+'%/s':'—'],['🔧','Kit di riparazione',s.rep?'+3% alla scorta':'—'],['⏱','Ritorno in volo',hgRespawn().toFixed(1)+' s']]
    :[['❤️','Vita',Math.round(q.hp*100*s.hpM)+'% della torre'],['⚔️','Danno per colpo',Math.round(T0.dmg*s.dmgM*td*100)+'% della torre'],['⏩','Colpi al secondo',(1/(T0.rate/wl/s.rate)).toFixed(2)],['🔥','Danno al secondo',Math.round(T0.dmg*s.dmgM*td/(T0.rate/wl/s.rate)*100)+'% della torre'],
      ['🎯','Gittata',Math.round(T0.rng*s.rng)],T0.aoe?['💥','Raggio esplosione',Math.round(T0.aoe*s.aoe)]:['➹','Perforazione',(id==='tSniper'?2:0)+s.pierce],['💨','Schivata',s.dodge?Math.round(s.dodge*100)+'%':'—'],['🎲','Critico',s.crit?Math.round(s.crit*100)+'% ×3':'—'],
      ['🔰','Schermo',s.shield?'1 colpo ogni '+s.shield+' s':'—'],['💉','Riparazione',s.regen?'+'+(s.regen*100).toFixed(1)+'%/s':'—'],['🛰','Abbatte proiettili',s.flak?'1 ogni 1,5 s':'—'],['⏱','Ritorno in volo',hgRespawn().toFixed(1)+' s']];
  const cols=[['🛡 Difesa',0],[col?'💨 Motori':'⚔️ Attacco',1],['★ Gradi',2]];
  const node=N=>{const l=u[N.k]|0,mx=l>=N.max,ok=hgReqOk(id,N),c=hgNodeCost(N,l),rk=N.rk!=null?q.ranks[N.rk]:null;
    const nm=rk?['I','II','III'][N.rk]+' · '+rk.n:(col&&N.cn?N.cn:N.n),ds=rk?rk.d:(col&&N.cd?N.cd(l):N.d(l)),ic=rk?'★':N.ic;
    const cls=mx?'mx':!ok?'lk':S.frag<c?'no':'ok';
    return `<button class="hgNode ${cls}" onclick="hgBuyNode('${id}','${N.k}')"><span class="hgNi">${ic}</span><b>${nm}</b><small>${ds}</small>
      <span class="hgNl">${N.max>1?`<i style="width:${l/N.max*100}%"></i><em>${l}/${N.max}</em>`:`<em>${l?'SBLOCCATO':'—'}</em>`}</span>
      <span class="hgNc">${mx?'MAX':!ok?'🔒 '+hgReqTxt(N):'◇ '+fmt(c)}</span></button>`;};
  const tree=cols.map(([t,c])=>`<div class="hgTc"><div class="hgTh">${t}</div>${HG_NODES.filter(N=>N.c===c).sort((a,b)=>a.r-b.r).map((N,i)=>(i?'<div class="hgLink"></div>':'')+node(N)).join('')}</div>`).join('');
  modal(`<div class="hgM" style="--c:${T0.col}"><div class="hgHead"><button class="hgBack" onclick="openHangar()">‹</button><div style="flex:1"><div class="goTag">Hangar · Grado ${['—','I','II','III'][r]}</div><div class="hgTitle" style="color:${T0.col}">${q.n}</div></div><span class="pill frag">◇ ${fmt(S.frag)}</span></div>
    <div class="hgScroll"><div class="hgHero"><div class="hgBig">${HG_IMG[id]?`<img src="${HG_IMG[id]}" alt="">`:`<span>${q.ic}</span>`}</div>
      <div class="hgStats">${st.map(x=>`<div><span>${x[0]}</span><small>${x[1]}</small><b>${x[2]}</b></div>`).join('')}</div></div>
      <div class="hgSec">Albero tecnologico</div><div class="hgTree">${tree}</div>
      <p class="hgSub" style="margin-top:8px">Valori senza stelle da veterano: in partita ogni ★ aggiunge +10% danno e vita. Danno e vita sono in proporzione alla tua torre, quindi crescono con lei.</p></div>
    <button class="b3" style="width:100%;margin-top:10px" onclick="openHangar()">‹ Torna all'hangar</button></div>`);}
function hgBuyNode(id,k){const N=HG_NODES.find(x=>x.k===k),u=hgU(id),l=u[k]|0;if(l>=N.max)return;if(!hgReqOk(id,N)){toast('🔒 Serve: '+hgReqTxt(N));return;}const c=hgNodeCost(N,l);if(S.frag<c){toast('Servono ◇ '+fmt(c));return;}
  S.frag-=c;u[k]=l+1;save();sfx('buy');if(N.rk!=null){const q=HG_SQ.find(x=>x.id===id);sfx('badge');toast('★ '+q.n+': Grado '+['I','II','III'][N.rk]+' — '+q.ranks[N.rk].n);}
  const sc=$('ovBox').querySelector('.hgScroll'),top=sc?sc.scrollTop:0;hgShip(id);const sc2=$('ovBox').querySelector('.hgScroll');if(sc2)sc2.scrollTop=top;hgHome();}
function hgBuyMod(id){const M=HG_MOD.find(x=>x.id===id),l=hgM(id),c=hgModCost(M,l);if(l>=M.max)return;if(S.frag<c){toast('Servono ◇ '+fmt(c));return;}
  S.frag-=c;hgS().m[id]=l+1;save();sfx('buy');const sc=$('ovBox').querySelector('.hgScroll'),top=sc?sc.scrollTop:0;openHangar();const sc2=$('ovBox').querySelector('.hgScroll');if(sc2)sc2.scrollTop=top;hgHome();}
// sezione dedicata nella Home (prima del Multigiocatore)
function hgHome(){try{const home=$('sHome');if(!home)return;let c=$('hgCard');
  if(!c){const secs=[...home.querySelectorAll('.hSec')];const mp=secs.find(x=>/MULTIGIOCATORE/i.test(x.textContent))||secs[secs.length-1];if(!mp)return;
    mp.insertAdjacentHTML('beforebegin','<div class="hSec" id="hgSec"><span>🛸</span>HANGAR</div><button class="afkCard hgHomeCard" id="hgCard" onclick="openHangar()"><span class="afkIc">🛸</span><span class="afkTx"><b>Hangar della Scorta</b><small id="hgInfo"></small></span><span class="afkVal" id="hgVal"></span></button>');c=$('hgCard');}
  const un=HG_SQ.filter(hgUnlocked),rk=un.reduce((a,q)=>a+hgRank(q.id),0);
  const costs=un.flatMap(q=>HG_NODES.filter(N=>(hgU(q.id)[N.k]|0)<N.max&&hgReqOk(q.id,N)).map(N=>hgNodeCost(N,hgU(q.id)[N.k]|0))).concat(HG_MOD.filter(M=>hgM(M.id)<M.max).map(M=>hgModCost(M,hgM(M.id)))),cheap=costs.length?Math.min(...costs):Infinity;
  const i=$('hgInfo'),v=$('hgVal');if(i)i.textContent=un.length?`${un.length}/5 reparti · ${rk}/${un.length*3} gradi`:'Sblocca la scorta in 🧬 Evoluzioni';
  if(v)v.innerHTML=un.length&&S.frag>=cheap?'<i class="hgDot">▲</i> Potenzia':'›';c.classList.toggle('hgReady',!!(un.length&&S.frag>=cheap));}catch(e){}}
(function(){const _rh=typeof renderHome==='function'?renderHome:null;if(_rh)renderHome=function(){const r=_rh.apply(this,arguments);hgHome();return r;};})();
try{hgHome();}catch(e){}
// notizia nella casella di posta
try{if(Array.isArray(MAIL_LOCAL)&&!MAIL_LOCAL.find(m=>m.id==='p220'))MAIL_LOCAL.unshift({id:'p220',ic:'🛸',t:'Novità: Hangar della Scorta',from:"NABBINATOR'S STUDIO",ts:'2026-12-06',
  b:"Le navicelle di scorta ora hanno una barra vita!\n\n• Intercettano i colpi diretti alla torre e possono essere abbattute\n• Dopo l'abbattimento tornano in volo dalla Baia di riparazione\n• Chi sopravvive alle ondate diventa veterano ★ (fino a ★★★)\n• Nuovo Hangar nella Home: potenzia Scafo e Armi di ogni reparto con i Frammenti ◇, sblocca i Gradi I, II e III e i moduli Baia di riparazione, Nanoriparatori e Protocollo Fenice"});}catch(e){}

// ======================= v2.3 · GALASSIE, ECONOMIA E CURVA DI DIFFICOLTÀ =======================
// Galassie: più difficili, ma con premi più alti.  Andromeda ×1 / ×1 · Sombrero ×10 / ×5 · Vortice ×150 / ×50
try{SECT[1].hp=1;SECT[1].rw=1;SECT[2].hp=10;SECT[2].rw=5;SECT[3].hp=150;SECT[3].rw=50;}catch(e){}
// Premi delle missioni più bassi: frammenti ×0,3, nuclei circa dimezzati
try{for(const m of CAMP){if(!m.rw||m._rw23)continue;m._rw23=1;if(m.rw.f)m.rw.f=Math.max(20,Math.round(m.rw.f*0.3/10)*10);if(m.rw.n)m.rw.n=Math.max(1,Math.round(m.rw.n*0.55));}}catch(e){}
// Albero delle evoluzioni più caro: i nodi in frammenti costano il triplo
try{for(const n of TREE){if(n._c23||n.cur!=='f'||!n.c)continue;n._c23=1;n.c=Math.ceil(n.c*3);}}catch(e){}
// Moduli dell'hangar molto più cari
try{for(const M of HG_MOD){M.b=M.b*8;M.m=Math.max(M.m,1.6);}}catch(e){}

// ---------------- NEMICI DI OGNI GALASSIA ----------------
// Ogni galassia ha la sua fauna: nemici esclusivi che riprendono la forma di quelli base con colori e poteri propri.
const GAL_E={
 2:[ // Sombrero: magma e fuoco
  {k:'magma',base:'tank',w:3,def:{hp:70,sp:14,dmg:9,r:13,h:15,col:'#ff5a1f',shape:'square',coin:4,armor:0.3,split:1},n:'Golem di Magma',d:'Corazzato e rovente: quando cade si spacca in frammenti ardenti.'},
  {k:'ember',base:'zigzag',w:5,def:{hp:14,sp:54,dmg:3,r:7,h:9,col:'#ffb020',shape:'tri',coin:2,zig:1,dash:1},n:'Tizzone',d:'Schizza tra le fiamme a zig-zag e scatta di colpo verso la navicella.'},
  {k:'volcano',base:'mortar',w:8,def:{hp:34,sp:16,dmg:12,r:11,h:12,col:'#ff3d1f',shape:'square',coin:5,ranged:1,mortar:1,stop:240},n:'Vulcano',d:'Si ferma lontano e scaglia bombe di lava ad arco.'}],
 3:[ // Vortice: il Vuoto
  {k:'voidling',base:'ghost',w:3,def:{hp:22,sp:38,dmg:4,r:8,h:12,col:'#b06bff',shape:'diamond',coin:4,blink:1,ghostA:0.35},n:'Spettro del Vuoto',d:'Quasi invisibile, svanisce e ricompare più vicino.'},
  {k:'warden',base:'shield',w:5,def:{hp:60,sp:18,dmg:6,r:11,h:14,col:'#7a3dff',shape:'oct',coin:6,armor:0.55,heal:1},n:'Custode del Vuoto',d:'Corazza fortissima: cura gli alleati intorno a sé.'},
  {k:'rift',base:'spinner',w:8,def:{hp:30,sp:22,dmg:4,r:10,h:12,col:'#ff4dff',shape:'circle',coin:6,ranged:1,radial:1,stop:130},n:'Squarcio',d:'Apre crepe nello spazio e spara raffiche in tutte le direzioni.'}]};
try{for(const s in GAL_E)for(const E of GAL_E[s]){if(!ENEMY[E.k])ENEMY[E.k]=E.def;if(SHIP&&SHIP[E.base]&&!SHIP[E.k])SHIP[E.k]=SHIP[E.base];if(typeof SDR!=='undefined'&&SDR[E.base]&&!SDR[E.k])SDR[E.k]=SDR[E.base];if(typeof BEST!=='undefined'&&!BEST[E.k])BEST[E.k]={n:E.n,d:E.d};}}catch(e){console.error(e);}
function galOk(){return R&&!R.pvp&&!R.net&&!R.mp&&!R.rngW;}
// nell'ondata, una parte dei nemici viene sostituita dalla fauna della galassia (dal 35% fino al 50%)
(function(){const _nw=nextWave;nextWave=function(){const r=_nw.apply(this,arguments);try{if(galOk()&&GAL_E[R.sec]){const w=R.wave,av=GAL_E[R.sec].filter(E=>w>=E.w);
  if(av.length){const pr=Math.min(0.5,0.35+w*0.004);for(let i=0;i<R.spawnQ.length;i++){const k=R.spawnQ[i];if(k==='boss'||ENEMY[k].group)continue;if(Math.random()<pr)R.spawnQ[i]=av[Math.floor(Math.random()*av.length)].k;}
    const nw=av.find(E=>E.w===w);if(nw)for(let i=0;i<3&&i*2+1<R.spawnQ.length;i++)if(R.spawnQ[i*2+1]!=='boss')R.spawnQ[i*2+1]=nw.k;
    R.newKinds=new Set(R.spawnQ.filter(k=>!S.seenE[k]));try{showWavePreview(false);}catch(e){}}}}catch(e){console.error(e);}return r;};})();

// ---------------- CURVA DI DIFFICOLTÀ ----------------
// Dall'ondata 20 i nemici crescono un po' più in fretta (vita +9% e danno +6% per ondata in più, oltre al resto)
// e le élite diventano più frequenti: arrivati in alto il gioco diventa duro, ma ogni boss battuto regala un'ondata di respiro.
function diffK(w){return w>20?Math.pow(1.09,w-20):1;}
(function(){const _sp=spawn;spawn=function(k,x,y,hpO){const n0=R?R.enemies.length:0;const r=_sp.apply(this,arguments);
  try{if(galOk()&&R.enemies.length>n0){const e=R.enemies[R.enemies.length-1],w=R.wave;
    if(!hpO&&w>20){const f=diffK(w);e.hp*=f;e.maxHp*=f;e.dmg*=Math.pow(1.06,w-20);
      if(!e.elite&&!e.d.boss&&!e.d.group&&Math.random()<Math.min(0.12,(w-20)*0.004)){e.elite=1;e.hp*=3;e.maxHp*=3;e.sp*=0.9;e.lv+=4;}}}}catch(er){}return r;};})();
// ondata di respiro dopo ogni boss: un terzo di nemici in meno
(function(){const _nw=nextWave;nextWave=function(){const r=_nw.apply(this,arguments);try{if(galOk()&&R.wave>10&&R.wave%10===1){const q=R.spawnQ,n=Math.floor(q.length*0.67);q.length=n;R.waveTot=n;if(R.banner&&/^ERA/.test(R.banner.t||''))R.banner.s=(R.banner.s||'')+' · respiro';else R.banner={t:'ONDATA '+R.wave,c:'#7dff6a',l:1.8,s:'Respiro: ondata più leggera dopo il boss',sc:'#c8ffd0'};try{showWavePreview(false);}catch(e){}}}catch(e){}return r;};})();
// notizia nella casella di posta
try{if(Array.isArray(MAIL_LOCAL)&&!MAIL_LOCAL.find(m=>m.id==='p230'))MAIL_LOCAL.unshift({id:'p230',ic:'⚠️',t:'Novità 2.3: boss, galassie e Spazio live',from:"NABBINATOR'S STUDIO",ts:'2026-12-06b',
  b:"• 👹 I boss arrivano con un ingresso spettacolare e combattono in 3 fasi: anelli di proiettili, rinforzi e FURIA con cariche. Preparatevi!\n• 🌌 Ogni galassia ha i suoi nemici: Golem di Magma, Tizzoni e Vulcani a Sombrero; Spettri, Custodi e Squarci nel Vortice\n• 💰 Galassie: Sombrero ×10 difficoltà e ×5 premi, Vortice ×150 difficoltà e ×50 premi\n• 🛸 Hangar: ogni navicella ha il suo albero tecnologico e la sua scheda statistiche\n• 💬 Spazio live: dalla chat vedi le navicelle dei giocatori e i loro messaggi sopra la nave\n• 🔥 Scritte più spettacolari per le combo\n• Dopo ogni boss arriva un'ondata di respiro"});}catch(e){}

// ======================= v2.3 · BOSS: INGRESSO CINEMATOGRAFICO E 3 FASI =======================
// Ingresso: bande nere, allarme rosso, nastri di pericolo, nome del boss con effetto glitch e onda d'urto.
// Combattimento: vita ×2,5 e tre fasi. Fase 1 anelli di proiettili e raffiche mirate; fase 2 (sotto il 66%) evoca
// rinforzi; fase 3 FURIA (sotto il 33%) più veloce, anelli doppi a spirale e cariche telegrafate verso la navicella.
const BOSS_SUB={1:'Il primo guardiano della Frattura',2:'Sovrana delle fiamme di Sombrero',3:'Lo sguardo che divora le stelle'};
const BOSS_MIN={1:'fast',2:'ember',3:'voidling'};
function bossOk(){return R&&!R.pvp&&!R.net&&!R.mp&&!R.rngW&&!R.tut;}
// ingresso
(function(){const _nw=nextWave;nextWave=function(){const r=_nw.apply(this,arguments);try{if(bossOk()&&R.waveBoss){
  R.bossIntro={t:0,l:3.6,w:R.wave,lv:lvRange()[1]+5};R.spawnT=Math.max(R.spawnT,3.4);R.banner=null;try{clearTimeout(window.WPTO);clearTimeout(window.WPTO2);const wp=$('wavePrev');if(wp)wp.style.display='none';R.wpT=0;}catch(e){}buzz([60,80,60,80,200]);}}catch(e){console.error(e);}return r;};})();
// statistiche: più vita e danno
(function(){const _sp=spawn;spawn=function(k,x,y,hpO){const n0=R?R.enemies.length:0;const r=_sp.apply(this,arguments);try{if(bossOk()&&R.enemies.length>n0){const e=R.enemies[R.enemies.length-1];
  if(e.d.boss){const first=!R.enemies.some(o=>o!==e&&o.d.boss&&!o.dead&&o.bp!=null);const bk=Math.max(0,Math.min(1,(R.wave-10)/10));e.bk=bk;const hk=first?1.5+0.5*bk:1.4;e.hp*=hk;e.maxHp*=hk;e.dmg*=1.1;e.bslow=first?1:1.6;e.bp=1;e.bA=2.2;e.bB=3.2;e.bC=6;e.bD=4;e.bRot=0;ring(e.x,e.y,120,'#ff3355');ring(e.x,e.y,70,'#ffd54a');burst(e.x,e.y,'#ff3355',30,20);R.shake=Math.max(R.shake,12);R.flash=0.35;sfx('big');}}}catch(er){console.error(er);}return r;};})();
function bShot(e,a,v,dm){R.proj.push({k:'e',x:e.x,y:e.y,h:22,vx:Math.cos(a)*v,vy:Math.sin(a)*v,dmg:dm,l:3.2,boss:1});}
function bossTick(dt){if(R.bossIntro){R.bossIntro.t+=dt;const I=R.bossIntro;
    if(!I.s1&&I.t>0.05){I.s1=1;sfx('boss');R.shake=Math.max(R.shake,6);}if(!I.s2&&I.t>1.2){I.s2=1;sfx('boss');R.shake=Math.max(R.shake,8);}if(!I.s3&&I.t>2.4){I.s3=1;sfx('big');R.shake=Math.max(R.shake,14);R.flash=0.4;}
    if(I.t>=I.l){R.bossIntro=null;try{showWavePreview(false);}catch(e){}}}
  for(const e of R.enemies){if(e.dead||!e.d.boss||e.bp==null)continue;const f=e.hp/e.maxHp,ph=f>0.66?1:f>0.33?2:3,TG=tgtFor(e);
    if(ph>e.bp){e.bp=ph;R.shake=Math.max(R.shake,12);R.flash=0.3;ring(e.x,e.y,160,ph===3?'#ff1a3a':'#ffb020');burst(e.x,e.y,ph===3?'#ff1a3a':'#ffb020',36,24);sfx('boss');buzz([80,40,160]);
      R.annc={t:ph===3?'FURIA DEL BOSS!':'FASE 2',c:ph===3?'#ff2a4a':'#ffb020',l:1.6,boss:1};if(ph===3){e.sp*=1.4;e.bD=1.5;}e.bC=Math.min(e.bC,1);}
    // anelli
    e.bA-=dt;if(e.bA<=0){const n=[0,12,16,20][ph];e.bRot+=0.27;for(let i=0;i<n;i++){const a=e.bRot+i*Math.PI*2/n;const bd=e.dmg*(0.13+0.07*e.bk);bShot(e,a,125,bd);if(ph===3)bShot(e,a+Math.PI/n,90,bd);}e.bA=[0,3.8,3.2,2.5][ph]*e.bslow*(1.25-0.25*e.bk);ring(e.x,e.y,50,'#ff6b7f');}
    // raffica mirata
    e.bB-=dt;if(e.bB<=0){const a0=Math.atan2(TG.y-e.y,TG.x-e.x),n=[0,3,4,5][ph];for(let i=0;i<n;i++)bShot(e,a0+(i-(n-1)/2)*0.16,170+20*e.bk,e.dmg*(0.13+0.07*e.bk));e.bB=[0,3.0,2.5,2.0][ph]*e.bslow*(1.25-0.25*e.bk);sfx('shoot');}
    // rinforzi
    if(ph>=2){e.bC-=dt;if(e.bC<=0){const mk=ENEMY[BOSS_MIN[R.sec]]?BOSS_MIN[R.sec]:'fast';for(let i=0;i<4;i++){const a=i*Math.PI/2+Math.random();spawn(mk,e.x+Math.cos(a)*45,e.y+Math.sin(a)*45);}R.waveTot+=4;ring(e.x,e.y,90,'#c07bff');txt(e.x,e.y,'RINFORZI!','#c07bff',15,60);e.bC=(ph===3?8:10)*e.bslow;}}
    // carica (fase 3): avviso di 0,8 s, poi scatto
    if(ph===3){if(e.chg){e.chg.t+=dt;const C=e.chg;if(C.t>0.8&&C.t<=1.3){const d=dist(e.x,e.y,C.x,C.y);if(d>8){const k=Math.min(1,560*dt/d);e.x+=(C.x-e.x)*k;e.y+=(C.y-e.y)*k;}
          if(!C.hit){for(const tg of coopTargets())if(dist(e.x,e.y,tg.x,tg.y)<34){C.hit=1;dmgTo(tg,e.dmg*0.9,null);R.shake=Math.max(R.shake,14);ring(tg.x,tg.y,60,'#ff1a3a');}}}
        if(C.t>1.3){e.chg=null;ring(e.x,e.y,80,'#ff1a3a');}}
      else{e.bD-=dt;if(e.bD<=0){const a=Math.atan2(TG.y-e.y,TG.x-e.x),L=Math.min(320,dist(e.x,e.y,TG.x,TG.y)+60);e.chg={t:0,x:e.x+Math.cos(a)*L,y:e.y+Math.sin(a)*L,sx:e.x,sy:e.y};e.bD=7*e.bslow;sfx('boss');}}}}}
(function(){const _up=update;update=function(dt){const r=_up.apply(this,arguments);try{if(R&&!R.over&&!R.paused&&bossOk())bossTick(dt);}catch(e){console.error(e);}return r;};})();
// grafica: ingresso, aura di furia, linea di carica
(function(){const _dr=draw;draw=function(){const r=_dr.apply(this,arguments);try{if(!R||!bossOk())return r;g.save();g.setTransform(cv._d,0,0,cv._d,0,0);
  for(const e of R.enemies){if(e.dead||!e.d.boss||e.bp==null)continue;
    if(e.bp===3){const p=proj(e.x,6,e.y),pu=0.5+0.5*Math.sin(R.t*10);g.save();g.globalCompositeOperation='lighter';g.strokeStyle='rgba(255,30,60,'+(0.35+pu*0.4)+')';g.lineWidth=4;g.beginPath();g.ellipse(p[0],p[1],e.d.r*2.6*p[2],e.d.r*1.5*p[2],0,0,7);g.stroke();g.restore();}
    if(e.chg&&e.chg.t<=0.8){const a=proj(e.chg.sx,4,e.chg.sy),b=proj(e.chg.x,4,e.chg.y),k=e.chg.t/0.8;g.save();g.strokeStyle='rgba(255,30,60,'+(0.3+0.5*Math.abs(Math.sin(R.t*20)))+')';g.lineWidth=6+10*k;g.setLineDash([14,10]);g.lineDashOffset=-R.t*120;g.beginPath();g.moveTo(a[0],a[1]);g.lineTo(b[0],b[1]);g.stroke();g.setLineDash([]);g.restore();}}
  const I=R.bossIntro;if(I){const k=I.t,W=VW,H=VH,inn=Math.min(1,k/0.35),out=Math.max(0,Math.min(1,(I.l-k)/0.4)),a=Math.min(inn,out);
    // vignetta rossa che pulsa
    const pu=0.5+0.5*Math.sin(k*9);const vg=g.createRadialGradient(W/2,H/2,Math.min(W,H)*0.25,W/2,H/2,Math.max(W,H)*0.75);vg.addColorStop(0,'rgba(0,0,0,0)');vg.addColorStop(1,'rgba(200,0,30,'+(0.55*a*(0.6+0.4*pu))+')');g.fillStyle=vg;g.fillRect(0,0,W,H);
    g.fillStyle='rgba(0,0,0,'+(0.35*a)+')';g.fillRect(0,0,W,H);
    // bande nere
    const bh=H*0.12*a;g.fillStyle='#000';g.fillRect(0,0,W,bh);g.fillRect(0,H-bh,W,bh);
    // nastri di pericolo
    const tape=(y,dir)=>{g.save();g.globalAlpha=a;g.translate(0,y);g.fillStyle='#ffd54a';g.fillRect(0,-13,W,26);g.beginPath();g.rect(0,-13,W,26);g.clip();g.fillStyle='#111';const off=(k*90*dir)%40;for(let x=-60+off;x<W+60;x+=40){g.beginPath();g.moveTo(x,-13);g.lineTo(x+20,-13);g.lineTo(x+4,13);g.lineTo(x-16,13);g.closePath();g.fill();}
      g.fillStyle='#ffd54a';g.fillRect(W/2-92,-11,184,22);g.fillStyle='#111';g.font="bold 15px 'Russo One',sans-serif";g.textAlign='center';g.textBaseline='middle';g.fillText('⚠  ATTENZIONE  ⚠',W/2,1);g.restore();};
    tape(H*0.30,1);tape(H*0.61,-1);
    // nome del boss: zoom + glitch
    if(k>0.45){const kk=Math.min(1,(k-0.45)/0.5),sc=1+(1-kk)*(1-kk)*2.2,nm=BOSSN[R.sec]||'BOSS',gl=k<1.4||Math.random()<0.08?(Math.random()-0.5)*8:0;
      g.save();g.globalAlpha=a*kk;g.translate(W/2,H*0.48);g.scale(sc,sc);g.textAlign='center';g.textBaseline='middle';let fs=34;g.font=fs+"px 'Russo One',Impact,sans-serif";while(g.measureText(nm).width>W*0.86&&fs>16){fs-=2;g.font=fs+"px 'Russo One',Impact,sans-serif";}
      g.globalCompositeOperation='lighter';g.fillStyle='rgba(255,0,60,.8)';g.fillText(nm,gl-3,0);g.fillStyle='rgba(0,220,255,.7)';g.fillText(nm,-gl+3,0);g.globalCompositeOperation='source-over';
      g.lineWidth=6;g.strokeStyle='#000';g.strokeText(nm,0,0);g.shadowColor='#ff2a4a';g.shadowBlur=26;g.fillStyle='#fff';g.fillText(nm,0,0);g.shadowBlur=0;
      g.font="bold 12px 'Russo One',sans-serif";g.fillStyle='#ffd0d8';g.fillText((BOSS_SUB[R.sec]||'').toUpperCase(),0,fs*0.85);g.fillStyle='#ffd54a';g.fillText('BOSS · LV '+I.lv+' · ONDATA '+I.w,0,fs*0.85+18);g.restore();}
    // lampo finale
    if(k>2.4&&k<2.7){g.fillStyle='rgba(255,255,255,'+(1-(k-2.4)/0.3)*0.7+')';g.fillRect(0,0,W,H);}}
  g.restore();}catch(e){}return r;};})();

// ======================= v2.3 · SCRITTE ANIMATE (FURIA!, MASSACRO!, INARRESTABILE!…) =======================
// Le lettere entrano una alla volta con rimbalzo, il testo ha un gradiente luminoso, raggi rotanti e scintille dietro,
// il contatore della combo sale e alla fine la scritta esplode verso l'osservatore.
function annTake(){if(!R||!R.annc||R.annc._x)return;const a=R.annc;R.annc=null;
  const sp=[];for(let i=0;i<26;i++){const an=Math.random()*Math.PI*2,v=90+Math.random()*220;sp.push({a:an,v,s:1.5+Math.random()*2.5,d:Math.random()*0.15});}
  R.ann2={t:a.t,c:a.c||'#ffd54a',n:a.n||0,boss:!!a.boss,age:0,l:a.boss?1.9:1.7,sp};}
(function(){const _up=update;update=function(dt){const r=_up.apply(this,arguments);try{if(R){annTake();if(R.ann2){R.ann2.age+=dt;if(R.ann2.age>=R.ann2.l)R.ann2=null;}}}catch(e){}return r;};})();
function annDraw(){const A=R.ann2;if(!A)return;const k=A.age,L=A.l,W=VW,H=VH,cx=W/2,cy=H*(A.boss?0.36:0.7),out=k>L-0.32?(k-(L-0.32))/0.32:0;
  g.save();g.translate(cx,cy);
  // raggi rotanti
  const ra=Math.min(1,k/0.2)*(1-out);g.save();g.globalCompositeOperation='lighter';g.rotate(k*1.4);for(let i=0;i<14;i++){g.rotate(Math.PI*2/14);const gr=g.createLinearGradient(0,0,150,0);gr.addColorStop(0,A.c);gr.addColorStop(1,'rgba(0,0,0,0)');g.globalAlpha=0.28*ra;g.fillStyle=gr;g.beginPath();g.moveTo(0,0);g.lineTo(160,-9);g.lineTo(160,9);g.closePath();g.fill();}g.restore();
  // scintille
  g.save();g.globalCompositeOperation='lighter';for(const p of A.sp){const t=Math.max(0,k-p.d);if(t<=0)continue;const d=p.v*t*(1-t*0.35),al=Math.max(0,1-t/1.2);g.globalAlpha=al;g.fillStyle=A.c;g.beginPath();g.arc(Math.cos(p.a)*d,Math.sin(p.a)*d*0.6,p.s,0,7);g.fill();}g.restore();
  // testo lettera per lettera
  const txt=A.t,ch=[...txt];let fs=A.boss?34:36;g.font=fs+"px 'Russo One',Impact,sans-serif";while(g.measureText(txt).width>W*0.9&&fs>18){fs-=2;g.font=fs+"px 'Russo One',Impact,sans-serif";}
  const ws=ch.map(c=>g.measureText(c).width),tw=ws.reduce((a,b)=>a+b,0);let x=-tw/2;
  const shk=k<0.35?(0.35-k)*14:0,big=1+out*0.8;g.scale(big,big);g.globalAlpha=1-out;g.rotate(-0.05+Math.sin(k*3)*0.015);
  const grd=g.createLinearGradient(0,-fs*0.6,0,fs*0.4);grd.addColorStop(0,'#ffffff');grd.addColorStop(0.45,A.c);grd.addColorStop(1,shade(A.c));
  for(let i=0;i<ch.length;i++){const d=i*0.035,t=Math.max(0,k-d),e=t<=0?0:elastic(Math.min(1,t/0.42)),y=(1-Math.min(1,t/0.25))*-40+Math.sin(k*8+i*0.7)*2*(1-out);
    if(e>0){g.save();g.translate(x+ws[i]/2+(Math.random()-0.5)*shk,y+(Math.random()-0.5)*shk);g.scale(e,e);g.rotate((1-Math.min(1,t/0.3))*0.6*(i%2?1:-1));
      g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';g.lineWidth=7;g.strokeStyle='rgba(0,0,0,.85)';g.strokeText(ch[i],0,0);g.shadowColor=A.c;g.shadowBlur=24;g.fillStyle=grd;g.fillText(ch[i],0,0);g.shadowBlur=0;
      g.globalCompositeOperation='lighter';g.globalAlpha=Math.max(0,0.6-t*1.5)*(1-out);g.fillStyle='#fff';g.fillText(ch[i],0,0);g.restore();}
    x+=ws[i];}
  // sottolineatura che si allunga
  const ul=Math.min(1,Math.max(0,(k-0.25)/0.3));if(ul>0){g.globalAlpha=(1-out);g.fillStyle=A.c;g.shadowColor=A.c;g.shadowBlur=12;g.fillRect(-tw/2*ul,fs*0.55,tw*ul,4);g.shadowBlur=0;}
  // contatore combo
  if(A.n){const c=Math.min(A.n,Math.round(A.n*Math.min(1,k/0.45)));g.globalAlpha=1-out;g.font="bold 16px 'Russo One',sans-serif";g.textAlign='center';g.lineWidth=4;g.strokeStyle='#000';const s='×'+c+' COMBO';g.strokeText(s,0,fs*0.55+22);g.fillStyle='#fff';g.fillText(s,0,fs*0.55+22);}
  g.restore();}
function elastic(t){if(t<=0)return 0;if(t>=1)return 1;return Math.pow(2,-10*t)*Math.sin((t*10-0.75)*(Math.PI*2/3))+1;}
function shade(hex){try{const v=parseInt(hex.slice(1),16),r=(v>>16)&255,g2=(v>>8)&255,b=v&255,f=0.55;return 'rgb('+Math.round(r*f)+','+Math.round(g2*f)+','+Math.round(b*f)+')';}catch(e){return hex;}}
(function(){const _dr=draw;draw=function(){const r=_dr.apply(this,arguments);try{if(R&&R.ann2){g.save();g.setTransform(cv._d,0,0,cv._d,0,0);annDraw();g.restore();}}catch(e){}return r;};})();

// ======================= v2.3 · SPAZIO LIVE: i messaggi della chat sopra le navicelle =======================
// Dalla chat globale si apre lo Spazio live: le navicelle di chi scrive volano con la loro skin e il loro modello,
// e ogni messaggio appare in un fumetto sopra la nave. Toccando una nave vedi la sua skin (e dove ottenerla).
// Ogni messaggio porta con sé skin, modello e fazione di chi lo scrive.
(function(){const _fr=fsReq;fsReq=async function(path,opt){try{if(path==='/chat'&&opt&&opt.method==='POST'&&opt.body){const b=JSON.parse(opt.body);b.fields=b.fields||{};
  b.fields.sk={stringValue:String(S.skin||'classic')};b.fields.md={stringValue:String(S.model||'stealth')};b.fields.fc={stringValue:String(S.fac||'')};opt.body=JSON.stringify(b);}}catch(e){}return _fr.apply(this,arguments);};})();
(function(){const _cp=chParse;chParse=function(d){const m=_cp.apply(this,arguments);try{const f=d.fields||{};m.sk=fv(f.sk)||'classic';m.md=fv(f.md)||'stealth';m.fc=fv(f.fc)||'';}catch(e){}return m;};})();
// pulsante nella chat
(function(){const _oc=openChat;openChat=function(){const r=_oc.apply(this,arguments);try{const box=document.querySelector('#ovBox .chBox');if(box&&!$('lvOpen'))box.insertAdjacentHTML('afterbegin','<button class="lvOpen" id="lvOpen" onclick="openLive()"><span>🛸</span><b>SPAZIO LIVE</b><small>Guarda le navicelle e i messaggi dei giocatori</small><i>›</i></button>');}catch(e){}return r;};})();
const LV={raf:0,ships:{},seen:{},t0:0,sel:null};
function lvFacCol(f){try{return FACS[f]?FACS[f].c||FACS[f].col||'#5ff1ff':'#9fb4d0';}catch(e){return '#9fb4d0';}}
function lvRoster(){const now=Date.now(),bl=S.chBlock||[];const by={};
  for(const m of CH.msgs){if(bl.includes(m.uid))continue;by[m.uid]=m;}
  let list=Object.values(by).sort((a,b)=>String(b.t).localeCompare(String(a.t))).slice(0,7);
  const me=FB&&FB.uid;if(!list.find(m=>m.uid===me))list.unshift({uid:me||'me',n:mpName(),sk:S.skin||'classic',md:S.model||'stealth',fc:S.fac||'',txt:'',t:''});
  else{const mm=list.find(m=>m.uid===me);mm.sk=S.skin||mm.sk;mm.md=S.model||mm.md;}
  list.forEach((m,i)=>{let s=LV.ships[m.uid];if(!s){s=LV.ships[m.uid]={x:0.2+Math.random()*0.6,y:0.25+Math.random()*0.5,ph:Math.random()*6,a:-0.6+Math.random()*1.2};}
    s.m=m;s.i=i;
    if(m.txt&&m.id&&!LV.seen[m.id]){LV.seen[m.id]=1;const fresh=LV.t0&&performance.now()-LV.t0>1500;const age=Date.parse(m.t)?now-Date.parse(m.t):0;if(fresh||age<180000){s.bub={txt:chClean(m.txt),t:performance.now(),pop:1};}}});
  const keep=new Set(list.map(m=>m.uid));for(const k in LV.ships)if(!keep.has(k))delete LV.ships[k];
  // posizioni: distribuite sullo schermo
  const n=list.length,cols=n<=3?n:n<=6?3:4;list.forEach((m,i)=>{const s=LV.ships[m.uid],r=Math.floor(i/cols),c=i%cols,rows=Math.ceil(n/cols),inRow=Math.min(cols,n-r*cols);s.tx=(c+0.5)/inRow;s.ty=(r+0.6)/(rows+0.2);});}
function openLive(){if(R)return;sfx('click');clearInterval(CH.timer);
  modal(`<div class="lvBox"><div class="lvHead"><button class="hgBack" onclick="lvClose();openChat()">‹</button><div style="flex:1"><div class="goTag">Chat globale</div><div class="hgTitle">🛸 Spazio live</div></div><span class="lvOn" id="lvCount"></span></div>
    <div class="lvStage"><canvas id="lvCv"></canvas><div class="lvHint" id="lvHint">Tocca una navicella per vedere la sua skin</div></div>
    <div class="small" id="chErr" style="min-height:16px;color:#ff4d6d"></div>
    <form class="chForm" onsubmit="event.preventDefault();lvSend()"><input id="chIn" maxlength="200" autocomplete="off" placeholder="Scrivi: apparirà sopra la tua navicella…"><button class="b3 red" type="submit">➤</button></form>
    <button class="b3" style="width:100%;margin-top:8px" onclick="lvClose();hideModal()">Chiudi</button></div>`);
  LV.t0=performance.now();LV.sel=null;const cvp=$('lvCv');cvp.addEventListener('click',lvTap);
  chFetch().then(()=>lvRoster()).catch(()=>{const e=$('chErr');if(e)e.textContent='📡 Server non raggiungibile: riprova tra poco.';lvRoster();});
  lvRoster();CH.timer=setInterval(()=>{if(!$('lvCv')){clearInterval(CH.timer);return;}if(document.hidden)return;chFetch().then(n=>{if(n)lvRoster();}).catch(()=>{});},3000);
  cancelAnimationFrame(LV.raf);let last=0;const loop=ts=>{if(!$('lvCv')){LV.raf=0;return;}LV.raf=requestAnimationFrame(loop);if(ts-last<33)return;last=ts;lvDraw(ts/1000);};LV.raf=requestAnimationFrame(loop);}
function lvClose(){cancelAnimationFrame(LV.raf);LV.raf=0;clearInterval(CH.timer);}
async function lvSend(){const before=CH.msgs.length;await chSend();lvRoster();const me=FB&&FB.uid,s=LV.ships[me];const inp=$('chIn');
  if(s&&CH.msgs.length>before){const m=CH.msgs.filter(x=>x.uid===me).pop();if(m){LV.seen[m.id]=1;s.bub={txt:chClean(m.txt),t:performance.now(),pop:1};}}}
function lvTap(ev){const cvp=$('lvCv');const r=cvp.getBoundingClientRect(),x=(ev.clientX-r.left)/r.width,y=(ev.clientY-r.top)/r.height;let best=null,bd=0.12;
  for(const k in LV.ships){const s=LV.ships[k],d=Math.hypot(s.x-x,(s.y-y)*0.8);if(d<bd){bd=d;best=k;}}
  LV.sel=best;const h=$('lvHint');if(!h)return;if(!best){h.innerHTML='Tocca una navicella per vedere la sua skin';return;}
  const m=LV.ships[best].m,sk=SKINS.find(k=>k.id===m.sk)||SKINS[0],md=MODELS.find(x=>x.id===m.md)||MODELS[0],mine=best===(FB&&FB.uid),own=sk.req&&sk.req();sfx('click');
  const rar=sk.rar&&RAR[sk.rar]?`<i style="color:${RAR[sk.rar].c}">${RAR[sk.rar].n}</i> `:'';
  h.innerHTML=`<b>${esc(m.n)}</b> · ${md.n||'Navicella'} · skin ${rar}<b>${sk.n}</b> ${sk.e||''}${!mine&&sk.cost&&!own?` <button class="lvGet" onclick="lvClose();hideModal();go('sTower')">Ottienila ✦ ${sk.cost}</button>`:''}`;}
function lvDraw(t){const cvp=$('lvCv');if(!cvp)return;const d=Math.min(2,devicePixelRatio||1),W=cvp.clientWidth,H=cvp.clientHeight;if(cvp.width!==Math.round(W*d)||cvp.height!==Math.round(H*d)){cvp.width=Math.round(W*d);cvp.height=Math.round(H*d);}
  const x=cvp.getContext('2d');x.setTransform(d,0,0,d,0,0);
  // sfondo: nebulosa e stelle
  const bg=x.createLinearGradient(0,0,0,H);bg.addColorStop(0,'#0a0820');bg.addColorStop(1,'#1a0c34');x.fillStyle=bg;x.fillRect(0,0,W,H);
  for(let i=0;i<70;i++){const sx=(i*97.3+t*(4+i%5))%W,sy=(i*53.7)%H;x.globalAlpha=0.3+0.7*Math.abs(Math.sin(t*1.5+i));x.fillStyle='#fff';x.fillRect(sx,sy,i%7?1:2,i%7?1:2);}x.globalAlpha=1;
  const neb=x.createRadialGradient(W*0.7,H*0.3,10,W*0.7,H*0.3,W*0.7);neb.addColorStop(0,'rgba(160,60,255,.22)');neb.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=neb;x.fillRect(0,0,W,H);
  const ks=Object.keys(LV.ships);const c=$('lvCount');if(c)c.textContent='● '+ks.length+' in volo';
  const og=g,old={...CAM},oR=R,osx=shX,osy=shY;
  try{R=null;shX=shY=0;g=x;const sc=Math.min(1,W/380)*(ks.length>5?0.6:0.72);const placed=[];
    for(const k of ks){const s=LV.ships[k];s.x+=(s.tx-s.x)*0.04;s.y+=(s.ty-s.y)*0.04;const px=s.x*W+Math.sin(t*0.7+s.ph)*8,py=s.y*H+Math.sin(t*1.3+s.ph)*6;s.sx=px;s.sy=py;
      CAM.SX=px;CAM.SY=py+18*sc;CAM.F=585*1.15*sc;
      if(LV.sel===k){x.save();x.strokeStyle='#ffd54a';x.lineWidth=2;x.globalAlpha=0.6+0.4*Math.sin(t*6);x.beginPath();x.ellipse(px,py+14*sc,36*sc,14*sc,0,0,7);x.stroke();x.restore();}
      try{drawTower(s.a+Math.sin(t*0.5+s.ph)*0.25,'#5ff1ff',false,0,t+s.ph,{shots:3,aim:s.a,hpLv:14,skin:s.m.sk,model:s.m.md});}catch(e){}}
    // nomi e fumetti sopra
    for(const k of ks){const s=LV.ships[k],m=s.m,fc=lvFacCol(m.fc),me=k===(FB&&FB.uid);x.font="bold 11px 'Russo One',sans-serif";x.textAlign='center';x.textBaseline='middle';
      const nm=(me?'⭐ ':'')+(m.n||'Giocatore').slice(0,16);const tw=x.measureText(nm).width+12;x.fillStyle='rgba(0,0,0,.6)';rr2(x,s.sx-tw/2,s.sy+30*sc,tw,16,8);x.fill();x.fillStyle=fc;x.fillText(nm,s.sx,s.sy+38*sc);
      const B=s.bub;if(B){const age=(performance.now()-B.t)/1000,life=9;if(age>life){s.bub=null;continue;}
        const a=Math.min(1,age*5)*Math.min(1,(life-age)/0.6),pop=age<0.25?0.6+0.4*Math.sin(age/0.25*Math.PI/2)*1.15:1;
        const words=B.txt.split(' '),lines=[];let cur='';x.font="12px 'Inter',system-ui,sans-serif";for(const w0 of words){const tst=cur?cur+' '+w0:w0;if(x.measureText(tst).width>118&&cur){lines.push(cur);cur=w0;}else cur=tst;}if(cur)lines.push(cur);const ls=lines.slice(0,3);if(lines.length>3)ls[2]=ls[2].slice(0,-1)+'…';
        const bw=Math.max(...ls.map(l=>x.measureText(l).width))+16,bh=ls.length*15+10,bx=Math.min(W-bw/2-4,Math.max(bw/2+4,s.sx)),by0=s.sy-40*sc-bh;let by=by0;for(let it=0;it<6;it++){const hitR=placed.find(p=>Math.abs(p.x-bx)<(p.w+bw)/2+4&&Math.abs(p.y-by)<(p.h+bh)/2+4);if(!hitR)break;by=hitR.y-bh-6;}by=Math.max(4,by);placed.push({x:bx,y:by,w:bw,h:bh});
        x.save();x.globalAlpha=a;x.translate(bx,by+bh);x.scale(pop,pop);x.translate(-bx,-(by+bh));
        x.fillStyle='rgba(255,255,255,.96)';x.shadowColor=fc;x.shadowBlur=12;rr2(x,bx-bw/2,by,bw,bh,10);x.fill();x.shadowBlur=0;x.beginPath();x.moveTo(s.sx-6,by+bh);x.lineTo(s.sx+6,by+bh);x.lineTo(s.sx,Math.max(by+bh+8,by0+bh+8));x.closePath();x.fill();
        x.fillStyle='#1a1430';x.textAlign='center';ls.forEach((l,i)=>x.fillText(l,bx,by+12+i*15));x.restore();}}}
  finally{Object.assign(CAM,old);R=oR;shX=osx;shY=osy;g=og;}}
function rr2(x,X,Y,w,h,r){x.beginPath();x.moveTo(X+r,Y);x.arcTo(X+w,Y,X+w,Y+h,r);x.arcTo(X+w,Y+h,X,Y+h,r);x.arcTo(X,Y+h,X,Y,r);x.arcTo(X,Y,X+w,Y,r);x.closePath();}

// ======================= v2.3 · STATISTICHE DELLA NAVICELLA AL TOCCO =======================
// Nel menu Navicella, toccando un modello si apre la sua scheda con le statistiche attuali a inizio partita
// (albero, moduli, fazione e maestria inclusi) e l'abilità speciale.
function shipStatsNow(id){const R0=R;let st=null;try{R={L:{},mods:S.mods.eq.slice(),wave:1,startW:1,sec:S.sector||1,msShip:id};st=calc();}catch(e){st=null;}finally{R=R0;}
  if(!st)return null;let b={dmg:1,hp:1,aspd:1,cd:1};try{b=msBonus(msS(id));}catch(e){}
  let fk=null;try{fk=FACS[S.fac]&&FACS[S.fac].k;}catch(e){}
  const fd=fk==='dmg'?1.06:1,fh=fk==='hp'?1.06:1,fa=fk==='aspd'?1.05:1;
  return {dmg:st.dmg*b.dmg*fd,aspd:st.aspd*(b.aspd||1)*fa,hp:st.maxHp*b.hp*fh,range:st.range,regen:st.regen,armor:st.armor,crit:st.crit,critM:st.critM,shots:st.shots,pierce:st.pierce,shield:st.shieldMax,cd:b.cd||1};}
function shipStats(id){const m=MODELS.find(x=>x.id===id);if(!m)return;const s=shipStatsNow(id),A=(typeof ABIL!=='undefined'&&ABIL[id])||null;let M=null;try{M=msS(id);}catch(e){}
  const ok=!m.req||m.req(),sel=(S.model||'stealth')===id;if(!s){toast('🚀 '+m.n);return;}
  const rows=[['⚔️','Danno per colpo',fmtD?fmtD(s.dmg):Math.round(s.dmg)],['⏩','Colpi al secondo',s.aspd.toFixed(2)],['🔥','Danno al secondo',fmtD?fmtD(s.dmg*s.aspd*s.shots):Math.round(s.dmg*s.aspd*s.shots)],['❤️','Vita',fmt(Math.round(s.hp))],
    ['🎯','Gittata',Math.round(s.range)],['💉','Rigenerazione',s.regen?s.regen.toFixed(1)+'/s':'—'],['🛡','Armatura',s.armor?Math.round(s.armor*100)+'%':'—'],['🎲','Critico',s.crit?Math.round(s.crit*100)+'% ×'+s.critM:'—'],
    ['✳️','Colpi per raffica',s.shots],['➹','Perforazione',s.pierce||'—'],['🔰','Scudo',s.shield?fmt(Math.round(s.shield)):'—'],['⭐','Maestria',M?'Lv '+M.lv+(M.st?' · '+'★'.repeat(Math.min(5,M.st)):''):'—']];
  modal(`<div class="hgM"><div class="hgHead"><div style="flex:1"><div class="goTag">${sel?'In uso':ok?'Disponibile':'Bloccata'}</div><div class="hgTitle">🚀 ${m.n}</div></div></div>
    <div class="hgScroll"><div class="hgHero"><div class="hgBig"><img src="${modelThumb(id)}" alt=""></div><div class="hgStats">${rows.map(x=>`<div><span>${x[0]}</span><small>${x[1]}</small><b>${x[2]}</b></div>`).join('')}</div></div>
    ${A?`<div class="hgSec">${A.e} Abilità · ${A.n}</div><p class="hgSub">${A.d}${A.cd?` <b>Ricarica ${Math.round(A.cd*s.cd)} s</b>`:''}</p>`:''}
    <p class="hgSub">Valori a inizio partita con albero, moduli montati, fazione e maestria di questa nave. In partita crescono con i potenziamenti.</p></div>
    <div class="row" style="gap:8px;margin-top:10px">${ok&&!sel?`<button class="b3 gold" style="flex:1" onclick="hideModal();S.model='${id}';save();renderTower();toast('🚀 Modello ${m.n.replace(/'/g,'')} selezionato')">Usa questa nave</button>`:''}<button class="b3" style="flex:1" onclick="hideModal()">Chiudi</button></div></div>`);}
// tocco su un modello: se è sbloccato apre la scheda (da lì la scegli); se è bloccato resta il comportamento di prima
(function(){const _pm=pickModel;pickModel=function(id){const m=MODELS.find(x=>x.id===id);if(m&&(!m.req||m.req())){sfx('click');shipStats(id);return;}return _pm.apply(this,arguments);};})();

// ======================= v2.4 · AFK, XP, SBLOCCO HANGAR, MISSIONI DELLA SCORTA, SPAZIO LIVE ONLINE, ICONE =======================

// ---------------- AFK più lento ----------------
// La raccolta AFK vale circa un terzo di prima (2 ore ≈ pochi minuti di gioco attivo) e dà 1 nucleo ogni 2 ore.
(function(){const _ar=afkRate;afkRate=function(){return _ar.apply(this,arguments)*0.35;};
  const _ap=afkPending;afkPending=function(){const p=_ap.apply(this,arguments);try{p.n=S.st.bosses>0?Math.floor(p.m/120):0;}catch(e){}return p;};})();

// ---------------- Niente XP a chi perde ----------------
// PvP (in locale e online, Duello compreso) e missioni della campagna fallite: chi perde non guadagna XP
// del profilo né XP della navicella. Le partite libere restano come prima (lì non c'è un vincitore).
function xpSnap(){return {xp:S.prof.xp,ms:JSON.stringify(S.ms||{})};}
function xpUndo(sn,why){S.prof.xp=sn.xp;try{S.ms=JSON.parse(sn.ms);}catch(e){}save();
  setTimeout(()=>{try{const box=document.querySelector('#ovBox .goBox');if(!box)return;box.querySelectorAll('.msGo').forEach(x=>x.remove());
    box.querySelectorAll('.goTile').forEach(t=>{const sp=t.querySelector('span'),b=t.querySelector('b');if(sp&&b&&/XP/.test(sp.textContent)){b.textContent='+0';sp.textContent='XP';}});
    const ti=box.querySelector('.goTitle');if(ti&&!box.querySelector('.noXp'))ti.insertAdjacentHTML('afterend',`<div class="noXp">${why}</div>`);}catch(e){}},80);}
(function(){const _pe=pvpEnd;pvpEnd=function(){cupsInit();const w0=S.cups.pvpW,l0=S.cups.pvpL,sn=xpSnap();const r=_pe.apply(this,arguments);try{if(S.cups.pvpW===w0&&S.cups.pvpL>l0)xpUndo(sn,'Sconfitta: niente XP');}catch(e){}return r;};
  const _ne=netEnd;netEnd=function(f){cupsInit();const w0=S.cups.pvpW,l0=S.cups.pvpL,sn=xpSnap();const r=_ne.apply(this,arguments);try{if(S.cups.pvpW===w0&&S.cups.pvpL>l0)xpUndo(sn,'Sconfitta: niente XP');}catch(e){}return r;};
  const _fr=finishRun;finishRun=function(){const fail=!!(R&&R.mis&&!R.mis.done&&!R.over),sn=xpSnap();const r=_fr.apply(this,arguments);try{if(fail)xpUndo(sn,'Missione fallita: niente XP');}catch(e){}return r;};})();

// ---------------- Sblocco dell'Hangar: 1.000 nemici distrutti e 4.000 frammenti ----------------
const HG_UNLOCK={kills:1000,frag:4000};
function hgOpen(){if(S.hgOpen)return true;try{const H=S.hg&&S.hg.u;if(H&&Object.values(H).some(u=>Object.keys(u).some(k=>k!=='_v2'&&(u[k]|0)>0))){S.hgOpen=1;return true;}if(S.hg&&S.hg.m&&Object.values(S.hg.m).some(v=>v>0)){S.hgOpen=1;return true;}}catch(e){}return false;}
function hgKills(){return (S.st&&S.st.kills)|0;}
function hgLockModal(){const k=hgKills(),okK=k>=HG_UNLOCK.kills,okF=S.frag>=HG_UNLOCK.frag;
  modal(`<div class="hgM"><div class="hgHead"><div><div class="goTag">Struttura bloccata</div><div class="hgTitle">🛸 Hangar della Scorta</div></div><span class="pill frag">◇ ${fmt(S.frag)}</span></div>
    <div class="hgLock"><div class="hgLockIc">🔒</div><p>L'Hangar ospita le navicelle di scorta che volano accanto alla tua torre. Per costruirlo servono:</p>
      <div class="hgReq ${okK?'ok':''}"><span>💥</span><b>Nemici distrutti</b><em>${fmt(Math.min(k,HG_UNLOCK.kills))} / ${fmt(HG_UNLOCK.kills)}</em><i style="width:${Math.min(100,k/HG_UNLOCK.kills*100)}%"></i></div>
      <div class="hgReq ${okF?'ok':''}"><span>◇</span><b>Frammenti</b><em>${fmt(Math.min(S.frag,HG_UNLOCK.frag))} / ${fmt(HG_UNLOCK.frag)}</em><i style="width:${Math.min(100,S.frag/HG_UNLOCK.frag*100)}%"></i></div>
      <p class="hgSub">Dopo la costruzione, ogni navicella si sblocca completando la sua missione della scorta.</p></div>
    <button class="b3 ${okK&&okF?'gold':''}" style="width:100%" ${okK&&okF?'':'disabled'} onclick="hgBuild()">${okK&&okF?'🛠 Costruisci l\'Hangar · ◇ '+fmt(HG_UNLOCK.frag):'Requisiti non raggiunti'}</button>
    <button class="b3" style="width:100%;margin-top:8px" onclick="hideModal()">Chiudi</button></div>`);}
function hgBuild(){if(hgKills()<HG_UNLOCK.kills||S.frag<HG_UNLOCK.frag)return;S.frag-=HG_UNLOCK.frag;S.hgOpen=1;save();sfx('evolve');buzz([40,60,120]);toast('🛸 Hangar costruito! Completa le missioni della scorta per sbloccare le navicelle');openHangar();hgHome();}

// ---------------- Missioni della scorta: ogni navicella si sblocca con la sua missione ----------------
const HG_MIS={
 tSoldier:{n:'Prima pattuglia',d:'Raggiungi l\'ondata 15',ic:'🛩️',v:()=>hgBest(),goal:15},
 tCollector:{n:'Operazione recupero',d:'Distruggi 2.000 nemici in totale',ic:'🧲',v:()=>hgKills(),goal:2000},
 tGunner:{n:'Linea di fuoco',d:'Sconfiggi 5 boss',ic:'🔫',v:()=>(S.st.bosses|0),goal:5},
 tArty:{n:'Bombardamento a tappeto',d:'Distruggi 5.000 nemici in totale',ic:'💥',v:()=>hgKills(),goal:5000},
 tSniper:{n:'Occhio di falco',d:'Raggiungi l\'ondata 35',ic:'🔭',v:()=>hgBest(),goal:35}};
function hgBest(){let b=0;for(const k in (S.best||{}))b=Math.max(b,S.best[k]|0);return b;}
function hgMisDone(id){return !!(S.hgMis&&S.hgMis[id]);}
function hgSync(){S.hgMis=S.hgMis||{};for(const id in HG_MIS)S.tree['hgm_'+id]=hgMisDone(id)?1:0;}
try{for(const it of SHOP)if(it.cat==='tru'&&HG_MIS[it.id]&&!it._r24){it._r24=1;it.req='hgm_'+it.id;}}catch(e){}
// le truppe bloccate dalla missione dell'Hangar non hanno un nodo nell'albero: senza questa voce la scheda «Truppe» andava in errore e restava vuota
try{for(const id in HG_MIS)if(!TN['hgm_'+id])TN['hgm_'+id]={id:'hgm_'+id,n:'HGM:'+HG_MIS[id].n};
  const _bs=buildShop;buildShop=function(){_bs.apply(this,arguments);const el=$('shop');if(el&&el.innerHTML.indexOf('HGM:')>=0)el.innerHTML=el.innerHTML.replace(/Evolvi "HGM:([^"]*)"/g,'🛸 Missione Hangar: $1');};}catch(e){}
try{const D={barracks:'Prepara l\'Hangar: necessario per Caccia, Cannonieri e Raccoglitore (si sbloccano con le missioni dell\'Hangar).',artillery:'Necessario per i Bombardieri (si sbloccano con la loro missione dell\'Hangar).',snipers:'Necessario per i Cecchini (si sbloccano con la loro missione dell\'Hangar).'};for(const n of TREE)if(D[n.id])n.d=D[n.id];}catch(e){}
try{hgSync();}catch(e){}
(function(){const _ld=typeof load==='function'?load:null;if(_ld)load=function(){const r=_ld.apply(this,arguments);try{hgSync();}catch(e){}return r;};})();
function hgUnlocked(q){return T(q.req)>0&&hgMisDone(q.id);}
function hgMisCan(id){const q=HG_SQ.find(x=>x.id===id),M=HG_MIS[id];return hgOpen()&&T(q.req)>0&&M.v()>=M.goal&&!hgMisDone(id);}
function hgMisClaim(id){if(!hgMisCan(id))return;S.hgMis=S.hgMis||{};S.hgMis[id]=1;hgSync();save();const q=HG_SQ.find(x=>x.id===id);sfx('badge');buzz([60,40,140]);toast('🚀 '+q.n+' sbloccati! Ora puoi schierarli in partita');openHangar();hgHome();}
// scheda della navicella bloccata: mostra la missione
(function(){const _sc=hgSqCard;hgSqCard=function(q){if(hgMisDone(q.id))return _sc.apply(this,arguments);const T0=TROOP[q.id],M=HG_MIS[q.id],v=M.v(),treeOk=T(q.req)>0,can=hgMisCan(q.id);
  if(HG_IMG[q.id]==null)HG_IMG[q.id]=hgSprite(q.id);const img=HG_IMG[q.id]?`<img src="${HG_IMG[q.id]}" alt="">`:`<span>${q.ic}</span>`;
  return `<div class="hgCard mis ${can?'ready':''}" style="--c:${T0.col}"><div class="hgPic">${img}<div class="hgRk">🔒</div></div><div class="hgBody">
    <div class="hgN">${q.n}<small>Missione</small></div><div class="hgMisT">${M.ic} <b>${M.n}</b> · ${M.d}</div>
    <div class="hgBar"><i style="width:${Math.min(100,v/M.goal*100)}%"></i><span>${fmt(Math.min(v,M.goal))} / ${fmt(M.goal)}</span></div>
    ${!treeOk?`<div class="hgD">Prima sblocca «${(TN[q.req]||{}).n||q.req}» in 🧬 Evoluzioni</div>`:can?`<button class="b3 gold hgClaim" onclick="hgMisClaim('${q.id}')">🚀 Completa la missione e sblocca</button>`:`<div class="hgD">Completa la missione per schierarli in partita</div>`}</div></div>`;};})();
(function(){const _oh=openHangar;openHangar=function(){if(R)return;if(!hgOpen()){sfx('click');return hgLockModal();}return _oh.apply(this,arguments);};
  const _hs=hgShip;hgShip=function(id){if(!hgMisDone(id))return openHangar();return _hs.apply(this,arguments);};})();
(function(){const _hh=hgHome;hgHome=function(){_hh.apply(this,arguments);try{if(hgOpen()){const n=Object.keys(HG_MIS).filter(hgMisCan).length,i=$('hgInfo');if(n&&i){i.textContent=n+' missione'+(n>1?'i':'')+' da completare!';const c=$('hgCard');if(c)c.classList.add('hgReady');const v=$('hgVal');if(v)v.innerHTML='<i class="hgDot">▲</i> Missioni';}return;}
    const i=$('hgInfo'),v=$('hgVal'),c=$('hgCard');const k=hgKills();if(i)i.textContent=`🔒 ${fmt(Math.min(k,HG_UNLOCK.kills))}/${fmt(HG_UNLOCK.kills)} nemici · ◇ ${fmt(HG_UNLOCK.frag)}`;
    const ok=k>=HG_UNLOCK.kills&&S.frag>=HG_UNLOCK.frag;if(v)v.innerHTML=ok?'<i class="hgDot">▲</i> Costruisci':'🔒';if(c)c.classList.toggle('hgReady',ok);}catch(e){}};})();
try{hgHome();}catch(e){}

// ---------------- Spazio live: solo chi è online, e profilo al tocco ----------------
// Il profilo pubblico porta anche skin, modello, fazione, gilda e qualche statistica.
(function(){const _fr=fsReq;fsReq=async function(path,opt){try{if(FB&&FB.uid&&opt&&opt.method==='PATCH'&&typeof path==='string'&&path.startsWith(`/players/${FB.uid}?`)&&opt.body){const b=JSON.parse(opt.body);if(b.fields&&b.fields.name){
  const x={sk:{stringValue:String(S.skin||'classic')},md:{stringValue:String(S.model||'stealth')},fc:{stringValue:String(S.fac||'')},gd:{stringValue:String((S.guild&&(S.guild.tag||S.guild.n))||'').slice(0,24)},
    bw:{integerValue:String(hgBest())},kl:{integerValue:String(hgKills())},bs:{integerValue:String(S.st.bosses|0)}};Object.assign(b.fields,x);opt.body=JSON.stringify(b);path+=Object.keys(x).map(k=>'&updateMask.fieldPaths='+k).join('');}}}catch(e){}return _fr.call(this,path,opt);};})();
const LVO={list:[],t:0};
async function lvOnline(){const since=new Date(Date.now()-180000).toISOString();
  const res=await fsReq(':runQuery',{method:'POST',body:JSON.stringify({structuredQuery:{from:[{collectionId:'players'}],where:{fieldFilter:{field:{fieldPath:'t'},op:'GREATER_THAN',value:{timestampValue:since}}},orderBy:[{field:{fieldPath:'t'},direction:'DESCENDING'}],limit:12}})});
  const out=[];for(const r of (res||[])){const d=r.document;if(!d)continue;const f=d.fields||{},uid=d.name.split('/').pop();
    out.push({uid,n:fv(f.name)||'Giocatore',av:+(fv(f.av)||0),lv:+(fv(f.lv)||1),pvp:+(fv(f.pvp)||0),code:fv(f.code)||'',sk:fv(f.sk)||'classic',md:fv(f.md)||'stealth',fc:fv(f.fc)||'',gd:fv(f.gd)||'',bw:+(fv(f.bw)||0),kl:+(fv(f.kl)||0),bs:+(fv(f.bs)||0)});}
  LVO.list=out;LVO.t=Date.now();return out;}
function lvRoster(){const bl=S.chBlock||[],me=FB&&FB.uid,now=Date.now();
  let list=LVO.list.filter(p=>!bl.includes(p.uid)).slice(0,8);
  if(!list.find(p=>p.uid===me))list.unshift({uid:me||'me',n:mpName(),av:S.prof.av|0,lv:level().lv,pvp:(S.cups&&S.cups.pvp)|0,code:(S.fr&&S.fr.code)||'',sk:S.skin||'classic',md:S.model||'stealth',fc:S.fac||'',gd:(S.guild&&(S.guild.tag||S.guild.n))||'',bw:hgBest(),kl:hgKills(),bs:S.st.bosses|0});
  else{const m=list.find(p=>p.uid===me);m.sk=S.skin||m.sk;m.md=S.model||m.md;}
  list=list.slice(0,8);
  const last={};for(const m of CH.msgs)last[m.uid]=m;
  list.forEach((p,i)=>{let s=LV.ships[p.uid];if(!s){s=LV.ships[p.uid]={x:0.2+Math.random()*0.6,y:0.25+Math.random()*0.5,ph:Math.random()*6,a:-0.6+Math.random()*1.2};}
    s.m=p;s.i=i;const m=last[p.uid];
    if(m&&m.txt&&m.id&&!LV.seen[m.id]){LV.seen[m.id]=1;const fresh=LV.t0&&performance.now()-LV.t0>1500;const age=Date.parse(m.t)?now-Date.parse(m.t):0;if(fresh||age<120000)s.bub={txt:chClean(m.txt),t:performance.now(),pop:1};}});
  const keep=new Set(list.map(p=>p.uid));for(const k in LV.ships)if(!keep.has(k))delete LV.ships[k];
  const n=list.length,cols=n<=3?n:n<=6?3:4;list.forEach((p,i)=>{const s=LV.ships[p.uid],r=Math.floor(i/cols),c=i%cols,rows=Math.ceil(n/cols),inRow=Math.min(cols,n-r*cols);s.tx=(c+0.5)/inRow;s.ty=(r+0.6)/(rows+0.2);});}
(function(){const _ol=openLive;openLive=function(){const r=_ol.apply(this,arguments);try{const tick=()=>lvOnline().then(()=>lvRoster()).catch(()=>{});tick();clearInterval(LVO.iv);LVO.iv=setInterval(()=>{if(!$('lvCv')){clearInterval(LVO.iv);return;}if(!document.hidden)tick();},10000);
  const h=$('lvHint');if(h)h.innerHTML='Qui vedi solo chi è online ora · tocca una navicella per il profilo';}catch(e){}return r;};
  const _lc=lvClose;lvClose=function(){clearInterval(LVO.iv);return _lc.apply(this,arguments);};})();
// tocco su una navicella: profilo del giocatore
lvTap=function(ev){const cvp=$('lvCv');const r=cvp.getBoundingClientRect(),x=(ev.clientX-r.left)/r.width,y=(ev.clientY-r.top)/r.height;let best=null,bd=0.13;
  for(const k in LV.ships){const s=LV.ships[k],d=Math.hypot(s.x-x,(s.y-y)*0.8);if(d<bd){bd=d;best=k;}}
  if(!best)return;LV.sel=best;sfx('click');lvProfile(LV.ships[best].m);};
function lvProfile(p){const sk=SKINS.find(k=>k.id===p.sk)||SKINS[0],md=MODELS.find(x=>x.id===p.md)||MODELS[0],me=p.uid===(FB&&FB.uid),own=sk.req&&sk.req();
  const lg=LEAGUES.slice().reverse().find(L=>p.pvp>=L.m)||LEAGUES[0],fac=FACS[p.fc],rar=sk.rar&&RAR[sk.rar]?`<i style="color:${RAR[sk.rar].c};font-style:normal">${RAR[sk.rar].n}</i> `:'';
  const isFr=(S.fr&&S.fr.list||[]).some(f=>f.uid===p.uid);
  modal(`<div class="hgM lvProf"><div class="hgHead"><button class="hgBack" onclick="openLive()">‹</button><div class="lvAv">${AVATARS[p.av]||'😎'}</div><div style="flex:1;min-width:0"><div class="goTag">${me?'Il tuo profilo':'● Online ora'}</div><div class="hgTitle" style="font-size:19px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(p.n)}</div></div><span class="pill">Liv. ${p.lv}</span></div>
    <div class="lvShip"><canvas id="lvPc" style="width:100%;height:150px"></canvas></div>
    <div class="lvSkin">🚀 ${esc(md.n||'Navicella')} · skin ${rar}<b>${sk.n}</b> ${sk.e||''}${!me&&sk.cost&&!own?` <button class="lvGet" onclick="lvClose();hideModal();go('sTower')">Ottienila ✦ ${sk.cost}</button>`:''}</div>
    <div class="hgStats" style="margin-top:8px">
      <div><span>${lg.ic}</span><small>Lega PvP</small><b style="color:${lg.c}">${lg.n} · ${fmt(p.pvp)} 🏆</b></div>
      <div><span>${fac?fac.e||'⚑':'⚑'}</span><small>Fazione</small><b>${fac?fac.n:'—'}</b></div>
      <div><span>🛡</span><small>Gilda</small><b>${p.gd?esc(p.gd):'—'}</b></div>
      <div><span>🌊</span><small>Ondata migliore</small><b>${p.bw||'—'}</b></div>
      <div><span>💥</span><small>Nemici distrutti</small><b>${fmt(p.kl)}</b></div>
      <div><span>👹</span><small>Boss sconfitti</small><b>${fmt(p.bs)}</b></div></div>
    <div class="row" style="gap:8px;margin-top:10px">${!me&&p.code&&!isFr?`<button class="b3 gold" style="flex:1" onclick="hideModal();frAdd('${p.code}')">👥 Aggiungi amico</button>`:''}<button class="b3" style="flex:1" onclick="openLive()">‹ Spazio live</button></div></div>`);
  setTimeout(()=>{const c=$('lvPc');if(c)try{shipRender(c,{skin:p.sk,model:p.md,a:-0.5,t:performance.now()/1000,z:1.2,cy:0.62});}catch(e){}},30);}

// ---------------- Icone nuove per i rami Laboratorio e Hangar dell'albero ----------------
const TICO={
 lab:'<path d="M-4-10h8M-3-10v6L-9 7a3 3 0 0 0 3 4H6a3 3 0 0 0 3-4L3-4v-6" fill="url(#ic_glass)" stroke="#e8fbff" stroke-width="1.6" stroke-linejoin="round"/><path d="M-7 4h14l2 3a2 2 0 0 1-2 3H-7a2 2 0 0 1-2-3z" fill="#7dff6a" opacity=".85"/><circle cx="-2" cy="1" r="1.5" fill="#c8ffd0"/><circle cx="2.5" cy="-2" r="1" fill="#c8ffd0"/>',
 drones:'<g fill="#9ff8ff" stroke="#0a3b5c" stroke-width=".8"><circle cx="-7" cy="-7" r="3.6"/><circle cx="7" cy="-7" r="3.6"/><circle cx="-7" cy="7" r="3.6"/><circle cx="7" cy="7" r="3.6"/></g><path d="M-6-6L6 6M6-6L-6 6" stroke="#cfe8ff" stroke-width="2.2"/><rect x="-4" y="-4" width="8" height="8" rx="2" fill="url(#ic_metal)" stroke="#fff" stroke-width=".8"/><circle r="1.6" fill="#ff4d6d"/>',
 frost:'<g stroke="#bff6ff" stroke-width="2" stroke-linecap="round"><path d="M0-12V12M-10.4-6L10.4 6M-10.4 6L10.4-6"/><path d="M0-12l-3-3M0-12l3-3M0 12l-3 3M0 12l3 3" stroke-width="1.5"/></g><polygon points="0,-5 4.3,-2.5 4.3,2.5 0,5 -4.3,2.5 -4.3,-2.5" fill="url(#ic_ice)" stroke="#fff" stroke-width=".8"/>',
 chain:'<path d="M-9-11L1-2-4 0 7 11 2 1 7-1z" fill="url(#ic_volt)" stroke="#fff6c0" stroke-width="1"/><circle cx="-9" cy="-11" r="2" fill="#5ff1ff"/><circle cx="7" cy="11" r="2" fill="#5ff1ff"/>',
 mines:'<g stroke="#ffb3c0" stroke-width="2" stroke-linecap="round"><path d="M0-12v4M0 8v4M-12 0h4M8 0h4M-8.5-8.5l2.8 2.8M5.7 5.7l2.8 2.8M8.5-8.5l-2.8 2.8M-5.7 5.7l-2.8 2.8"/></g><circle r="7" fill="url(#ic_red)" stroke="#fff" stroke-width="1"/><circle cx="-2" cy="-2" r="2" fill="#fff" opacity=".7"/>',
 over:'<path d="M-10 6A11 11 0 1 1 10 6" fill="none" stroke="#3a2a70" stroke-width="4" stroke-linecap="round"/><path d="M-10 6A11 11 0 0 1 6-8.8" fill="none" stroke="url(#ic_heat)" stroke-width="4" stroke-linecap="round"/><path d="M0 2L6-7" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/><circle cy="2" r="2.6" fill="#ffd54a"/>',
 auto:'<g fill="url(#ic_metal)" stroke="#e8fbff" stroke-width="1"><path d="M-2-12h4l1 3 3 1.3 2.8-1.6 2.8 2.8-1.6 2.8L9-2v4l3 1-0.0 0-1.6 2.8-2.8 2.8-2.8-1.6L2 9l-1 3h-4l-1-3-3-1.3-2.8 1.6-2.8-2.8 1.6-2.8L-9 2v-4l-3-1 1.6-2.8 2.8-2.8 2.8 1.6L-3-9z"/></g><circle r="4.2" fill="#0a2a4a" stroke="#5ff1ff" stroke-width="1.4"/><circle r="1.6" fill="#5ff1ff"/>',
 singular:'<circle r="11" fill="url(#ic_hole)"/><ellipse rx="12" ry="3.6" fill="none" stroke="#ffb020" stroke-width="2" transform="rotate(-20)"/><circle r="4.5" fill="#000" stroke="#c07bff" stroke-width="1"/>',
 barracks:'<path d="M-12 8V0A12 10 0 0 1 12 0v8z" fill="url(#ic_metal)" stroke="#e8fbff" stroke-width="1.2"/><path d="M-7 8V2h14v6" fill="#0a1a33"/><path d="M-5 6l5-5 5 5-5-1.6z" fill="#5ff1ff" stroke="#fff" stroke-width=".6"/><path d="M-13 8h26" stroke="#ffd54a" stroke-width="2"/>',
 troopDmg:'<circle r="10" fill="none" stroke="#5ff1ff" stroke-width="1.6" stroke-dasharray="3 2"/><circle r="5.5" fill="none" stroke="#9ff8ff" stroke-width="1.6"/><path d="M0-13v6M0 7v6M-13 0h6M7 0h6" stroke="#fff" stroke-width="2" stroke-linecap="round"/><circle r="2" fill="#ff4d6d"/>',
 artillery:'<path d="M-10 4l10-12 10 12-10-3z" fill="url(#ic_orange)" stroke="#fff3d0" stroke-width="1"/><circle cx="0" cy="8" r="4" fill="url(#ic_heat)"/><path d="M-6 9l-3 3M6 9l3 3M0 12v2" stroke="#ffd54a" stroke-width="1.6" stroke-linecap="round"/>',
 troopCap:'<g stroke="#fff" stroke-width=".8"><path d="M-11 2l5-6 5 6-5-1.5z" fill="#5ff1ff"/><path d="M1 2l5-6 5 6-5-1.5z" fill="#5ff1ff"/><path d="M-5 11l5-6 5 6-5-1.5z" fill="#ffd54a"/><path d="M-5-7l5-6 5 6-5-1.5z" fill="#c07bff"/></g>',
 snipers:'<circle r="10" fill="url(#ic_glass)" stroke="#e8fbff" stroke-width="1.6"/><path d="M0-10V10M-10 0H10" stroke="#ff4d6d" stroke-width="1.2"/><circle r="3.5" fill="none" stroke="#ff4d6d" stroke-width="1.4"/><path d="M7 7l5 5" stroke="#e8fbff" stroke-width="3" stroke-linecap="round"/>',
 warlord:'<path d="M0-12l3.4 7 7.6 1.1-5.5 5.4 1.3 7.6L0 5.5l-6.8 3.6 1.3-7.6L-11-3.9l7.6-1.1z" fill="url(#ic_gold)" stroke="#fff6c0" stroke-width="1"/><path d="M-6 10l6-3 6 3" fill="none" stroke="#ffd54a" stroke-width="1.8"/>'};
const TICO_DEFS='<linearGradient id="ic_glass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bff6ff" stop-opacity=".7"/><stop offset="1" stop-color="#1fa6d6" stop-opacity=".5"/></linearGradient>'+
 '<linearGradient id="ic_metal" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e8f4ff"/><stop offset=".5" stop-color="#7fa3c8"/><stop offset="1" stop-color="#3a5578"/></linearGradient>'+
 '<linearGradient id="ic_ice" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#5fd8ff"/></linearGradient>'+
 '<linearGradient id="ic_volt" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff6a0"/><stop offset="1" stop-color="#ffb020"/></linearGradient>'+
 '<radialGradient id="ic_red" cx="35%" cy="30%"><stop offset="0" stop-color="#ff9aa8"/><stop offset="1" stop-color="#b0102e"/></radialGradient>'+
 '<linearGradient id="ic_heat" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#ffd54a"/><stop offset="1" stop-color="#ff3d1a"/></linearGradient>'+
 '<radialGradient id="ic_hole" cx="50%" cy="50%"><stop offset="0" stop-color="#000"/><stop offset=".55" stop-color="#3a0a6a"/><stop offset="1" stop-color="#c07bff"/></radialGradient>'+
 '<linearGradient id="ic_orange" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd0a0"/><stop offset="1" stop-color="#ff6a1f"/></linearGradient>'+
 '<linearGradient id="ic_gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3b0"/><stop offset="1" stop-color="#e0a000"/></linearGradient>';
(function(){const _dt=drawTree;drawTree=function(){const r=_dt.apply(this,arguments);try{const svg=$('treeSvg');if(!svg)return r;const defs=svg.querySelector('defs');if(defs&&!defs.querySelector('#ic_glass'))defs.insertAdjacentHTML('beforeend',TICO_DEFS);
  const texts=[...svg.querySelectorAll('text')];for(const id in TICO){const n=TN[id];if(!n)continue;const p=np(n),lv=T(id),ok=reqOk(n);if(!ok&&!lv)continue;
    const t=texts.find(el=>el.textContent===n.ic&&Math.abs(parseFloat(el.getAttribute('x'))-p.x)<0.5);if(!t)continue;
    const gEl=document.createElementNS('http://www.w3.org/2000/svg','g');gEl.setAttribute('transform',`translate(${p.x},${p.y}) scale(${lv?1.12:1.02})`);gEl.setAttribute('style','pointer-events:none');gEl.innerHTML=TICO[id];if(!lv)gEl.setAttribute('opacity','.92');t.replaceWith(gEl);}}catch(e){console.error(e);}return r;};})();

// ---------------- 7 nuovi capitoli dell'Archivio (prima del finale «DESTROY») ----------------
try{const NEWL=[
 {id:'l10',ic:'🛸',t:'La flotta dimenticata',req:()=>!!S.hgOpen,rt:'Costruisci l\'Hangar',p:['Sotto il Nucleo, sepolto sotto metri di cenere, c\'era un hangar che nessuno ricordava. Le porte si aprirono al tuo arrivo, come se ti stessero aspettando.','Dentro, file di navicelle spente. Ognuna portava inciso il nome di un Custode caduto prima di te, e un numero: l\'ultima ondata che aveva visto.','Il Nucleo le riconobbe una per una. «Non volano da sole», sussurrò. «Ma possono volare con te.»']},
 {id:'l11',ic:'🎖',t:'Ali di scorta',req:()=>!!(S.hgMis&&Object.keys(S.hgMis).length),rt:'Sblocca la prima navicella di scorta',p:['La prima navicella si accese con un tremito, poi si mise in formazione accanto alla tua. Non aveva un pilota: aveva un ricordo.','Ogni colpo che intercetta per te, ogni ondata a cui sopravvive, la rende più sveglia. I veterani tornano dalla battaglia con le stelle incise sullo scafo.','E quando una cade, il Nucleo la ricostruisce. Ma qualcosa si perde, ogni volta. Proteggile.']},
 {id:'l12',ic:'🌠',t:'Le Ere cosmiche',req:s=>s.bestW>=31,rt:'Raggiungi l\'ondata 31 (quarta Era)',p:['Ogni dieci assalti, dopo la caduta di un Signore della Frattura, lo spazio intorno a te cambia. Nebulose viola, campi di asteroidi, aurore che non dovrebbero esistere.','Non ti stai spostando: è il Vuoto a trascinare il Nucleo sempre più a fondo, attraverso le epoche che ha già divorato.','In ogni Era trovi le stesse rovine. Le stesse torri spezzate. E su ognuna lo stesso simbolo: il sigillo della Dott.ssa Venn.']},
 {id:'l13',ic:'🤝',t:'Altri Custodi',req:()=>!!(S.guild&&S.guild.id)||((S.cups&&S.cups.pvpW)|0)>0,rt:'Unisciti a un Clan o vinci un duello',p:['Pensavi di essere l\'ultimo. Poi, tra le interferenze, arrivò un segnale: un\'altra navicella, un altro Nucleo, un altro Custode che resisteva.','Non tutti sono amici. Alcuni ti sfidano per mettere alla prova la tua forza, altri piantano la loro bandiera accanto alla tua e combattono al tuo fianco.','Insieme, i Clan accendono una rete di luci nel buio. Il Vuoto, per la prima volta, sembra esitare.']},
 {id:'l14',ic:'😡',t:'La Furia',req:s=>s.bosses>=10,rt:'Sconfiggi 10 boss',p:['I Signori della Frattura hanno imparato. Non avanzano più lenti e ciechi: quando li ferisci, si infuriano. Il loro cuore corrotto brucia di rosso e caricano come comete.','Ma nella furia c\'è anche dolore. Ogni volta che uno cade, senti per un istante la voce del Custode che era stato, prima che il Vuoto lo prendesse.','«Grazie», sussurrano. E si spengono in pace.']},
 {id:'l15',ic:'👁',t:'L\'Occhio del Vortice',req:()=>(S.best&&S.best[3]|0)>=10,rt:'Raggiungi l\'ondata 10 nel Vortice',p:['L\'Occhio si aprì quando arrivasti al decimo assalto nel Vortice. Non c\'era odio nel suo sguardo. Solo curiosità.','Ti mostrò il mondo di prima: la Dott.ssa Venn nel suo laboratorio, sola, mentre accendeva la macchina che avrebbe dovuto salvare tutti. La vide piangere quando la crepa si aprì.','«Lei ha aperto la porta», disse l\'Occhio. «Ma tu sei la chiave per chiuderla. O per spalancarla del tutto.»']},
 {id:'l16',ic:'🕊',t:'La scelta di Venn',req:()=>(S.best&&S.best[2]|0)>=50,rt:'Raggiungi l\'ondata 50 a Sombrero',p:['Nel cuore delle fucine trovasti l\'ultimo messaggio della Dott.ssa Venn, inciso nel metallo fuso della Regina di Magma.','«Il Nucleo non è stato costruito per vincere. È stato costruito per scegliere. Quando sarà completo, potrà distruggere il Vuoto… o diventarlo.»','«Ti ho affidato il mio errore, Custode. Perdonami. E qualunque cosa accada, non smettere mai di proteggere la luce.»']}];
 const at=LORE.findIndex(l=>l.id==='l9');for(const l of NEWL)if(!LORE.find(x=>x.id===l.id))LORE.splice(at<0?LORE.length:LORE.findIndex(x=>x.id==='l9'),0,l);}catch(e){console.error(e);}

// ======================= v2.4 · PERSONALIZZA LA CARTA: nuova grafica =======================
// Anteprima dal vivo in alto, sezioni con contatore, stendardi con riflesso e lucchetto, cornici metalliche
// con la navicella dentro, titoli come medaglie (anche quelli ancora da sbloccare, con la richiesta).
const PC_FRG={iron:'linear-gradient(135deg,#d6dbe6,#6b7385 45%,#c2c8d4 60%,#4a5163)',bronze:'linear-gradient(135deg,#ffcf9a,#a85a1c 45%,#f0a860 60%,#6e3610)',silver:'linear-gradient(135deg,#ffffff,#9aa8bc 45%,#eef3fa 60%,#6f7d92)',
 gold:'linear-gradient(135deg,#fff3b0,#c98a00 45%,#ffe066 60%,#8a5a00)',crystal:'linear-gradient(135deg,#e8ffff,#3fc6e6 40%,#b48bff 65%,#1b6fa0)',legend:'linear-gradient(135deg,#ffd0e4,#ff3d7f 35%,#ffb020 60%,#8a1a5a)'};
function pcCustom(){sfx('click');const pc=pcS(),L=level();cupsInit();const best=Math.max(S.cups.pvp|0,S.cups.bestPvp|0),bl=LEAGUES.indexOf(league(best)),got=BADGES.filter(b=>S.badges[b.id]);
  const F=FACS[S.fac]||FACS.nucleo,fr=PC_FR.find(x=>x.id===pc.fr)||PC_FR[0],bu=pcBanUrl(),lg=league(S.cups.pvp|0);
  const bans=[{id:'fac',n:'Fazione',sub:F.n,ok:true,st:`background:linear-gradient(135deg,${F.c},${F.c2})`}].concat(ARENAS.map((A,i)=>({id:'ar'+i,n:A.n,sub:LEAGUES[i].n,ok:i<=bl,lg:LEAGUES[i],st:`background-image:url(${arenaThumb(i)})`})));
  const nB=bans.filter(b=>b.ok).length,nF=PC_FR.filter(x=>L.lv>=x.lv).length;
  const prev=`<div class="pcPrev" style="--fc:${F.c};--fr:${fr.c};--frg:${PC_FRG[fr.id]||PC_FRG.iron}">
    <div class="pcPrevBan" style="${bu?`background-image:url(${bu})`:`background:linear-gradient(135deg,${F.c},${F.c2})`}"><i class="pcShine"></i><span class="pcPrevLg">${lg.ic} ${lg.n}</span></div>
    <div class="pcPrevRow"><div class="pcPrevPort"><canvas id="pcPrevCv"></canvas><b>${L.lv}</b></div><div class="pcPrevId"><div class="pcPrevN">${esc(S.prof.name||'Custode')}</div><div class="pcPrevT">${esc(pcTitle())}</div>
      <div class="pcPrevTags"><span>${facCrest(S.fac||'nucleo',12)} ${F.sh||F.n}</span>${S.guild&&S.guild.id?`<span>🛡 ${esc(S.guild.tag)}</span>`:''}</div></div></div></div>`;
  const banH=bans.map(b=>{const on=pc.ban===b.id;return `<button class="pcB2 ${on?'on':''} ${b.ok?'':'lock'}" style="${b.st}" ${b.ok?`onclick="pcS().ban='${b.id}';save();pcCustom();profRender()"`:`onclick="toast('🔒 Raggiungi la lega ${b.lg.n} (${fmt(b.lg.m)} 🏆) per sbloccarlo')"`}>
    <i class="pcShine"></i>${on?'<em class="pcChk">✓</em>':''}${b.ok?`<span class="pcB2n"><b>${b.n}</b><small>${b.sub}</small></span>`:`<span class="pcB2l"><b>🔒</b><small style="color:${b.lg.c}">${b.lg.ic} ${b.lg.n} · ${fmt(b.lg.m)} 🏆</small></span>`}</button>`;}).join('');
  const frH=PC_FR.map(x=>{const ok=L.lv>=x.lv,on=pc.fr===x.id;return `<button class="pcF2 ${on?'on':''} ${ok?'':'lock'}" style="--frg:${PC_FRG[x.id]};--frc:${x.c}" ${ok?`onclick="pcS().fr='${x.id}';save();pcCustom();profRender()"`:`onclick="toast('🔒 Cornice ${x.n}: raggiungi il livello ${x.lv}')"`}>
    ${on?'<em class="pcChk">✓</em>':''}<span class="pcF2s"><span class="pcF2i">🚀</span></span><b>${x.n}</b><small>${ok?(on?'In uso':'Disponibile'):'🔒 LV '+x.lv}</small></button>`;}).join('');
  const ttH=BADGES.map(b=>{const ok=!!S.badges[b.id],on=pc.tt===b.id;return ok?`<button class="pcT2 ${on?'on':''}" onclick="pcS().tt='${b.id}';save();pcCustom();profRender()"><span>${b.ic}</span>${b.n}</button>`
    :`<button class="pcT2 lock" onclick="toast('🔒 ${b.n.replace(/'/g,'')}: ${b.d.replace(/'/g,'')}')"><span>🔒</span>${b.n}</button>`;}).join('');
  const sc=document.querySelector('#ovBox .pcScroll'),top=sc?sc.scrollTop:0;
  modal(`<div class="pcCus2"><div class="pcHd"><div><div class="goTag">Profilo</div><div class="hgTitle">🎨 Personalizza la carta</div></div></div>${prev}
   <div class="pcScroll">
    <div class="pcSec"><span>🏳️</span><b>STENDARDO</b><i></i><em>${nB}/${bans.length}</em></div><div class="pcBans2">${banH}</div>
    <div class="pcSec"><span>🖼️</span><b>CORNICE</b><i></i><em>${nF}/${PC_FR.length}</em></div><div class="pcFrs2">${frH}</div>
    <div class="pcSec"><span>🏅</span><b>TITOLO</b><i></i><em>${got.length}/${BADGES.length}</em></div><div class="pcTts2">${ttH}</div>
    <p class="pcNote">🚀 Il ritratto è la tua navicella: cambia modello e colori nella pagina <b>Navicella</b>.</p></div>
   <button class="b3 gold goMain" onclick="hideModal()">✓ Fatto</button></div>`);
  const sc2=document.querySelector('#ovBox .pcScroll');if(sc2)sc2.scrollTop=top;
  setTimeout(()=>{const c=$('pcPrevCv');if(c)try{shipRender(c,{a:-0.6,t:performance.now()/1000,z:1.9,cy:0.64,noPad:true});}catch(e){}},20);}

// ======================= v2.5 · AREA CAPITANO =======================
// Il tuo Capitano: un personaggio a strati (sfondo, mantello, armatura, elmo, visore, accessorio) con 5 rarità.
// Gli oggetti si trovano negli SCRIGNI: in partita, a volte, compare uno scrigno blindato difeso da un RAID di
// guardiani élite. Sconfiggili tutti prima che scada il tempo, poi vola a prenderlo. Alcuni oggetti mitici si
// comprano nella Bottega del Capitano con i Nuclei ✦.
const CAP_R=[{id:0,n:'Comune',c:'#9fb4d0',c2:'#5a6b85'},{id:1,n:'Raro',c:'#4da6ff',c2:'#1a4f99'},{id:2,n:'Epico',c:'#c07bff',c2:'#5a2a99'},{id:3,n:'Leggendario',c:'#ffb020',c2:'#9a5a00'},{id:4,n:'Mitico',c:'#ff3d7f',c2:'#7a0a3a'}];
const CAP_SLOTS=[{id:'bg',n:'Sfondo',ic:'🌌'},{id:'cape',n:'Mantello',ic:'🦇'},{id:'suit',n:'Armatura',ic:'🛡️'},{id:'helm',n:'Elmo',ic:'⛑️'},{id:'visor',n:'Visore',ic:'🥽'},{id:'acc',n:'Accessorio',ic:'✨'}];
const CAP_IT=[
 // armature
 {id:'s_recruit',s:'suit',n:'Tuta da recluta',r:0,st:1,p:{a:'#5a6478',b:'#8fa0b8',e:'#5ff1ff'}},
 {id:'s_pilot',s:'suit',n:'Tuta da pilota',r:1,p:{a:'#1f4f9a',b:'#e8f2ff',e:'#ffd54a'}},
 {id:'s_cmd',s:'suit',n:'Uniforme del Comandante',r:2,p:{a:'#8a1a2a',b:'#ffd54a',e:'#ffffff'}},
 {id:'s_nova',s:'suit',n:'Corazza Nova',r:2,p:{a:'#e8f4ff',b:'#3fd6ff',e:'#3fd6ff'}},
 {id:'s_magma',s:'suit',n:'Corazza di Magma',r:3,p:{a:'#2a0a08',b:'#ff5a1f',e:'#ffb020',lava:1}},
 {id:'s_shadow',s:'suit',n:'Manto d\'Ombra',r:3,p:{a:'#120a20',b:'#9a4dff',e:'#c07bff'}},
 {id:'s_void',s:'suit',n:'Armatura del Vuoto',r:4,p:{a:'#05030c',b:'#ff3dff',e:'#5ff1ff',stars:1}},
 {id:'s_emperor',s:'suit',n:'Armatura Imperiale',r:4,shop:120,p:{a:'#c98a00',b:'#fff3b0',e:'#ff3d7f',gold:1}},
 // elmi
 {id:'h_basic',s:'helm',n:'Elmo da recluta',r:0,st:1,p:{t:'basic',a:'#6b7590',b:'#a8b4c8'}},
 {id:'h_ace',s:'helm',n:'Casco dell\'Asso',r:1,p:{t:'ace',a:'#5a3a1a',b:'#c8a070'}},
 {id:'h_crest',s:'helm',n:'Elmo crestato',r:1,p:{t:'crest',a:'#2a4a8a',b:'#ff4d4d'}},
 {id:'h_horn',s:'helm',n:'Elmo cornuto',r:2,p:{t:'horn',a:'#3a2a4a',b:'#e8e0d0'}},
 {id:'h_hood',s:'helm',n:'Cappuccio del Predone',r:2,p:{t:'hood',a:'#1a1a2a',b:'#5a5a7a'}},
 {id:'h_skull',s:'helm',n:'Maschera del Teschio',r:3,p:{t:'skull',a:'#e8e4d8',b:'#1a1a1a'}},
 {id:'h_crown',s:'helm',n:'Corona Stellare',r:4,shop:100,p:{t:'crown',a:'#c98a00',b:'#fff3b0'}},
 // visori
 {id:'v_band',s:'visor',n:'Visore a banda',r:0,st:1,p:{t:'band',c:'#5ff1ff'}},
 {id:'v_slit',s:'visor',n:'Visore a fessura',r:0,p:{t:'slit',c:'#ff4d6d'}},
 {id:'v_t',s:'visor',n:'Visore a T',r:1,p:{t:'t',c:'#7dff6a'}},
 {id:'v_eyes',s:'visor',n:'Occhi gemelli',r:1,p:{t:'eyes',c:'#ffd54a'}},
 {id:'v_x',s:'visor',n:'Visore a croce',r:2,p:{t:'x',c:'#ff3dff'}},
 {id:'v_mono',s:'visor',n:'Occhio del Ciclope',r:3,p:{t:'mono',c:'#ff2a2a'}},
 {id:'v_star',s:'visor',n:'Visore Galattico',r:4,shop:60,p:{t:'band',c:'url(#cpRain)'}},
 // mantelli
 {id:'c_none',s:'cape',n:'Nessun mantello',r:0,st:1,p:{t:'none'}},
 {id:'c_short',s:'cape',n:'Mantellina',r:1,p:{t:'short',a:'#2a3a6a',b:'#5ff1ff'}},
 {id:'c_long',s:'cape',n:'Mantello del Condottiero',r:2,p:{t:'long',a:'#7a0a1a',b:'#ffd54a'}},
 {id:'c_flame',s:'cape',n:'Mantello di Fiamme',r:3,p:{t:'flame',a:'#ff3d1a',b:'#ffd54a'}},
 {id:'c_wings',s:'cape',n:'Ali di Energia',r:3,p:{t:'wings',a:'#3fd6ff',b:'#e8ffff'}},
 {id:'c_aurora',s:'cape',n:'Mantello Aurora',r:4,shop:110,p:{t:'long',a:'url(#cpAur)',b:'#fff'}},
 // accessori
 {id:'a_none',s:'acc',n:'Nessun accessorio',r:0,st:1,p:{t:'none'}},
 {id:'a_antenna',s:'acc',n:'Antenna radio',r:0,p:{t:'antenna'}},
 {id:'a_scarf',s:'acc',n:'Sciarpa del pilota',r:1,p:{t:'scarf',a:'#ff4d4d'}},
 {id:'a_cannon',s:'acc',n:'Cannone da spalla',r:2,p:{t:'cannon'}},
 {id:'a_drone',s:'acc',n:'Drone compagno',r:2,p:{t:'drone'}},
 {id:'a_halo',s:'acc',n:'Aureola di luce',r:3,p:{t:'halo'}},
 {id:'a_orbit',s:'acc',n:'Gemme orbitanti',r:4,p:{t:'orbit'}},
 // sfondi
 {id:'bg_space',s:'bg',n:'Spazio profondo',r:0,st:1,p:{a:'#1a1440',b:'#05030c'}},
 {id:'bg_grid',s:'bg',n:'Griglia olografica',r:0,p:{a:'#0a2a4a',b:'#020814',grid:1}},
 {id:'bg_nebula',s:'bg',n:'Nebulosa viola',r:1,p:{a:'#5a1a8a',b:'#0a0418'}},
 {id:'bg_fire',s:'bg',n:'Fucine ardenti',r:2,p:{a:'#8a2a0a',b:'#1a0402'}},
 {id:'bg_aurora',s:'bg',n:'Aurora siderale',r:3,p:{a:'#0a6a5a',b:'#04101a',aur:1}},
 {id:'bg_void',s:'bg',n:'Occhio del Vuoto',r:4,p:{a:'#3a0a6a',b:'#000000',eye:1}},
 {id:'bg_gold',s:'bg',n:'Sala del Trono',r:4,shop:80,p:{a:'#8a5a00',b:'#1a0e00',gold:1}}];
const CAP_BY={};for(const it of CAP_IT)CAP_BY[it.id]=it;
const CAP_CHEST_SHOP=[{r:2,cost:40},{r:3,cost:90}];
function capS(){if(!S.cap)S.cap={eq:{},own:{},chests:[],raids:0,opened:0};const C=S.cap;C.eq=C.eq||{};C.own=C.own||{};C.chests=C.chests||[];
  for(const it of CAP_IT)if(it.st)C.own[it.id]=1;for(const sl of CAP_SLOTS)if(!C.eq[sl.id]||!C.own[C.eq[sl.id]])C.eq[sl.id]=CAP_IT.find(it=>it.s===sl.id&&it.st).id;return C;}
function capEq(slot){return CAP_BY[capS().eq[slot]];}
function capPrest(){const C=capS();return CAP_SLOTS.reduce((a,sl)=>a+[10,25,60,150,400][capEq(sl.id).r],0);}
function capTopR(){return Math.max(...CAP_SLOTS.map(sl=>capEq(sl.id).r));}
let CAP_UID=0;
// ---------------- disegno del Capitano (SVG) ----------------
function cpMix(c,f){if(!c||c[0]!=='#'||c.length<7)return c;const v=parseInt(c.slice(1,7),16);let r=(v>>16)&255,g2=(v>>8)&255,b=v&255;
  if(f>=0){r+=(255-r)*f;g2+=(255-g2)*f;b+=(255-b)*f;}else{r*=1+f;g2*=1+f;b*=1+f;}return '#'+[r,g2,b].map(x=>Math.round(Math.max(0,Math.min(255,x))).toString(16).padStart(2,'0')).join('');}
function capSvg(eq,o){o=o||{};const u='cp'+(++CAP_UID);const I=s=>CAP_BY[eq[s]]||CAP_IT.find(x=>x.s===s&&x.st);
  const VP=k=>{const it=I(k);const vv=(o.var&&o.var[k]!=null)?o.var[k]:capVarSel(it.id);return capVarP(it,vv);};const bg=VP('bg'),cp=VP('cape'),su=VP('suit'),hm=VP('helm'),vi=VP('visor'),ac=I('acc').p;
  const A=su.a,B=su.b,E=su.e,HA=hm.a,HB=hm.b,vc=vi.c,V=vi.t,H=hm.t;
  const met=(id,c)=>`<linearGradient id="${u}${id}" x1="0" y1="0" x2=".35" y2="1"><stop offset="0" stop-color="${cpMix(c,.55)}"/><stop offset=".35" stop-color="${cpMix(c,.12)}"/><stop offset=".7" stop-color="${c}"/><stop offset="1" stop-color="${cpMix(c,-.55)}"/></linearGradient>`;
  const defs=`<defs><radialGradient id="${u}bg" cx="50%" cy="36%" r="78%"><stop offset="0" stop-color="${bg.a}"/><stop offset="1" stop-color="${bg.b}"/></radialGradient>
   ${met('ar',A)}${met('tr',B)}${met('hm',HA)}${met('hb',HB)}
   <linearGradient id="${u}us" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a2f3c"/><stop offset="1" stop-color="#0c0e14"/></linearGradient>
   <linearGradient id="${u}vg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity=".9"/><stop offset=".18" stop-color="${vc}"/><stop offset=".75" stop-color="${vc}"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></linearGradient>
   <radialGradient id="${u}core" cx="50%" cy="50%"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="${E}"/><stop offset="1" stop-color="${cpMix(E,-.6)}"/></radialGradient>
   <radialGradient id="${u}ao" cx="50%" cy="0%" r="60%"><stop offset="0" stop-color="#000" stop-opacity=".55"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
   <radialGradient id="${u}vig" cx="50%" cy="45%" r="70%"><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".6"/></radialGradient>
   <linearGradient id="cpRain" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ff3d7f"/><stop offset=".33" stop-color="#ffd54a"/><stop offset=".66" stop-color="#5ff1ff"/><stop offset="1" stop-color="#c07bff"/></linearGradient>
   <linearGradient id="cpAur" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5fffc8"/><stop offset=".5" stop-color="#4da6ff"/><stop offset="1" stop-color="#c07bff"/></linearGradient>
   <filter id="${u}gl" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1.8" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
   <filter id="${u}sh" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="1.5" stdDeviation="1.2" flood-color="#000" flood-opacity=".6"/></filter>
   <clipPath id="${u}cl"><rect width="120" height="150" rx="${o.rx==null?14:o.rx}"/></clipPath></defs>`;
  const ol='stroke="#05060a" stroke-opacity=".75" stroke-width=".9" stroke-linejoin="round"';
  // ---- sfondo ----
  let s=`<g clip-path="url(#${u}cl)"><rect width="120" height="150" fill="url(#${u}bg)"/>`;
  s+=`<g opacity=".18">${[0,1,2,3,4].map(i=>`<path d="M60 40 L${-20+i*40} -10 L${-6+i*40} -10Z" fill="#fff"/>`).join('')}</g>`;
  for(let i=0;i<26;i++){const x=(i*53+7)%120,y=(i*37+3)%150;s+=`<circle cx="${x}" cy="${y}" r="${i%6?0.5:1.1}" fill="#fff" opacity="${0.2+(i%4)*0.18}"/>`;}
  if(bg.grid){for(let i=0;i<=12;i++)s+=`<path d="M${i*10} 84L${60+(i*10-60)*2.4} 150" stroke="#3fd6ff" stroke-opacity=".28" stroke-width=".6"/>`;for(let j=0;j<6;j++){const y=88+j*j*2.6;s+=`<path d="M0 ${y}H120" stroke="#3fd6ff" stroke-opacity=".28" stroke-width=".6"/>`;}}
  if(bg.aur)s+=`<path class="cpAurB" d="M-10 38 Q30 8 60 32 T130 28 L130 58 Q90 42 60 60 T-10 64Z" fill="url(#cpAur)" opacity=".5"/>`;
  if(bg.eye)s+=`<g class="cpEye"><ellipse cx="60" cy="40" rx="48" ry="21" fill="none" stroke="#c07bff" stroke-opacity=".55" stroke-width="2"/><circle cx="60" cy="40" r="12" fill="#ff3dff" opacity=".55"/><circle cx="60" cy="40" r="5" fill="#000"/></g>`;
  if(bg.gold)s+=`<g opacity=".55"><path d="M16 150V44l11-9 11 9v106M82 150V44l11-9 11 9v106" fill="#3a2600" stroke="#ffd54a" stroke-opacity=".5"/></g><circle cx="60" cy="56" r="46" fill="#ffd54a" opacity=".13"/>`;
  if(bg.a==='#8a2a0a')for(let i=0;i<10;i++)s+=`<circle class="cpEmb" style="animation-delay:${i*0.33}s" cx="${6+i*12}" cy="150" r="1.4" fill="#ffb020"/>`;
  const tr=Math.max(...['bg','cape','suit','helm','visor','acc'].map(k=>I(k).r));
  if(tr>=3)s+=`<circle class="cpAura" cx="60" cy="86" r="54" fill="none" stroke="${CAP_R[tr].c}" stroke-width="1.8" stroke-dasharray="3 7" opacity=".6"/>`;
  s+=`<g class="cpBody">`;
  // ---- mantello ----
  if(cp.t==='short')s+=`<path class="cpCape" d="M28 100 Q60 90 92 100 L98 142 Q60 133 22 142Z" fill="${cp.a}" ${ol}/><path class="cpCape" d="M34 104 L30 138M86 104 L90 138M60 98 V134" stroke="#000" stroke-opacity=".25" stroke-width="2"/><path d="M22 142 Q60 133 98 142" stroke="${cp.b}" stroke-width="1.4" fill="none"/>`;
  if(cp.t==='long')s+=`<path class="cpCape" d="M26 98 Q60 86 94 98 L110 152 Q60 140 10 152Z" fill="${cp.a}" ${ol}/><path class="cpCape" d="M34 104 L24 150M86 104 L96 150M50 100 L46 146M70 100 L74 146" stroke="#000" stroke-opacity=".28" stroke-width="2.2"/><path class="cpCape" d="M10 152 Q60 140 110 152" stroke="${cp.b}" stroke-width="2" fill="none"/>`;
  if(cp.t==='flame')s+=`<path class="cpCape cpFlame" d="M26 98 Q60 86 94 98 L106 150 L96 136 L88 152 L78 138 L68 152 L60 138 L52 152 L42 138 L32 152 L24 136 L14 150Z" fill="${cp.a}" ${ol} filter="url(#${u}gl)"/><path class="cpCape cpFlame" d="M36 104 L30 140M60 100 V140M84 104 L90 140" stroke="${cp.b}" stroke-opacity=".7" stroke-width="2"/>`;
  if(cp.t==='wings')s+=`<g class="cpWings" filter="url(#${u}gl)" fill="${cp.a}" fill-opacity=".5" stroke="${cp.b}" stroke-width="1"><path d="M40 100 Q6 72 1 36 Q16 64 12 80 Q22 64 20 50 Q30 76 26 92 Q34 86 40 100Z"/><path d="M80 100 Q114 72 119 36 Q104 64 108 80 Q98 64 100 50 Q90 76 94 92 Q86 86 80 100Z"/></g>`;
  // ---- braccia (sotto gli spallacci) ----
  s+=`<path d="M8 152 L12 118 Q14 108 24 106 L30 150Z" fill="url(#${u}us)" ${ol}/><path d="M112 152 L108 118 Q106 108 96 106 L90 150Z" fill="url(#${u}us)" ${ol}/>`;
  s+=`<path d="M9 140 L29 138 L30 150 L8 152Z" fill="url(#${u}ar)" ${ol}/><path d="M111 140 L91 138 L90 150 L112 152Z" fill="url(#${u}ar)" ${ol}/>`;
  s+=`<path d="M11 144 H27 M109 144 H93" stroke="${E}" stroke-width="1" filter="url(#${u}gl)" class="cpEmb2"/>`;
  // ---- busto ----
  s+=`<path d="M22 152 L24 118 Q28 104 44 98 L52 94 L68 94 L76 98 Q92 104 96 118 L98 152Z" fill="url(#${u}us)" ${ol}/>`;
  // pettorali
  s+=`<path d="M34 108 Q46 100 59 101 L59 122 Q46 124 36 120Z" fill="url(#${u}ar)" ${ol}/><path d="M86 108 Q74 100 61 101 L61 122 Q74 124 84 120Z" fill="url(#${u}ar)" ${ol}/>`;
  s+=`<path d="M37 110 Q46 104 57 104" stroke="#fff" stroke-opacity=".45" stroke-width="1" fill="none"/><path d="M83 110 Q74 104 63 104" stroke="#fff" stroke-opacity=".25" stroke-width="1" fill="none"/>`;
  // addominali a fasce
  for(let i=0;i<3;i++){const y=125+i*8;s+=`<path d="M${40+i*1.5} ${y} H${80-i*1.5} L${78-i*1.5} ${y+6.5} H${42+i*1.5}Z" fill="url(#${u}ar)" ${ol}/><path d="M${42+i*1.5} ${y+1} H${78-i*1.5}" stroke="#fff" stroke-opacity=".25" stroke-width=".7"/>`;}
  s+=`<path d="M60 124 V148" stroke="#05060a" stroke-opacity=".6" stroke-width="1"/>`;
  if(su.holo)s+=`<g class="cpHolo" opacity=".38" style="mix-blend-mode:screen"><path d="M34 108 Q46 100 59 101 L59 122 Q46 124 36 120Z M86 108 Q74 100 61 101 L61 122 Q74 124 84 120Z M40 125 H80 L76 148 H44Z" fill="url(#cpRain)"/></g>`;
  // cintura
  s+=`<rect x="30" y="146" width="60" height="6" fill="url(#${u}tr)" ${ol}/><rect x="54" y="145" width="12" height="7" rx="1.5" fill="url(#${u}tr)" ${ol}/><circle cx="60" cy="148.5" r="1.6" fill="${E}" filter="url(#${u}gl)"/>`;
  // finiture colorate
  s+=`<path d="M36 120 Q46 124 59 122 M84 120 Q74 124 61 122" stroke="${B}" stroke-width="1.2" fill="none"/>`;
  if(su.lava)s+=`<path class="cpLava" d="M44 108 L49 115 L46 121 M75 106 L71 114 L76 120 M44 127 L50 131 M72 135 L78 131" stroke="#ffb020" stroke-width="1.3" fill="none" filter="url(#${u}gl)"/>`;
  if(su.stars)for(let i=0;i<12;i++)s+=`<circle cx="${30+(i*17)%62}" cy="${106+(i*11)%40}" r=".8" fill="#fff" opacity=".85"/>`;
  if(su.gold)s+=`<path d="M38 112 Q46 106 56 106 M82 112 Q74 106 64 106" stroke="#fff3b0" stroke-width=".9" fill="none"/><path d="M48 128 l3 -3 3 3 -3 3z M66 128 l3 -3 3 3 -3 3z" fill="#fff3b0"/>`;
  // nucleo sul petto
  s+=`<circle cx="60" cy="113" r="7.5" fill="url(#${u}tr)" ${ol}/><circle class="cpEmb2" cx="60" cy="113" r="5" fill="url(#${u}core)" filter="url(#${u}gl)"/><circle cx="58.5" cy="111.5" r="1.3" fill="#fff" opacity=".9"/>`;
  // ombra della testa sul petto
  s+=`<ellipse cx="60" cy="98" rx="26" ry="10" fill="url(#${u}ao)"/>`;
  // spallacci a strati
  const pauld=(cx,dir)=>{const x=v=>cx+v*dir;return `<path d="M${x(-14)} 112 Q${x(-16)} 98 ${x(0)} 96 Q${x(16)} 97 ${x(18)} 108 Q${x(10)} 106 ${x(0)} 108 Q${x(-8)} 110 ${x(-14)} 112Z" fill="url(#${u}ar)" ${ol}/>
    <path d="M${x(-12)} 116 Q${x(-12)} 106 ${x(1)} 104 Q${x(13)} 105 ${x(16)} 113 Q${x(6)} 111 ${x(-2)} 113 Q${x(-8)} 114 ${x(-12)} 116Z" fill="url(#${u}ar)" ${ol}/>
    <path d="M${x(-10)} 121 Q${x(-9)} 113 ${x(2)} 112 Q${x(11)} 113 ${x(13)} 119 Q${x(4)} 117 ${x(-3)} 119Z" fill="url(#${u}ar)" ${ol}/>
    <path d="M${x(-12)} 101 Q${x(0)} 96 ${x(14)} 101" stroke="${B}" stroke-width="1.3" fill="none"/>
    <path d="M${x(-11)} 104 Q${x(-6)} 99 ${x(4)} 98.5" stroke="#fff" stroke-opacity=".5" stroke-width="1" fill="none"/>
    <circle cx="${x(-8)}" cy="106" r=".9" fill="${cpMix(B,.3)}"/><circle cx="${x(8)}" cy="104" r=".9" fill="${cpMix(B,.3)}"/>`;};
  s+=pauld(27,1)+pauld(93,-1);
  // gorgiera e collo
  s+=`<rect x="51" y="82" width="18" height="14" rx="3" fill="url(#${u}us)" ${ol}/><path d="M52 86h16M52 90h16" stroke="#000" stroke-opacity=".5" stroke-width=".8"/>`;
  s+=`<path d="M42 98 Q60 88 78 98 L74 102 Q60 95 46 102Z" fill="url(#${u}tr)" ${ol}/>`;
  // ---- accessori dietro la testa ----
  if(ac.t==='halo')s+=`<ellipse class="cpHalo" cx="60" cy="24" rx="21" ry="5" fill="none" stroke="#ffe066" stroke-width="3" filter="url(#${u}gl)"/><ellipse cx="60" cy="24" rx="21" ry="5" fill="none" stroke="#fff" stroke-width=".8" opacity=".8"/>`;
  if(ac.t==='antenna')s+=`<path d="M76 40 L86 12" stroke="#c8d4e8" stroke-width="1.6"/><path d="M80 30 l4 1 M82 24 l4 1" stroke="#c8d4e8" stroke-width="1"/><circle class="cpBlink" cx="86" cy="11" r="2.4" fill="#ff4d4d" filter="url(#${u}gl)"/>`;
  // ---- testa / elmo ----
  if(H==='hood')s+=`<path d="M28 80 Q24 32 60 24 Q96 32 92 80 L84 96 L36 96Z" fill="url(#${u}hm)" ${ol}/><path d="M34 60 Q40 36 60 30 M86 60 Q80 36 60 30" stroke="#fff" stroke-opacity=".15" stroke-width="1.4" fill="none"/>`;
  const hr=H==='hood'?21:24,hy=H==='hood'?27:29;
  s+=`<ellipse cx="60" cy="62" rx="${hr}" ry="${hy}" fill="url(#${u}hm)" ${ol} filter="url(#${u}sh)"/>`;
  if(H==='hood')s+=`<ellipse cx="60" cy="64" rx="18" ry="22" fill="#05060a" opacity=".75"/>`;
  if(hm.holo)s+=`<ellipse class="cpHolo" cx="60" cy="62" rx="${hr}" ry="${hy}" fill="url(#cpRain)" opacity=".35" style="mix-blend-mode:screen"/>`;
  if(H!=='hood'&&H!=='skull'){
    s+=`<path d="M38 56 Q60 44 82 56" stroke="#05060a" stroke-opacity=".5" stroke-width="1" fill="none"/>`;
    s+=`<path d="M40 74 Q60 92 80 74 L78 82 Q60 96 42 82Z" fill="url(#${u}hm)" ${ol}/>`;
    s+=`<g fill="#05060a" opacity=".55">${[0,1,2].map(i=>`<rect x="${52+i*6}" y="82" width="3.4" height="5" rx="1"/>`).join('')}</g>`;
    s+=`<rect x="32" y="58" width="8" height="17" rx="3.5" fill="url(#${u}hb)" ${ol}/><rect x="80" y="58" width="8" height="17" rx="3.5" fill="url(#${u}hb)" ${ol}/>`;
    s+=`<circle class="cpBlink" cx="36" cy="62" r="1.2" fill="${E}" filter="url(#${u}gl)"/><path d="M34 66h4M34 69h4M82 66h4M82 69h4" stroke="#000" stroke-opacity=".5" stroke-width=".8"/>`;}
  if(H==='crest')s+=`<path d="M57 35 Q60 14 76 9 Q68 24 65 37Z" fill="url(#${u}hb)" ${ol}/><path d="M59 34 Q62 19 72 13" stroke="#fff" stroke-opacity=".5" fill="none"/>`;
  if(H==='horn')s+=`<path d="M41 47 Q22 36 28 14 Q31 30 47 39Z" fill="url(#${u}hb)" ${ol}/><path d="M79 47 Q98 36 92 14 Q89 30 73 39Z" fill="url(#${u}hb)" ${ol}/><path d="M33 36l5-2M31 29l5-1M87 36l-5-2M89 29l-5-1" stroke="#000" stroke-opacity=".4" stroke-width="1"/>`;
  if(H==='crown')s+=`<path class="cpCrown" d="M37 42 L41 22 L50 35 L60 15 L70 35 L79 22 L83 42Z" fill="url(#cpRain)" stroke="#fff3b0" stroke-width="1.1" filter="url(#${u}gl)"/><circle cx="60" cy="20" r="2.3" fill="#fff"/><circle cx="41" cy="24" r="1.4" fill="#fff"/><circle cx="79" cy="24" r="1.4" fill="#fff"/>`;
  if(H==='ace')s+=`<path d="M35 52 Q60 38 85 52" stroke="url(#${u}hb)" stroke-width="3.5" fill="none"/><circle cx="48" cy="47" r="6.5" fill="#1a2a3a" stroke="url(#${u}hb)" stroke-width="2.2"/><circle cx="72" cy="47" r="6.5" fill="#1a2a3a" stroke="url(#${u}hb)" stroke-width="2.2"/><circle cx="46" cy="45" r="2" fill="#9fd8ff" opacity=".7"/><circle cx="70" cy="45" r="2" fill="#9fd8ff" opacity=".7"/>`;
  if(H==='basic')s+=`<path d="M44 40 Q60 34 76 40" stroke="${HB}" stroke-width="2" fill="none"/>`;
  if(H==='skull')s+=`<path d="M42 72 Q44 84 52 88 H68 Q76 84 78 72" fill="url(#${u}hm)" ${ol}/><path d="M48 80v8M53 81v8M58 82v8M63 82v8M68 81v8M73 80v8" stroke="${HB}" stroke-width="1.4"/><path d="M57 74 L60 68 L63 74Z" fill="${HB}"/><path d="M40 66 Q44 74 50 74 M80 66 Q76 74 70 74" stroke="#000" stroke-opacity=".4" fill="none"/>`;
  s+=`<path d="M44 44 Q52 38 62 38" stroke="#fff" stroke-opacity=".55" stroke-width="2.4" stroke-linecap="round" fill="none"/><ellipse cx="48" cy="48" rx="4" ry="2" fill="#fff" opacity=".3"/>`;
  // ---- visore ----
  s+=`<g class="cpVisor" filter="url(#${u}gl)">`;
  const vf=vc.indexOf('url')===0?vc:`url(#${u}vg)`;
  if(V==='band')s+=`<path d="M38 56 Q60 50 82 56 L80 67 Q60 62 40 67Z" fill="${vf}" stroke="#05060a" stroke-width=".8"/><path d="M42 57 Q52 54 62 54" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".8"/>`;
  if(V==='slit')s+=`<path d="M39 59 Q60 55 81 59 L80 63 Q60 59.5 40 63Z" fill="${vf}"/>`;
  if(V==='t')s+=`<path d="M39 54 Q60 50 81 54 L80 61 Q60 58 40 61Z" fill="${vf}"/><rect x="56.5" y="56" width="7" height="20" rx="3" fill="${vf}"/><path d="M42 55 Q50 53 58 53" stroke="#fff" stroke-width="1.2" opacity=".8"/>`;
  if(V==='eyes')s+=`<ellipse cx="50" cy="61" rx="7.5" ry="5.5" fill="${vf}" stroke="#05060a" stroke-width=".8"/><ellipse cx="70" cy="61" rx="7.5" ry="5.5" fill="${vf}" stroke="#05060a" stroke-width=".8"/><ellipse cx="48" cy="59" rx="2.5" ry="1.4" fill="#fff" opacity=".85"/><ellipse cx="68" cy="59" rx="2.5" ry="1.4" fill="#fff" opacity=".85"/>`;
  if(V==='x')s+=`<path d="M42 52 L78 72 M78 52 L42 72" stroke="${vc}" stroke-width="5" stroke-linecap="round"/><path d="M44 53 L56 60" stroke="#fff" stroke-width="1.2" stroke-linecap="round" opacity=".8"/>`;
  if(V==='mono')s+=`<circle cx="60" cy="61" r="9.5" fill="#1a0000" stroke="#05060a" stroke-width="1.2"/><circle cx="60" cy="61" r="7" fill="none" stroke="${vc}" stroke-width="1.4"/><circle cx="60" cy="61" r="4.4" fill="${vc}"/><circle cx="58" cy="59" r="1.6" fill="#fff"/>`;
  s+=`</g>`;
  // ---- accessori davanti ----
  if(ac.t==='scarf')s+=`<path d="M42 94 Q60 103 78 94 L80 101 Q60 110 40 101Z" fill="${ac.a}" ${ol}/><path class="cpScarf" d="M70 101 L86 124 L78 127 L66 103Z" fill="${ac.a}" ${ol}/><path d="M46 98 Q60 104 74 98" stroke="#fff" stroke-opacity=".3" fill="none"/>`;
  if(ac.t==='cannon')s+=`<g transform="rotate(-18 92 92)"><rect x="84" y="86" width="28" height="9" rx="3" fill="url(#${u}tr)" ${ol}/><rect x="108" y="87.5" width="5" height="6" rx="1" fill="#222"/><path d="M88 88h16" stroke="#fff" stroke-opacity=".4"/></g><circle class="cpBlink" cx="110" cy="80" r="1.8" fill="#5ff1ff" filter="url(#${u}gl)"/>`;
  s+=`</g>`;
  if(ac.t==='drone')s+=`<g class="cpDrone"><g transform="translate(99 34)"><ellipse rx="8.5" ry="4.2" fill="url(#${u}tr)" stroke="#fff" stroke-width=".7"/><circle r="2.4" fill="${E}" filter="url(#${u}gl)"/><path d="M-11 -3h6M5 -3h6" stroke="#fff" stroke-width="1.2"/><ellipse cx="-8" cy="-3.5" rx="3.5" ry=".8" fill="#fff" opacity=".5"/><ellipse cx="8" cy="-3.5" rx="3.5" ry=".8" fill="#fff" opacity=".5"/></g></g>`;
  if(ac.t==='orbit')s+=`<g class="cpOrbit">${[0,1,2].map(i=>`<polygon transform="rotate(${i*120} 60 70) translate(60 20)" points="0,-4.5 3.2,0 0,4.5 -3.2,0" fill="${['#ff3d7f','#5ff1ff','#ffd54a'][i]}" stroke="#fff" stroke-width=".5" filter="url(#${u}gl)"/>`).join('')}</g>`;
  s+=`<rect width="120" height="150" fill="url(#${u}vig)"/></g>`;
  return `<svg class="cpSvg ${o.cls||''}" viewBox="0 0 120 150" preserveAspectRatio="xMidYMid meet">${defs}${s}</svg>`;}
function capItemIcon(it,vi){const eq={};for(const sl of CAP_SLOTS)eq[sl.id]=CAP_IT.find(x=>x.s===sl.id&&x.st).id;eq[it.s]=it.id;const vr={};for(const sl of CAP_SLOTS)vr[sl.id]=0;vr[it.s]=vi==null?capVarSel(it.id):vi;return capSvg(eq,{cls:'cpIco',rx:10,var:vr});}
// ---------------- apertura scrigni ----------------
function capRoll(r){const pool=k=>CAP_IT.filter(it=>!it.st&&!it.shop&&it.r===k&&!capS().own[it.id]);
  let rr=r;const x=Math.random();if(x<0.12&&r<4)rr=r+1;else if(x>0.8&&r>0)rr=r-1;
  for(const k of [rr,r,r+1,r-1,r+2,r-2,4,3,2,1,0]){if(k<0||k>4)continue;const p=pool(k);if(p.length)return p[Math.floor(Math.random()*p.length)];}return null;}
function capOpen(i){const C=capS(),ch=C.chests[i];if(!ch)return;C.chests.splice(i,1);const it=capRoll(ch.r);let frag=Math.round([60,150,400,1000,2500][ch.r]*(0.7+Math.random()*0.6));
  if(it){C.own[it.id]=1;frag=Math.round(frag*0.3);}S.frag+=frag;C.opened=(C.opened||0)+1;save();
  const R0=CAP_R[ch.r],RI=it?CAP_R[it.r]:R0;
  modal(`<div class="cpOpen" style="--rc:${R0.c};--ri:${RI.c}"><div class="goTag">Scrigno ${R0.n}</div>
    <div class="cpChestStage" id="cpStage"><div class="cpRays"></div><div class="cpChestBig">${capChestSvg(ch.r)}</div><div class="cpReveal">${it?`<div class="cpRevCard">${capItemIcon(it)}</div>`:''}</div></div>
    <div class="cpRevTxt" id="cpRevTxt"><div class="cpRevR" style="color:${RI.c}">${it?RI.n.toUpperCase():'GIÀ TUTTO TUO'}</div><div class="cpRevN">${it?it.n:'Hai già ogni oggetto di questa rarità'}</div><div class="small">${it?CAP_SLOTS.find(s=>s.id===it.s).ic+' '+CAP_SLOTS.find(s=>s.id===it.s).n+' · ':''}+${fmt(frag)} ◇</div></div>
    <div class="row" style="gap:8px;margin-top:10px">${it?`<button class="b3 gold" style="flex:1" onclick="capEquip('${it.id}',1)">Indossa</button>`:''}<button class="b3" style="flex:1" onclick="openCaptain()">Continua</button></div></div>`);
  sfx('click');setTimeout(()=>{const st=$('cpStage');if(st)st.classList.add('shake');sfx('evolve');},250);setTimeout(()=>{const st=$('cpStage');if(st){st.classList.remove('shake');st.classList.add('open');}sfx('badge');buzz([40,60,160]);const t=$('cpRevTxt');if(t)t.classList.add('on');},1300);}
function capChestSvg(r){const R0=CAP_R[r];return `<svg viewBox="0 0 100 80"><defs><linearGradient id="cpch${r}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${R0.c}"/><stop offset="1" stop-color="${R0.c2}"/></linearGradient></defs>
  <ellipse cx="50" cy="74" rx="38" ry="5" fill="#000" opacity=".4"/><rect x="12" y="34" width="76" height="38" rx="5" fill="url(#cpch${r})" stroke="#000" stroke-width="2"/>
  <g class="cpLid"><path d="M12 36 Q12 12 50 12 Q88 12 88 36Z" fill="url(#cpch${r})" stroke="#000" stroke-width="2"/><path d="M20 30 Q22 18 50 18" stroke="#fff" stroke-opacity=".45" stroke-width="2" fill="none"/></g>
  <rect x="12" y="44" width="76" height="6" fill="#ffd54a" stroke="#000" stroke-width="1.2"/><rect x="44" y="38" width="12" height="16" rx="2" fill="#ffd54a" stroke="#000" stroke-width="1.5"/><circle cx="50" cy="46" r="2.2" fill="#000"/>
  <path d="M22 34v38M78 34v38" stroke="#000" stroke-opacity=".35" stroke-width="2"/></svg>`;}
// ---------------- Area Capitano ----------------
let CAP_TAB='suit';
function capEquip(id,back){const C=capS(),it=CAP_BY[id];if(!it||!C.own[id])return;C.eq[it.s]=id;save();sfx('buy');try{profRender();}catch(e){}if(back)CAP_TAB=it.s;openCaptain();}
function capBuy(id){const it=CAP_BY[id];if(!it||!it.shop)return;const C=capS();if(C.own[id])return capEquip(id);
  if(S.nuc<it.shop){toast('Servono ✦ '+it.shop+' Nuclei');try{openShop();}catch(e){}return;}
  modal(`<div class="cpBuy" style="--rc:${CAP_R[it.r].c}"><div class="goTag">Bottega del Capitano</div><div class="cpBuyArt">${capItemIcon(it)}</div><div class="cpRevR" style="color:${CAP_R[it.r].c}">${CAP_R[it.r].n.toUpperCase()}</div><div class="cpRevN">${it.n}</div>
    <div class="row" style="gap:8px;margin-top:12px"><button class="b3 gold" style="flex:1" onclick="capBuyOk('${id}')">Compra · ✦ ${it.shop}</button><button class="b3" style="flex:1" onclick="openCaptain()">Annulla</button></div></div>`);}
function capBuyOk(id){const it=CAP_BY[id],C=capS();if(!it||S.nuc<it.shop)return;S.nuc-=it.shop;C.own[id]=1;C.eq[it.s]=id;save();sfx('badge');buzz([40,60,140]);toast('✨ '+it.n+' è tuo!');try{profRender();}catch(e){}CAP_TAB=it.s;openCaptain();}
function capBuyChest(r){const P=CAP_CHEST_SHOP.find(x=>x.r===r);if(!P)return;if(S.nuc<P.cost){toast('Servono ✦ '+P.cost+' Nuclei');try{openShop();}catch(e){}return;}
  S.nuc-=P.cost;capS().chests.push({r,src:'shop'});save();capOpen(capS().chests.length-1);}
function openCaptain(){if(R)return;sfx('click');const C=capS(),eq=C.eq,pr=capPrest(),tr=capTopR();
  const tabs=CAP_SLOTS.map(sl=>{const it=capEq(sl.id);return `<button class="cpTab ${CAP_TAB===sl.id?'on':''}" style="--rc:${CAP_R[it.r].c}" onclick="CAP_TAB='${sl.id}';openCaptain()"><span>${sl.ic}</span><small>${sl.n}</small></button>`;}).join('');
  const items=CAP_IT.filter(it=>it.s===CAP_TAB).sort((a,b)=>a.r-b.r).map(it=>{const own=!!C.own[it.id],on=eq[it.s]===it.id,R0=CAP_R[it.r];
    return `<button class="cpItem ${on?'on':''} ${own?'':'lock'} r${it.r}" style="--rc:${R0.c};--rc2:${R0.c2}" onclick="${own?`capEquip('${it.id}')`:`capPreview('${it.id}')`}">
      <div class="cpItArt">${capItemIcon(it)}${on?'<em class="pcChk">✓</em>':''}${!own?'<span class="cpEye">👁</span>':''}${!own?`<span class="cpLock">${it.shop?'✦ '+it.shop:'🔒'}</span>`:''}</div><b>${it.n}</b><small style="color:${R0.c}">${R0.n}${it.shop&&!own?' · Bottega':''}</small></button>`;}).join('');
  const nCh=C.chests.length,owned=CAP_IT.filter(it=>C.own[it.id]).length;
  const chests=nCh?`<div class="cpChests">${C.chests.map((ch,i)=>`<button class="cpChest" style="--rc:${CAP_R[ch.r].c}" onclick="capOpen(${i})"><div>${capChestSvg(ch.r)}</div><small>${CAP_R[ch.r].n}</small></button>`).join('')}</div>`
    :`<div class="cpNoCh">Nessuno scrigno da aprire. In partita, dall'ondata 12, a volte compare uno <b>Scrigno blindato</b> difeso da un raid di guardiani: sconfiggili prima che scada il tempo e vola a prenderlo!</div>`;
  const shop=`<div class="cpShop">${CAP_IT.filter(it=>it.shop).map(it=>`<button class="cpShopIt ${C.own[it.id]?'own':''}" style="--rc:${CAP_R[it.r].c}" onclick="capPreview('${it.id}')"><div class="cpItArt">${capItemIcon(it)}</div><b>${it.n}</b><em>${C.own[it.id]?'✓ Posseduto':'✦ '+it.shop}</em></button>`).join('')}
    ${CAP_CHEST_SHOP.map(P=>`<button class="cpShopIt chest" style="--rc:${CAP_R[P.r].c}" onclick="capChestInfo(${P.r})"><div class="cpItArt">${capChestSvg(P.r)}</div><b>Scrigno ${CAP_R[P.r].n}</b><em>✦ ${P.cost}</em><small class="cpInfoL">Tocca per il contenuto</small></button>`).join('')}</div>`;
  const sc=document.querySelector('#ovBox .cpScroll'),top=sc?sc.scrollTop:0;
  modal(`<div class="cpBox" style="--tr:${CAP_R[tr].c}"><div class="cpHead"><div><div class="goTag">Il tuo personaggio</div><div class="hgTitle">⚔️ Area Capitano</div></div><span class="pill nuc">✦ ${S.nuc}</span></div>
    <div class="cpScroll">
     <div class="cpHero"><div class="cpStage2 r${tr}">${capSvg(eq,{cls:'big'})}<div class="cpFloor"></div></div>
      <div class="cpInfo"><div class="cpNm">${esc(S.prof.name||'Capitano')}</div><div class="cpPr"><span>👑</span><b>${fmt(pr)}</b><small>Prestigio</small></div>
       <div class="cpEqList">${CAP_SLOTS.map(sl=>{const it=capEq(sl.id);return `<div style="--rc:${CAP_R[it.r].c}"><span>${sl.ic}</span><i>${it.n}</i></div>`;}).join('')}</div>
       <div class="cpCnt">Collezione <b>${owned}/${CAP_IT.length}</b> · Raid vinti <b>${C.raids|0}</b></div></div></div>
     <div class="pcSec"><span>🎁</span><b>SCRIGNI</b><i></i><em>${nCh}</em></div>${chests}
     <div class="pcSec"><span>🎨</span><b>GUARDAROBA</b><i></i><em>${CAP_IT.filter(it=>it.s===CAP_TAB&&C.own[it.id]).length}/${CAP_IT.filter(it=>it.s===CAP_TAB).length}</em></div>
     <div class="cpTabs">${tabs}</div><div class="cpItems">${items}</div>
     <div class="pcSec"><span>💎</span><b>BOTTEGA DEL CAPITANO</b><i></i><em>✦</em></div>${shop}</div>
    <button class="b3 goMain" onclick="hideModal()">Chiudi</button></div>`);
  const sc2=document.querySelector('#ovBox .cpScroll');if(sc2)sc2.scrollTop=top;}
// ---------------- carta del profilo: il Capitano nel riquadro ----------------
(function(){const _pr=profRender;profRender=function(){const r=_pr.apply(this,arguments);try{const h=$('profHero');if(h&&!h.querySelector('.cpMini')){const d=document.createElement('button');d.className='cpMini';d.onclick=openCaptain;const mid=h.querySelector('.pcMid');(mid||h).appendChild(d);}
  const m=h&&h.querySelector('.cpMini');if(m){const tr=capTopR(),n=capS().chests.length;m.style.setProperty('--tr',CAP_R[tr].c);m.innerHTML=capSvg(capS().eq,{cls:'mini',rx:10})+`<span class="cpMiniL">CAPITANO</span>${n?`<span class="cpMiniB">🎁 ${n}</span>`:''}`;}}catch(e){console.error(e);}return r;};})();

// ---------------- RAID DELLO SCRIGNO (in partita) ----------------
const RAID_POOL=['tank','shield','ranged','mortar','spinner'];
function raidOk(){return R&&!R.pvp&&!R.net&&!R.mp&&!R.rngW&&!R.tut&&!R.coop&&!R.dm;}
function raidRarity(){const w=R.wave;let r=w<20?0:w<30?1:w<45?2:w<60?3:4;r+=(R.sec||1)-1;return Math.min(4,r);}
(function(){const _nw=nextWave;nextWave=function(){const r=_nw.apply(this,arguments);try{if(raidOk()&&!R.raid&&!R.waveBoss&&R.wave>=12&&(R.raidN|0)<2&&Math.random()<0.22)R.raidPend=4;}catch(e){}return r;};})();
function raidStart(){const a=Math.random()*Math.PI*2,d=240,x=R.tx+Math.cos(a)*d,y=R.ty+Math.sin(a)*d,rr=raidRarity();
  const n=Math.min(6,3+Math.floor(R.wave/15)),G=[];
  for(let i=0;i<n;i++){const k=i===0?'tank':RAID_POOL[Math.floor(Math.random()*RAID_POOL.length)];const an=i/n*Math.PI*2;const n0=R.enemies.length;spawn(ENEMY[k]?k:'tank',x+Math.cos(an)*55,y+Math.sin(an)*55);
    const e=R.enemies[R.enemies.length-1];if(!e||R.enemies.length===n0)continue;const m=i===0?16:8;e.hp*=m;e.maxHp*=m;e.dmg*=1.5;e.elite=1;e.guard=1;e.lv+=i===0?10:6;e.raidX=x;e.raidY=y;if(i===0)e.champ=1;G.push(e);}
  R.waveTot+=G.length;R.raid={x,y,r:rr,t:75,st:'guard',g:G,grab:0};R.raidN=(R.raidN|0)+1;
  R.banner={t:'⚔ RAID!',c:CAP_R[rr].c,l:2.6,s:`Scrigno ${CAP_R[rr].n} · ${G.length} guardiani · 75 s`,sc:'#fff'};sfx('boss');buzz([60,60,120]);R.shake=Math.max(R.shake,8);}
function raidTick(dt){if(R.raidPend!=null){R.raidPend-=dt;if(R.raidPend<=0){R.raidPend=null;raidStart();}}const X=R.raid;if(!X)return;X.t-=dt;
  // i guardiani restano vicino allo scrigno (lo difendono) finché la navicella non si avvicina
  for(const e of X.g){if(e.dead)continue;const dT=dist(e.x,e.y,R.tx,R.ty),dC=dist(e.x,e.y,X.x,X.y);if(dT>200&&dC>70){const k=Math.min(1,40*dt/dC);e.x+=(X.x-e.x)*k;e.y+=(X.y-e.y)*k;}}
  if(X.st==='guard'){if(X.g.every(e=>e.dead)){X.st='open';X.t=Math.max(X.t,20);R.banner={t:'🔓 SBLOCCATO!',c:CAP_R[X.r].c,l:2,s:'Vola a prendere lo scrigno!',sc:'#fff'};sfx('evolve');ring(X.x,X.y,90,CAP_R[X.r].c);}}
  if(X.st==='open'&&dist(R.tx,R.ty,X.x,X.y)<42){X.st='done';const C=capS();C.chests.push({r:X.r,src:'raid',w:R.wave});C.raids=(C.raids|0)+1;save();
    R.annc={t:'SCRIGNO PRESO!',c:CAP_R[X.r].c,l:1.8};burst(X.x,X.y,CAP_R[X.r].c,40,24);burst(X.x,X.y,'#ffd54a',30,20);ring(X.x,X.y,140,CAP_R[X.r].c);R.shake=Math.max(R.shake,10);R.flash=0.3;sfx('badge');buzz([60,40,60,40,200]);
    txt(X.x,X.y,'🎁 Scrigno '+CAP_R[X.r].n+' → Area Capitano',CAP_R[X.r].c,13,90);R.raid=null;return;}
  if(X.t<=0&&X.st!=='done'){for(const e of X.g)if(!e.dead){e.dead=true;e.noRw=1;R.waveKill++;burst(e.x,e.y,'#888',8,12);}R.banner={t:'⌛ FALLITO',c:'#ff5f7e',l:2,s:'Lo scrigno è svanito nel Vuoto',sc:'#ffd0d8'};sfx('lose');R.raid=null;}}
(function(){const _up=update;update=function(dt){const r=_up.apply(this,arguments);try{if(R&&!R.over&&!R.paused&&raidOk())raidTick(dt);}catch(e){console.error(e);}return r;};})();
(function(){const _dr=draw;draw=function(){const r=_dr.apply(this,arguments);try{const X=R&&R.raid;if(!X||!raidOk())return r;g.save();g.setTransform(cv._d,0,0,cv._d,0,0);
  const p=proj(X.x,0,X.y),k=p[2]*1.4,RC=CAP_R[X.r],t=R.t;
  // catene di energia verso i guardiani
  if(X.st==='guard')for(const e of X.g){if(e.dead)continue;const q=proj(e.x,14,e.y);g.strokeStyle=RC.c;g.globalAlpha=0.35+0.25*Math.sin(t*8);g.lineWidth=2;g.setLineDash([5,6]);g.lineDashOffset=-t*40;g.beginPath();g.moveTo(p[0],p[1]-14*k);g.lineTo(q[0],q[1]);g.stroke();g.setLineDash([]);}
  g.globalAlpha=1;
  // colonna di luce quando è aperto
  if(X.st==='open'){const gr=g.createLinearGradient(0,p[1]-220,0,p[1]);gr.addColorStop(0,'rgba(255,255,255,0)');gr.addColorStop(1,RC.c);g.globalAlpha=0.35+0.15*Math.sin(t*6);g.fillStyle=gr;g.fillRect(p[0]-14*k,p[1]-220,28*k,220);g.globalAlpha=1;}
  // ombra + scrigno
  g.fillStyle='rgba(0,0,0,.4)';g.beginPath();g.ellipse(p[0],p[1],22*k,7*k,0,0,7);g.fill();
  const bob=Math.sin(t*3)*3,cx=p[0],cy=p[1]-16*k+bob,w=30*k,h=20*k;
  const gb=g.createLinearGradient(0,cy-h,0,cy+h/2);gb.addColorStop(0,RC.c);gb.addColorStop(1,RC.c2);g.fillStyle=gb;g.strokeStyle='#000';g.lineWidth=2;
  g.beginPath();g.rect(cx-w/2,cy-h*0.3,w,h*0.8);g.fill();g.stroke();g.beginPath();g.moveTo(cx-w/2,cy-h*0.25);g.quadraticCurveTo(cx-w/2,cy-h,cx,cy-h);g.quadraticCurveTo(cx+w/2,cy-h,cx+w/2,cy-h*0.25);g.closePath();g.fill();g.stroke();
  g.fillStyle='#ffd54a';g.fillRect(cx-w/2,cy-h*0.05,w,3*k);g.fillRect(cx-3*k,cy-h*0.3,6*k,9*k);
  // scudo esagonale finché ci sono guardiani
  if(X.st==='guard'){const sr=34*k;g.save();g.globalCompositeOperation='lighter';g.strokeStyle=RC.c;g.globalAlpha=0.5+0.2*Math.sin(t*5);g.lineWidth=2.5;g.beginPath();for(let i=0;i<=6;i++){const a=i/6*Math.PI*2+t*0.5;const xx=cx+Math.cos(a)*sr,yy=cy-6*k+Math.sin(a)*sr*0.8;i?g.lineTo(xx,yy):g.moveTo(xx,yy);}g.stroke();g.globalAlpha=0.12;g.fillStyle=RC.c;g.fill();g.restore();}
  // etichetta e timer
  const lb=(X.st==='guard'?'🛡 ':'🔓 ')+'Scrigno '+RC.n+' · '+Math.max(0,Math.ceil(X.t))+'s'+(X.st==='guard'?' · '+X.g.filter(e=>!e.dead).length+' guardiani':'');
  g.font="bold 11px 'Russo One',sans-serif";g.textAlign='center';g.lineWidth=3;g.strokeStyle='#000';g.fillStyle=X.t<10?'#ff5f7e':RC.c;g.strokeText(lb,cx,cy-h-10*k);g.fillText(lb,cx,cy-h-10*k);
  // freccia ai bordi se lo scrigno è fuori dallo schermo
  const W=VW,H=VH;if(p[0]<10||p[0]>W-10||p[1]<60||p[1]>H-40){const tp=proj(R.tx,0,R.ty),a=Math.atan2(p[1]-tp[1],p[0]-tp[0]);const ex=Math.max(22,Math.min(W-22,W/2+Math.cos(a)*W)),ey=Math.max(80,Math.min(H-60,H/2+Math.sin(a)*H));
    g.save();g.translate(ex,ey);g.rotate(a);g.fillStyle=RC.c;g.globalAlpha=0.7+0.3*Math.sin(t*8);g.beginPath();g.moveTo(14,0);g.lineTo(-8,-9);g.lineTo(-4,0);g.lineTo(-8,9);g.closePath();g.fill();g.restore();
    g.globalAlpha=1;g.font="bold 10px 'Russo One',sans-serif";g.fillStyle='#fff';g.strokeText('🎁',ex,ey-14);g.fillText('🎁',ex,ey-14);}
  g.restore();}catch(e){}return r;};})();
// i guardiani ritirati quando scade il tempo non danno ricompense
(function(){const _rw=reward;reward=function(e){if(e&&e.noRw)return;return _rw.apply(this,arguments);};})();
try{capS();}catch(e){}
try{if(Array.isArray(MAIL_LOCAL)&&!MAIL_LOCAL.find(m=>m.id==='p250'))MAIL_LOCAL.unshift({id:'p250',ic:'⚔️',t:'Novità: Area Capitano e Raid dello Scrigno',from:"NABBINATOR'S STUDIO",ts:'2026-12-07',
  b:"Nel Profilo è arrivato il tuo Capitano!\n\n• Personalizza armatura, elmo, visore, mantello, accessorio e sfondo: 38 oggetti in 5 rarità, da Comune a Mitico\n• In partita, dall'ondata 12, può comparire uno Scrigno blindato difeso da un RAID di guardiani élite: sconfiggili entro 60 secondi e vola a prenderlo. ATTENZIONE: da lontano lo scudo del raid li protegge, devi avvicinarti\n• Più sei avanti (e più difficile è la galassia), più rari sono gli scrigni\n• Nella Bottega del Capitano trovi oggetti mitici esclusivi e scrigni speciali"});}catch(e){}
// il nome sulla carta si rimpicciolisce finché non entra accanto al Capitano
function pcNameFit(){try{const i=document.querySelector('#profHero .pcName');if(!i)return;i.style.fontSize='';const cs=getComputedStyle(i);let fs=parseFloat(cs.fontSize)||26;
  const c=pcNameFit.c||(pcNameFit.c=document.createElement('canvas').getContext('2d')),w=i.clientWidth-(parseFloat(cs.paddingLeft)||0)-(parseFloat(cs.paddingRight)||0)-2,tx=(cs.textTransform==='uppercase'?i.value.toUpperCase():i.value);
  const ls=parseFloat(cs.letterSpacing)||0;let n=0;while(n<40&&fs>11){c.font=`${cs.fontWeight} ${fs}px ${cs.fontFamily}`;const tw=c.measureText(tx).width+ls*tx.length*(fs/(parseFloat(cs.fontSize)||fs));if(tw<=w)break;fs-=1;n++;}i.style.fontSize=fs+'px';}catch(e){}}
(function(){const _pr=profRender;profRender=function(){const r=_pr.apply(this,arguments);requestAnimationFrame(pcNameFit);setTimeout(pcNameFit,120);return r;};})();
document.addEventListener('input',e=>{if(e.target&&e.target.classList&&e.target.classList.contains('pcName'))pcNameFit();});

// ---------------- anteprima oggetto (prova) e contenuto degli scrigni ----------------
function capRates(r){const o={};o[r]=68;if(r<4)o[r+1]=12;else o[r]+=12;if(r>0)o[r-1]=20;else o[r]+=20;return o;}
function capSrc(it){if(it.st)return 'Oggetto iniziale';if(it.shop)return 'Bottega del Capitano · ✦ '+it.shop;const ch=[0,1,2,3,4].filter(r=>capRates(r)[it.r]).map(r=>CAP_R[r].n);return 'Negli scrigni '+ch.join(', ').toLowerCase()+' (raid e Bottega)';}
function capPreview(id){const it=CAP_BY[id];if(!it)return;sfx('click');const C=capS(),own=!!C.own[id],R0=CAP_R[it.r],sl=CAP_SLOTS.find(x=>x.id===it.s),eq2={...C.eq};eq2[it.s]=id;const cur=capEq(it.s);
  modal(`<div class="cpPv" style="--rc:${R0.c}"><div class="cpHead"><button class="hgBack" onclick="openCaptain()">‹</button><div style="flex:1;min-width:0"><div class="goTag">Anteprima · ${sl.ic} ${sl.n}</div><div class="hgTitle" style="font-size:19px">${it.n}</div></div><span class="cpRarB" style="background:${R0.c}">${R0.n}</span></div>
    <div class="cpPvDuo"><div class="cpPvSide"><div class="cpPvLbl">Ora</div><div class="cpPvArt sm">${capSvg(C.eq,{})}</div><small>${cur.n}</small></div>
      <div class="cpPvArr">➜</div><div class="cpPvSide main"><div class="cpPvLbl" style="color:${R0.c}">Con questo</div><div class="cpPvArt">${capSvg(eq2,{})}</div></div></div>
    <div class="cpPvSrc">${own?'✓ Già nella tua collezione':'📍 '+capSrc(it)}</div>
    <div class="row" style="gap:8px;margin-top:10px">${own?`<button class="b3 gold" style="flex:1" onclick="capEquip('${id}',1)">Indossa</button>`:it.shop?`<button class="b3 gold" style="flex:1" onclick="capBuyOk2('${id}')">Compra · ✦ ${it.shop}</button>`:`<button class="b3 gold" style="flex:1" onclick="capChestInfo(${Math.min(3,Math.max(2,it.r))})">Vedi scrigni</button>`}<button class="b3" style="flex:1" onclick="openCaptain()">Indietro</button></div></div>`);}
function capBuyOk2(id){const it=CAP_BY[id];if(S.nuc<it.shop){toast('Servono ✦ '+it.shop+' Nuclei');try{openShop();}catch(e){}return;}capBuyOk(id);}
function capChestInfo(r){sfx('click');const P=CAP_CHEST_SHOP.find(x=>x.r===r),R0=CAP_R[r],rt=capRates(r),C=capS();
  const rows=Object.keys(rt).map(Number).sort((a,b)=>b-a).map(k=>{const its=CAP_IT.filter(it=>!it.st&&!it.shop&&it.r===k);return `<div class="cpDrop" style="--rc:${CAP_R[k].c}"><div class="cpDropH"><b>${CAP_R[k].n}</b><span>${rt[k]}%</span><i style="width:${rt[k]}%"></i></div>
    <div class="cpDropIts">${its.map(it=>`<button class="cpDropIt ${C.own[it.id]?'own':''}" onclick="capPreview('${it.id}')"><div class="cpItArt">${capItemIcon(it)}</div><small>${it.n}</small>${C.own[it.id]?'<em class="pcChk">✓</em>':''}</button>`).join('')}</div></div>`;}).join('');
  modal(`<div class="cpPv" style="--rc:${R0.c}"><div class="cpHead"><button class="hgBack" onclick="openCaptain()">‹</button><div style="flex:1"><div class="goTag">Contenuto</div><div class="hgTitle" style="font-size:19px">Scrigno ${R0.n}</div></div><span class="pill nuc">✦ ${S.nuc}</span></div>
    <div class="cpScroll"><div class="cpChInfo"><div class="cpChInfoArt">${capChestSvg(r)}</div><div><b>1 oggetto</b> che non possiedi ancora + frammenti ◇<br><small>Se possiedi già tutto quella rarità, ricevi più frammenti. Tocca un oggetto per vederlo addosso al tuo Capitano.</small></div></div>${rows}</div>
    <div class="row" style="gap:8px;margin-top:10px">${P?`<button class="b3 gold" style="flex:1" onclick="capBuyChest(${r})">Compra · ✦ ${P.cost}</button>`:''}<button class="b3" style="flex:1" onclick="openCaptain()">Indietro</button></div></div>`);}
// ---------------- Area Capitano: nuova impaginazione ----------------
function capGoTab(sl){CAP_TAB=sl;openCaptain();setTimeout(()=>{const t=document.querySelector('#ovBox .cpTabs');if(t)t.scrollIntoView({behavior:'smooth',block:'start'});},60);}
function openCaptain(){if(R)return;sfx('click');const C=capS(),eq=C.eq,pr=capPrest(),tr=capTopR(),TR=CAP_R[tr];
  const owned=CAP_IT.filter(it=>C.own[it.id]).length,tot=CAP_IT.length,pct=Math.round(owned/tot*100);
  const med=sl=>{const it=capEq(sl.id),R0=CAP_R[it.r];return `<button class="cpMed r${it.r}" style="--rc:${R0.c}" onclick="capGoTab('${sl.id}')"><span class="cpMedI">${sl.ic}</span><span class="cpMedT"><small>${sl.n}</small><b>${it.n}</b></span></button>`;};
  const L=CAP_SLOTS.slice(0,3),Rr=CAP_SLOTS.slice(3);
  const tabs=CAP_SLOTS.map(sl=>{const it=capEq(sl.id);return `<button class="cpTab ${CAP_TAB===sl.id?'on':''}" style="--rc:${CAP_R[it.r].c}" onclick="CAP_TAB='${sl.id}';openCaptain()"><span>${capSlotSvg(sl.id,it.r)}</span><small>${sl.n}</small></button>`;}).join('');
  const items=CAP_IT.filter(it=>it.s===CAP_TAB).sort((a,b)=>a.r-b.r).map(it=>{const own=!!C.own[it.id],on=eq[it.s]===it.id,R0=CAP_R[it.r];
    return `<button class="cpItem ${on?'on':''} ${own?'':'lock'} r${it.r}" style="--rc:${R0.c};--rc2:${R0.c2}" onclick="${own?`capEquip('${it.id}')`:`capPreview('${it.id}')`}">
      <div class="cpItArt">${capItemIcon(it)}${on?'<em class="pcChk">✓</em>':''}${!own?`<span class="cpLock">${it.shop?'✦ '+it.shop:'🔒'}</span><span class="cpEye">👁</span>`:''}</div><b>${it.n}</b><small style="color:${R0.c}">${R0.n}${it.shop&&!own?' · Bottega':''}</small></button>`;}).join('');
  const nCh=C.chests.length;
  const chests=nCh?`<div class="cpChests">${C.chests.map((ch,i)=>`<button class="cpChest" style="--rc:${CAP_R[ch.r].c}" onclick="capOpen(${i})"><div>${capChestSvg(ch.r)}</div><small>${CAP_R[ch.r].n}</small><em>APRI</em></button>`).join('')}</div>`
    :`<div class="cpNoCh2"><div class="cpNoChArt">${capChestSvg(1)}<span>?</span></div><div><b>Nessuno scrigno da aprire</b><small>Dall'ondata 12 compare a volte uno <b>Scrigno blindato</b> difeso da un raid: batti i guardiani entro 60 s (da vicino: lo scudo li protegge dai colpi lontani) e vola a prenderlo.</small></div></div>`;
  const feat=`<div class="cpFeat">${CAP_CHEST_SHOP.map(P=>{const R0=CAP_R[P.r],rt=capRates(P.r);return `<button class="cpFeatIt" style="--rc:${R0.c};--rc2:${R0.c2}" onclick="capChestInfo(${P.r})"><i class="pcShine"></i><span class="cpFeatTag">${P.r>=3?'🔥 IL MIGLIORE':'⭐ CONSIGLIATO'}</span>
      <div class="cpFeatArt">${capChestSvg(P.r)}</div><b>Scrigno ${R0.n}</b><small>${Object.keys(rt).sort((a,b)=>b-a).slice(0,2).map(k=>CAP_R[k].n+' '+rt[k]+'%').join(' · ')}</small><em>✦ ${P.cost}</em></button>`;}).join('')}</div>`;
  const shop=`<div class="cpShop">${CAP_IT.filter(it=>it.shop).map(it=>`<button class="cpShopIt ${C.own[it.id]?'own':''}" style="--rc:${CAP_R[it.r].c}" onclick="capPreview('${it.id}')"><div class="cpItArt">${capItemIcon(it)}<span class="cpEye">👁</span></div><b>${it.n}</b><em>${C.own[it.id]?'✓ Posseduto':'✦ '+it.shop}</em></button>`).join('')}</div>`;
  const sc=document.querySelector('#ovBox .cpScroll'),top=sc?sc.scrollTop:0;
  modal(`<div class="cpBox" style="--tr:${TR.c}"><div class="cpHead"><div><div class="goTag">Il tuo personaggio</div><div class="hgTitle">⚔️ Area Capitano</div></div><span class="pill nuc">✦ ${S.nuc}</span></div>
    <div class="cpScroll">
     <div class="cpHero2 r${tr}">
      <div class="cpBeam"></div><svg class="cpRune" viewBox="0 0 200 60"><ellipse cx="100" cy="30" rx="92" ry="22" fill="none" stroke="${TR.c}" stroke-width="1.5" stroke-dasharray="2 5" opacity=".7"/><ellipse cx="100" cy="30" rx="70" ry="16" fill="none" stroke="${TR.c}" stroke-width="2.5" opacity=".45"/><ellipse cx="100" cy="30" rx="50" ry="11" fill="${TR.c}" opacity=".18"/></svg>
      <div class="cpTopL"><span>👑</span><b>${fmt(pr)}</b><small>PRESTIGIO</small></div>
      <div class="cpTopR" style="--p:${pct}"><div><b>${owned}</b><small>/${tot}</small></div><span>COLLEZIONE</span></div>
      <div class="cpMeds L">${L.map(med).join('')}</div><div class="cpMeds Rr">${Rr.map(med).join('')}</div>
      <div class="cpHeroArt">${capSvg(eq,{cls:'big',rx:18})}</div>
      <div class="cpPlate"><b>${esc(S.prof.name||'Capitano')}</b><span><i style="color:${TR.c}">${TR.n}</i> · ⚔ Raid vinti ${C.raids|0} · 🎁 Aperti ${C.opened|0}</span></div>
     </div>
     <div class="pcSec"><span>🎁</span><b>SCRIGNI</b><i></i><em>${nCh}</em></div>${chests}${feat}
     <div class="pcSec"><span>🎨</span><b>GUARDAROBA</b><i></i><em>${CAP_IT.filter(it=>it.s===CAP_TAB&&C.own[it.id]).length}/${CAP_IT.filter(it=>it.s===CAP_TAB).length}</em></div>
     <div class="cpTabs">${tabs}</div><div class="cpItems">${items}</div>
     <div class="pcSec"><span>💎</span><b>BOTTEGA DEL CAPITANO</b><i></i><em>✦</em></div>${shop}</div>
    <button class="b3 goMain" onclick="hideModal()">Chiudi</button></div>`);
  const sc2=document.querySelector('#ovBox .cpScroll');if(sc2)sc2.scrollTop=top;}
// ---------------- prova dal vivo: menu accanto al medaglione ----------------
let CAP_FLY=null;
function capLiveArt(eq){const a=document.querySelector('#ovBox .cpHeroArt');if(a){a.innerHTML=capSvg(eq,{cls:'big',rx:18});a.classList.remove('pop');void a.offsetWidth;a.classList.add('pop');}}
function capMedRefresh(){const C=capS();document.querySelectorAll('#ovBox .cpMed').forEach(b=>{const sl=b.dataset.s;if(!sl)return;const it=CAP_BY[(CAP_FLY&&CAP_FLY.s===sl&&CAP_FLY.pv)||C.eq[sl]];b.style.setProperty('--rc',CAP_R[it.r].c);const t=b.querySelector('.cpMedT b');if(t)t.textContent=it.n;b.classList.toggle('sel',!!(CAP_FLY&&CAP_FLY.s===sl));});}
function capFly(sl){sfx('click');const C=capS();if(CAP_FLY&&CAP_FLY.s===sl)return capFlyClose();CAP_FLY={s:sl,pv:null,dirty:CAP_FLY?CAP_FLY.dirty:false};capFlyDraw();capMedRefresh();}
function capFlyDraw(){const box=document.querySelector('#ovBox .cpFly'),hero=document.querySelector('#ovBox .cpHero2');if(!box||!CAP_FLY)return;const C=capS(),sl=CAP_SLOTS.find(x=>x.id===CAP_FLY.s);
  const its=CAP_IT.filter(it=>it.s===sl.id).sort((a,b)=>a.r-b.r),cur=CAP_FLY.pv||C.eq[sl.id],pvIt=CAP_FLY.pv&&CAP_BY[CAP_FLY.pv];
  const act=pvIt&&!C.own[pvIt.id]?`<div class="cpFlyAct" style="--rc:${CAP_R[pvIt.r].c}"><span><b>${pvIt.n}</b><small>${CAP_R[pvIt.r].n} · anteprima</small></span>${pvIt.shop?`<button class="b3 gold" onclick="capBuyOk2('${pvIt.id}')">✦ ${pvIt.shop}</button>`:`<button class="b3" onclick="capChestInfo(${Math.min(3,Math.max(2,pvIt.r))})">🎁 Scrigni</button>`}<button class="b3" onclick="capFlyPick('${C.eq[sl.id]}')">Annulla</button></div>`:'';
  box.innerHTML=`<div class="cpFlyH"><span><i class="cpFlyI">${capSlotSvg(sl.id,capEq(sl.id).r)}</i>${sl.n}</span><small>${its.filter(it=>C.own[it.id]).length}/${its.length}</small><button onclick="capFlyClose()">✕</button></div>
    <div class="cpFlyList">${its.map(it=>{const own=!!C.own[it.id],on=cur===it.id,R0=CAP_R[it.r];return `<button class="cpFlyIt ${on?'on':''} ${own?'':'lock'}" style="--rc:${R0.c}" onclick="capFlyPick('${it.id}')"><div class="cpItArt">${capItemIcon(it)}${!own?`<span class="cpFlyL">${it.shop?'✦'+it.shop:'🔒'}</span>`:''}</div><small>${it.n}</small></button>`;}).join('')}</div>${act}`;
  hero.classList.add('flyOn');hero.classList.toggle('flyAct',!!act);const on=box.querySelector('.cpFlyIt.on');if(on)on.scrollIntoView({block:'nearest',inline:'center'});}
function capFlyPick(id){const it=CAP_BY[id],C=capS();if(!it||!CAP_FLY)return;sfx('click');
  if(C.own[id]){C.eq[it.s]=id;CAP_FLY.pv=null;CAP_FLY.dirty=true;save();try{profRender();}catch(e){}capLiveArt(C.eq);}
  else{CAP_FLY.pv=id;const eq2={...C.eq};eq2[it.s]=id;capLiveArt(eq2);}
  capFlyDraw();capMedRefresh();}
function capFlyClose(){const d=CAP_FLY&&CAP_FLY.dirty;const C=capS();if(CAP_FLY&&CAP_FLY.pv)capLiveArt(C.eq);CAP_FLY=null;const h=document.querySelector('#ovBox .cpHero2');if(h)h.classList.remove('flyOn','flyAct');const b=document.querySelector('#ovBox .cpFly');if(b)b.innerHTML='';capMedRefresh();if(d)openCaptain();}
(function(){const _oc=openCaptain;openCaptain=function(){CAP_FLY=null;const r=_oc.apply(this,arguments);try{const h=document.querySelector('#ovBox .cpHero2');if(h&&!h.querySelector('.cpFly'))h.insertAdjacentHTML('beforeend','<div class="cpFly"></div>');
  document.querySelectorAll('#ovBox .cpMed').forEach(b=>{const m=(b.getAttribute('onclick')||'').match(/capGoTab\('(\w+)'\)/);if(m){b.dataset.s=m[1];b.setAttribute('onclick',`capFly('${m[1]}')`);}});}catch(e){console.error(e);}return r;};})();

// ---------------- VARIANTI DI COLORE ----------------
// Ogni armatura, elmo, visore, mantello e sfondo ha 5 varianti: Originale (gratis), Cremisi, Smeraldo, Notte
// (frammenti) e Olografica (nuclei, con riflesso arcobaleno animato). Si provano dal vivo sul Capitano.
const CAP_TINT=[{n:'Originale',sw:null},{n:'Cremisi',c1:'#8a1a2a',c2:'#ff5a6e',c3:'#ffd54a'},{n:'Smeraldo',c1:'#0f5a3a',c2:'#5fffb0',c3:'#c8ffe0'},{n:'Notte',c1:'#16163a',c2:'#7a8aff',c3:'#5ff1ff'},{n:'Olografica',c1:'#5a3aaa',c2:'#5ff1ff',c3:'#ff3d7f',holo:1,prem:1}];
const CAP_VSLOTS={suit:1,helm:1,visor:1,cape:1,bg:1};
function capHasVar(it){return !!(it&&CAP_VSLOTS[it.s]&&!(it.s==='cape'&&it.p.t==='none'));}
function capVarCost(it,vi){const T0=CAP_TINT[vi];if(!vi)return null;return T0.prem?{nuc:25}:{frag:200*(it.r+1)};}
function capVarOwn(id,vi){if(!vi)return true;const C=capS();C.vown=C.vown||{};return !!C.vown[id+':'+vi];}
function capVarSel(id){const C=capS();C.var=C.var||{};const v=C.var[id]|0;return capVarOwn(id,v)?v:0;}
function capVarSw(it,vi){const T0=CAP_TINT[vi];if(!vi){const p=it.p;return p.a||p.c||'#888';}return T0.holo?'conic-gradient(#ff3d7f,#ffd54a,#5ff1ff,#c07bff,#ff3d7f)':T0.c2;}
function capVarP(it,vi){const p=it.p;if(!vi||!capHasVar(it))return p;const T0=CAP_TINT[vi],q={...p};
  if(it.s==='suit'){q.a=T0.c1;q.b=T0.c2;q.e=T0.c3;q.lava=0;q.gold=0;if(T0.holo)q.holo=1;}
  else if(it.s==='helm'){q.a=T0.c1;q.b=T0.c2;if(T0.holo)q.holo=1;}
  else if(it.s==='visor'){q.c=T0.holo?'url(#cpRain)':T0.c2;}
  else if(it.s==='cape'){q.a=T0.holo?'url(#cpAur)':T0.c1;q.b=T0.c2;}
  else if(it.s==='bg'){q.a=T0.c1;q.b='#04030a';if(T0.holo)q.aur=1;}
  return q;}
function capVarBuy(id,vi,after){const it=CAP_BY[id],c=capVarCost(it,vi),C=capS();if(!c||capVarOwn(id,vi))return;
  if(c.nuc&&S.nuc<c.nuc){toast('Servono ✦ '+c.nuc+' Nuclei');try{openShop();}catch(e){}return;}if(c.frag&&S.frag<c.frag){toast('Servono ◇ '+fmt(c.frag));return;}
  if(c.nuc)S.nuc-=c.nuc;else S.frag-=c.frag;C.vown=C.vown||{};C.vown[id+':'+vi]=1;C.var=C.var||{};C.var[id]=vi;save();sfx('badge');buzz([40,60,120]);toast('🎨 '+it.n+' · variante '+CAP_TINT[vi].n+' sbloccata!');try{profRender();}catch(e){}if(after)after();}
function capVarRow(it,cur,fn){if(!capHasVar(it))return '';return `<div class="cpVars"><span class="cpVarsL">🎨 Varianti</span>${CAP_TINT.map((T0,vi)=>{const own=capVarOwn(it.id,vi),c=capVarCost(it,vi);
  return `<button class="cpVar ${cur===vi?'on':''} ${own?'':'lock'}" style="--sw:${capVarSw(it,vi)}" onclick="${fn}(${vi})" title="${T0.n}"><i></i><small>${T0.n}</small>${!own?`<em>${c.nuc?'✦'+c.nuc:'◇'+fmt(c.frag)}</em>`:''}</button>`;}).join('')}</div>`;}
// nel menu dei medaglioni: riga delle varianti sotto gli oggetti
(function(){const _fd=capFlyDraw;capFlyDraw=function(){_fd.apply(this,arguments);try{const box=document.querySelector('#ovBox .cpFly');if(!box||!CAP_FLY)return;const C=capS(),id=CAP_FLY.pv||C.eq[CAP_FLY.s],it=CAP_BY[id];
  if(!capHasVar(it))return;const cur=CAP_FLY.vpv!=null?CAP_FLY.vpv:capVarSel(id);const list=box.querySelector('.cpFlyList');list.insertAdjacentHTML('afterend',capVarRow(it,cur,'capFlyVar'));
  if(CAP_FLY.vpv!=null&&!capVarOwn(id,CAP_FLY.vpv)&&C.own[id]){const vi=CAP_FLY.vpv,c=capVarCost(it,vi),T0=CAP_TINT[vi];const old=box.querySelector('.cpFlyAct');if(old)old.remove();
    box.insertAdjacentHTML('beforeend',`<div class="cpFlyAct" style="--rc:${CAP_R[it.r].c}"><span><b>${it.n} · ${T0.n}</b><small>Variante · anteprima</small></span><button class="b3 gold" onclick="capVarBuy('${id}',${vi},()=>{CAP_FLY.vpv=null;capFlyDraw();})">${c.nuc?'✦ '+c.nuc:'◇ '+fmt(c.frag)}</button><button class="b3" onclick="capFlyVar(${capVarSel(id)})">Annulla</button></div>`);
    document.querySelector('#ovBox .cpHero2').classList.add('flyAct');}}catch(e){console.error(e);}};})();
function capFlyVar(vi){if(!CAP_FLY)return;sfx('click');const C=capS(),id=CAP_FLY.pv||C.eq[CAP_FLY.s],it=CAP_BY[id];
  if(capVarOwn(id,vi)&&C.own[id]){C.var=C.var||{};C.var[id]=vi;save();CAP_FLY.vpv=null;CAP_FLY.dirty=true;try{profRender();}catch(e){}}else CAP_FLY.vpv=vi;
  const eq2={...C.eq};eq2[it.s]=id;const vr={};vr[it.s]=vi;const a=document.querySelector('#ovBox .cpHeroArt');if(a){a.innerHTML=capSvg(eq2,{cls:'big',rx:18,var:vr});a.classList.remove('pop');void a.offsetWidth;a.classList.add('pop');}capFlyDraw();}
(function(){const _fp=capFlyPick;capFlyPick=function(id){if(CAP_FLY)CAP_FLY.vpv=null;return _fp.apply(this,arguments);};
  const _fc=capFlyClose;capFlyClose=function(){if(CAP_FLY&&CAP_FLY.vpv!=null){CAP_FLY.vpv=null;const C=capS();const a=document.querySelector('#ovBox .cpHeroArt');if(a)a.innerHTML=capSvg(C.eq,{cls:'big',rx:18});}return _fc.apply(this,arguments);};})();
// nell'anteprima: sfoglia le varianti anche degli oggetti che non hai
let CAP_PVV=0;
(function(){const _pv=capPreview;capPreview=function(id,vi){CAP_PVV=vi||0;const r=_pv.call(this,id);try{const it=CAP_BY[id];if(!capHasVar(it))return r;const C=capS(),eq2={...C.eq};eq2[it.s]=id;const vr={};vr[it.s]=CAP_PVV;
  const art=document.querySelector('#ovBox .cpPvSide.main .cpPvArt');if(art)art.innerHTML=capSvg(eq2,{var:vr});
  const src=document.querySelector('#ovBox .cpPvSrc');if(src)src.insertAdjacentHTML('beforebegin',capVarRow(it,CAP_PVV,`(v=>capPreview('${id}',v))`));
  if(CAP_PVV&&C.own[id]&&!capVarOwn(id,CAP_PVV)){const c=capVarCost(it,CAP_PVV);src.insertAdjacentHTML('afterend',`<button class="b3 gold" style="width:100%;margin-top:6px" onclick="capVarBuy('${id}',${CAP_PVV},()=>capPreview('${id}',${CAP_PVV}))">Sblocca variante ${CAP_TINT[CAP_PVV].n} · ${c.nuc?'✦ '+c.nuc:'◇ '+fmt(c.frag)}</button>`);}
  else if(CAP_PVV&&C.own[id]&&capVarOwn(id,CAP_PVV)&&capVarSel(id)!==CAP_PVV){src.insertAdjacentHTML('afterend',`<button class="b3 gold" style="width:100%;margin-top:6px" onclick="capVarUse('${id}',${CAP_PVV})">Usa la variante ${CAP_TINT[CAP_PVV].n}</button>`);}
  else if(CAP_PVV&&!C.own[id]){src.insertAdjacentHTML('afterend','<div class="small" style="text-align:center;margin-top:4px;opacity:.75">Ottieni prima l\'oggetto per sbloccare le sue varianti</div>');}}catch(e){console.error(e);}return r;};})();
// nel guardaroba: gli oggetti che hai si possono anche sfogliare in anteprima (tieni premuto = anteprima)

function capVarUse(id,vi){const C=capS(),it=CAP_BY[id];C.var=C.var||{};C.var[id]=vi;C.eq[it.s]=id;save();sfx('buy');try{profRender();}catch(e){}capPreview(id,vi);}
// ---------------- RAID ESTREMO ----------------
// I guardiani sono tarati sulla potenza attuale della navicella (non basta potenziarsi in automatico):
// ogni guardiano richiede ~10 s di fuoco continuo, il campione ~30 s. Da lontano lo SCUDO DEL RAID riduce i danni
// dell'80%: bisogna avvicinarsi (e rischiare). I guardiani sparano anelli di proiettili e il campione cura gli altri.
const RAID_T=60,RAID_NEAR=170;
function raidDps(){const st=R.st;let d=st.dmg*st.aspd*(st.shots||1);try{d*=1+0.15*(st.drones||0);}catch(e){}try{d+=R.troops.length*st.dmg*0.25;}catch(e){}return d;}
(function(){const _rs=raidStart;raidStart=function(){_rs.apply(this,arguments);try{const X=R.raid;if(!X)return;X.t=RAID_T;const dps=raidDps();
  for(const e of X.g){const need=dps*(e.champ?30:10)*(1+R.wave*0.01);if(e.hp<need){e.hp=need;e.maxHp=need;}e.dmg*=1.3;e.rT=2+Math.random()*3;}
  R.banner={t:'⚔ RAID!',c:CAP_R[X.r].c,l:2.8,s:`Scrigno ${CAP_R[X.r].n} · ${X.g.length} guardiani · ${RAID_T} s · avvicinati per spezzare lo scudo`,sc:'#fff'};}catch(e){console.error(e);}};})();
(function(){const _h=hit;hit=function(e,amt,noCrit){if(e&&e.guard&&!e.dead&&R&&dist(e.x,e.y,R.tx,R.ty)>RAID_NEAR){amt*=0.2;if(!e._shT||R.t-e._shT>0.35){e._shT=R.t;txt(e.x,e.y,'SCUDO','#9fd8ff',10,30);}}return _h.call(this,e,amt,noCrit);};})();
(function(){const _rt=raidTick;raidTick=function(dt){_rt.apply(this,arguments);try{const X=R.raid;if(!X||X.st!=='guard')return;const champ=X.g.find(e=>e.champ&&!e.dead);
  for(const e of X.g){if(e.dead)continue;
    if(champ&&e!==champ)e.hp=Math.min(e.maxHp,e.hp+e.maxHp*0.03*dt);
    e.rT-=dt;if(e.rT<=0&&dist(e.x,e.y,R.tx,R.ty)<300){e.rT=e.champ?3:4.5;const n=e.champ?14:9,o=Math.random();for(let i=0;i<n;i++){const a=o+i/n*Math.PI*2;R.proj.push({k:'e',x:e.x,y:e.y,h:20,vx:Math.cos(a)*120,vy:Math.sin(a)*120,dmg:e.dmg*0.45,l:3,boss:1});}ring(e.x,e.y,40,CAP_R[X.r].c);}}}catch(e){console.error(e);}};})();
// scudo visibile sui guardiani lontani
(function(){const _dr=draw;draw=function(){const r=_dr.apply(this,arguments);try{const X=R&&R.raid;if(!X||X.st!=='guard'||!raidOk())return r;g.save();g.setTransform(cv._d,0,0,cv._d,0,0);
  for(const e of X.g){if(e.dead)continue;const far=dist(e.x,e.y,R.tx,R.ty)>RAID_NEAR,p=proj(e.x,e.d.h/2+(e.d.fly?14:0),e.y),rr=e.d.r*p[2]*2;
    g.strokeStyle=far?'rgba(159,216,255,'+(0.5+0.3*Math.sin(R.t*6))+')':'rgba(255,90,110,.6)';g.lineWidth=far?2.5:1.5;g.setLineDash(far?[]:[3,4]);g.beginPath();g.arc(p[0],p[1],rr,0,7);g.stroke();
    const hp=Math.max(0,e.hp/e.maxHp),w=rr*2;g.setLineDash([]);g.fillStyle='#000a';g.fillRect(p[0]-w/2,p[1]-rr-8,w,4);g.fillStyle=e.champ?'#ffb020':'#ff5a6e';g.fillRect(p[0]-w/2,p[1]-rr-8,w*hp,4);}
  // anello della zona d'attacco intorno alla navicella
  const q=proj(R.tx,0,R.ty);g.strokeStyle='rgba(159,216,255,.35)';g.setLineDash([6,6]);g.lineDashOffset=-R.t*20;g.lineWidth=1.5;g.beginPath();g.ellipse(q[0],q[1],RAID_NEAR*q[2],RAID_NEAR*q[2]*0.42,0,0,7);g.stroke();g.setLineDash([]);
  g.restore();}catch(e){}return r;};})();
// RAID ESTREMO II: anche giocando attivi deve essere una sfida vera.
// Danni dei guardiani in % della vita massima (non si annullano potenziandosi), raffiche mirate, aura bruciante
// a distanza ravvicinata e guardiani più resistenti (16 s di fuoco, campione 45 s).
(function(){const _rs=raidStart;raidStart=function(){_rs.apply(this,arguments);try{const X=R.raid;if(!X)return;for(const e of X.g){e.hp*=1.9;e.maxHp*=1.9;e.aT=1.5+Math.random()*2;}}catch(e){}};})();
(function(){const _rt=raidTick;raidTick=function(dt){_rt.apply(this,arguments);try{const X=R.raid;if(!X||X.st!=='guard')return;const mh=R.st.maxHp;
  for(const p of R.proj)if(p.k==='e'&&p.boss&&!p.rdx&&p.l>2.9&&X.g.some(e=>!e.dead&&dist(e.x,e.y,p.x,p.y)<30)){p.rdx=1;p.dmg=mh*(0.07);}
  for(const e of X.g){if(e.dead)continue;const d=dist(e.x,e.y,R.tx,R.ty);
    // raffica mirata
    e.aT-=dt;if(e.aT<=0&&d<340){e.aT=e.champ?1.6:2.4;const a0=Math.atan2(R.ty-e.y,R.tx-e.x);for(let k=-1;k<=1;k++){const a=a0+k*0.16;R.proj.push({k:'e',x:e.x,y:e.y,h:22,vx:Math.cos(a)*175,vy:Math.sin(a)*175,dmg:mh*(e.champ?0.09:0.06),l:3,boss:1,rdx:1});}}
    // aura bruciante
    if(d<95){damageTower(mh*(e.champ?0.05:0.035)*dt);if(Math.random()<dt*4)burst(R.tx,R.ty,'#ff5a6e',3,20);}}}catch(e){console.error(e);}};})();
// ---------------- ICONE SLOT in stile scrigni (contorno nero, gradiente della rarità, rifiniture dorate) ----------------
let CAP_SIC=0;
function capSlotSvg(s,r){const R0=CAP_R[r]||CAP_R[0],id='cps'+(++CAP_SIC),F=`url(#${id})`,K='stroke="#000" stroke-width="2" stroke-linejoin="round"',G='#ffd54a',H='stroke="#fff" stroke-opacity=".5" stroke-width="1.8" fill="none" stroke-linecap="round"';
  const d={
  bg:`<rect x="5" y="7" width="30" height="26" rx="4" fill="#1a1440" ${K}/><circle cx="12" cy="13" r="1" fill="#fff"/><circle cx="29" cy="11" r=".9" fill="#fff"/><circle cx="27" cy="27" r=".8" fill="#fff"/><circle cx="20" cy="20" r="7" fill="${F}" ${K}/><ellipse cx="20" cy="20" rx="12" ry="3.4" fill="none" stroke="${G}" stroke-width="2.2" transform="rotate(-18 20 20)"/><path d="M16 17 Q17 15 20 14.5" ${H}/>`,
  cape:`<path d="M13 7 L27 7 Q34 20 33 33 Q29 30 26 33 Q23 30 20 33 Q17 30 14 33 Q11 30 7 33 Q6 20 13 7Z" fill="${F}" ${K}/><path d="M13 7 Q20 12 27 7" fill="none" stroke="#000" stroke-width="2"/><circle cx="20" cy="10" r="2.6" fill="${G}" stroke="#000" stroke-width="1.5"/><path d="M12 14 Q10 22 10.5 28" ${H}/>`,
  suit:`<path d="M20 5 L33 9 Q33 25 20 35 Q7 25 7 9Z" fill="${F}" ${K}/><path d="M20 9 L29 12 Q29 23 20 30 Q11 23 11 12Z" fill="none" stroke="${G}" stroke-width="2"/><circle cx="20" cy="19" r="3.4" fill="#7ff3ff" stroke="#000" stroke-width="1.5"/><path d="M11 11 Q11 17 13 21" ${H}/>`,
  helm:`<path d="M7 25 Q7 7 20 7 Q33 7 33 25 L33 29 Q33 32 30 32 L10 32 Q7 32 7 29Z" fill="${F}" ${K}/><rect x="10" y="18" width="20" height="7" rx="3.5" fill="#7ff3ff" stroke="#000" stroke-width="1.8"/><rect x="18" y="5" width="4" height="7" rx="1.5" fill="${G}" stroke="#000" stroke-width="1.5"/><path d="M11 15 Q12 10 17 9" ${H}/>`,
  visor:`<path d="M4 18 Q4 13 9 13 L31 13 Q36 13 36 18 L36 24 Q36 29 31 29 L25 29 Q22 29 20 25 Q18 29 15 29 L9 29 Q4 29 4 24Z" fill="${F}" ${K}/><rect x="7.5" y="16" width="10" height="9" rx="3" fill="#7ff3ff" stroke="#000" stroke-width="1.5"/><rect x="22.5" y="16" width="10" height="9" rx="3" fill="#7ff3ff" stroke="#000" stroke-width="1.5"/><rect x="18" y="12" width="4" height="4" rx="1" fill="${G}" stroke="#000" stroke-width="1.2"/><path d="M9.5 18.5 L12 18.5" ${H}/><path d="M24.5 18.5 L27 18.5" ${H}/>`,
  acc:`<path d="M20 4 L24 15 L35 16 L26.5 23 L29.5 34 L20 28 L10.5 34 L13.5 23 L5 16 L16 15Z" fill="${F}" ${K}/><path d="M20 11 L22 17 L28 17.5 L23.5 21 L25 27 L20 24 L15 27 L16.5 21 L12 17.5 L18 17Z" fill="${G}" stroke="#000" stroke-width="1.2"/><path d="M15 15.5 L18 15" ${H}/>`};
  return `<svg viewBox="0 0 40 40" class="cpSI"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${R0.c}"/><stop offset="1" stop-color="${R0.c2}"/></linearGradient></defs>${d[s]||d.acc}</svg>`;}
function capMedIcons(){try{const C=capS();document.querySelectorAll('#ovBox .cpMed').forEach(b=>{const sl=b.dataset.s||((b.getAttribute('onclick')||'').match(/\('(\w+)'\)/)||[])[1];if(!sl)return;const it=CAP_BY[(CAP_FLY&&CAP_FLY.s===sl&&CAP_FLY.pv)||C.eq[sl]];const ic=b.querySelector('.cpMedI');if(ic&&it&&ic.dataset.k!==sl+it.r){ic.dataset.k=sl+it.r;ic.innerHTML=capSlotSvg(sl,it.r);}});}catch(e){console.error(e);}}
(function(){const _o=openCaptain;openCaptain=function(){const r=_o.apply(this,arguments);capMedIcons();return r;};const _m=capMedRefresh;capMedRefresh=function(){const r=_m.apply(this,arguments);capMedIcons();return r;};})();

// ======================= v2.6 · GRAFICA: esplosioni, nemici vivi, sfondi profondi, scia, impatti =======================
// Particelle proprie (R.fx2) disegnate sopra la scena, con limite basso per non pesare sui telefoni.
function fx2(o){if(!R)return;R.fx2=R.fx2||[];R.fx2.push(o);const cap=S.opt.hq?320:150;if(R.fx2.length>cap)R.fx2.splice(0,R.fx2.length-cap);}
function fxOk(){return R&&!R.net&&!(typeof PERF!=="undefined"&&PERF.low);}
// ---------------- 1) ESPLOSIONI ----------------
// lampo bianco, onda d'urto, schegge che ruotano nel colore del nemico, scintille a scia e fumo; i nemici grossi fanno esplosioni a catena.
function boomFx(x,y,h,col,big){const k=big?2.1:1;
  fx2({t:'flash',x,y,h,r:14*k,l:0.18,m:0.18});
  fx2({t:'wave',x,y,r:10*k,R:46*k,c:col,l:0.42,m:0.42});
  const nS=Math.round((S.opt.hq?9:5)*k);for(let i=0;i<nS;i++){const a=Math.random()*6.283,v=(70+Math.random()*120)*(big?1.3:1);fx2({t:'shard',x,y,h,vx:Math.cos(a)*v,vy:Math.sin(a)*v,vh:80+Math.random()*120,c:col,rot:Math.random()*6,vr:(Math.random()-.5)*16,sz:(2.5+Math.random()*3.5)*(big?1.3:1),l:0.75,m:0.75});}
  const nK=Math.round((S.opt.hq?8:4)*k);for(let i=0;i<nK;i++){const a=Math.random()*6.283,v=140+Math.random()*180;fx2({t:'spark',x,y,h,vx:Math.cos(a)*v,vy:Math.sin(a)*v,vh:(Math.random()-.3)*120,l:0.35,m:0.35});}
  const nF=big?5:2;for(let i=0;i<nF;i++)fx2({t:'smoke',x:x+(Math.random()-.5)*14*k,y:y+(Math.random()-.5)*14*k,h:h+4,r:6*k,R:(16+Math.random()*10)*k,l:0.9+Math.random()*0.4,m:1.2});
  if(big)for(let i=1;i<=3;i++)setTimeout(()=>{if(!R||R.over)return;const a=Math.random()*6.283,d=14+Math.random()*24;fx2({t:'flash',x:x+Math.cos(a)*d,y:y+Math.sin(a)*d,h,r:12,l:0.16,m:0.16});fx2({t:'wave',x:x+Math.cos(a)*d,y:y+Math.sin(a)*d,r:6,R:30,c:'#ffd54a',l:0.32,m:0.32});},i*110);}
(function(){const _rw=reward;reward=function(e){const r=_rw.apply(this,arguments);try{if(fxOk()&&e&&!e.noRw){const big=!!(e.d.boss||e.elite||e.champ||e.d.r>=12);boomFx(e.x,e.y,e.d.h/2+(e.d.fly?14:0),e.d.col,big);if(big)R.shake=Math.max(R.shake,e.d.boss?14:5);}}catch(er){}return r;};})();
// ---------------- 5) IMPATTI: scintille dove arriva il colpo ----------------
(function(){const _h=hit;hit=function(e,amt,noCrit){const was=e&&!e.dead;const r=_h.apply(this,arguments);try{if(fxOk()&&was&&!e.dead&&(!e._spT||R.t-e._spT>0.09)){e._spT=R.t;e._hitG=0.12;
  const a=Math.atan2(e.y-R.ty,e.x-R.tx)+Math.PI,n=S.opt.hq?3:2;for(let i=0;i<n;i++){const b=a+(Math.random()-.5)*1.4,v=90+Math.random()*90;fx2({t:'spark',x:e.x+Math.cos(a)*e.d.r*0.7,y:e.y+Math.sin(a)*e.d.r*0.7,h:e.d.h/2+(e.d.fly?14:0),vx:Math.cos(b)*v,vy:Math.sin(b)*v,vh:(Math.random()-.2)*80,l:0.22,m:0.22,c:'#fff3c0'});}}}catch(er){}return r;};})();
// ---------------- aggiornamento ----------------
(function(){const _up=update;update=function(dt){const r=_up.apply(this,arguments);try{if(!R||!fxOk()||R.paused)return r;
  if(R.fx2){for(const f of R.fx2){f.l-=dt;if(f.vx!=null){f.x+=f.vx*dt;f.y+=f.vy*dt;f.vx*=1-1.6*dt;f.vy*=1-1.6*dt;}if(f.vh!=null){f.vh-=360*dt;f.h=Math.max(0,f.h+f.vh*dt);if(f.h===0&&f.vh<0){f.vh*=-0.3;}}if(f.vr)f.rot+=f.vr*dt;}R.fx2=R.fx2.filter(f=>f.l>0);}
  // 2) nemici: fumo e scintille da quelli gravemente danneggiati
  for(const e of R.enemies){if(e.dead)continue;if(e._hitG>0)e._hitG-=dt;
    const px=e._px==null?e.x:e._px,py=e._py==null?e.y:e._py;const vx=(e.x-px)/Math.max(dt,1e-3),vy=(e.y-py)/Math.max(dt,1e-3);e._vx=(e._vx||0)*0.8+vx*0.2;e._vy=(e._vy||0)*0.8+vy*0.2;e._px=e.x;e._py=e.y;
    if(e.hp<e.maxHp*0.4&&Math.random()<dt*(S.opt.hq?5:2.5))fx2({t:'smoke',x:e.x,y:e.y,h:e.d.h/2+(e.d.fly?14:0),r:3,R:10,l:0.7,m:0.7,dk:1});
    if(e.hp<e.maxHp*0.25&&Math.random()<dt*3)fx2({t:'spark',x:e.x,y:e.y,h:e.d.h/2+(e.d.fly?14:0),vx:(Math.random()-.5)*80,vy:(Math.random()-.5)*80,vh:60,l:0.25,m:0.25,c:'#ffb020'});}
  // 4) scia dei motori della navicella
  R.trl=R.trl||[];const v=Math.hypot(R.vx||0,R.vz||0);if(v>40){R.trl.push({x:R.tx-(R.vx||0)*0.03,y:R.ty-(R.vz||0)*0.03,l:0.45});}for(const p of R.trl)p.l-=dt;R.trl=R.trl.filter(p=>p.l>0);if(R.trl.length>40)R.trl.splice(0,R.trl.length-40);
  }catch(e){console.error(e);}return r;};})();
// ---------------- 3) SFONDI PIÙ PROFONDI (sotto la scena) ----------------
const NEBC={};
let FXGLOW=null;function fxGlow(){if(FXGLOW)return FXGLOW;const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),gr=x.createRadialGradient(32,32,0,32,32,32);gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(0.4,'rgba(255,230,160,.8)');gr.addColorStop(1,'rgba(255,140,60,0)');x.fillStyle=gr;x.fillRect(0,0,64,64);return FXGLOW=c;}
function nebSprite(c,seed){const k=c+seed;if(NEBC[k])return NEBC[k];const cv2=document.createElement('canvas');cv2.width=cv2.height=256;const x=cv2.getContext('2d');let s=seed*9301+49297;const rnd=()=>{s=(s*9301+49297)%233280;return s/233280;};
  for(let i=0;i<14;i++){const cx=60+rnd()*136,cy=60+rnd()*136,r=30+rnd()*70,g2=x.createRadialGradient(cx,cy,0,cx,cy,r);g2.addColorStop(0,c+'55');g2.addColorStop(0.5,c+'22');g2.addColorStop(1,c+'00');x.fillStyle=g2;x.beginPath();x.arc(cx,cy,r,0,7);x.fill();}
  for(let i=0;i<40;i++){x.fillStyle='rgba(255,255,255,'+(0.3+rnd()*0.6)+')';x.fillRect(rnd()*256,rnd()*256,rnd()<0.15?2:1,rnd()<0.15?2:1);}
  return NEBC[k]=cv2;}
(function(){const _dg=drawGround;drawGround=function(cw,ch,sec){const r=_dg.apply(this,arguments);try{if(!R||!fxOk())return r;const P=(R.bgPal&&R.bgPal.c)||['#5ff1ff','#c07bff','#ff5ab4'],t=R.t,cx=R.camX||CX,cy=R.camY||CY;
  g.save();g.globalCompositeOperation='lighter';
  // nebulose lontane in parallasse (si muovono lentissime rispetto alla camera)
  // (le nebulose si compongono in una tela a bassa risoluzione aggiornata ogni 3 fotogrammi: un solo disegno a schermo)
  if(!(window.FXD&&FXD.neb)){const NB=window._NB||(window._NB={c:document.createElement('canvas'),f:0,key:''});const rw=Math.ceil(cw/3),rh=Math.ceil(ch/3),key=rw+'x'+rh+'|'+P.join()+(R.eraN||0)+(S.opt.hq?1:0);
    if(NB.key!==key){NB.key=key;NB.c.width=rw;NB.c.height=rh;NB.f=0;}
    if(NB.f--<=0){NB.f=2;const x=NB.c.getContext('2d');x.clearRect(0,0,rw,rh);x.globalCompositeOperation='lighter';
      const layers=S.opt.hq?[[0.12,1.8,0.55,1],[0.25,1.3,0.4,2]]:[[0.15,1.8,0.6,1]];for(const [pf,sc,al,sd] of layers){const sp=nebSprite(P[sd%P.length].slice(0,7),sd*7+(R.eraN||0)),S2=256*sc*Math.max(cw,ch)/360/3;
        const ox=((-cx*pf/3+t*4*pf/3)%S2+S2)%S2,oy=((-cy*pf/3)%S2+S2)%S2;x.globalAlpha=al;for(let ix=-1;ix<=Math.ceil(rw/S2);ix++)for(let iy=-1;iy<=Math.ceil(rh/S2);iy++)x.drawImage(sp,ix*S2+ox,iy*S2+oy,S2,S2);}}
    g.globalAlpha=1;g.drawImage(NB.c,0,0,cw,ch);}
  // pulviscolo vicino (parallasse veloce)
  g.globalAlpha=1;const n=S.opt.hq?32:16;for(let i=0;i<n;i++){const sx=((i*97.7-cx*0.6)%cw+cw)%cw,sy=((i*61.3-cy*0.6+t*6)%ch+ch)%ch,tw=0.35+0.35*Math.sin(t*2+i);g.fillStyle=P[i%P.length];g.globalAlpha=tw*0.6;g.fillRect(sx,sy,i%5?1.2:2,i%5?1.2:2);}
  // stelle cadenti
  R.comet=R.comet||{t:2+Math.random()*4};R.comet.t-=1/60;if(R.comet.t<=0&&!R.comet.a){R.comet.a={x:Math.random()*cw,y:Math.random()*ch*0.5,vx:(Math.random()<.5?-1:1)*(260+Math.random()*160),vy:120+Math.random()*80,l:0.9};}
  const C=R.comet.a;if(C){C.l-=1/60;C.x+=C.vx/60;C.y+=C.vy/60;const gr=g.createLinearGradient(C.x,C.y,C.x-C.vx*0.25,C.y-C.vy*0.25);gr.addColorStop(0,'rgba(255,255,255,.9)');gr.addColorStop(1,'rgba(255,255,255,0)');g.globalAlpha=Math.max(0,C.l);g.strokeStyle=gr;g.lineWidth=2;g.beginPath();g.moveTo(C.x,C.y);g.lineTo(C.x-C.vx*0.25,C.y-C.vy*0.25);g.stroke();if(C.l<=0){R.comet={t:4+Math.random()*8};}}
  g.restore();}catch(e){}return r;};})();
// ---------------- disegno sopra la scena ----------------
(function(){const _dr=draw;draw=function(){const r=_dr.apply(this,arguments);try{if(!R||!fxOk())return r;g.save();g.setTransform(cv._d,0,0,cv._d,0,0);const t=R.t;
  // 4) scia della navicella
  if(!(window.FXD&&FXD.trl)&&R.trl&&R.trl.length>1){g.globalCompositeOperation='lighter';for(let i=1;i<R.trl.length;i++){const a=R.trl[i-1],b=R.trl[i],pa=proj(a.x,10,a.y),pb=proj(b.x,10,b.y),al=b.l/0.45;g.strokeStyle='rgba(95,241,255,'+(al*0.55)+')';g.lineWidth=(2+al*5)*pb[2];g.lineCap='round';g.beginPath();g.moveTo(pa[0],pa[1]);g.lineTo(pb[0],pb[1]);g.stroke();}g.globalCompositeOperation='source-over';}
  // 2) nemici vivi: fiamma dei motori, nucleo pulsante, lampo quando vengono colpiti
  g.globalCompositeOperation='lighter';
  for(const e of (window.FXD&&FXD.en?[]:R.enemies)){if(e.dead)continue;const hh=e.d.h/2+(e.d.fly?14:0),p=proj(e.x,hh,e.y),k=p[2];if(p[0]<-30||p[0]>VW+30||p[1]<-30||p[1]>VH+30)continue;const rr=e.d.r*k*1.0;
    const sp=Math.hypot(e._vx||0,e._vy||0);if(sp>8){const a=Math.atan2(e._vy,e._vx),q=proj(e.x-Math.cos(a)*e.d.r*1.1,hh,e.y-Math.sin(a)*e.d.r*1.1),fl=(0.6+0.4*Math.sin(t*40+e.x))*Math.min(1,sp/40);
      g.globalAlpha=0.35*fl;g.fillStyle=e.d.col;g.beginPath();g.arc(q[0],q[1],rr*0.75,0,7);g.fill();g.globalAlpha=0.75*fl;g.fillStyle='#fff3d0';g.beginPath();g.arc(q[0],q[1],rr*0.32,0,7);g.fill();g.globalAlpha=1;}
    const pu=0.45+0.35*Math.sin(t*5+e.y*0.1);g.fillStyle=e.d.col;g.globalAlpha=pu*0.55;g.beginPath();g.arc(p[0],p[1]-rr*0.1,Math.max(1.5,rr*0.22),0,7);g.fill();g.globalAlpha=1;
    if(e._hitG>0){const a2=e._hitG/0.12;g.fillStyle='rgba(255,255,255,'+(0.55*a2)+')';g.beginPath();g.arc(p[0],p[1],rr*1.05,0,7);g.fill();}}
  // 1) e 5) particelle
  for(const f of (R.fx2||[])){const p=proj(f.x,f.h||0,f.y),k=p[2],a=Math.max(0,f.l/f.m);
    if(f.t==='flash'){g.globalCompositeOperation='lighter';const rr=f.r*k*(1+(1-a)*1.2);g.globalAlpha=a;g.drawImage(fxGlow(),p[0]-rr,p[1]-rr,rr*2,rr*2);g.globalAlpha=1;}
    else if(f.t==='wave'){g.globalCompositeOperation='lighter';const q=proj(f.x,0,f.y),rr=(f.r+(f.R-f.r)*(1-a))*q[2];g.strokeStyle=f.c;g.globalAlpha=a*0.9;g.lineWidth=Math.max(1,4*a*q[2]);g.beginPath();g.ellipse(q[0],q[1],rr,rr*0.42,0,0,7);g.stroke();g.globalAlpha=1;}
    else if(f.t==='shard'){g.globalCompositeOperation='source-over';g.save();g.translate(p[0],p[1]);g.rotate(f.rot);g.globalAlpha=Math.min(1,a*1.6);g.fillStyle=f.c;g.strokeStyle='rgba(0,0,0,.5)';g.lineWidth=0.8;const z=f.sz*k;g.beginPath();g.moveTo(-z,-z*0.6);g.lineTo(z,0);g.lineTo(-z*0.4,z*0.7);g.closePath();g.fill();g.stroke();g.fillStyle='rgba(255,255,255,.6)';g.fillRect(-z*0.3,-z*0.2,z*0.6,z*0.25);g.restore();}
    else if(f.t==='spark'){g.globalCompositeOperation='lighter';const q=proj(f.x-f.vx*0.035,(f.h||0)-(f.vh||0)*0.035,f.y-f.vy*0.035);g.strokeStyle=f.c||'#ffe9a0';g.globalAlpha=a;g.lineWidth=1.6*k;g.beginPath();g.moveTo(p[0],p[1]);g.lineTo(q[0],q[1]);g.stroke();g.globalAlpha=1;}
    else if(f.t==='smoke'){g.globalCompositeOperation='source-over';const rr=(f.r+(f.R-f.r)*(1-a))*k;g.fillStyle=f.dk?'rgba(40,40,50,'+(a*0.35)+')':'rgba(60,50,70,'+(a*0.45)+')';g.beginPath();g.arc(p[0],p[1]-(1-a)*10*k,rr,0,7);g.fill();}}
  g.restore();}catch(e){}return r;};})();
// ---------------- drone da combattimento: nuovo disegno ----------------
// Scafo esagonale metallico, occhio-sensore che pulsa, anello con due rotori che girano, alette, luce di posizione,
// bagliore dei motori e lampo quando spara.
function droneDraw(dx,dy,a,i){const p=proj(dx,28,dy),k=p[2],x=p[0],y=p[1],t=R?R.t:0,r=10*k,fire=R&&R.droneT&&R.droneT[i]>0.68;
  try{shadow(dx,dy,7);}catch(e){}
  g.save();g.translate(x,y);
  // bagliore dei motori
  g.globalCompositeOperation='lighter';g.fillStyle='rgba(109,255,143,.28)';g.beginPath();g.ellipse(0,r*0.55,r*1.1,r*0.45,0,0,7);g.fill();g.globalCompositeOperation='source-over';
  // anello rotori
  g.strokeStyle='#1a2a22';g.lineWidth=Math.max(1,2.4*k);g.beginPath();g.ellipse(0,0,r*1.55,r*0.62,0,0,7);g.stroke();
  g.strokeStyle='#9fb4d0';g.lineWidth=Math.max(0.8,1.2*k);g.beginPath();g.ellipse(0,0,r*1.55,r*0.62,0,0,7);g.stroke();
  for(const sx of [-1,1]){const cx=sx*r*1.55,ang=t*40+(sx>0?1.2:0);g.save();g.translate(cx,0);g.globalAlpha=0.55;g.fillStyle='#d4ffd9';
    for(let j=0;j<2;j++){const aa=ang+j*Math.PI;g.beginPath();g.ellipse(Math.cos(aa)*r*0.25,Math.sin(aa)*r*0.1,r*0.55,r*0.12,aa*0.2,0,7);g.fill();}
    g.globalAlpha=1;g.fillStyle='#2a3a44';g.beginPath();g.arc(0,0,r*0.22,0,7);g.fill();g.restore();}
  // alette
  g.fillStyle='#3a5060';g.strokeStyle='#05060a';g.lineWidth=Math.max(0.7,0.9*k);
  for(const sx of [-1,1]){g.beginPath();g.moveTo(sx*r*0.6,-r*0.15);g.lineTo(sx*r*1.4,-r*0.05);g.lineTo(sx*r*1.4,r*0.15);g.lineTo(sx*r*0.6,r*0.3);g.closePath();g.fill();g.stroke();}
  // scafo esagonale
  const gr=g.createLinearGradient(0,-r,0,r);gr.addColorStop(0,'#e8f4ff');gr.addColorStop(0.45,'#7fa3c8');gr.addColorStop(1,'#2a3a50');g.fillStyle=gr;
  g.beginPath();for(let j=0;j<6;j++){const aa=j/6*Math.PI*2+Math.PI/6;const xx=Math.cos(aa)*r*0.85,yy=Math.sin(aa)*r*0.7;j?g.lineTo(xx,yy):g.moveTo(xx,yy);}g.closePath();g.fill();g.stroke();
  g.strokeStyle='rgba(255,255,255,.55)';g.lineWidth=Math.max(0.6,0.8*k);g.beginPath();g.moveTo(-r*0.55,-r*0.42);g.lineTo(r*0.2,-r*0.55);g.stroke();
  // occhio-sensore
  const pu=0.6+0.4*Math.sin(t*6+i);g.fillStyle='#05140a';g.beginPath();g.arc(0,r*0.05,r*0.38,0,7);g.fill();
  g.globalCompositeOperation='lighter';g.fillStyle='rgba(109,255,143,'+(0.5+0.5*pu)+')';g.beginPath();g.arc(0,r*0.05,r*0.26,0,7);g.fill();g.fillStyle='#ffffff';g.beginPath();g.arc(-r*0.08,-r*0.03,r*0.08,0,7);g.fill();
  // luce di posizione
  if(Math.sin(t*5+i*2)>0.6){g.fillStyle='#ff4d6d';g.beginPath();g.arc(0,-r*0.7,r*0.12,0,7);g.fill();}
  // lampo di sparo
  if(fire){g.fillStyle='rgba(212,255,217,.85)';g.beginPath();g.arc(0,r*0.05,r*0.75,0,7);g.fill();}
  g.globalCompositeOperation='source-over';g.restore();}
// ---------- TOCCHI NEL PANNELLO POTENZIAMENTI (campagna, partite normali e multitouch) ----------
// Il telefono a volte non invia il "click" (dito che si sposta di pochi pixel, secondo dito sullo schermo, pannello
// che si aggiorna sotto il dito). Qui il tocco viene riconosciuto direttamente: dito giù + dito su sullo stesso
// pulsante (tolleranza 28 px) = acquisto. Tenendo premuta una carta si compra a raffica.
(function(){
  const PAN=()=>document.getElementById('upDrawer')||(document.getElementById('shop')||{}).parentElement;
  let hold=null,lastF=0,allow=false;const touches=new Set(),downs=new Map();
  function stopHold(){if(hold){clearTimeout(hold.t);clearInterval(hold.i);hold=null;}}
  function fire(b){try{lastF=Date.now();b.classList.add('tapHit');setTimeout(()=>b.classList.remove('tapHit'),140);
    if(b.dataset.id&&b.closest('#shop'))buy(b.dataset.id);else{allow=true;try{b.click();}finally{allow=false;}}}catch(e){console.error(e);}}
  const inPanel=b=>{const p=PAN();return !!(b&&p&&p.contains(b));};
  document.addEventListener('pointerdown',e=>{if(e.pointerType!=='touch')return;touches.add(e.pointerId);
    if(!R||R.over)return;const b=e.target.closest&&e.target.closest('button');if(!b||!inPanel(b)||b.disabled)return;
    const shopCard=!!(b.dataset.id&&b.closest('#shop')),multi=touches.size>1;
    if(multi){e.preventDefault();fire(b);}
    if(shopCard){stopHold();const id=b.dataset.id;hold={pid:e.pointerId,x:e.clientX,y:e.clientY,t:setTimeout(()=>{if(!hold)return;hold.i=setInterval(()=>{const bb=document.querySelector(`#shop button[data-id="${id}"]`);if(!R||!bb||bb.disabled){stopHold();return;}fire(bb);},110);},450)};}
  },{capture:true,passive:false});
  document.addEventListener('pointermove',e=>{if(hold&&hold.pid===e.pointerId&&!hold.i&&Math.hypot(e.clientX-hold.x,e.clientY-hold.y)>28)stopHold();},true);
  const up=e=>{touches.delete(e.pointerId);if(hold&&hold.pid===e.pointerId)stopHold();};
  document.addEventListener('pointerup',up,true);document.addEventListener('pointercancel',up,true);
  // tocco singolo: touchstart/touchend arrivano anche quando il telefono inizia a scorrere il pannello
  const shopEl=()=>document.getElementById('shop');
  document.addEventListener('touchstart',e=>{if(!R||R.over)return;for(const t of e.changedTouches){const b=t.target.closest&&t.target.closest('button');if(!b||!inPanel(b))continue;const sh=shopEl();
    downs.set(t.identifier,{b,x:t.clientX,y:t.clientY,t:Date.now(),id:b.dataset.id||null,st:sh?sh.scrollTop:0,n:e.touches.length,rep0:0});}},{capture:true,passive:true});
  document.addEventListener('touchend',e=>{for(const t of e.changedTouches){const d=downs.get(t.identifier);downs.delete(t.identifier);if(!d||!R||R.over)continue;
    if(d.n>1)continue; // gestito al pointerdown (secondo dito)
    if(lastF>d.t)continue; // la raffica tenendo premuto ha già comprato
    const sh=shopEl();if(Math.hypot(t.clientX-d.x,t.clientY-d.y)>26||Date.now()-d.t>900||(sh&&Math.abs(sh.scrollTop-d.st)>10))continue;
    let b=d.b;if(!b.isConnected&&d.id)b=document.querySelector(`#shop button[data-id="${d.id}"]`);if(!b||b.disabled||!inPanel(b))continue;fire(b);}},{capture:true,passive:true});
  // il "click" del telefono che arriva dopo un tocco già gestito viene ignorato (niente doppi acquisti)
  document.addEventListener('click',e=>{if(allow)return;const b=e.target.closest&&e.target.closest('button');if(b&&inPanel(b)&&Date.now()-lastF<700){e.stopPropagation();e.preventDefault();}},true);
  const css=document.createElement('style');css.textContent='#shopTabs,.ctrl,#upDrawer .upHandle{touch-action:none}#shop{touch-action:pan-y}#upDrawer{-webkit-user-select:none;user-select:none}#shop .b3.tapHit{transform:scale(.95);filter:brightness(1.25)}';document.head.appendChild(css);
})();

// ======================= v2.8 · SCONTRO TOTALE: PvP 1 vs 1 con la TUA navicella vera =======================
// Albero, scorta dell'Hangar, droni, missili, Fenice: tutto quello che hai sbloccato combatte con te.
// Dietro ognuno c'è il suo NUCLEO: chi lo distrugge vince il round. Se vieni abbattuto rientri dopo 4 s,
// ma intanto il tuo nucleo resta scoperto. Al meglio dei 3 round, ogni round dura al massimo 75 s;
// negli ultimi 20 s scatta il SOVRACCARICO (danni ai nuclei ×2). Avversario di potenza simile (fantasma).
// Arena nuova: la Piattaforma Orbitale sopra il gigante gassoso, con presentazione "versus".
const SC={RT:75,OVR:20,RESP:4,NUCK:2.5,R:470,NZ:300,SPD:340,DASHCD:3,DASHT:0.2,DASHV:820};
const SC_GHOSTS=['Lupo_Nero','Mattix07','DarkNova','StellaCadente','Fede_99','Sk4yWalker','Kira_X','Ombra88','Ares_IT','NeonFalco'];
function scOn(){return !!(R&&R.sc);}
function scMyStats(){const st=R.st;let dps=st.dmg*st.aspd*(st.shots||1)*(1+(st.crit||0)*((st.critM||2.5)-1));dps*=1+0.25*(st.drones||0);
  try{for(const u of R.troops||[]){const T0=TROOP[u.id];if(T0&&!T0.collect)dps+=st.dmg*0.35*(T0.rate||1);}}catch(e){}
  const ehp=st.maxHp/(1-Math.min(0.6,st.armor||0))+(st.shieldMax||0)+st.regen*20;return {dps,ehp,pw:Math.round(Math.sqrt(dps*ehp)*10)};}
function scRandEq(){const eq={};try{for(const sl of CAP_SLOTS){const its=CAP_IT.filter(x=>x.s===sl.id);eq[sl.id]=its[Math.floor(Math.random()*its.length)].id;}}catch(e){}return eq;}
function startSc(watch){hideModal();try{startRun({sec:1,seed:(Date.now()%100000)+1});}catch(e){console.error(e);}MPX=true;
  R.spawnT=1e9;R.spawnQ=[];R.enemies=[];R.loot=[];R.pups=[];R.st=calc();R.hp=R.st.maxHp;R.shield=R.st.shieldMax;
  const cx=R.tx,cy=R.ty,my=scMyStats(),f=0.9+Math.random()*0.2;S.scPw=my.pw;
  let model='cruiser';try{const ms=MODELS.map(m=>m.id);model=ms[Math.floor(Math.random()*ms.length)];}catch(e){}
  R.sc={watch:!!watch,cx,cy,round:0,score:[0,0],ko:[0,0],ph:'intro',pt:3.6,t:0,f,my,shots:[],ovr:false,
    me:{dashCd:0,dashT:0,dx:0,dy:0,inv:0,down:0,rev:false},
    gh:{name:SC_GHOSTS[Math.floor(Math.random()*SC_GHOSTS.length)],model,skin:['magma','gold','void','toxic'][Math.floor(Math.random()*4)],eq:scRandEq(),pw:Math.round(my.pw*f),dps:my.dps*f,ehp:my.ehp*(0.92+Math.random()*0.16),
      rate:Math.min(5,Math.max(1.2,R.st.aspd)),range:Math.max(170,R.st.range)},
    ai:[{str:1,strT:2,mode:'duel',mT:0,dashCd:1},{str:-1,strT:2,mode:'duel',mT:0,dashCd:1}],nuc:[null,null],bot:null,tor:[],dec:[null,null],
    ab:[{a:scLoad().a,d:scLoad().d,cd:{a:4,d:4}},{a:['barrage','torpedo','emp'][Math.floor(Math.random()*3)],d:['shield','repair','decoy'][Math.floor(Math.random()*3)],cd:{a:6,d:6}}]};
  const G=R.sc.gh;G.dmg=G.dps/G.rate*2.2;
  R.sc.nuc[0]={x:cx,y:cy+SC.NZ,hp:my.ehp*SC.NUCK,max:my.ehp*SC.NUCK,hit:0};
  R.sc.bot=scEnt('scB',cx,cy-200,G.ehp,'#ffb44a',22);R.sc.bot.dashCd=1;R.sc.bot.dashT=0;R.sc.bot.aim=Math.PI/2;
  R.sc.nuc[1]=scEnt('scN',cx,cy-SC.NZ,G.ehp*SC.NUCK,'#ffb44a',30);
  R.camX=cx;R.camY=cy;R.banner=null;R.annc=null;R.ann2=null;R.newE=null;pvpUi(true);scUi(true);document.body.classList.add('scOn');scVersus();scRound();}
function scEnt(flag,x,y,hp,col,r){const n0=R.enemies.length;spawn('basic',x,y,hp);const e=R.enemies[n0];
  Object.assign(e,{d:Object.assign({},ENEMY.basic,{sp:0,r,h:22,col,stop:0,coin:0}),sp:0,hp,maxHp:hp,dmg:0,lv:0,elite:false});e[flag]=1;e.noRw=1;return e;}
function scRound(){const X=R.sc;X.round++;X.t=0;X.ph=X.round===1?'intro':'pre';if(X.round>1)X.pt=2.4;X.shots=[];X.ovr=false;X.tor=[];X.dec=[null,null];if(X.ab)for(const a of X.ab){a.cd.a=4;a.cd.d=4;}
  R.tx=X.cx;R.ty=X.cy+200;R.vx=R.vz=0;R.down1=false;R.hp=R.st.maxHp;R.shield=R.st.shieldMax;Object.assign(X.me,{dashCd:0,dashT:0,inv:0,down:0});
  const b=X.bot;b.x=X.cx;b.y=X.cy-200;b.hp=b.maxHp;b.scDown=0;b.dashCd=1;b.dashT=0;
  X.nuc[0].hp=X.nuc[0].max;const n1=X.nuc[1];n1.hp=n1.maxHp;n1.x=X.cx;n1.y=X.cy-SC.NZ;
  if(X.round>1){R.banner={t:'ROUND '+X.round,c:'#ffd54a',l:2,s:X.score[0]+' – '+X.score[1],sc:'#fff'};try{sfx('wave');}catch(e){}}}
// ---------- presentazione "versus" ----------
function scVersus(){const X=R.sc,G=X.gh;let me='',op='';try{me=capSvg(capS().eq,{cls:'scCap'});op=capSvg(G.eq,{cls:'scCap'});}catch(e){}
  const lg=(()=>{try{cupsInit();return league(S.cups.pvp|0);}catch(e){return {ic:'',n:''};}})();
  const d=document.createElement('div');d.id='scVs';d.innerHTML=`<div class="scVsBg"></div>
    <div class="scVsSide L"><div class="scVsCap">${me}</div><b>${esc(X.watch?'Giocatore IA':(S.prof&&S.prof.name)||'Tu')}</b><small>⚡ Potenza ${fmt(X.my.pw)}</small></div>
    <div class="scVsMid"><i>VS</i><small>${lg.ic||''} ${esc(lg.n||'')}</small></div>
    <div class="scVsSide R"><div class="scVsCap">${op}</div><b>👻 ${esc(G.name)}</b><small>⚡ Potenza ${fmt(G.pw)}</small></div>
    <div class="scVsT">SCONTRO TOTALE · PIATTAFORMA ORBITALE</div>`;
  $('battle').appendChild(d);try{sfx('boss');buzz([60,40,120]);}catch(e){}setTimeout(()=>{d.classList.add('out');setTimeout(()=>d.remove(),600);},2900);}
// ---------- comandi ----------
function scUi(on){let u=$('scUi');if(!on){if(u)u.remove();document.body.classList.remove('scOn');const v=$('scVs');if(v)v.remove();return;}if(u)return;u=document.createElement('div');u.id='scUi';
  const L=scLoad(),A=SC_AB[L.a],D=SC_AB[L.d];
  u.innerHTML=`<button id="scAtk" class="scAb atk" onpointerdown="scAbil(0,'a');event.stopPropagation();event.preventDefault()"><b>${A.ic}</b><small>${A.n}</small></button><button id="scDef" class="scAb def" onpointerdown="scAbil(0,'d');event.stopPropagation();event.preventDefault()"><b>${D.ic}</b><small>${D.n}</small></button><button id="scDash" onpointerdown="scDash(0);event.stopPropagation();event.preventDefault()">💨<small>SCATTO</small></button>`;$('battle').appendChild(u);}
function scDash(i){const X=R&&R.sc;if(!X||X.ph!=='fight')return;if(i===0){const m=X.me;if(m.dashCd>0||m.down>0)return;m.dashCd=SC.DASHCD;m.dashT=SC.DASHT;m.inv=SC.DASHT+0.1;const v=Math.hypot(R.vx||0,R.vz||0);
    if(v>20){m.dx=R.vx/v;m.dy=R.vz/v;}else{const a=(R.hd!=null?R.hd:R.aim);m.dx=Math.cos(a);m.dy=Math.sin(a);}burst(R.tx,R.ty,'#5ff1ff',14,20);}
  else{const b=X.bot;if(b.dashCd>0||b.scDown)return;b.dashCd=SC.DASHCD;b.dashT=SC.DASHT;b.inv=SC.DASHT+0.1;burst(b.x,b.y,'#ffb44a',14,20);}try{sfx('shoot');}catch(e){}}

// ---------- ABILITÀ (una d'attacco e una di difesa, scelte prima della partita) ----------
const SC_AB={
  barrage:{t:'a',ic:'⚡',n:'Raffica',d:'Cadenza ×2,5 per 4 s',cd:14},
  torpedo:{t:'a',ic:'🚀',n:'Siluro',d:'Missile a ricerca, danno enorme (schivabile con lo scatto)',cd:12},
  emp:{t:'a',ic:'🌀',n:'EMP',d:'Stordisce il nemico vicino per 1,6 s e lo danneggia',cd:16},
  shield:{t:'d',ic:'🛡️',n:'Scudo',d:'Intoccabile per 3 s',cd:15},
  repair:{t:'d',ic:'💚',n:'Riparazione',d:'Ripara il 40% dello scafo e il 10% del nucleo',cd:18},
  decoy:{t:'d',ic:'👥',n:'Ologramma',d:'Un clone attira i colpi nemici per 3,5 s',cd:16}};
function scLoad(){S.scLoad=S.scLoad||{a:'barrage',d:'shield'};if(!SC_AB[S.scLoad.a])S.scLoad.a='barrage';if(!SC_AB[S.scLoad.d])S.scLoad.d='shield';return S.scLoad;}
function scPick(k){const L=scLoad();L[SC_AB[k].t]=k;save();try{sfx('click');}catch(e){}document.querySelectorAll('.scChip').forEach(b=>b.classList.toggle('on',L[SC_AB[b.dataset.k].t]===b.dataset.k));const di=document.getElementById('scAbD');if(di)di.textContent=SC_AB[k].ic+' '+SC_AB[k].n+': '+SC_AB[k].d;}
function scAbil(i,slot){const X=R&&R.sc;if(!X||X.ph!=='fight')return false;const st=i?X.ab[1]:X.ab[0],k=slot==='a'?st.a:st.d,A=SC_AB[k];if(st.cd[slot]>0)return false;
  const me=i?X.bot:{x:R.tx,y:R.ty},dead=i?X.bot.scDown>0:X.me.down>0;if(dead||(i?X.bot.stun>0:X.me.stun>0))return false;
  const op=i?{x:R.tx,y:R.ty}:{x:X.bot.x,y:X.bot.y},c=i?'#ffb44a':'#5ff1ff';
  if(k==='emp'&&dist(me.x,me.y,op.x,op.y)>270){if(i===0)toast('Avvicinati: l\'EMP arriva a corto raggio');return false;}
  st.cd[slot]=A.cd;
  if(k==='barrage'){if(i===0)R.odT=4;else X.bot.rapid=4;ring(me.x,me.y,90,c);}
  else if(k==='torpedo'){const a=Math.atan2(op.y-me.y,op.x-me.x);X.tor.push({x:me.x,y:me.y,vx:Math.cos(a)*240,vy:Math.sin(a)*240,o:i,l:4,d:(i?X.gh.dps:X.my.dps)*4});}
  else if(k==='emp'){ring(me.x,me.y,270,c);burst(me.x,me.y,c,30,30);if(i===0){X.bot.stun=1.6;X.bot.hp-=X.my.dps*1;X.bot.hitF=0.2;if(X.bot.hp<=0){X.bot.hp=0;scKO(1);}}else{X.me.stun=1.6;scHurtMe(X.gh.dps*1);}R.shake=Math.max(R.shake,8);}
  else if(k==='shield'){if(i===0)X.me.shieldT=3;else X.bot.shieldT=3;ring(me.x,me.y,60,c);}
  else if(k==='repair'){if(i===0){X.me.rep=2;}else X.bot.rep=2;const n=i?X.nuc[1]:X.nuc[0];if(i){n.hp=Math.min(n.maxHp,n.hp+n.maxHp*0.1);}else n.hp=Math.min(n.max,n.hp+n.max*0.1);ring(me.x,me.y,70,'#7dff6a');}
  else if(k==='decoy'){X.dec[i]={x:me.x+(i?-1:1)*30,y:me.y,l:3.5};ring(me.x,me.y,60,c);}
  txt(me.x,me.y,A.ic+' '+A.n.toUpperCase(),c,14,80);if(i===1)R.banner={t:'👻 '+A.ic+' '+A.n.toUpperCase(),c:'#ffb44a',l:1};try{sfx(slot==='a'?'big':'badge');buzz(30);}catch(e){}return true;}
function scAbTick(dt){const X=R.sc,b=X.bot,me=X.me;for(const s of X.ab)for(const k of ['a','d'])s.cd[k]=Math.max(0,s.cd[k]-dt);
  for(const o of [me,b]){o.stun=Math.max(0,(o.stun||0)-dt);o.shieldT=Math.max(0,(o.shieldT||0)-dt);o.rapid=Math.max(0,(o.rapid||0)-dt);if(o.shieldT>0)o.inv=Math.max(o.inv||0,0.05);}
  if(me.rep>0){me.rep-=dt;if(!R.down1)R.hp=Math.min(R.st.maxHp,R.hp+R.st.maxHp*0.2*dt);}if(b.rep>0){b.rep-=dt;if(!b.scDown)b.hp=Math.min(b.maxHp,b.hp+b.maxHp*0.2*dt);}
  for(let i=0;i<2;i++)if(X.dec[i]){X.dec[i].l-=dt;if(X.dec[i].l<=0)X.dec[i]=null;}
  // siluri a ricerca
  X.tor=X.tor.filter(t=>{t.l-=dt;const tg=t.o?(X.dec[0]||{x:R.tx,y:R.ty}):(X.dec[1]||{x:b.x,y:b.y});const a=Math.atan2(tg.y-t.y,tg.x-t.x),ca=Math.atan2(t.vy,t.vx);let da=a-ca;while(da>Math.PI)da-=Math.PI*2;while(da<-Math.PI)da+=Math.PI*2;const na=ca+Math.max(-2.6*dt,Math.min(2.6*dt,da));t.vx=Math.cos(na)*260;t.vy=Math.sin(na)*260;t.x+=t.vx*dt;t.y+=t.vy*dt;
    if(Math.random()<0.6)R.fx.push({t:'p',x:t.x,y:t.y,h:30,vx:-t.vx*0.2,vy:-t.vy*0.2,vh:0,c:t.o?'#ffb44a':'#5ff1ff',l:0.4,m:0.4,sz:3,nog:1});
    if(dist(t.x,t.y,tg.x,tg.y)<20){burst(t.x,t.y,t.o?'#ffb44a':'#5ff1ff',30,30);ring(t.x,t.y,80,t.o?'#ffb44a':'#5ff1ff');R.shake=Math.max(R.shake,10);
      if(t.o&&!X.dec[0])scHurtMe(t.d);else if(!t.o&&!X.dec[1]&&!b.scDown&&!(b.inv>0)){b.hp-=t.d;b.hitF=0.25;txt(b.x,b.y,'-'+fmt(t.d),'#5ff1ff',16,60);if(b.hp<=0){b.hp=0;scKO(1);}}return false;}return t.l>0;});
  // l'IA usa le abilità (il fantasma sempre, la mia navicella solo in "guarda")
  for(const i of (X.watch?[0,1]:[1])){const dn=i?b.scDown>0:me.down>0,stn=i?b.stun>0:me.stun>0;if(dn||stn)continue;const A=X.ab[i],o=i?b:{x:R.tx,y:R.ty},op=i?{x:R.tx,y:R.ty,dn:R.down1}:{x:b.x,y:b.y,dn:b.scDown>0},d=dist(o.x,o.y,op.x,op.y),hp=i?b.hp/b.maxHp:R.hp/R.st.maxHp,rg=i?X.gh.range:R.st.range;
    if(A.cd.a<=0&&!op.dn&&d<(A.a==='emp'?240:rg*1.2)&&Math.random()<dt*0.9)scAbil(i,'a');
    const enN=i?X.nuc[0]:{x:X.cx,y:X.cy-SC.NZ},myN=i?{x:X.cx,y:X.cy-SC.NZ}:X.nuc[0];const threat=hp<0.4||dist(op.x,op.y,myN.x,myN.y)<200;if(A.cd.d<=0&&threat&&Math.random()<dt*1.5)scAbil(i,'d');}
  // mio stordimento: niente movimento né fuoco
  if(me.stun>0&&!R.down1){R.vx=R.vz=0;R.drag=null;R.fireT=Math.max(R.fireT,0.3);}
  // pulsanti
  for(const [id,k] of [['scAtk','a'],['scDef','d']]){const el=$(id);if(!el)continue;const c=X.ab[0].cd[k],m=SC_AB[X.ab[0][k]].cd;el.classList.toggle('cd',c>0||me.down>0);el.style.setProperty('--p',(1-c/m)*100+'%');el.style.display=X.watch?'none':'';}}
// ---------- danni ----------
function scHurtMe(amt){const X=R.sc;if(X.ph!=='fight'||X.me.down>0||X.me.inv>0)return;amt*=1-Math.min(0.6,R.st.armor||0);damageTower(amt);R.hurt=0.15;R.shake=Math.max(R.shake,4);try{sfx('hurt');}catch(e){}
  if(R.hp<=0){if(T('revive')&&!X.me.rev){X.me.rev=true;R.hp=R.st.maxHp*0.5;ring(R.tx,R.ty,200,'#ffb44a');burst(R.tx,R.ty,'#ffb44a',40,40);R.banner={t:'🔥 FENICE 🔥',c:'#ffb44a',l:1.4};try{sfx('big');}catch(e){}return;}scKO(0);}}
function scNucHit(i,amt){const X=R.sc;if(X.ph!=='fight')return;amt*=X.ovr?2:1;if(i===0){const n=X.nuc[0];n.hp=Math.max(0,n.hp-amt);n.hit=0.15;if(n.hp<=0)scNucDown(0);}
  else{const n=X.nuc[1];n.hp=Math.max(0,n.hp-amt);n.hitF=0.1;n.dAcc=(n.dAcc||0)+amt;if(n.hp<=0)scNucDown(1);}}
function scKO(i){const X=R.sc;X.ko[1-i]++;if(i===0){R.down1=true;R.hp=0;R.drag=null;X.me.down=SC.RESP;burst(R.tx,R.ty,'#5ff1ff',60,50);R.banner={t:'SEI STATO ABBATTUTO',c:'#ffb44a',l:1.6,s:'rientri tra '+SC.RESP+' s · il tuo nucleo è scoperto!',sc:'#fff'};}
  else{const b=X.bot;b.scDown=SC.RESP;burst(b.x,b.y,'#ffb44a',60,50);ring(b.x,b.y,120,'#ffb44a');b._px=b.x;b._py=b.y;b.x+=99999;R.banner={t:'NEMICO ABBATTUTO!',c:'#5ff1ff',l:1.6,s:'vai sul suo nucleo, ora è scoperto!',sc:'#fff'};}
  R.shake=16;R.flash=0.5;R.slow=0.8;try{sfx('big');buzz([80,40,120]);}catch(e){}}
function scNucDown(i){const X=R.sc;if(X.ph!=='fight')return;const n=X.nuc[i],x=i?X.cx:X.nuc[0].x,y=i?X.cy-SC.NZ:X.nuc[0].y;burst(x,y,i?'#ffb44a':'#5ff1ff',90,70);ring(x,y,220,i?'#ffb44a':'#5ff1ff');
  if(i)X.nuc[1].x+=99999;scRoundEnd(1-i,'NUCLEO DISTRUTTO!');}
function scRoundEnd(w,why){const X=R.sc;X.ph='ko';X.pt=3;if(w>=0)X.score[w]++;R.shake=20;R.flash=0.8;R.slow=1.2;
  R.banner={t:why,c:w===0?'#5ff1ff':w===1?'#ffb44a':'#fff',l:2.6,s:(w===0?'Round tuo':w===1?'Round a '+X.gh.name:'Round pari')+' · '+X.score[0]+' – '+X.score[1],sc:'#fff'};try{sfx('big');buzz([120,60,200]);}catch(e){}}
// ---------- logica ----------
function scTick(dt){const X=R.sc;if(R.over)return;const me=X.me,b=X.bot;
  if(X.ph==='intro'){X.pt-=dt;if(X.pt<=0){X.ph='pre';X.pt=2.2;}R.tx=X.cx;R.ty=X.cy+200;return;}
  if(X.ph==='pre'){X.pt-=dt;const n=Math.ceil(X.pt);if(n!==X._cd&&n>0){X._cd=n;R.banner={t:String(n),c:'#ffd54a',l:0.8};try{sfx('click');}catch(e){}}
    if(X.pt<=0){X.ph='fight';X._cd=0;R.banner={t:'COMBATTI!',c:'#ff3d5e',l:1};try{sfx('boss');}catch(e){}}R.tx=X.cx;R.ty=X.cy+200;R.vx=R.vz=0;return;}
  if(X.ph==='ko'){X.pt-=dt;if(X.pt<=0){if(Math.max(...X.score)>=2||X.round>=3)return scEnd();scRound();}return;}
  X.t+=dt;if(!X.ovr&&X.t>=SC.RT-SC.OVR){X.ovr=true;R.banner={t:'⚠ SOVRACCARICO',c:'#ff3d5e',l:2,s:'Danni ai nuclei ×2',sc:'#ffd0d8'};R.shake=10;try{sfx('boss');}catch(e){}}
  if(X.t>=SC.RT){const a=X.nuc[0].hp/X.nuc[0].max,c=X.nuc[1].hp/X.nuc[1].maxHp;let w=Math.abs(a-c)<0.005?(X.ko[0]===X.ko[1]?-1:X.ko[0]>X.ko[1]?0:1):a>c?0:1;return scRoundEnd(w,'TEMPO SCADUTO');}
  for(const s of [me,b]){s.dashCd=Math.max(0,(s.dashCd||0)-dt);s.inv=Math.max(0,(s.inv||0)-dt);}
  scAbTick(dt);
  // i miei colpi inseguono il bersaglio (navicella, nucleo o ologramma): niente più colpi a vuoto
  {const tgs=[];if(!b.scDown)tgs.push(b);if(X.nuc[1].x<50000)tgs.push(X.nuc[1]);if(X.dec[1])tgs.push(X.dec[1]);
    for(const p of R.proj){if(p.k!=='b'||p.l<=0)continue;let best=null,bd=320;for(const t of tgs){const d=dist(p.x,p.y,t.x,t.y);if(d<bd){bd=d;best=t;}}if(!best)continue;
      const sp=Math.hypot(p.vx,p.vy)||430,a=Math.atan2(best.y-p.y,best.x-p.x),ca=Math.atan2(p.vy,p.vx);let da=a-ca;while(da>Math.PI)da-=Math.PI*2;while(da<-Math.PI)da+=Math.PI*2;if(Math.abs(da)>1.4)continue;const na=ca+Math.max(-9*dt,Math.min(9*dt,da));p.vx=Math.cos(na)*sp;p.vy=Math.sin(na)*sp;
      if(best===X.dec[1]&&bd<18){p.l=0;burst(p.x,p.y,'#ffb44a',4,30);}}}
  if(X.nuc[0].hit>0)X.nuc[0].hit-=dt;
  // io
  if(me.down>0){me.down-=dt;if(me.down<=0){R.down1=false;R.hp=R.st.maxHp;R.shield=R.st.shieldMax;R.tx=X.nuc[0].x;R.ty=X.nuc[0].y-60;R.vx=R.vz=0;me.inv=1.2;ring(R.tx,R.ty,90,'#5ff1ff');}}
  else{if(me.dashT>0){me.dashT-=dt;R.tx+=me.dx*SC.DASHV*dt;R.ty+=me.dy*SC.DASHV*dt;}if(X.watch)scAi(0,dt);scKeep(R,'tx','ty');}
  // fantasma
  if(b.scDown>0){b.scDown-=dt;if(b.scDown<=0){b.scDown=0;b.hp=b.maxHp;b.x=X.cx;b.y=X.cy-SC.NZ+60;b.inv=1.2;ring(b.x,b.y,90,'#ffb44a');}}
  else if(b.stun>0){if(Math.random()<dt*8)burst(b.x,b.y,'#9fd8ff',2,30);}else{if(b.dashT>0){b.dashT-=dt;b.x+=b.dx*SC.DASHV*dt;b.y+=b.dy*SC.DASHV*dt;}else scAi(1,dt);scKeep(b,'x','y');scBotFire(dt);}
  // colpi del fantasma (lenti e visibili: si schivano)
  X.shots=X.shots.filter(s=>{s.l-=dt;s.x+=s.vx*dt;s.y+=s.vy*dt;if(X.dec[0]&&dist(s.x,s.y,X.dec[0].x,X.dec[0].y)<16){burst(s.x,s.y,'#5ff1ff',5,30);return false;}
    if(!R.down1&&dist(s.x,s.y,R.tx,R.ty)<(s.big?20:16)){if(me.inv>0)return true;scHurtMe(s.d);burst(s.x,s.y,'#ffb44a',8,30);return false;}
    const n=X.nuc[0];if(dist(s.x,s.y,n.x,n.y)<36){scNucHit(0,s.d*0.45);burst(s.x,s.y,'#ffb44a',8,30);return false;}return s.l>0;});}
function scKeep(o,kx,ky){const X=R.sc,d=dist(o[kx],o[ky],X.cx,X.cy),lim=SC.R-20;if(d>lim){const a=Math.atan2(o[ky]-X.cy,o[kx]-X.cx);o[kx]=X.cx+Math.cos(a)*lim;o[ky]=X.cy+Math.sin(a)*lim;}
  for(const n of [X.nuc[0],{x:X.cx,y:X.cy-SC.NZ}]){const dn=dist(o[kx],o[ky],n.x,n.y);if(dn<44){const a=Math.atan2(o[ky]-n.y,o[kx]-n.x);o[kx]=n.x+Math.cos(a)*44;o[ky]=n.y+Math.sin(a)*44;}}}
function scBotFire(dt){const X=R.sc,b=X.bot,G=X.gh;b.cd=(b.cd||0)-dt;if(b.cd>0||b.dashT>0||X.ph!=='fight')return;
  let tx=null,ty=null,tvx=0,tvy=0;const dMe=dist(b.x,b.y,R.tx,R.ty),n=X.nuc[0],dN=dist(b.x,b.y,n.x,n.y);
  if(!R.down1&&dMe<G.range*1.15&&(X.ai[1].mode!=='nuc'||dMe<dN)){tx=R.tx;ty=R.ty;tvx=R.vx||0;tvy=R.vz||0;}else if(dN<G.range*1.15){tx=n.x;ty=n.y;}
  if(X.dec[0]&&dist(b.x,b.y,X.dec[0].x,X.dec[0].y)<G.range*1.3){tx=X.dec[0].x;ty=X.dec[0].y;tvx=tvy=0;}
  if(tx==null)return;b.cd=1/(G.rate*(b.rapid>0?2.5:1));const t0=dist(b.x,b.y,tx,ty)/SC.SPD;let a=Math.atan2(ty+tvy*t0*0.6-b.y,tx+tvx*t0*0.6-b.x);a+=(Math.random()-.5)*0.22;b.aim=a;
  X.shots.push({x:b.x+Math.cos(a)*18,y:b.y+Math.sin(a)*18,vx:Math.cos(a)*SC.SPD,vy:Math.sin(a)*SC.SPD,l:1.6,d:G.dmg});if(dMe<420)try{sfx('shoot');}catch(e){}}
// ---------- IA (il fantasma e, in "guarda", anche il giocatore) ----------
function scAi(i,dt){const X=R.sc,A=X.ai[i];const me=i?X.bot:{x:R.tx,y:R.ty},op=i?{x:R.tx,y:R.ty,dn:R.down1}:{x:X.bot.x,y:X.bot.y,dn:X.bot.scDown>0};
  const own=i?{x:X.cx,y:X.cy-SC.NZ}:X.nuc[0],en=i?X.nuc[0]:{x:X.cx,y:X.cy-SC.NZ},rg=i?X.gh.range:R.st.range;
  A.strT-=dt;if(A.strT<=0){A.strT=1+Math.random()*1.8;A.str*=-1;}
  A.mT-=dt;if(A.mT<=0){A.mT=2.5+Math.random()*2;const myN=i?X.nuc[1].hp/X.nuc[1].maxHp:X.nuc[0].hp/X.nuc[0].max,hp=i?X.bot.hp/X.bot.maxHp:R.hp/R.st.maxHp;
    A.mode=op.dn?'nuc':dist(op.x,op.y,own.x,own.y)<260?'def':(hp<0.35?'back':(Math.random()<0.35?'nuc':'duel'));if(myN<0.3&&dist(op.x,op.y,own.x,own.y)<380)A.mode='def';}
  if(op.dn)A.mode='nuc';
  let tx,ty;
  if(A.mode==='nuc'){const a=Math.atan2(me.y-en.y,me.x-en.x)+A.str*0.25;tx=en.x+Math.cos(a)*rg*0.75;ty=en.y+Math.sin(a)*rg*0.75;}
  else if(A.mode==='def'){tx=(own.x+op.x)/2;ty=(own.y+op.y)/2;}
  else if(A.mode==='back'){tx=own.x;ty=own.y+(i?60:-60);}
  else{const a=Math.atan2(me.y-op.y,me.x-op.x)+A.str*0.8;const want=rg*(i?0.85:0.8);tx=op.x+Math.cos(a)*want;ty=op.y+Math.sin(a)*want;}
  // schiva (il fantasma schiva i colpi lenti; il giocatore IA scansa quelli del fantasma)
  let ax=0,ay=0;if(!i)for(const s of X.shots){const rx=me.x-s.x,ry=me.y-s.y,sp=Math.hypot(s.vx,s.vy),along=(rx*s.vx+ry*s.vy)/sp;if(along<0||along>140)continue;const perp=(rx*s.vy-ry*s.vx)/sp;if(Math.abs(perp)<26){const px=-s.vy/sp,py=s.vx/sp,sg=perp>=0?-1:1;ax+=px*sg*2;ay+=py*sg*2;
      if(Math.random()<0.15&&X.me.dashCd<=0){const v=Math.hypot(px,py);R.vx=px*sg/v*TSPD;R.vz=py*sg/v*TSPD;scDash(0);}}}
  let dx=tx-me.x+ax*60,dy=ty-me.y+ay*60;const l=Math.hypot(dx,dy);if(l<6){if(!i){R.vx*=0.8;R.vz*=0.8;}return;}
  const sp=TSPD*(i?1.05:1)*dt,k=Math.min(sp,l);
  if(i){const b=X.bot;b.x+=dx/l*k;b.y+=dy/l*k;if(Math.random()<dt*0.25&&b.dashCd<=0){b.dx=dx/l;b.dy=dy/l;scDash(1);}}
  else{R.tx+=dx/l*k;R.ty+=dy/l*k;R.vx=dx/l*TSPD;R.vz=dy/l*TSPD;}}
// ---------- integrazione col motore del gioco ----------
(function(){
  const _u=update;update=function(dt){_u.apply(this,arguments);try{if(scOn())scTick(dt);}catch(e){console.error(e);}};
  const _nw=nextWave;nextWave=function(){if(scOn())return;return _nw.apply(this,arguments);};
  const _er=endRun;endRun=function(f){if(scOn()){if(f)scQuit();return;}return _er.apply(this,arguments);};
  const _h=hit;hit=function(e,amt,noCrit){if(e&&(e.scB||e.scN)&&scOn()){const X=R.sc;if(X.ph!=='fight'||e.scDown||(e.scB&&e.inv>0))return;let cr=false;if(!noCrit&&Math.random()<(R.st.crit||0)){amt*=R.st.critM||2.5;cr=true;}
      if(e.scN){amt*=X.ovr?2:1;}e.hp-=amt;e.hitF=0.08;e.dAcc=(e.dAcc||0)+amt;if(cr)e.dCrit=true;if(e.hp<=0){e.hp=0;if(e.scB)scKO(1);else scNucDown(1);}return;}return _h.apply(this,arguments);};
  const _ir=inRange;inRange=function(r){const l=_ir(r);return scOn()?l.filter(e=>!e.scDown):l;};
  const _de=drawEnemy;drawEnemy=function(e,t){if(e&&e.scB)return scDrawBot(e,t);if(e&&e.scN)return scDrawNuc(1,e.x,e.y,e.hp/(e._mh||e.maxHp),e.hitF>0,t);return _de.apply(this,arguments);};
  const _dg=drawGround;drawGround=function(cw,ch,sec){if(scOn()){try{return scGround(cw,ch);}catch(e){console.error(e);}}return _dg.apply(this,arguments);};
  const _dr=draw;draw=function(){if(!scOn())return _dr.apply(this,arguments);const X=R.sc,ents=[X.bot,X.nuc[1]],mh=S.moveHint;
    for(const e of ents){e._mh=e.maxHp;e._r=e.d.r;e.maxHp=Math.min(e.hp,e.maxHp)||1;e.d.r=10;}if(X.watch||X.ph!=='fight')S.moveHint=1;
    let r;try{r=_dr.apply(this,arguments);}finally{for(const e of ents){e.maxHp=e._mh;e.d.r=e._r;}S.moveHint=mh;}try{scHud();}catch(e){console.error(e);}return r;};
  for(const fn of ['eraOk','galOk','bossOk','raidOk']){if(typeof window[fn]==='function'){const o=window[fn];window[fn]=function(){if(scOn())return false;return o.apply(this,arguments);};}}
  if(typeof drawJuiceHud==='function'){const _jh=drawJuiceHud;drawJuiceHud=function(){if(scOn())return;return _jh.apply(this,arguments);};}
  const _op=openPvp;openPvp=function(){_op.apply(this,arguments);try{const box=document.getElementById('ovBox');if(!box||box.querySelector('.scEntry'))return;const pw=S.scPw||0;
    const d=document.createElement('div');d.className='scEntry';d.innerHTML=`<div class="scNew">NUOVO</div><div class="scEH"><b>⚔ Scontro Totale</b>${pw?`<span class="scPw">⚡ ${fmt(pw)}</span>`:''}</div>
      <span>Tu contro un altro giocatore con la tua navicella vera: albero, scorta, droni. Distruggi il suo nucleo per vincere il round. Il più forte vince.</span>
      <div class="scLoad">${['a','d'].map(t=>`<div class="scRow"><small>${t==='a'?'ATTACCO':'DIFESA'}</small>${Object.keys(SC_AB).filter(k=>SC_AB[k].t===t).map(k=>`<button class="scChip ${scLoad()[t]===k?'on':''}" data-k="${k}" onclick="scPick('${k}')">${SC_AB[k].ic} ${SC_AB[k].n}</button>`).join('')}</div>`).join('')}<div class="scAbD" id="scAbD">${SC_AB[scLoad().a].ic} ${SC_AB[scLoad().a].n}: ${SC_AB[scLoad().a].d}</div></div>
      <div class="scBtns"><button class="b3 red" onclick="startSc(false)">⚔ Combatti</button><button class="b3 cyan" onclick="startSc(true)">👁 Guarda</button></div>`;
    const first=box.firstElementChild;if(first&&first.nextSibling)box.insertBefore(d,first.nextSibling);else box.appendChild(d);}catch(e){console.error(e);}};
})();
// ---------- arena: la Piattaforma Orbitale ----------
let SCG={key:'',c:null};
function scSky(c,w,h){const gr=c.createLinearGradient(0,0,0,h);gr.addColorStop(0,'#03020c');gr.addColorStop(0.45,'#0b0a2e');gr.addColorStop(1,'#1a0b2a');c.fillStyle=gr;c.fillRect(0,0,w,h);
  for(const [x,y,r,col] of [[w*0.15,h*0.2,w*0.5,'rgba(120,60,255,.18)'],[w*0.85,h*0.35,w*0.45,'rgba(0,200,255,.12)'],[w*0.5,h*0.05,w*0.4,'rgba(255,60,160,.10)']]){const g2=c.createRadialGradient(x,y,0,x,y,r);g2.addColorStop(0,col);g2.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=g2;c.fillRect(0,0,w,h);}
  for(let i=0;i<260;i++){const x=Math.random()*w,y=Math.random()*h,s=Math.random();c.fillStyle=`rgba(255,255,255,${0.2+s*0.8})`;c.fillRect(x,y,s>0.95?2:1,s>0.95?2:1);}
  // gigante gassoso sotto la piattaforma
  const px=w*0.5,py=h*1.18,pr=w*0.95;const pg=c.createRadialGradient(px-pr*0.35,py-pr*0.55,pr*0.1,px,py,pr);pg.addColorStop(0,'#ffb27a');pg.addColorStop(0.35,'#d2557a');pg.addColorStop(0.7,'#5a2a7a');pg.addColorStop(1,'#14092a');c.fillStyle=pg;c.beginPath();c.arc(px,py,pr,0,7);c.fill();
  c.save();c.beginPath();c.arc(px,py,pr,0,7);c.clip();for(let i=0;i<14;i++){c.strokeStyle=`rgba(255,${150+i*6},${200-i*8},${0.06+Math.random()*0.06})`;c.lineWidth=6+Math.random()*16;c.beginPath();c.ellipse(px,py+pr*0.2,pr*(1.05-i*0.03),pr*(0.42-i*0.02),-0.08,Math.PI,Math.PI*2);c.stroke();}c.restore();
  const atm=c.createRadialGradient(px,py,pr*0.96,px,py,pr*1.08);atm.addColorStop(0,'rgba(255,150,220,.5)');atm.addColorStop(1,'rgba(255,150,220,0)');c.fillStyle=atm;c.beginPath();c.arc(px,py,pr*1.08,0,7);c.fill();
  c.strokeStyle='rgba(255,220,240,.35)';c.lineWidth=3;c.beginPath();c.ellipse(px,py-pr*0.35,pr*1.5,pr*0.16,-0.1,Math.PI*1.05,Math.PI*1.95);c.stroke();
  // luna lontana
  const mg=c.createRadialGradient(w*0.82-6,h*0.14-6,2,w*0.82,h*0.14,22);mg.addColorStop(0,'#e8f4ff');mg.addColorStop(1,'#3a4a7a');c.fillStyle=mg;c.beginPath();c.arc(w*0.82,h*0.14,22,0,7);c.fill();}
function scGround(cw,ch){const key=cw+'_'+ch;if(SCG.key!==key){SCG.key=key;SCG.c=document.createElement('canvas');SCG.c.width=cw*2;SCG.c.height=ch*2;const c=SCG.c.getContext('2d');c.scale(2,2);scSky(c,cw,ch);}
  const t=R.t,X=R.sc;g.drawImage(SCG.c,shX*0.3-4,shY*0.3-4,cw+8,ch+8);
  // astronavi lontane che passano
  g.save();g.globalCompositeOperation='lighter';for(let i=0;i<3;i++){const k=((t*0.04+i*0.37)%1),x=-40+k*(cw+80),y=ch*(0.12+i*0.07);g.fillStyle=['#5ff1ff','#ff7be5','#ffd54a'][i];g.globalAlpha=0.7;g.fillRect(x,y,3,1.5);g.globalAlpha=0.25;g.fillRect(x-18,y,18,1);}g.restore();
  // piattaforma (nel mondo: si muove con la telecamera)
  const cx=X.cx,cy=X.cy,Rr=SC.R,N=64;const ring=(r,h)=>{const P=[];for(let i=0;i<=N;i++){const a=i/N*Math.PI*2;P.push(proj(cx+Math.cos(a)*r,h,cy+Math.sin(a)*r));}return P;};
  const path=P=>{g.beginPath();P.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));g.closePath();};
  // fianco della piattaforma (spessore)
  const top=ring(Rr,0),bot=ring(Rr,-46);g.fillStyle='#120b26';path(bot);g.fill();g.save();g.globalCompositeOperation='lighter';g.strokeStyle='rgba(255,90,200,.45)';g.lineWidth=2;path(bot);g.stroke();
  for(let i=0;i<N;i+=2){const a=top[i],b=bot[i];const on=(i/2+Math.floor(t*8))%8===0;g.strokeStyle=on?'rgba(95,241,255,.9)':'rgba(95,241,255,.18)';g.lineWidth=on?2:1;g.beginPath();g.moveTo(a[0],a[1]);g.lineTo(b[0],b[1]);g.stroke();}g.restore();
  // piano: metallo scuro
  const c0=proj(cx,0,cy);const pg=g.createRadialGradient(c0[0],c0[1],0,c0[0],c0[1],Rr*c0[2]*1.1);pg.addColorStop(0,'#2a2550');pg.addColorStop(0.6,'#1a1638');pg.addColorStop(1,'#0e0b22');g.fillStyle=pg;path(top);g.fill();
  // griglia esagonale (ritagliata dentro il disco)
  g.save();path(top);g.clip();g.strokeStyle='rgba(140,120,255,.13)';g.lineWidth=1;const hs=46,hw=hs*Math.sqrt(3);
  for(let row=-11;row<=11;row++)for(let col=-6;col<=6;col++){const hx=cx+col*hw+(row&1?hw/2:0),hy=cy+row*hs*1.5;if(dist(hx,hy,cx,cy)>Rr+hs)continue;g.beginPath();for(let k=0;k<=6;k++){const a=Math.PI/6+k*Math.PI/3,p=proj(hx+Math.cos(a)*hs,0,hy+Math.sin(a)*hs);k?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]);}g.stroke();}
  // corsie di energia verso i nuclei
  g.globalCompositeOperation='lighter';for(const [s,col] of [[1,'95,241,255'],[-1,'255,180,74']]){for(let k=0;k<10;k++){const z0=cy+s*(30+k*28),z1=z0+s*18,ph=((t*2+k*0.1)%1),al=0.1+0.35*(1-Math.abs(ph-0.5)*2)*(k/10);
      const a=proj(cx-14,0,z0),b=proj(cx+14,0,z0),c=proj(cx+10,0,z1),d=proj(cx-10,0,z1);g.fillStyle=`rgba(${col},${al})`;g.beginPath();g.moveTo(a[0],a[1]);g.lineTo(b[0],b[1]);g.lineTo(c[0],c[1]);g.lineTo(d[0],d[1]);g.closePath();g.fill();}}
  g.restore();
  // anelli al neon
  g.save();g.globalCompositeOperation='lighter';groundCircle(cx,cy,Rr-6,0,'rgba(255,90,200,'+(0.55+0.25*Math.sin(t*3))+')',null,3,72);groundCircle(cx,cy,Rr-22,0,'rgba(95,241,255,.25)',null,1.5,72);
  groundCircle(cx,cy,80,0,'rgba(255,213,74,.5)','rgba(255,213,74,.05)',2,40);groundCircle(cx,cy,40+Math.sin(t*2)*4,0,'rgba(255,213,74,.35)',null,1.5,32);
  // luci che corrono sul bordo
  for(let i=0;i<6;i++){const a=t*0.6+i*Math.PI/3,p=proj(cx+Math.cos(a)*(Rr-6),2,cy+Math.sin(a)*(Rr-6));const r=7*p[2];const gg=g.createRadialGradient(p[0],p[1],0,p[0],p[1],r*3);gg.addColorStop(0,'rgba(255,255,255,.9)');gg.addColorStop(0.3,'rgba(255,120,220,.6)');gg.addColorStop(1,'rgba(255,120,220,0)');g.fillStyle=gg;g.beginPath();g.arc(p[0],p[1],r*3,0,7);g.fill();}
  g.restore();
  // piloni ai lati con fasci verso lo spazio
  for(let i=0;i<8;i++){const a=Math.PI/8+i*Math.PI/4,x=cx+Math.cos(a)*(Rr-28),y=cy+Math.sin(a)*(Rr-28);try{prism(x,y,0,34,ngon(6),11,0.3,'#2a1f4a',1,'#ff7be5',0.9);}catch(e){}orb(x,38+Math.sin(t*3+i)*2,y,3.5,i%2?'#5ff1ff':'#ff7be5',true);}
  // il mio nucleo (quello nemico è un'entità e si disegna con la profondità giusta)
  const n=X.nuc[0];scDrawNuc(0,n.x,n.y,n.hp/n.max,n.hit>0,t);}
function scDrawNuc(i,x,y,k,hit,t){const c=i?'#ffb44a':'#5ff1ff',X=R.sc;if(x>50000)return;
  groundCircle(x,y,52,0,c+'cc','rgba(0,0,0,.35)',2.5,48);groundCircle(x,y,66+Math.sin(t*3)*3,0,c+'55',null,1.5,48);
  try{prism(x,y,0,14,ngon(8),34,t*0.2,i?'#3a2410':'#0e2a3a',1,c,0.9);}catch(e){}
  g.save();g.globalCompositeOperation='lighter';for(let r=0;r<3;r++){const a0=t*(i?-1.4:1.4)+r*2.09,pts=[];for(let s=0;s<=10;s++){const a=a0+s*0.13;pts.push(proj(x+Math.cos(a)*40,34,y+Math.sin(a)*40));}g.strokeStyle=c;g.lineWidth=3;g.beginPath();pts.forEach((p,q)=>q?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));g.stroke();}
  const p0=proj(x,34,y),p1=proj(x,170,y);const bg=g.createLinearGradient(p0[0],p0[1],p1[0],p1[1]);bg.addColorStop(0,c+'88');bg.addColorStop(1,c+'00');g.strokeStyle=bg;g.lineWidth=4+2*Math.sin(t*5);g.beginPath();g.moveTo(p0[0],p0[1]);g.lineTo(p1[0],p1[1]);g.stroke();g.restore();
  orb(x,36+Math.sin(t*2+i)*3,y,hit?18:15,hit?'#ffffff':c,true);
  if(k<0.35&&Math.random()<0.3)burst(x,y,c,2,30);
  drawHpOver(x,y+8,k,i?'NUCLEO NEMICO':'IL TUO NUCLEO',c,hit?0.08:0);}
function scDrawBot(e,t){const X=R.sc,G=X.gh;if(e.scDown)return;if(e.inv>0)g.globalAlpha=0.5;
  drawTowerBig(t*1.5,'#ffb44a',false,0,t,{pos:[e.x,e.y],skin:G.skin,shots:R.st.shots||1,aim:e.aim||0,mods:[],hpLv:2,model:G.model});g.globalAlpha=1;
  drawHpOver(e.x,e.y,e.hp/(e._mh||e.maxHp),'👻 '+G.name.slice(0,10),'#ffb44a',e.hitF>0?0.1:0);}
// ---------- HUD ----------
function scHud(){const X=R.sc,t=R.t;
  for(const s of X.shots){const p=proj(s.x,40,s.y),r=9*p[2];g.save();g.globalCompositeOperation='lighter';const gr=g.createRadialGradient(p[0],p[1],0,p[0],p[1],r*1.6);gr.addColorStop(0,'#fff');gr.addColorStop(0.35,'#ffb44a');gr.addColorStop(1,'#ffb44a00');g.fillStyle=gr;g.beginPath();g.arc(p[0],p[1],r*1.6,0,7);g.fill();g.restore();}
  for(const t of X.tor){const p=proj(t.x,30,t.y),c=t.o?'#ffb44a':'#5ff1ff';g.save();g.globalCompositeOperation='lighter';const gr=g.createRadialGradient(p[0],p[1],0,p[0],p[1],16*p[2]);gr.addColorStop(0,'#fff');gr.addColorStop(0.3,c);gr.addColorStop(1,c+'00');g.fillStyle=gr;g.beginPath();g.arc(p[0],p[1],16*p[2],0,7);g.fill();g.restore();}
  for(let i=0;i<2;i++){const d=X.dec[i];if(!d)continue;g.globalAlpha=0.45+0.2*Math.sin(t*12);drawTowerBig(t*1.5,i?'#ffb44a':R.sm.col,false,0,t,i?{pos:[d.x,d.y],skin:X.gh.skin,model:X.gh.model,shots:1,aim:0,mods:[],hpLv:0}:{pos:[d.x,d.y],shots:1,aim:R.aim,mods:[],hpLv:0});g.globalAlpha=1;}
  for(const [o,x,y,c] of [[X.me,R.tx,R.ty,'#5ff1ff'],[X.bot,X.bot.x,X.bot.y,'#ffb44a']]){if(o.shieldT>0){const q=proj(x,26,y);g.save();g.globalCompositeOperation='lighter';const gr=g.createRadialGradient(q[0],q[1],10*q[2],q[0],q[1],38*q[2]);gr.addColorStop(0,c+'00');gr.addColorStop(0.8,c+'55');gr.addColorStop(1,c+'cc');g.fillStyle=gr;g.beginPath();g.ellipse(q[0],q[1],38*q[2],30*q[2],0,0,7);g.fill();g.restore();}
    if(o.stun>0){const q=proj(x,60,y);g.save();g.font="bold 12px 'Russo One',sans-serif";g.textAlign='center';g.fillStyle='#9fd8ff';g.fillText('⚡ STORDITO',q[0],q[1]);g.restore();}}
  if(!R.down1)drawHpOver(R.tx,R.ty,R.hp/R.st.maxHp,X.watch?'IA':'TU','#5ff1ff',R.hurt>0?0.1:0);
  if(X.me.inv>0&&!R.down1){const q=proj(R.tx,24,R.ty);g.save();g.globalCompositeOperation='lighter';g.strokeStyle='#5ff1ff';g.lineWidth=2;g.beginPath();g.ellipse(q[0],q[1],30*q[2],22*q[2],0,0,7);g.stroke();g.restore();}
  for(const [dn,x,y,c] of [[X.me.down,X.nuc[0].x,X.nuc[0].y-60,'#5ff1ff'],[X.bot.scDown,X.cx,X.cy-SC.NZ+60,'#ffb44a']])if(dn>0){const p=proj(x,40,y);g.save();g.font="bold 16px 'Russo One',sans-serif";g.textAlign='center';g.lineWidth=4;g.strokeStyle='#000';const m='rientro '+Math.ceil(dn);g.strokeText(m,p[0],p[1]);g.fillStyle=c;g.fillText(m,p[0],p[1]);g.restore();}
  // freccia verso il nucleo nemico
  {const p=proj(X.cx,30,X.cy-SC.NZ);if(X.ph==='fight'&&(p[0]<0||p[0]>VW||p[1]<110||p[1]>VH-120)){const cx=VW/2,cy=VH/2,a=Math.atan2(p[1]-cy,p[0]-cx),x=cx+Math.cos(a)*VW*0.4,y=cy+Math.sin(a)*VH*0.34;g.save();g.translate(x,y);g.rotate(a);g.fillStyle='#ffb44a';g.globalAlpha=0.6+0.3*Math.sin(t*6);g.beginPath();g.moveTo(16,0);g.lineTo(-8,-10);g.lineTo(-3,0);g.lineTo(-8,10);g.closePath();g.fill();g.restore();g.save();g.font="bold 9px 'Russo One',sans-serif";g.textAlign='center';g.fillStyle='#ffb44a';g.fillText('NUCLEO',x,y+20);g.restore();}}
  // tabellone
  const left=Math.max(0,Math.ceil(SC.RT-X.t)),tm=Math.floor(left/60)+':'+String(left%60).padStart(2,'0');
  g.save();const W2=VW-20,X0=10,Y0=56;g.fillStyle='rgba(6,3,18,.86)';rr(X0,Y0,W2,58,14);g.fill();g.strokeStyle=X.ovr?'rgba(255,61,94,.85)':'rgba(255,123,229,.45)';g.lineWidth=1.5;g.stroke();
  const bw=(W2-120)/2;for(let i=0;i<2;i++){const k=i?X.nuc[1].hp/X.nuc[1].maxHp:X.nuc[0].hp/X.nuc[0].max,x=i?X0+W2-10-bw:X0+10,c=i?'#ffb44a':'#5ff1ff';
    g.font="bold 9px 'Russo One',sans-serif";g.textAlign=i?'right':'left';g.textBaseline='alphabetic';g.fillStyle=c;g.fillText(i?'👻 '+X.gh.name:(X.watch?'GIOCATORE IA':'TU'),i?x+bw:x,Y0+16);
    g.fillStyle='rgba(255,255,255,.08)';rr(x,Y0+22,bw,11,5);g.fill();g.fillStyle=c;rr(i?x+bw*(1-k):x,Y0+22,bw*k,11,5);g.fill();
    g.fillStyle='#fff';g.font="bold 8px 'Russo One',sans-serif";g.fillText('NUCLEO '+Math.round(k*100)+'%',i?x+bw:x,Y0+44);g.fillStyle='#a99ad8';g.fillText('⚡'+fmt(i?X.gh.pw:X.my.pw)+'  ☠'+X.ko[i],i?x+bw:x,Y0+54);}
  g.textAlign='center';g.textBaseline='middle';g.font="bold 8px 'Russo One',sans-serif";g.fillStyle=X.ovr?'#ff3d5e':'#ff7be5';g.fillText(X.ovr?'SOVRACCARICO':'ROUND '+X.round,VW/2,Y0+12);
  g.font="22px 'Russo One',sans-serif";g.fillStyle='#5ff1ff';g.fillText(X.score[0],VW/2-30,Y0+32);g.fillStyle='#fff';g.fillText('–',VW/2,Y0+32);g.fillStyle='#ffb44a';g.fillText(X.score[1],VW/2+30,Y0+32);
  g.font="bold 11px 'Russo One',sans-serif";g.fillStyle=X.ovr||left<=10?'#ff3d5e':'#fff';g.fillText(X.ph==='fight'?tm:'',VW/2,Y0+50);g.restore();
  if(X.ph==='fight'&&X.t<4&&!X.watch){g.save();g.globalAlpha=Math.min(1,(4-X.t));g.font="bold 11px 'Russo One',sans-serif";g.textAlign='center';g.fillStyle='#fff';g.lineWidth=3;g.strokeStyle='#000';const m='Distruggi il nucleo nemico · proteggi il tuo';g.strokeText(m,VW/2,VH-150);g.fillText(m,VW/2,VH-150);g.restore();}
  // pulsante scatto: ricarica
  const b=$('scDash');if(b){b.classList.toggle('cd',X.me.dashCd>0||X.me.down>0);b.style.setProperty('--p',(1-X.me.dashCd/SC.DASHCD)*100+'%');b.style.display=X.watch?'none':'';}
  if(X.watch){g.save();g.textAlign='center';g.font="bold 10px 'Russo One',sans-serif";g.fillStyle='rgba(95,241,255,.9)';g.fillText('👁 SIMULAZIONE · la tua navicella guidata dall\'IA',VW/2,VH-24);g.restore();}}
// ---------- fine ----------
function scEnd(){const X=R.sc;if(R.over)return;R.over=true;R.paused=false;AU.mode='menu';scUi(false);const [a,b]=X.score,win=a===b?0:a>b?1:2;
  let cupHtml='';if(!X.watch){try{S.st.pvp=(S.st.pvp||0)+1;cupsInit();const cOld=S.cups.pvp,cd=win===1?30:win===2?-Math.min(15,cOld):5;if(win===1)S.cups.pvpW++;else if(win===2)S.cups.pvpL++;cupsAdd('pvp',cd);save();cupHtml=cupsGain('pvp',cd,cOld);}catch(e){}}
  try{sfx(win===1?'badge':'wave');}catch(e){}
  const title=win===0?'PAREGGIO':X.watch?(win===1?'VINCE LA TUA NAVICELLA':'VINCE '+X.gh.name.toUpperCase()):(win===1?'VITTORIA!':'SCONFITTA');
  modal(`<div class="goBox"><div class="goTag">SCONTRO TOTALE · PIATTAFORMA ORBITALE</div><div class="goTitle" style="color:${win===1?'#5ff1ff':win===2?'#ffb44a':'#fff'}">${title}</div>
    <div class="pvpScore"><div style="color:#5ff1ff"><small>${X.watch?'IA':'TU'}</small><b>${a}</b></div><span>–</span><div style="color:#ffb44a"><small>👻 ${esc(X.gh.name)}</small><b>${b}</b></div></div>
    <div class="small" style="color:#a99ad8">Potenza ⚡${fmt(X.my.pw)} contro ⚡${fmt(X.gh.pw)} · abbattimenti ${X.ko[0]} – ${X.ko[1]}</div>${cupHtml}
    <button class="b3 red goMain" onclick="hideModal();pvpUi(false);toMenu('sHome');startSc(false)">⚔️ Rivincita</button><button class="b3 cyan goMain" onclick="hideModal();pvpUi(false);toMenu('sHome');startSc(true)">👁 Guarda un'altra</button><button class="b3 goMain" onclick="hideModal();pvpUi(false);toMenu('sHome')">🏠 Home</button></div>`);}
function scQuit(){if(!R||!R.sc)return;R.over=true;scUi(false);pvpUi(false);toMenu('sHome');}
// ---------- SQUADRIGLIA: le navicelle di supporto dell'Hangar in PvP ----------
// Massimo 2 supporti, scelti fra quelle sbloccate nell'Hangar, con i loro livelli e alberi.
// Ognuna ha un ruolo, si può abbattere (rientra dopo 8 s) e obbedisce a tre ordini: Seguimi, Difendi, Attacca.
const SC_SUP={tSoldier:{role:'Guardia del corpo',hp:2.6,dm:1.6,rate:0.7,rng:150},tGunner:{role:'Caccia la navicella',hp:2.4,dm:0.55,rate:0.22,rng:140},
  tArty:{role:'Bombarda il nucleo',hp:2,dm:3.6,rate:2.4,rng:240},tSniper:{role:'Cecchino a lunga gittata',hp:1.8,dm:5,rate:2.2,rng:320},tCollector:{role:'Medico: ripara te e il nucleo',hp:2.2,dm:0,rate:0,rng:170}};
const SC_ORD={follow:{ic:'🫡',n:'Seguimi'},def:{ic:'🛡️',n:'Difendi'},atk:{ic:'⚔',n:'Attacca'}};
function scSupAvail(){try{return HG_SQ.filter(q=>hgUnlocked(q)&&(typeof hgMisDone!=='function'||hgMisDone(q.id))).map(q=>q.id);}catch(e){return [];}}
function scSupSel(){const av=scSupAvail();if(R&&!R.over||!av.length)return (S.scSup||[]).slice(0,2);S.scSup=(S.scSup||[]).filter(id=>av.includes(id)).slice(0,2);return S.scSup;}
function scSupToggle(id){const L=scSupSel(),i=L.indexOf(id);if(i>=0)L.splice(i,1);else{if(L.length>=2)L.shift();L.push(id);}S.scSup=L;save();try{sfx('click');}catch(e){}
  document.querySelectorAll('.scSupC').forEach(b=>b.classList.toggle('on',L.includes(b.dataset.k)));}
function scMkSup(id,side,f){const C=SC_SUP[id],T0=TROOP[id],st=R.st;let hs={hpM:1,dmgM:1,rate:1,rng:1};try{if(side===0)hs=hgStat(id,0);}catch(e){}const k=side?f:1;
  return {id,side,hp:st.maxHp*C.hp*0.35*hs.hpM*k,max:st.maxHp*C.hp*0.35*hs.hpM*k,dmg:st.dmg*C.dm*hs.dmgM*k,rate:C.rate/(hs.rate||1),rng:C.rng*(hs.rng||1),cd:1+Math.random(),down:0,a:side?Math.PI/2:-Math.PI/2,ox:(Math.random()-.5)*2,x:0,y:0,hit:0};}
function scSupInit(pre){const X=R.sc,sel=pre||[];X.sup=[[],[]];X.ss=[];X.ord=[ 'follow','follow'];X.ordT=0;
  sel.forEach((id,j)=>{const u=scMkSup(id,0);u.slot=j;X.sup[0].push(u);});
  const ids=Object.keys(SC_SUP);for(let j=0;j<sel.length;j++){const id=ids[Math.floor(Math.random()*ids.length)],u=scMkSup(id,1,X.f);u.slot=j;const e=scEnt('scS',X.cx,X.cy-240,u.max,'#ffb44a',12);e.sup=u;u.e=e;X.sup[1].push(u);}
  scSupPlace();}
function scSupPlace(){const X=R.sc;for(const s of [0,1])X.sup[s].forEach((u,j)=>{u.hp=u.max;u.down=0;u.x=X.cx+(j?50:-50);u.y=s?X.cy-240:X.cy+240;if(u.e){u.e.hp=u.e.maxHp=u.max;u.e.x=u.x;u.e.y=u.y;u.e.scDown=0;}});X.ss=[];}
function scSupTgts(side){const X=R.sc,o=1-side,L=[];// bersagli che può colpire un supporto del lato "side"
  if(o===1){if(!X.bot.scDown)L.push({k:'ship',x:X.bot.x,y:X.bot.y});L.push({k:'nuc',x:X.cx,y:X.cy-SC.NZ});}else{if(!R.down1)L.push({k:'ship',x:R.tx,y:R.ty});L.push({k:'nuc',x:X.nuc[0].x,y:X.nuc[0].y});}
  for(const u of X.sup[o])if(!u.down)L.push({k:'sup',u,x:u.x,y:u.y});return L;}
function scSupDmg(side,tg,amt){const X=R.sc;// side = chi colpisce
  if(tg.k==='ship'){if(side===0){const b=X.bot;if(b.scDown||b.inv>0)return;b.hp-=amt;b.hitF=0.08;b.dAcc=(b.dAcc||0)+amt;if(b.hp<=0){b.hp=0;scKO(1);}}else scHurtMe(amt);}
  else if(tg.k==='nuc'){if(side===0){const n=X.nuc[1];if(n.x>50000)return;n.hp-=amt*(X.ovr?2:1);n.hitF=0.08;n.dAcc=(n.dAcc||0)+amt;if(n.hp<=0){n.hp=0;scNucDown(1);}}else scNucHit(0,amt);}
  else if(tg.k==='sup')scSupHurt(tg.u,amt);}
function scSupHurt(u,amt){if(u.down||R.sc.ph!=='fight')return;u.hp-=amt;u.hit=0.15;if(u.e){u.e.hp=u.hp;u.e.hitF=0.08;}if(u.hp<=0){u.hp=0;u.down=8;burst(u.x,u.y,u.side?'#ffb44a':'#5ff1ff',26,20);ring(u.x,u.y,60,u.side?'#ffb44a':'#5ff1ff');
  if(u.e){u.e.scDown=8;u.e.x+=99999;}txt(u.x,u.y,u.side?'SUPPORTO NEMICO ABBATTUTO':'SUPPORTO ABBATTUTO',u.side?'#5ff1ff':'#ffb44a',12,60);try{sfx('boom');}catch(e){}}}
function scOrder(o){const X=R&&R.sc;if(!X||!X.sup||!X.sup[0].length)return;X.ord[0]=o;try{sfx('click');buzz(20);}catch(e){}document.querySelectorAll('.scOrd').forEach(b=>b.classList.toggle('on',b.dataset.o===o));
  const u0=X.sup[0][0];txt(R.tx,R.ty,SC_ORD[o].ic+' '+SC_ORD[o].n.toUpperCase(),'#5ff1ff',13,70);}
function scSupTick(dt){const X=R.sc;if(!X.sup)return;
  // ordini del fantasma
  X.ordT-=dt;if(X.ordT<=0){X.ordT=3;const myThreat=dist(R.tx,R.ty,X.cx,X.cy-SC.NZ)<260;X.ord[1]=myThreat?'def':(R.down1||Math.random()<0.3)?'atk':'follow';}
  for(const s of [0,1]){const own=s?{x:X.cx,y:X.cy-SC.NZ}:X.nuc[0],enN=s?X.nuc[0]:{x:X.cx,y:X.cy-SC.NZ},cap=s?(X.bot.scDown?own:X.bot):(R.down1?own:{x:R.tx,y:R.ty}),ord=X.ord[s];
    X.sup[s].forEach((u,j)=>{if(u.hit>0)u.hit-=dt;
      if(u.down>0){u.down-=dt;if(u.down<=0){u.down=0;u.hp=u.max;u.x=own.x+(j?40:-40);u.y=own.y+(s?50:-50);if(u.e){u.e.scDown=0;u.e.hp=u.max;}ring(u.x,u.y,50,s?'#ffb44a':'#5ff1ff');}else{if(u.e){u.e.x=u.x+99999;}return;}}
      // dove andare
      let px,py;const med=u.id==='tCollector';
      if(ord==='def'){const a=R.t*0.6+j*Math.PI;px=own.x+Math.cos(a)*70;py=own.y+Math.sin(a)*50+(s?40:-40);}
      else if(ord==='atk'&&!med){const a=(s?Math.PI/2:-Math.PI/2)+(j?0.5:-0.5);const rr=u.rng*0.75;px=enN.x+Math.cos(a+Math.PI)*rr*0.2+(j?60:-60);py=enN.y+(s?-1:1)*-rr;}
      else{const a=(s?-Math.PI/2:Math.PI/2)+(j?0.9:-0.9)+Math.sin(R.t+j)*0.2;px=cap.x+Math.cos(a)*55;py=cap.y+Math.sin(a)*45;}
      if(u.id==='tGunner'&&ord!=='def'){const ep=s?{x:R.tx,y:R.ty,dn:R.down1}:{x:X.bot.x,y:X.bot.y,dn:X.bot.scDown};if(!ep.dn&&dist(cap.x,cap.y,ep.x,ep.y)<420){const a=Math.atan2(u.y-ep.y,u.x-ep.x);px=ep.x+Math.cos(a)*u.rng*0.8;py=ep.y+Math.sin(a)*u.rng*0.8;}}
      const dx=px-u.x,dy=py-u.y,l=Math.hypot(dx,dy),sp=TSPD*1.15*dt;if(l>3){u.x+=dx/l*Math.min(sp,l);u.y+=dy/l*Math.min(sp,l);u.a=Math.atan2(dy,dx);}
      const o={x:u.x,y:u.y};scKeep(o,'x','y');u.x=o.x;u.y=o.y;if(u.e){u.e.x=u.x;u.e.y=u.y;}
      if(X.ph!=='fight')return;
      // medico: ripara il capitano o il nucleo
      if(med){u.cd-=dt;if(u.cd<=0){u.cd=0.5;const nucLow=s?X.nuc[1].hp/X.nuc[1].maxHp:X.nuc[0].hp/X.nuc[0].max,shipHp=s?(X.bot.scDown?1:X.bot.hp/X.bot.maxHp):(R.down1?1:R.hp/R.st.maxHp);
          const toNuc=ord==='def'||shipHp>0.9&&nucLow<1;const tg=toNuc?own:cap;if(dist(u.x,u.y,tg.x,tg.y)<u.rng){const amt=(s?X.gh.ehp:X.my.ehp)*0.035*(1+0.1*(u.max/(R.st.maxHp*0.77)-1));
            if(toNuc){if(s)X.nuc[1].hp=Math.min(X.nuc[1].maxHp,X.nuc[1].hp+amt*1.5);else X.nuc[0].hp=Math.min(X.nuc[0].max,X.nuc[0].hp+amt*1.5);}else{if(s)X.bot.hp=Math.min(X.bot.maxHp,X.bot.hp+amt);else R.hp=Math.min(R.st.maxHp,R.hp+amt);}
            X.ss.push({x:u.x,y:u.y,tx:tg.x,ty:tg.y,o:s,heal:1,l:0.35});}}return;}
      // tiro: priorità secondo il ruolo
      u.cd-=dt;if(u.cd>0)return;const T=scSupTgts(s).filter(t=>dist(u.x,u.y,t.x,t.y)<u.rng);if(!T.length)return;
      const pri=t=>{if(u.id==='tArty')return t.k==='nuc'?0:t.k==='sup'?1:2;if(u.id==='tGunner'||u.id==='tSniper')return t.k==='ship'?0:t.k==='sup'?1:2;if(ord==='atk')return t.k==='nuc'?0:1;return t.k==='ship'?0:t.k==='sup'?1:2;};
      T.sort((a,b)=>pri(a)-pri(b)||dist(u.x,u.y,a.x,a.y)-dist(u.x,u.y,b.x,b.y));const tg=T[0];u.cd=u.rate;u.a=Math.atan2(tg.y-u.y,tg.x-u.x);
      X.ss.push({x:u.x,y:u.y,tg,o:s,d:u.dmg,sp:u.id==='tSniper'?700:u.id==='tArty'?260:440,big:u.id==='tArty'||u.id==='tSniper',l:2,c:s?'#ffb44a':TROOP[u.id].col});if(dist(u.x,u.y,R.tx,R.ty)<400)try{sfx('shoot');}catch(e){}});}
  // colpi dei supporti (inseguono il bersaglio)
  X.ss=X.ss.filter(p=>{p.l-=dt;if(p.heal)return p.l>0;const tg=p.tg;if(tg.k==='sup'&&tg.u.down)return false;if(tg.k==='ship'&&(p.o===0?X.bot.scDown:R.down1))return false;
    const cur=tg.k==='sup'?tg.u:tg.k==='ship'?(p.o===0?X.bot:{x:R.tx,y:R.ty}):tg;const dx=cur.x-p.x,dy=cur.y-p.y,l=Math.hypot(dx,dy);if(l<14){scSupDmg(p.o,tg,p.d);burst(p.x,p.y,p.c,p.big?14:5,30);if(p.big)ring(p.x,p.y,40,p.c);return false;}
    const k=Math.min(l,p.sp*dt);p.x+=dx/l*k;p.y+=dy/l*k;return p.l>0;});
  // i colpi del fantasma possono colpire i miei supporti
  X.shots=X.shots.filter(s=>{for(const u of X.sup[0]){if(u.down)continue;if(dist(s.x,s.y,u.x,u.y)<14){scSupHurt(u,s.d*0.8);burst(s.x,s.y,'#ffb44a',5,30);return false;}}return true;});
  // pulsanti ordini
  const ob=$('scOrdW');if(ob)ob.style.display=X.sup[0].length&&!X.watch?'':'none';}
function scSupDraw(t){const X=R.sc;if(!X.sup)return;
  for(const u of X.sup[0]){if(u.down>0){const n=X.nuc[0],p=proj(n.x+(u.slot?40:-40),40,n.y-50);g.save();g.font="bold 11px 'Russo One',sans-serif";g.textAlign='center';g.fillStyle='#5ff1ff';g.lineWidth=3;g.strokeStyle='#000';const m=TROOP[u.id]?HG_SQ.find(q=>q.id===u.id).ic+' '+Math.ceil(u.down):'';g.strokeText(m,p[0],p[1]);g.fillText(m,p[0],p[1]);g.restore();continue;}scSupSprite(u,t,'#5ff1ff');}
  for(const p of X.ss){if(p.heal){const a=proj(p.x,20,p.y),b=proj(p.tx,20,p.ty);g.save();g.globalCompositeOperation='lighter';g.strokeStyle='rgba(125,255,106,'+(p.l/0.35)+')';g.lineWidth=3;g.setLineDash([4,4]);g.beginPath();g.moveTo(a[0],a[1]);g.lineTo(b[0],b[1]);g.stroke();g.restore();continue;}
    const q=proj(p.x,24,p.y),r=(p.big?8:5)*q[2];g.save();g.globalCompositeOperation='lighter';const gr=g.createRadialGradient(q[0],q[1],0,q[0],q[1],r*1.8);gr.addColorStop(0,'#fff');gr.addColorStop(0.4,p.c);gr.addColorStop(1,p.c+'00');g.fillStyle=gr;g.beginPath();g.arc(q[0],q[1],r*1.8,0,7);g.fill();g.restore();}}
function scSupSprite(u,t,ringCol){const T0=TROOP[u.id];if(!T0)return;try{const b=((Math.round(u.a/(Math.PI*2)*SPR_DIRS)%SPR_DIRS)+SPR_DIRS)%SPR_DIRS,sp=allySprite(T0,b),pp=proj(u.x,0,u.y),k=pp[2]*sp.k,bob=Math.sin(t*4+u.x)*1.5*pp[2];
  shadow(u.x,u.y,T0.r*0.8*UNIT_SC);const q=proj(u.x,1,u.y);g.strokeStyle=ringCol;g.globalAlpha=0.8;g.lineWidth=2;g.beginPath();g.ellipse(q[0],q[1],T0.r*1.4*UNIT_SC*q[2],T0.r*0.75*UNIT_SC*q[2],0,0,7);g.stroke();g.globalAlpha=1;
  if(u.hit>0)g.globalAlpha=0.6;g.drawImage(sp.c,pp[0]-sp.ax*k,pp[1]-sp.ay*k-bob,sp.c.width*k,sp.c.height*k);g.globalAlpha=1;}catch(e){}
  const p=proj(u.x,34,u.y),w=30,f=Math.max(0,u.hp/u.max);g.fillStyle='rgba(0,0,0,.6)';g.fillRect(p[0]-w/2,p[1],w,4);g.fillStyle=ringCol;g.fillRect(p[0]-w/2,p[1],w*f,4);}
(function(){
  const _st=startSc;startSc=function(watch){const pre=(S.scSup||[]).filter(id=>TROOP[id]&&SC_SUP[id]).slice(0,2);_st.apply(this,arguments);try{if(scOn()){scSupInit(pre);scOrdUi();}}catch(e){console.error(e);}};
  const _sr=scRound;scRound=function(){_sr.apply(this,arguments);try{if(R.sc.sup)scSupPlace();}catch(e){}};
  const _tk=scTick;scTick=function(dt){_tk.apply(this,arguments);try{if(scOn()&&!R.over)scSupTick(dt);}catch(e){console.error(e);}};
  const _hd=scHud;scHud=function(){try{scSupDraw(R.t);}catch(e){console.error(e);}return _hd.apply(this,arguments);};
  const _de=drawEnemy;drawEnemy=function(e,t){if(e&&e.scS){if(!e.scDown&&e.sup)scSupSprite(e.sup,t,'#ffb44a');return;}return _de.apply(this,arguments);};
  const _h=hit;hit=function(e,amt,noCrit){if(e&&e.scS&&scOn()){if(R.sc.ph!=='fight'||e.scDown)return;let cr=false;if(!noCrit&&Math.random()<(R.st.crit||0)){amt*=R.st.critM||2.5;cr=true;}e.dAcc=(e.dAcc||0)+amt;if(cr)e.dCrit=true;scSupHurt(e.sup,amt);return;}return _h.apply(this,arguments);};
  const _ui=scUi;scUi=function(on){_ui.apply(this,arguments);if(!on){const o=$('scOrdW');if(o)o.remove();}};
  // scheda nel menu PvP: scelta dei supporti
  const _op=openPvp;openPvp=function(){_op.apply(this,arguments);try{const box=document.querySelector('#ovBox .scEntry .scLoad');if(!box||box.querySelector('.scSupRow'))return;const av=scSupAvail(),sel=scSupSel();
    const d=document.createElement('div');d.className='scSupRow';d.innerHTML=`<small>SQUADRIGLIA <i>${sel.length}/2</i></small>`+(av.length?HG_SQ.filter(q=>av.includes(q.id)).map(q=>`<button class="scSupC ${sel.includes(q.id)?'on':''}" data-k="${q.id}" onclick="scSupToggle('${q.id}');this.parentNode.querySelector('i').textContent=scSupSel().length+'/2'" title="${SC_SUP[q.id].role}"><b>${q.ic}</b><span>${q.n}</span><em>${SC_SUP[q.id].role}</em></button>`).join(''):'<span class="scSupNo">Sblocca le navicelle nell\'Hangar per portarle in PvP</span>');
    box.insertBefore(d,box.querySelector('.scAbD'));}catch(e){console.error(e);}};
})();
function scOrdUi(){const X=R.sc;let w=$('scOrdW');if(w)w.remove();if(!X.sup[0].length)return;w=document.createElement('div');w.id='scOrdW';
  w.innerHTML=Object.keys(SC_ORD).map(o=>`<button class="scOrd ${X.ord[0]===o?'on':''}" data-o="${o}" onpointerdown="scOrder('${o}');event.stopPropagation();event.preventDefault()"><b>${SC_ORD[o].ic}</b><small>${SC_ORD[o].n}</small></button>`).join('');$('battle').appendChild(w);}
// ======================= v2.9 · RESOCONTO DELL'ALBERO: tutte le % guadagnate in un colpo d'occhio =======================
const TSUM=[
 {c:'⚔ Attacco',col:'#ff6b7f',rows:[
  {id:'dmg',lab:'Danno al plasma',per:12},{id:'aspd',lab:'Cadenza di fuoco',per:6},{id:'crit',lab:'Probabilità di critico',per:4,note:'colpi ×2,5'},
  {id:'pierce',lab:'Nemici trapassati',per:1,u:'+'},{id:'execute',lab:'Soglia di disintegrazione',per:4,note:'nemici sotto questa vita'},{id:'singular',lab:'Tutti i danni (Singolarità)',mul:1.5}]},
 {c:'🛡 Difesa e movimento',col:'#7dff6a',rows:[
  {id:'hp',lab:'Integrità dello scafo',per:18},{id:'regen',lab:'Riparazione al secondo',per:0.4,dec:1,note:'dello scafo'},{id:'armor',lab:'Danni subiti',per:3.5,neg:1,dec:1},
  {id:'deflect',lab:'Danni dai proiettili',per:6,neg:1},{id:'thorns',lab:'Danno restituito a chi ti sperona',per:15},{id:'range',lab:'Gittata',per:5},{id:'thrusters',lab:'Velocità della navicella',per:6}]},
 {c:'¤ Economia',col:'#ffd54a',rows:[
  {id:'coins',lab:'Monete dai relitti',per:10},{id:'frag',lab:'Frammenti',per:10},{id:'interest',lab:'Interesse a fine ondata',per:2},{id:'startC',lab:'Monete iniziali',per:40,u:'+',plain:1},{id:'skip',lab:'Ondate saltabili',per:5,u:'+',plain:1}]},
 {c:'🛸 Scorta',col:'#5ff1ff',rows:[
  {id:'troopDmg',lab:'Danno della scorta',per:12},{id:'troopCap',lab:'Navette per reparto',per:1,u:'+',plain:1},{id:'warlord',lab:'Cadenza della scorta',per:20}]}];
function tsumVal(r,l){if(r.mul)return (Math.pow(r.mul,l)-1)*100;return r.per*l;}
function tsumFmt(r,v){const n=r.dec?v.toFixed(1).replace('.',','):String(Math.round(v));if(r.u==='+')return '+'+n;return (r.neg?'−':'+')+n+'%';}
function treeSummary(){try{sfx('click');}catch(e){}
  const real=TREE.filter(n=>!/^hgm_/.test(n.id));let got=0,tot=0;for(const n of real){tot+=n.max;got+=Math.min(n.max,S.tree[n.id]|0);}const pc=Math.round(got/Math.max(1,tot)*100);
  const L=id=>S.tree[id]|0,dmgX=(1+0.12*L('dmg'))*Math.pow(1.5,L('singular'));
  const big=[['⚔','Danno','×'+dmgX.toFixed(2).replace('.',','),'#ff6b7f'],['»','Cadenza','+'+Math.round(6*L('aspd'))+'%','#ffd54a'],['♥','Scafo','+'+Math.round(18*L('hp'))+'%','#7dff6a'],['¤','Monete','+'+Math.round(10*L('coins'))+'%','#ffd54a']];
  let h=`<div class="tsHead"><div class="ru" style="font-size:22px">📊 Resoconto dell'albero</div><div class="small">Tutti i bonus permanenti che hai sbloccato con le Evoluzioni.</div></div>
   <div class="tsProg"><div class="tsRing" style="--p:${pc}"><b>${pc}%</b><small>albero</small></div><div class="tsBig">${big.map(b=>`<div style="--c:${b[3]}"><i>${b[0]}</i><b>${b[2]}</b><small>${b[1]}</small></div>`).join('')}</div></div>`;
  for(const C of TSUM){const rows=C.rows.filter(r=>TN[r.id]);if(!rows.length)continue;
    h+=`<div class="tsCat" style="--c:${C.col}"><div class="tsCT">${C.c}</div>`;
    for(const r of rows){const n=TN[r.id],l=L(r.id),v=tsumVal(r,l),vm=tsumVal(r,n.max),f=l/n.max,lock=l===0;
      h+=`<div class="tsRow ${lock?'off':''}"><span class="tsI">${n.ic}</span><div class="tsM"><div class="tsN"><b>${r.lab}</b><span>${lock?'—':tsumFmt(r,v)}</span></div><div class="tsBar"><i style="width:${f*100}%"></i></div><div class="tsS"><small>${esc(n.n)} · Lv ${l}/${n.max}${r.note?' · '+r.note:''}</small><small>al massimo ${tsumFmt(r,vm)}</small></div></div></div>`;}
    h+='</div>';}
  const un=real.filter(n=>n.unlock&&L(n.id)>0),ul=real.filter(n=>n.unlock&&!L(n.id));
  h+=`<div class="tsCat" style="--c:#c08bff"><div class="tsCT">✦ Sbloccati <span>${un.length}/${un.length+ul.length}</span></div><div class="tsUn">${un.map(n=>`<span>${n.ic} ${esc(n.n)}</span>`).join('')}${ul.map(n=>`<span class="off">🔒 ${esc(n.n)}</span>`).join('')}</div></div>
   <button class="b3" style="width:100%;margin-top:10px" onclick="hideModal()">Chiudi</button>`;
  modal(`<div class="tsBox">${h}</div>`);}
(function addBtn(){const sc=document.getElementById('sTree');if(!sc){setTimeout(addBtn,300);return;}if(sc.querySelector('.tsBtn'))return;const s=sc.querySelector('.small');const b=document.createElement('button');b.className='tsBtn';b.innerHTML='📊 Resoconto dei bonus';b.onclick=treeSummary;
  if(s&&s.parentNode)s.parentNode.insertBefore(b,s.nextSibling);else sc.appendChild(b);})();
// ======================= v2.9 · APP CHECK (Fraud Defense / reCAPTCHA Enterprise) =======================
// Ogni richiesta a Firestore e al Realtime Database porta un "gettone" di App Check: dimostra che arriva dal
// gioco vero (sito airbnbcatania-ux.github.io o app Android), non da script o copie. Il gettone si ottiene da
// reCAPTCHA v3 (invisibile) e si rinnova da solo. Se il gettone non è disponibile il gioco continua a funzionare:
// il blocco vero lo decide la console di Firebase quando l'applicazione di App Check viene attivata.
const AC={site:'6LeYt0IuAAAAABeKO3NNdFZ06NHznomc-mh0FTN2',app:'1:935289965630:web:1aab33a62d8528de0fd56f',tok:'',exp:0,busy:null,off:{},fails:0,
  ok:/(^|\.)airbnbcatania-ux\.github\.io$/.test(location.hostname)};
function acLoad(){return new Promise((res,rej)=>{if(window.grecaptcha&&grecaptcha.enterprise&&grecaptcha.enterprise.execute)return res();const s=document.createElement('script');s.src='https://www.google.com/recaptcha/enterprise.js?render='+AC.site;s.async=true;s.onload=()=>{try{grecaptcha.enterprise.ready(res);}catch(e){rej(e);}};s.onerror=rej;document.head.appendChild(s);});}
async function acToken(){if(!AC.ok)return '';if(AC.tok&&Date.now()<AC.exp-5*60000)return AC.tok;if(AC.busy)return AC.busy;
  AC.busy=(async()=>{try{await acLoad();const rc=await grecaptcha.enterprise.execute(AC.site,{action:'appcheck'});
      const r=await _acFetch(`https://firebaseappcheck.googleapis.com/v1/projects/${FB_CFG.projectId}/apps/${AC.app}:exchangeRecaptchaEnterpriseToken?key=${FB_CFG.apiKey}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({recaptchaEnterpriseToken:rc})});
      if(!r.ok)throw new Error('appcheck '+r.status);const d=await r.json();AC.tok=d.token||'';AC.exp=Date.now()+(parseInt(d.ttl)||3600)*1000;AC.fails=0;return AC.tok;}
    catch(e){AC.fails++;AC.exp=0;if(AC.fails>=3)AC.ok=false;console.warn('App Check',e);return '';}finally{AC.busy=null;}})();return AC.busy;}
const _acFetch=window.fetch.bind(window);
window.fetch=async function(url,opt){const u=typeof url==='string'?url:(url&&url.url)||'';const host=/^https:\/\/(firestore\.googleapis\.com|[a-z0-9-]+\.firebasedatabase\.app)\//.exec(u);
  if(!host||!AC.ok||AC.off[host[1]])return _acFetch(url,opt);const t=await acToken();if(!t)return _acFetch(url,opt);
  const o=Object.assign({},opt||{});o.headers=Object.assign({},o.headers||{},{'X-Firebase-AppCheck':t});
  try{return await _acFetch(url,o);}catch(e){AC.off[host[1]]=1;console.warn('App Check: intestazione rifiutata da',host[1]);return _acFetch(url,opt);}};
if(AC.ok)setTimeout(()=>acToken(),1500);
// ======================= v2.9 · ANTI-TRUCCO =======================
// 1) Il salvataggio viene "firmato": se qualcuno lo modifica a mano (dal browser o nel cloud) la firma non torna.
//    I progressi restano, ma quel giocatore non entra più nelle classifiche (PvP, cooperativa, sfida del giorno).
// 2) Controlli di plausibilità prima di inviare le classifiche (coppe e ondate impossibili non partono).
// 3) Il resto lo fanno le regole di Firestore: aumenti massimi di coppe, invii distanziati, valori fuori scala rifiutati.
const AT=(()=>{const k=[100,51,115,116,82,48,121,95,110,117,99,108,51,48,95,50,48,50,54].map(c=>String.fromCharCode(c)).join('');
  function h(str){let h1=0xdeadbeef^k.length,h2=0x41c6ce57^k.length;const s=k+'|'+str+'|'+k;for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);h1=Math.imul(h1^c,2654435761);h2=Math.imul(h2^c,1597334677);}
    h1=Math.imul(h1^(h1>>>16),2246822507)^Math.imul(h2^(h2>>>13),3266489909);h2=Math.imul(h2^(h2>>>16),2246822507)^Math.imul(h1^(h1>>>13),3266489909);return (h2>>>0).toString(36)+(h1>>>0).toString(36);}
  return {sign:h};})();
function atSignLocal(){try{const raw=localStorage.getItem('destroy_save');if(raw)localStorage.setItem('destroy_sig',AT.sign(raw));}catch(e){}}
function atFlag(why){try{if(!S.tq){S.tq=1;S.tqWhy=why;console.warn('Salvataggio non valido:',why);}}catch(e){}}
// verifica all'avvio
(function(){try{const raw=window.__SAVE_RAW,sig=localStorage.getItem('destroy_sig');
  if(raw&&sig&&AT.sign(raw)!==sig)atFlag('locale');
  // valori impossibili (controllo di base, indipendente dalla firma)
  const big=v=>typeof v==='number'&&(!isFinite(v)||v>1e15);if(big(S.frag)||big(S.gems)||big(S.nuc)||(S.cups&&(S.cups.pvp>50000||S.cups.coop>50000)))atFlag('valori');
  atSignLocal();}catch(e){}})();
(function(){
  const _sv=save;save=function(){const r=_sv.apply(this,arguments);atSignLocal();return r;};
  // nel cloud la firma viaggia insieme ai dati
  if(typeof cloudSave==='function'){cloudSave=async function(force){if(!acctInfo())return false;const now=Date.now();
    if(!force&&now-CS_T<60000){if(!CS_PEND){CS_PEND=true;setTimeout(()=>{CS_PEND=false;cloudSave();},60000-(now-CS_T)+50);}return false;}CS_T=now;
    try{const d=JSON.stringify(S);await fsReq(`/saves/${FB.uid}?updateMask.fieldPaths=d&updateMask.fieldPaths=t&updateMask.fieldPaths=g`,{method:'PATCH',body:JSON.stringify({fields:{d:{stringValue:d},g:{stringValue:AT.sign(d)},t:{timestampValue:fsNow()}}})});
      localStorage.setItem('destroy_cs',String(now));return true;}catch(e){return false;}};}
  if(typeof cloudLoad==='function'){cloudLoad=async function(){const d=await fsReq(`/saves/${FB.uid}`).catch(()=>null);if(!d||!d.fields||!d.fields.d)return null;
    try{const str=d.fields.d.stringValue,data=JSON.parse(str),g=d.fields.g&&d.fields.g.stringValue;if(g&&AT.sign(str)!==g){data.tq=1;data.tqWhy='cloud';}return {data,t:d.fields.t&&d.fields.t.timestampValue};}catch(e){return null;}};}
  if(typeof cloudApply==='function'){const _ca=cloudApply;cloudApply=function(data){try{const s=JSON.stringify(data);localStorage.setItem('destroy_save',s);localStorage.setItem('destroy_sig',AT.sign(s));}catch(e){}location.reload();};}
  // classifiche: niente invii da salvataggi modificati o con salti impossibili
  const _lb=lbSubmit;lbSubmit=async function(mode){try{if(S.tq)return;cupsInit();const c=S.cups[mode]|0,k='lbLast_'+mode,last=S[k]||null;
      if(last&&c-last.c>120&&Date.now()-last.t<5*60000){atFlag('coppe');return;}S[k]={c,t:Date.now()};}catch(e){}return _lb.apply(this,arguments);};
  if(typeof dlbSubmit==='function'){const _dl=dlbSubmit;dlbSubmit=async function(){try{if(S.tq)return;const m=dlbMine();if(m.w>400){atFlag('ondata');return;}}catch(e){}return _dl.apply(this,arguments);};}
  // avviso discreto nel profilo
  if(typeof profRender==='function'){const _pr=profRender;profRender=function(){const r=_pr.apply(this,arguments);try{if(S.tq&&!document.querySelector('.atNote')){const box=document.querySelector('#ovBox')||document.getElementById('sProf');
      if(box){const d=document.createElement('div');d.className='atNote';d.textContent='⚠ Salvataggio non verificato: le classifiche sono disattivate per questo profilo.';box.appendChild(d);}}}catch(e){}return r;};}
})();
// ======================= v3.0 · HOME ORDINATA =======================
// Schermata iniziale più pulita: niente etichette di sezione, logo compatto, la campagna come blocco principale,
// l'Arena online in evidenza subito sotto, e AFK / Hangar / Gilda raccolti in tre riquadri affiancati.
function homeTidy(){const afk=$('afkCard'),camp=$('campCard');if(!afk||!camp)return;const home=camp.parentElement;if(!home)return;
  home.classList.add('hTidy');
  let g=$('hTiles');if(!g){g=document.createElement('div');g.id='hTiles';}
  const mp=home.querySelector('.mpRow'),hg=$('hgCard'),gd=$('guildCard'),lb=$('dlbCard'),hero=home.querySelector('.homeHero');
  // ordine: classifica → campagna → arena → chat → riquadri
  let hc=$('hChat');if(!hc){hc=document.createElement('div');hc.id='hChat';hc.className='hChat';hc.onclick=()=>{try{openChat();}catch(e){}};
    hc.innerHTML='<div class="hcHd"><span class="hcIc">💬</span><b>Chat globale</b><span class="hcOn" id="hcOn"></span><span class="hcGo">›</span></div><div class="hcList" id="hcList"><div class="hcEmpty">🌐 Caricamento…</div></div><div class="hcIn"><span>Scrivi un messaggio…</span><i>➤</i></div>';}
  const top=home.querySelector('.topbar');let at=top||hero;
  if(window.HOME_LOGO&&hero&&top){home.classList.add('hLogo');if(top.nextElementSibling!==hero)top.after(hero);at=hero;}
  if(lb){if(at&&at.nextElementSibling!==lb)at.after(lb);at=lb;}
  if(at&&at.nextElementSibling!==camp)at.after(camp);at=camp;
  if(mp){if(at.nextElementSibling!==mp)at.after(mp);at=mp;}
  if(at.nextElementSibling!==hc)at.after(hc);at=hc;
  if(at.nextElementSibling!==g)at.after(g);at=g;
  if(afk&&afk.parentElement!==g)g.prepend(afk);
  if(gd&&gd.parentElement!==g)g.appendChild(gd); // la gilda ora sta nella barra in basso: la card resta nascosta
  towerHangar();navGuild();
  if(mp)arenaCard(mp);hcRender();hcStart();
  // titoli brevi nei riquadri

}
// ---------------- Hangar dentro la schermata Navicella ----------------
function towerHangar(){const c=$('hgCard'),tw=$('sTower');if(!c||!tw)return;const top=tw.querySelector('.topbar');
  if(c.parentElement!==tw||c.previousElementSibling!==top){if(top)top.after(c);else tw.prepend(c);}c.classList.add('twHg');}
// ---------------- Gilda nella barra in basso ----------------
function navGuild(){document.querySelectorAll('.nav').forEach(n=>{if(n.querySelector('.navGd'))return;const pr=null;
  const b=document.createElement('button');b.className='b3 navGd';b.innerHTML='<span>🛡</span>Gilda';b.onclick=()=>{try{sfx('click');}catch(e){}try{openGuild();}catch(e){}};
  if(pr)n.insertBefore(b,pr);else n.appendChild(b);n.classList.add('nav6');});
  // Opzioni: tolte dalla barra, ora si aprono dal Profilo
  document.querySelectorAll('.nav').forEach(n=>{const o=[...n.children].find(b=>/sSet/.test(b.getAttribute('onclick')||''));if(o)o.remove();const pf=[...n.children].find(b=>/sProfile/.test(b.getAttribute('onclick')||''));if(pf)pf.remove();n.classList.remove('nav6');});
  profSet();}
function profSet(){const p=$('sProfile');if(!p)return;let e=$('pfTop');if(e){if(p.firstElementChild!==e)p.prepend(e);return;}const d=document.createElement('div');d.id='pfTop';d.className='pfTop';
  d.innerHTML='<span class="ru">🏅 Profilo</span><button class="b3 pfSet" onclick="go(\'sSet\')">⚙️ Opzioni</button>';p.prepend(d);}
(function(){try{const _pr=profRender;profRender=function(){const r=_pr.apply(this,arguments);try{profSet();}catch(e){}return r;};}catch(e){}})();
(function(){try{const _g=go;go=function(id){const r=_g.apply(this,arguments);try{if(id==='sProfile')profSet();if(id==='sSet'){document.querySelectorAll('#sSet .nav .b3').forEach(b=>b.classList.toggle('on',/sProfile/.test(b.getAttribute('onclick')||'')));}}catch(e){}return r;};}catch(e){}})();
(function(){const _rt=renderTower;renderTower=function(){const r=_rt.apply(this,arguments);try{towerHangar();hgHome();}catch(e){}return r;};})();
try{navGuild();}catch(e){}
// ---------------- Arena online: card in evidenza ----------------
function arenaCard(mp){const b=mp.querySelector('#mpBtn');if(!b)return;let c=0,lg=null;try{cupsInit();c=S.cups.pvp|0;lg=league(c);}catch(e){}
  const lgTxt=lg?`${lg.ic} ${lg.n} · 🏆 ${fmt(c)}`:'🏆 '+c;
  if(!b.querySelector('.arTx')){b.classList.add('arCard');
    b.innerHTML=`<span class="arEm"><i>⚔️</i></span><span class="arTx"><small class="arTag"><i></i>LIVE · PVP</small><b>ARENA ONLINE</b><span class="arSub">Sfida i Custodi di tutto il mondo</span><span class="arMeta"><span class="arLg" id="arLg"></span><span class="arOn" id="arOn"></span></span></span><span class="arGo">GIOCA<i>›</i></span>`;}
  const l=$('arLg');if(l&&l.textContent!==lgTxt){l.textContent=lgTxt;if(lg)l.style.setProperty('--lc',lg.c);}
  const o=$('arOn');if(o)o.innerHTML=HC.on!=null?`<i></i>${HC.on} online`:'<i></i>online';}
// ---------------- Chat globale in Home ----------------
const HC={on:null,iv:null,ok:true,t:0};
function hcRender(){const el=$('hcList');if(!el)return;const o=$('hcOn');if(o){const t=HC.on!=null?`<i></i>${HC.on} online`:'';if(o.innerHTML!==t)o.innerHTML=t;o.style.display=t?'':'none';}
  const bl=S.chBlock||[];const list=(CH.msgs||[]).filter(m=>!bl.includes(m.uid)).slice(-3);
  if(!list.length){el.innerHTML=`<div class="hcEmpty">${HC.ok?(HC.t?'Nessun messaggio: scrivi tu il primo! 👋':'🌐 Caricamento…'):'📡 Chat non raggiungibile ora'}</div>`;return;}
  const me=FB&&FB.uid;el.innerHTML=list.map(m=>{const d=new Date(m.t),hh=isNaN(d)?'':String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');
    return `<div class="hcMsg${m.uid===me?' me':''}"><span class="hcAv">${AVATARS[(m.av|0)%AVATARS.length]}</span><span class="hcTx"><b>${m.uid===me?'Tu':esc(m.n)}</b> ${esc(chClean(m.txt))}</span><small>${hh}</small></div>`;}).join('');}
function hcTick(force){if(curScreen!=='sHome'||document.hidden||R)return;const ov=$('ov');if(!force&&ov&&ov.style.display!=='none'&&ov.style.display!=='')return;
  chFetch().then(()=>{HC.ok=true;HC.t=Date.now();hcRender();}).catch(()=>{HC.ok=false;HC.t=Date.now();hcRender();});
  if(!HC.lt||Date.now()-HC.lt>55000){HC.lt=Date.now();lvOnline().then(l=>{HC.on=Math.max(1,(l||[]).length);hcRender();const mp=document.querySelector('.mpRow');if(mp)arenaCard(mp);}).catch(()=>{});}}
function hcStart(){if(HC.iv)return;HC.iv=setInterval(()=>hcTick(),20000);setTimeout(()=>hcTick(true),800);}
(function(){const _rh=renderHome;renderHome=function(){const r=_rh.apply(this,arguments);try{homeTidy();}catch(e){console.error(e);}return r;};
  // altri moduli ridisegnano singoli riquadri: un osservatore leggero riallinea l'ordine
  let busy=0;const ob=new MutationObserver(()=>{if(busy)return;busy=1;requestAnimationFrame(()=>{try{homeTidy();}catch(e){}busy=0;});});
  const hook=()=>{const c=$('campCard');if(c&&c.parentElement&&!c.parentElement._tidyOb){c.parentElement._tidyOb=1;ob.observe(c.parentElement,{childList:true});}};
  const _rh2=renderHome;renderHome=function(){const r=_rh2.apply(this,arguments);hook();return r;};})();
(function(){const s=document.createElement('style');s.id='v30home';s.textContent=`
.hTidy>.hSec{display:none!important}
.hTidy .homeHero{display:none!important}
.hTidy.hLogo .homeHero{display:flex!important;height:78px!important;margin:4px -10px 2px!important;padding:0!important;border-radius:0 0 18px 18px}
.hTidy.hLogo .homeHero .logo3{--fs:min(6.6vw,28px)!important}
.hTidy.hLogo .homeHero .logoWrap{transform:translateY(-6px)!important}
.hTidy.hLogo .homeHero .logoSub{transform:scale(.7);margin-top:-6px}
.hTidy .homeHero .logo3{--fs:min(7.4vw,32px)!important}
.hTidy .homeHero .logoWrap{transform:translateY(-11px)}
.hTidy .homeHero .logoSub{transform:scale(.78);margin-top:-4px}
.hTidy #campCard{margin-top:2px}
.hTidy #campCard .cpSteps{margin:8px 0 8px}
.hTidy #campCard .cpMis{padding:10px 14px}
.hTidy #campCard .cpPlay{min-height:0!important;display:flex!important;flex-direction:row!important;align-items:center!important;justify-content:center!important;gap:14px;padding:13px 16px!important}
.hTidy #campCard .cpPlay .mIc{font-size:26px!important;margin:0!important}
.hTidy #campCard .cpPlay .mTx{text-align:left;display:flex;flex-direction:column;align-items:flex-start;gap:3px}
/* --- Arena --- */
.hTidy .mpRow{margin:12px 0 0}
.hTidy #mpBtn.arCard{position:relative;overflow:hidden;display:grid!important;grid-template-columns:62px 1fr auto;align-items:center;gap:12px;min-height:0!important;padding:14px 14px!important;text-align:left;letter-spacing:0!important;
  background:radial-gradient(120% 140% at 0% 0%,rgba(255,255,255,.18),transparent 45%),radial-gradient(90% 120% at 100% 100%,rgba(255,190,60,.25),transparent 55%),linear-gradient(115deg,#4b14d8,#a11fd6 45%,#ff2d8a)!important;
  border:1px solid rgba(255,255,255,.28)!important;box-shadow:0 6px 0 #3a0750,0 0 26px rgba(255,45,154,.45)!important;border-radius:22px!important}
.hTidy #mpBtn.arCard::before{content:'';position:absolute;inset:0;background:repeating-linear-gradient(135deg,rgba(255,255,255,.05) 0 10px,transparent 10px 22px);pointer-events:none}
.hTidy #mpBtn.arCard::after{content:'';position:absolute;top:0;bottom:0;width:40%;left:-60%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.28),transparent);transform:skewX(-18deg);animation:arShine 3.8s ease-in-out infinite;pointer-events:none;will-change:transform}
@keyframes arShine{0%,55%{transform:translateX(0) skewX(-18deg)}100%{transform:translateX(480%) skewX(-18deg)}}
.arEm{position:relative;width:62px;height:62px;border-radius:50%;display:grid;place-items:center;background:radial-gradient(circle at 35% 30%,#fff3,#2a0640 70%);box-shadow:inset 0 0 0 2px rgba(255,255,255,.35),0 0 18px rgba(255,214,90,.55)}
.arEm::before{content:'';position:absolute;inset:-3px;border-radius:50%;background:conic-gradient(#ffd54a,#ff2d9a,#7a5cff,#45e9ff,#ffd54a);-webkit-mask:radial-gradient(circle,transparent 30px,#000 31px);mask:radial-gradient(circle,transparent 30px,#000 31px)}
@keyframes arSpin{to{transform:rotate(360deg)}}
.arEm i{font-style:normal;font-size:32px;filter:drop-shadow(0 2px 3px rgba(0,0,0,.5));animation:arPulse 1.8s ease-in-out infinite}
@keyframes arPulse{50%{transform:scale(1.1) rotate(-6deg)}}
.arTx{position:relative;display:flex;flex-direction:column;gap:2px;min-width:0}
.arTag{display:flex;align-items:center;gap:5px;font:800 9.5px system-ui,sans-serif;letter-spacing:1.5px;color:#ffe2f3}
.arTag i,.arOn i,.hcOn i{width:7px;height:7px;border-radius:50%;background:#4dff8a;box-shadow:0 0 8px #4dff8a;display:inline-block;animation:arBlink 1.4s infinite}
@keyframes arBlink{50%{opacity:.35}}
.arTx b{font:20px 'Russo One',sans-serif;letter-spacing:1px;color:#fff;text-shadow:0 2px 0 rgba(0,0,0,.35),0 0 14px rgba(255,255,255,.35);line-height:1.05}
.arSub{font:600 11.5px system-ui,sans-serif;color:#ffe0f4;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.arMeta{display:flex;gap:5px;margin-top:4px;flex-wrap:nowrap;overflow:hidden}
.arLg,.arOn{white-space:nowrap;flex:none;display:inline-flex;align-items:center;gap:4px;font:700 10px system-ui,sans-serif;color:#fff;background:rgba(0,0,0,.28);border:1px solid rgba(255,255,255,.18);border-radius:999px;padding:3px 7px}
.arLg{color:var(--lc,#fff)}
.arGo{position:relative;-webkit-text-stroke:0!important;text-shadow:none!important;letter-spacing:.5px;display:flex;align-items:center;gap:2px;font:14px 'Russo One',sans-serif;color:#3a1600;background:linear-gradient(180deg,#ffe27a,#ffad1f);border-radius:14px;padding:10px 10px 10px 12px;box-shadow:0 3px 0 #a35a00,0 0 14px rgba(255,200,60,.5)}
.arGo i{font-style:normal;font-size:18px;line-height:1}
/* --- Chat --- */
.hChat{margin:12px 0 0;padding:12px 12px 10px;border-radius:20px;cursor:pointer;background:linear-gradient(160deg,rgba(18,40,90,.8),rgba(30,14,70,.85));border:1px solid rgba(95,241,255,.25);box-shadow:0 4px 0 rgba(0,0,0,.35)}
.hcHd{display:flex;align-items:center;gap:8px;margin-bottom:8px}
.hcIc{width:30px;height:30px;border-radius:10px;display:grid;place-items:center;font-size:16px;background:radial-gradient(circle at 35% 30%,#9ffcff,#2a8bff 60%,#122060);box-shadow:0 0 12px rgba(95,241,255,.4)}
.hcHd b{font:15px 'Russo One',sans-serif;color:#fff;letter-spacing:.5px}
.hcOn{display:inline-flex;align-items:center;gap:6px;font:800 11.5px system-ui,sans-serif;color:#9dffc0;margin-left:4px;background:rgba(77,255,138,.12);border:1px solid rgba(77,255,138,.35);border-radius:999px;padding:3px 9px}
.hcOn i{width:8px!important;height:8px!important}
.hcGo{margin-left:auto;font-size:22px;opacity:.6;color:#fff}
.hcList{display:flex;flex-direction:column;gap:5px;min-height:62px}
.hcMsg{display:flex;align-items:center;gap:8px;background:rgba(0,0,0,.25);border-radius:12px;padding:5px 8px}
.hcMsg.me{background:rgba(95,241,255,.12)}
.hcAv{font-size:16px;width:22px;text-align:center}
.hcTx{flex:1;min-width:0;font:13px system-ui,sans-serif;color:#e8e4ff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.hcTx b{color:#7fe7ff;font-weight:800}
.hcMsg small{font:600 10px system-ui,sans-serif;color:#8f87bb}
.hcEmpty{font:13px system-ui,sans-serif;color:#a9a2d6;text-align:center;padding:18px 0}
.hcIn{display:flex;align-items:center;justify-content:space-between;margin-top:8px;background:rgba(0,0,0,.35);border:1px solid rgba(255,255,255,.12);border-radius:12px;padding:8px 10px;font:13px system-ui,sans-serif;color:#8f87bb}
.hcIn i{font-style:normal;color:#ff6fb0;font-size:15px}
#hTiles{margin:12px 0 0}
#hTiles #guildCard{display:none!important}
.twHg{width:100%;margin:0 0 10px!important}
.pfTop{display:flex;align-items:center;justify-content:space-between;margin:2px 0 10px}
.pfTop .ru{font-size:22px}
.pfSet{padding:8px 14px!important;font-size:13px!important;border-radius:14px!important;background:linear-gradient(180deg,rgba(60,52,130,.95),rgba(30,24,70,.95))!important;border:1px solid #ffffff22!important}
/* --- Classifica compatta in cima --- */
.hTidy #dlbCard{margin:6px 0 10px!important;padding:10px 12px!important;zoom:.8}
.hTidy #dlbCard .dlbHead{margin-bottom:6px!important}
.hTidy #dlbCard .dlbTro{font-size:22px!important}
.hTidy #dlbCard .dlbTitle b{font-size:14px!important}
.hTidy #dlbCard .dlbTitle small{font-size:10.5px!important}
.hTidy #dlbCard .dlbTabs{margin-bottom:6px}
.hTidy #dlbCard .dlbTabs button{padding:4px!important}
.hTidy #dlbCard .dlbPod{padding-top:16px!important;gap:6px!important}
.hTidy #dlbCard .dlbPA{width:34px!important;height:34px!important;font-size:15px!important;border-width:2px!important}
.hTidy #dlbCard .dlbP.p0 .dlbPA{width:42px!important;height:42px!important;font-size:18px!important}
.hTidy #dlbCard .dlbPN{font-size:11.5px!important}
.hTidy #dlbCard .dlbPB{height:40px!important;flex-direction:row!important;justify-content:center!important;align-items:center!important;gap:4px!important;padding-top:0!important}
.hTidy #dlbCard .dlbP.p0 .dlbPB{height:50px!important}
.hTidy #dlbCard .dlbP.p2 .dlbPB{height:34px!important}
.hTidy #dlbCard .dlbPB span{font-size:13px!important}
.hTidy #dlbCard .dlbCrown{font-size:16px!important}
.hTidy #dlbCard .dlbFoot{margin-top:6px}
.hTidy #dlbCard .dlbStat{padding:3px 4px!important}
.hTidy #dlbCard .dlbEmpty{padding:10px 0!important}
`;document.head.appendChild(s);})();

// ---------------- Diagnostica temporanea: mostra gli errori a schermo ----------------
(function(){let n=0;const show=m=>{try{if(n++>3)return;let d=document.getElementById('errBox');if(!d){d=document.createElement('div');d.id='errBox';d.style.cssText='position:fixed;left:8px;right:8px;top:8px;z-index:99999;background:#3a0010;color:#ffd0d8;border:1px solid #ff4d6d;border-radius:10px;padding:8px 10px;font:11px monospace;white-space:pre-wrap;max-height:40vh;overflow:auto';d.onclick=()=>d.remove();document.body.appendChild(d);}
  d.textContent+=(d.textContent?'\n':'')+'⚠ '+String(m).slice(0,240);}catch(e){}};
  window.addEventListener('error',e=>show((e.message||'errore')+' @'+(e.lineno||'')+':'+(e.colno||'')));
  window.addEventListener('unhandledrejection',e=>{const r=e.reason;const m=r&&(r.message||String(r))||'';if(/fetch|network|Failed|appcheck|aborted|Load failed/i.test(m))return;show('promise: '+m);});})();
// il logo della Home è nascosto: niente disegno a vuoto ogni fotogramma
(function(){try{const _ss=spaceScene;spaceScene=function(cv,t,mode){if(mode==='home'&&cv&&cv.offsetParent===null)return;return _ss.apply(this,arguments);};}catch(e){}})();
// ======================= v3.1 · ICONE SU MISURA =======================
// Ogni icona disegna davvero quello che fa: un proiettile al plasma per il danno, una raffica di colpi per la cadenza,
// un radar per la gittata, una bolla d'energia per il deflettore... La stessa grafica viene usata nell'albero delle
// Evoluzioni, nei potenziamenti in partita, nell'Hangar e nei moduli della Navicella.
// Sistema di coordinate: centro (0,0), l'icona sta dentro ±14.
const IO='stroke="#0a0620" stroke-width="1.3" stroke-linejoin="round" stroke-linecap="round"';
const ICO_DEFS=
 '<linearGradient id="iqc" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e6ffff"/><stop offset=".45" stop-color="#5ff1ff"/><stop offset="1" stop-color="#1667c9"/></linearGradient>'+
 '<linearGradient id="iqp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0ff"/><stop offset=".5" stop-color="#ff6fd8"/><stop offset="1" stop-color="#8a1aa8"/></linearGradient>'+
 '<linearGradient id="iqv" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#efe6ff"/><stop offset=".5" stop-color="#a98bff"/><stop offset="1" stop-color="#4a2aa8"/></linearGradient>'+
 '<linearGradient id="iqg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff8c8"/><stop offset=".5" stop-color="#ffd54a"/><stop offset="1" stop-color="#c47a00"/></linearGradient>'+
 '<linearGradient id="iqo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0c0"/><stop offset=".45" stop-color="#ff9a2a"/><stop offset="1" stop-color="#d0300a"/></linearGradient>'+
 '<linearGradient id="iqr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd0d8"/><stop offset=".5" stop-color="#ff4d6d"/><stop offset="1" stop-color="#9a0a2a"/></linearGradient>'+
 '<linearGradient id="iqe" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e8ffe0"/><stop offset=".5" stop-color="#6aff8a"/><stop offset="1" stop-color="#11904a"/></linearGradient>'+
 '<linearGradient id="iqm" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".45" stop-color="#b8c8dc"/><stop offset="1" stop-color="#4a5a78"/></linearGradient>'+
 '<linearGradient id="iqd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a5f78"/><stop offset="1" stop-color="#1a1d2c"/></linearGradient>'+
 '<linearGradient id="iqb" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5ff1ff" stop-opacity="0"/><stop offset=".3" stop-color="#5ff1ff"/><stop offset="1" stop-color="#ffffff"/></linearGradient>'+
 '<linearGradient id="iqf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".35" stop-color="#ffe066"/><stop offset="1" stop-color="#ff3d1a" stop-opacity="0"/></linearGradient>'+
 '<radialGradient id="iqh" cx="50%" cy="50%"><stop offset="0" stop-color="#000"/><stop offset=".5" stop-color="#2a0650"/><stop offset="1" stop-color="#c07bff"/></radialGradient>'+
 '<radialGradient id="iqs" cx="50%" cy="50%"><stop offset="0" stop-color="#5ff1ff" stop-opacity=".05"/><stop offset=".75" stop-color="#5ff1ff" stop-opacity=".35"/><stop offset="1" stop-color="#e6ffff" stop-opacity=".9"/></radialGradient>'+
 '<radialGradient id="iqw" cx="50%" cy="50%"><stop offset="0" stop-color="#ffffff"/><stop offset=".4" stop-color="#bff6ff"/><stop offset="1" stop-color="#5ff1ff" stop-opacity="0"/></radialGradient>';
const HL=(x,y,rx,ry)=>`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#fff" opacity=".55"/>`;
const ICO={
 // ---------- nucleo e attacco ----------
 core:`<circle r="13" fill="url(#iqw)" opacity=".6"/><ellipse rx="13" ry="4.5" fill="none" stroke="#5ff1ff" stroke-width="1.4" transform="rotate(-25)" opacity=".9"/><path d="M0-10L8 0 0 10-8 0z" fill="url(#iqc)" ${IO}/><path d="M0-10L8 0H-8z" fill="#fff" opacity=".35"/><circle r="2.6" fill="#fff"/>`,
 dmg:`<path d="M-11 11L2-2" stroke="url(#iqf)" stroke-width="7" stroke-linecap="round" opacity=".9" transform="rotate(180 -4.5 4.5)"/><path d="M-12 12L-1 1" stroke="#ff9a2a" stroke-width="3" stroke-linecap="round" opacity=".55"/><ellipse cx="4" cy="-4" rx="9" ry="5.5" transform="rotate(-45 4 -4)" fill="url(#iqc)" ${IO}/><ellipse cx="5.5" cy="-5.5" rx="4" ry="2.2" transform="rotate(-45 5.5 -5.5)" fill="#fff"/>`,
 aspd:[-7,0,7].map((y,i)=>`<path d="M${-13+i*2} ${y}h7" stroke="#5ff1ff" stroke-width="1.6" stroke-linecap="round" opacity=".7"/><path d="M${-4+i*2} ${y-3}h7a3 3 0 0 1 0 6h-7z" fill="url(#iqg)" ${IO}/>`).join(''),
 crit:`<circle r="10.5" fill="none" stroke="url(#iqm)" stroke-width="2.6"/><circle r="10.5" fill="none" stroke="#0a0620" stroke-width=".8" opacity=".6"/><path d="M0-14v6M0 8v6M-14 0h6M8 0h6" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/><circle r="4" fill="url(#iqr)" ${IO}/><path d="M7-12l1.5 3.5L12-7l-3.5 1.5L7-2 5.5-5.5 2-7l3.5-1.5z" fill="#ffd54a" ${IO} stroke-width=".8"/>`,
 multi:`<path d="M-2 12l-9-18M0 12V-8M2 12l9-18" stroke="#5ff1ff" stroke-width="1.6" opacity=".6"/>${[[-10,-8,-27],[0,-10,0],[10,-8,27]].map(([x,y,a])=>`<g transform="translate(${x} ${y}) rotate(${a})"><path d="M-2.6 4V-1a2.6 3.6 0 0 1 5.2 0V4z" fill="url(#iqg)" ${IO}/></g>`).join('')}<rect x="-6" y="7" width="12" height="6" rx="2" fill="url(#iqd)" ${IO}/>`,
 pierce:`<rect x="-4" y="-11" width="3.5" height="22" rx="1" fill="url(#iqm)" ${IO}/><rect x="4" y="-11" width="3.5" height="22" rx="1" fill="url(#iqm)" ${IO}/><path d="M-14 0h22" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/><path d="M8-5l7 5-7 5z" fill="url(#iqc)" ${IO}/><path d="M-14-3l3 3-3 3" fill="none" stroke="#5ff1ff" stroke-width="1.6"/>`,
 missile:`<path d="M-12 12l5-5" stroke="url(#iqf)" stroke-width="6" stroke-linecap="round" transform="rotate(180 -9.5 9.5)"/><g transform="rotate(45)"><path d="M0-14c4 3 4 8 4 12v8h-8v-8c0-4 0-9 4-12z" fill="url(#iqm)" ${IO}/><path d="M0-14c2.5 2 3.4 4 3.8 6h-7.6c.4-2 1.3-4 3.8-6z" fill="url(#iqr)" ${IO} stroke-width=".9"/><path d="M-4 3l-4 5h4zM4 3l4 5h-4z" fill="url(#iqr)" ${IO}/><circle cy="-1" r="1.6" fill="#5ff1ff"/></g>`,
 laser:`<rect x="-14" y="-6" width="8" height="12" rx="2.5" fill="url(#iqd)" ${IO}/><circle cx="-6" r="3" fill="url(#iqc)" ${IO}/><path d="M-5 0h19" stroke="#5ff1ff" stroke-width="7" stroke-linecap="round" opacity=".35"/><path d="M-5 0h19" stroke="url(#iqb)" stroke-width="3.6" stroke-linecap="round"/><path d="M-5 0h19" stroke="#fff" stroke-width="1.2"/><circle cx="12" r="3" fill="#fff" opacity=".9"/>`,
 execute:`<path d="M-8-1a8 8 0 1 1 16 0v4l-3 2v3H-5v-3l-3-2z" fill="url(#iqm)" ${IO}/><circle cx="-3.2" cy="-1" r="2.4" fill="#2a0650"/><circle cx="3.2" cy="-1" r="2.4" fill="#2a0650"/><path d="M-1 4h2" stroke="#2a0650" stroke-width="1.4"/>${[[9,6,1.6],[11.5,1,1.2],[12,9,1],[9.5,-5,1.1]].map(([x,y,r])=>`<rect x="${x}" y="${y}" width="${r*2}" height="${r*2}" fill="#c07bff" transform="rotate(30 ${x} ${y})"/>`).join('')}`,
 // ---------- difesa ----------
 hp:`<path d="M0-13l11 4v6c0 8-5 13-11 16-6-3-11-8-11-16v-6z" fill="url(#iqm)" ${IO}/><path d="M0 9c-5-3.6-7.5-6.3-7.5-9.4a3.8 3.8 0 0 1 7.5-1.2 3.8 3.8 0 0 1 7.5 1.2C7.5 2.7 5 5.4 0 9z" fill="url(#iqr)" ${IO} stroke-width="1"/>${HL(-2.6,-1.6,1.6,1)}`,
 range:`<circle r="13" fill="#0c2a3a" stroke="#5ff1ff" stroke-width="1.2" opacity=".9"/><circle r="8.5" fill="none" stroke="#5ff1ff" stroke-width=".8" opacity=".6"/><circle r="4" fill="none" stroke="#5ff1ff" stroke-width=".8" opacity=".6"/><path d="M0 0L0-13A13 13 0 0 1 11.3-6.5z" fill="#5ff1ff" opacity=".45"/><path d="M0 0L11.3-6.5" stroke="#e6ffff" stroke-width="1.6"/><circle cx="6" cy="-8" r="1.8" fill="#ff4d6d"/><circle cx="-7" cy="5" r="1.4" fill="#ff4d6d" opacity=".7"/>`,
 regen:`<path d="M-3.5-11h7v7.5h7.5v7h-7.5v7.5h-7v-7.5H-11v-7h7.5z" fill="url(#iqe)" ${IO}/>${HL(-1.5,-8,1.6,1)}${[[-10,-10],[11,-9],[10,10],[-11,9]].map(([x,y])=>`<g transform="translate(${x} ${y})"><circle r="2.4" fill="url(#iqm)" ${IO} stroke-width=".8"/><circle r=".9" fill="#5ff1ff"/></g>`).join('')}`,
 armor:`<path d="M-11-9h22v8c0 7-5 12-11 14-6-2-11-7-11-14z" fill="url(#iqm)" ${IO}/><path d="M0-9v22M-11-1h22" stroke="#4a5a78" stroke-width="1.2"/>${[[-7,-5],[7,-5],[-6,4],[6,4]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="1.3" fill="#fff" stroke="#4a5a78" stroke-width=".6"/>`).join('')}${HL(-5,-7,3.5,1.2)}`,
 shield:`<circle r="13" fill="url(#iqs)"/><circle r="13" fill="none" stroke="#e6ffff" stroke-width="1.4"/><path d="M-6-4l3-5h6l3 5-3 5h-6zM-12 1l3-5M12 1l-3-5M-3 9l3 4 3-4" fill="none" stroke="#bff6ff" stroke-width=".9" opacity=".8"/><path d="M-3 6l-2-5 3-4 2 1 3-2-1 6z" fill="url(#iqd)" ${IO} stroke-width=".9" transform="translate(0 2) scale(.9)"/>${HL(-5,-8,4,1.6)}`,
 thorns:`${[0,45,90,135,180,225,270,315].map(a=>`<path d="M-2.5-7L0-14 2.5-7z" fill="url(#iqm)" ${IO} stroke-width=".9" transform="rotate(${a})"/>`).join('')}<circle r="7.5" fill="url(#iqd)" ${IO}/><path d="M1-5l-4 5h3l-2 5 5-6H0z" fill="url(#iqg)" stroke="#0a0620" stroke-width=".7"/>`,
 pulse:`<circle r="13" fill="none" stroke="#5ff1ff" stroke-width="1.2" opacity=".4"/><circle r="9.5" fill="none" stroke="#5ff1ff" stroke-width="1.8" opacity=".7"/><circle r="6" fill="none" stroke="#bff6ff" stroke-width="2.2"/><circle r="3" fill="url(#iqc)" ${IO}/>${[30,150,270].map(a=>`<path d="M0-13l1.5 3h-3z" fill="#ffd54a" transform="rotate(${a})"/>`).join('')}`,
 revive:`<path d="M0 13c-4-2-6-6-5-10 1 2 2 3 3 3-2-5 0-10 4-13-1 4 1 6 3 8 1-2 1-3 0-5 4 3 5 8 3 12-1 3-4 5-8 5z" fill="url(#iqo)" ${IO}/><path d="M0 11c-2-1-3-3-2-6 1 1 2 2 3 2 0-2 1-4 2-5 1 3 2 5 1 7-.5 1.5-2 2-4 2z" fill="#fff3b0"/><path d="M-13-2c4-1 7 1 8 4M13-2c-4-1-7 1-8 4" fill="none" stroke="#ff9a2a" stroke-width="2.2" stroke-linecap="round"/>`,
 // ---------- economia ----------
 coins:[[ -4,6],[ -4,2],[ -4,-2],[5,7],[5,3]].map(([x,y])=>`<ellipse cx="${x}" cy="${y}" rx="7" ry="2.8" fill="url(#iqg)" ${IO} stroke-width="1"/>`).join('')+`<ellipse cx="-4" cy="-2" rx="7" ry="2.8" fill="#fff3b0" ${IO} stroke-width="1"/><text x="-4" y="0" font-size="5" text-anchor="middle" fill="#a86200" font-weight="900">¤</text><ellipse cx="5" cy="3" rx="7" ry="2.8" fill="#fff3b0" ${IO} stroke-width="1"/>`,
 frag:`<path d="M-2-12l6 7-4 15-6-13z" fill="url(#iqc)" ${IO}/><path d="M-2-12l6 7-4 1-4-2z" fill="#fff" opacity=".5"/><path d="M6-4l6 5-3 9-5-5z" fill="url(#iqv)" ${IO}/><path d="M-9-2l4 1-1 9-5-4z" fill="url(#iqp)" ${IO}/>`,
 interest:`<circle cx="-3" cy="2" r="9" fill="url(#iqg)" ${IO}/><circle cx="-3" cy="2" r="6" fill="none" stroke="#a86200" stroke-width="1"/><text x="-3" y="5.5" font-size="9" text-anchor="middle" fill="#a86200" font-weight="900">%</text><path d="M5 2l7-8" stroke="#6aff8a" stroke-width="2.6" stroke-linecap="round"/><path d="M7-8h6v6z" fill="#6aff8a" ${IO} stroke-width=".8"/>`,
 startC:`<path d="M-4-10h8l-2 3c6 2 9 7 9 12 0 5-4 8-11 8S-11 10-11 5c0-5 3-10 9-12z" fill="url(#iqo)" ${IO}/><path d="M-5-7h10" stroke="#7a3a00" stroke-width="1.6"/><circle cy="4" r="4.5" fill="url(#iqg)" ${IO} stroke-width=".9"/><text y="6.3" font-size="6" text-anchor="middle" fill="#a86200" font-weight="900">¤</text>`,
 skip:`${[-9,-4,1].map((y,i)=>`<path d="M-14 ${y+i*4}h${8+i*3}" stroke="#bff6ff" stroke-width="1" opacity=".6"/>`).join('')}<path d="M-6-9l8 9-8 9" fill="none" stroke="url(#iqv)" stroke-width="4" stroke-linecap="round"/><path d="M2-9l8 9-8 9" fill="none" stroke="url(#iqc)" stroke-width="4" stroke-linecap="round"/><circle cx="12" cy="-10" r="1.2" fill="#fff"/><circle cx="-11" cy="10" r="1" fill="#fff"/>`,
 sector2:`<ellipse rx="14" ry="5" fill="url(#iqo)" opacity=".85" transform="rotate(-12)"/><ellipse rx="14" ry="5" fill="none" stroke="#fff0c0" stroke-width=".8" transform="rotate(-12)"/><path d="M-14 1a14 4 -12 0 0 28-6" fill="none" stroke="#3a1206" stroke-width="2" opacity=".7"/><ellipse rx="5.5" ry="4" fill="#fff3b0" transform="rotate(-12)"/><circle cx="-9" cy="-8" r=".9" fill="#fff"/><circle cx="10" cy="8" r=".8" fill="#fff"/>`,
 sector3:`<circle r="13" fill="url(#iqh)"/><path d="M0 0c4-1 6 3 4 6-3 4-10 3-12-2-3-6 2-13 9-13 8 0 13 7 11 14" fill="none" stroke="#e6c8ff" stroke-width="1.8" stroke-linecap="round"/><path d="M0 0c-4 1-6-3-4-6" fill="none" stroke="#ff7be5" stroke-width="1.8" stroke-linecap="round"/><circle r="2" fill="#fff"/>`,
 lab:`<path d="M-4-12h8M-3-12v8l-8 13c-1 2 0 4 2 4h18c2 0 3-2 2-4L3-4v-8" fill="url(#iqm)" ${IO} opacity=".95"/><path d="M-7 3h14l3.5 5.5c.7 1.3 0 2.5-1.5 2.5h-18c-1.5 0-2.2-1.2-1.5-2.5z" fill="url(#iqe)"/><circle cx="-2" cy="6" r="1.5" fill="#fff" opacity=".8"/><circle cx="3" cy="8" r="1" fill="#fff" opacity=".8"/><circle cx="1" cy="-1" r="1.3" fill="#6aff8a"/>`,
 drones:`${[[-8,-8],[8,-8],[-8,8],[8,8]].map(([x,y])=>`<line x1="0" y1="0" x2="${x}" y2="${y}" stroke="#4a5a78" stroke-width="2.4"/><ellipse cx="${x}" cy="${y}" rx="5" ry="1.6" fill="#bff6ff" opacity=".8"/><circle cx="${x}" cy="${y}" r="1.4" fill="#0a0620"/>`).join('')}<rect x="-5" y="-4" width="10" height="8" rx="3" fill="url(#iqm)" ${IO}/><circle r="2" fill="#ff4d6d"/>`,
 frost:`${[0,60,120].map(a=>`<g transform="rotate(${a})"><path d="M0-13v26" stroke="url(#iqc)" stroke-width="2.6" stroke-linecap="round"/><path d="M-3-10l3 3 3-3M-3 10l3-3 3 3" fill="none" stroke="#e6ffff" stroke-width="1.6" stroke-linecap="round"/></g>`).join('')}<circle r="2.6" fill="#fff"/>`,
 chain:`<circle cx="-10" cy="7" r="3" fill="url(#iqv)" ${IO}/><circle cx="0" cy="-8" r="3" fill="url(#iqv)" ${IO}/><circle cx="10" cy="6" r="3" fill="url(#iqv)" ${IO}/><path d="M-8 5l3-5-2 0 3-5M2-6l3 5-2 0 3 5" fill="none" stroke="#fff6a0" stroke-width="2" stroke-linejoin="round"/><path d="M-8 5l3-5-2 0 3-5M2-6l3 5-2 0 3 5" fill="none" stroke="#ffb020" stroke-width="3.5" opacity=".35"/>`,
 mines:`${[0,45,90,135,180,225,270,315].map(a=>`<path d="M0-8v-5" stroke="url(#iqm)" stroke-width="2.6" stroke-linecap="round" transform="rotate(${a})"/><circle cy="-13" r="1.3" fill="#ff4d6d" transform="rotate(${a})"/>`).join('')}<circle r="8" fill="url(#iqd)" ${IO}/><circle r="3" fill="#ff4d6d"/><circle r="5.5" fill="none" stroke="#ff4d6d" stroke-width=".8" opacity=".7"/>${HL(-3,-4,2.4,1.2)}`,
 over:`<rect x="-11" y="-6" width="20" height="12" rx="2.5" fill="url(#iqd)" ${IO}/><rect x="9" y="-3" width="3" height="6" rx="1" fill="url(#iqm)" ${IO} stroke-width=".8"/><rect x="-9" y="-4" width="16" height="8" rx="1.4" fill="url(#iqg)"/><path d="M1-12l-6 11h5l-3 11 9-13H1z" fill="#fff6a0" ${IO}/>`,
 auto:`<rect x="-10" y="-8" width="20" height="16" rx="5" fill="url(#iqm)" ${IO}/><path d="M0-8v-4" stroke="#4a5a78" stroke-width="1.6"/><circle cy="-13" r="1.8" fill="#ff4d6d"/><rect x="-7.5" y="-4.5" width="15" height="7" rx="3" fill="#0a1830"/><circle cx="-3.5" cy="-1" r="1.8" fill="#5ff1ff"/><circle cx="3.5" cy="-1" r="1.8" fill="#5ff1ff"/><path d="M-4 5h8" stroke="#4a5a78" stroke-width="1.4"/><path d="M-12-2v4M12-2v4" stroke="#5ff1ff" stroke-width="2" stroke-linecap="round"/>`,
 singular:`<ellipse rx="14" ry="4.5" fill="none" stroke="url(#iqo)" stroke-width="3" transform="rotate(-18)"/><circle r="7.5" fill="#000" stroke="#c07bff" stroke-width="1.4"/><path d="M-14 2.5a14 4.5 -18 0 0 28-7" fill="none" stroke="#fff3b0" stroke-width="1.6" transform="rotate(-18)" opacity=".9"/><circle r="9.5" fill="none" stroke="#c07bff" stroke-width=".7" opacity=".5"/>`,
 thrusters:`<path d="M-7-12h14l3 10H-10z" fill="url(#iqm)" ${IO}/><path d="M-5-12v10M5-12v10" stroke="#4a5a78" stroke-width="1"/><path d="M-9-2c0 7 4 13 9 15 5-2 9-8 9-15z" fill="url(#iqf)"/><path d="M-5-2c0 5 2 9 5 10 3-1 5-5 5-10z" fill="#fff" opacity=".85"/>`,
 deflect:`<path d="M-2-12l9 3v6c0 7-4 11-9 14z" fill="url(#iqc)" ${IO}/><path d="M-2-12l9 3v6c0 1-1 2-1 3l-8-2z" fill="#fff" opacity=".35"/><path d="M-14 6L-5 0" stroke="#ff4d6d" stroke-width="2.2" stroke-linecap="round"/><path d="M-5 0l-8-7" stroke="#ffd54a" stroke-width="2.2" stroke-linecap="round" stroke-dasharray="2.5 2"/><path d="M-13-7l.5 4.5-4-1.5z" fill="#ffd54a"/>`,
 // ---------- scorta ----------
 barracks:`<path d="M-13 12V-2a13 11 0 0 1 26 0v14z" fill="url(#iqd)" ${IO}/><path d="M-9 12V0a9 7 0 0 1 18 0v12z" fill="#0a1830"/><path d="M-9 4h18M-9 8h18" stroke="#5ff1ff" stroke-width=".7" opacity=".5"/><path d="M0-4l6 7H-6z" fill="url(#iqc)" ${IO} stroke-width="1"/><circle cy="1.5" r="1.4" fill="#fff"/>`,
 troopDmg:`<circle r="12.5" fill="none" stroke="#5ff1ff" stroke-width="1" stroke-dasharray="3 2" opacity=".8"/><circle r="8" fill="none" stroke="#5ff1ff" stroke-width="1.4" opacity=".8"/><path d="M0-14v5M0 9v5M-14 0h5M9 0h5" stroke="#bff6ff" stroke-width="1.6"/><path d="M0-6l5 9-5-2-5 2z" fill="url(#iqo)" ${IO}/>`,
 artillery:`<path d="M6-13l-4 4" stroke="#ff9a2a" stroke-width="1.6" stroke-dasharray="2 2"/><g transform="rotate(25)"><ellipse cy="1" rx="6.5" ry="9" fill="url(#iqd)" ${IO}/><path d="M-4-7l-3-5h14l-3 5" fill="url(#iqm)" ${IO} stroke-width="1"/><path d="M-6 1h12" stroke="#ffd54a" stroke-width="1.6"/></g><path d="M-12 12c3-3 8-3 11 0" fill="none" stroke="#ff9a2a" stroke-width="2" stroke-linecap="round" opacity=".8"/>`,
 troopCap:[[0,-7],[-8,5],[8,5]].map(([x,y])=>`<path d="M${x} ${y-5}l5.5 9-5.5-2-5.5 2z" fill="url(#iqc)" ${IO}/>`).join('')+`<path d="M-13 12h26" stroke="#5ff1ff" stroke-width="1" opacity=".5"/>`,
 snipers:`<rect x="-13" y="-3.5" width="20" height="7" rx="3.5" fill="url(#iqd)" ${IO}/><circle cx="7" r="6" fill="url(#iqm)" ${IO}/><circle cx="7" r="3.8" fill="#0a1830"/><path d="M7-3v6M4 0h6" stroke="#ff4d6d" stroke-width="1"/><circle cx="5.8" cy="-1.2" r="1" fill="#fff" opacity=".8"/>`,
 warlord:`<path d="M0-12l3.4 7 7.6 1.1-5.5 5.4 1.3 7.6L0 5.5l-6.8 3.6 1.3-7.6L-11-3.9l7.6-1.1z" fill="url(#iqg)" ${IO}/><path d="M-12 6c2 4 6 7 10 7M12 6c-2 4-6 7-10 7" fill="none" stroke="#6aff8a" stroke-width="2" stroke-linecap="round"/>${HL(-2,-5,2.2,1.2)}`,
 // ---------- truppe (negozio in partita) ----------
 tSoldier:`<path d="M0-13l3 7 9 6v3l-9-2-1 6 4 3v2l-6-1-6 1v-2l4-3-1-6-9 2v-3l9-6z" fill="url(#iqc)" ${IO}/><path d="M0-9l1.5 4h-3z" fill="#0a1830"/>`,
 tGunner:`<rect x="-5" y="-13" width="3" height="12" rx="1" fill="url(#iqm)" ${IO} stroke-width="1"/><rect x="2" y="-13" width="3" height="12" rx="1" fill="url(#iqm)" ${IO} stroke-width="1"/><path d="M-10 12V4a10 9 0 0 1 20 0v8z" fill="url(#iqd)" ${IO}/><circle cy="3" r="4.5" fill="url(#iqo)" ${IO} stroke-width="1"/><path d="M-4-14h1M3-14h1" stroke="#ffd54a" stroke-width="2" stroke-linecap="round"/>`,
 tArty:`<path d="M-13-4l13-6 13 6-13 4z" fill="url(#iqm)" ${IO}/><path d="M-3-2h6l-1 4h-4z" fill="url(#iqd)"/><ellipse cy="8" rx="3.5" ry="5" fill="url(#iqd)" ${IO}/><path d="M-1.5 3h3" stroke="#ffd54a" stroke-width="1.4"/><path d="M-6 12l-2 2M6 12l2 2" stroke="#ff9a2a" stroke-width="1.4" stroke-linecap="round"/>`,
 tSniper:`<path d="M0-14v24" stroke="url(#iqm)" stroke-width="2.6" stroke-linecap="round"/><path d="M0 0l9 7v3l-9-3-9 3v-3z" fill="url(#iqv)" ${IO}/><circle cy="-3" r="3" fill="#0a1830" stroke="#5ff1ff" stroke-width="1"/><path d="M-2.5 13h5" stroke="#5ff1ff" stroke-width="1.6" stroke-linecap="round"/>`,
 tCollector:`<path d="M-9-11v9a9 9 0 0 0 18 0v-9h-5v9a4 4 0 0 1-8 0v-9z" fill="url(#iqr)" ${IO}/><rect x="-9" y="-11" width="5" height="4" fill="url(#iqm)" ${IO} stroke-width="1"/><rect x="4" y="-11" width="5" height="4" fill="url(#iqm)" ${IO} stroke-width="1"/><ellipse cx="0" cy="11.5" rx="4" ry="1.8" fill="url(#iqg)" ${IO} stroke-width=".9"/><path d="M-6 9l2-2M6 9l-2-2" stroke="#ffd54a" stroke-width="1.2"/>`,
 // ---------- moduli della navicella ----------
 antenna:`<path d="M-11-4a11 11 0 0 0 15 15z" fill="url(#iqm)" ${IO}/><path d="M-3 3l7-7" stroke="#4a5a78" stroke-width="1.6"/><circle cx="5" cy="-5" r="2" fill="#ff4d6d" ${IO} stroke-width=".8"/><path d="M8-9a5 5 0 0 1 2 6M10-12a9 9 0 0 1 3 10" fill="none" stroke="#5ff1ff" stroke-width="1.6" stroke-linecap="round"/><path d="M-2 11l-4 3h8z" fill="url(#iqd)" ${IO} stroke-width="1"/>`,
 tesla:`<rect x="-4" y="-2" width="8" height="15" rx="2" fill="url(#iqd)" ${IO}/>${[1,5,9].map(y=>`<path d="M-5 ${y}h10" stroke="#ff9a2a" stroke-width="1.6"/>`).join('')}<circle cy="-6" r="5" fill="url(#iqm)" ${IO}/><path d="M-5-7l-6-3-1 4-2-2M5-7l6-3 1 4 2-2" fill="none" stroke="#bff6ff" stroke-width="1.6" stroke-linejoin="round"/>`,
 gravity:`<circle r="8" fill="url(#iqv)" ${IO}/><ellipse rx="13.5" ry="4" fill="none" stroke="#ffd54a" stroke-width="1.8" transform="rotate(-15)"/>${HL(-3,-4,3,1.6)}${[[-12,-11],[12,-10],[0,-14]].map(([x,y])=>`<path d="M${x} ${y}l${-x*.18} ${-y*.18}" stroke="#bff6ff" stroke-width="1.4" stroke-linecap="round" opacity=".8"/>`).join('')}`,
 prism:`<path d="M-14 3h8" stroke="#fff" stroke-width="2" stroke-linecap="round"/><path d="M-6-9L4 9H-16z" fill="url(#iqs)" stroke="#e6ffff" stroke-width="1.3" transform="translate(5 0)"/><path d="M4 0l10-6" stroke="#ff4d6d" stroke-width="1.8" stroke-linecap="round"/><path d="M4 2l10 0" stroke="#6aff8a" stroke-width="1.8" stroke-linecap="round"/><path d="M4 4l10 6" stroke="#5ff1ff" stroke-width="1.8" stroke-linecap="round"/>`,
 reactor:`<circle r="13" fill="url(#iqd)" ${IO}/>${[0,120,240].map(a=>`<path d="M0-2.6L-5.6-10.5A12 12 0 0 1 5.6-10.5z" fill="url(#iqg)" transform="rotate(${a})"/>`).join('')}<circle r="3.4" fill="url(#iqg)" ${IO} stroke-width="1"/><circle r="13" fill="none" stroke="#c07bff" stroke-width="1.2" opacity=".7"/>`,
 eye:`<path d="M-14 0c6-9 22-9 28 0-6 9-22 9-28 0z" fill="#1a0830" ${IO}/><circle r="6.5" fill="url(#iqh)" stroke="#c07bff" stroke-width="1.2"/><ellipse rx="1.6" ry="5" fill="#000"/><circle cx="-2" cy="-2.5" r="1.4" fill="#fff"/><path d="M-14 0c6-9 22-9 28 0" fill="none" stroke="#ff7be5" stroke-width="1" opacity=".8"/>`,
 // ---------- hangar ----------
 bay:`<path d="M-11 11l9-9" stroke="url(#iqm)" stroke-width="4.5" stroke-linecap="round"/><path d="M2-2a6 6 0 1 1 8-8l-4 4 1 3 3 1 4-4a6 6 0 0 1-8 8z" fill="url(#iqm)" ${IO}/><circle cx="-8" cy="8" r="1.3" fill="#4a5a78"/>`,
 magnet:`<path d="M-9-11v9a9 9 0 0 0 18 0v-9h-5v9a4 4 0 0 1-8 0v-9z" fill="url(#iqr)" ${IO}/><rect x="-9" y="-11" width="5" height="4" fill="url(#iqm)" ${IO} stroke-width="1"/><rect x="4" y="-11" width="5" height="4" fill="url(#iqm)" ${IO} stroke-width="1"/><path d="M-3 13l3-3 3 3" fill="none" stroke="#ffd54a" stroke-width="1.6"/>`,
 turbo:`<path d="M-10-12h20l2 8h-24z" fill="url(#iqm)" ${IO}/><path d="M-11-4c0 6 2 12 5 15 1-6 2-10 2-15zM11-4c0 6-2 12-5 15-1-6-2-10-2-15z" fill="url(#iqf)"/><path d="M-3-4c0 6 1 11 3 14 2-3 3-8 3-14z" fill="#fff" opacity=".85"/>`,
 rank:`<path d="M-10 4l10-7 10 7v4L0 1l-10 7z" fill="url(#iqg)" ${IO}/><path d="M-10-5l10-7 10 7v4L0-8l-10 7z" fill="url(#iqg)" ${IO}/>`};
// stessa icona per nodi che fanno la stessa cosa
Object.assign(ICO,{hull:ICO.armor,gun:ICO.dmg,rate:ICO.aspd,nano:ICO.regen,phoenix:ICO.revive,hgShield:ICO.shield});
function icoSvg(id,size){const b=ICO[id];if(!b)return '';return `<svg class="ico3" viewBox="-16 -16 32 32" width="${size||28}" height="${size||28}" aria-hidden="true">${b}</svg>`;}
// un solo blocco di gradienti, sempre visibile (un <defs> dentro una schermata nascosta non verrebbe disegnato)
(function(){const put=()=>{if(document.getElementById('icoDefs'))return;const d=document.createElementNS('http://www.w3.org/2000/svg','svg');d.id='icoDefs';d.setAttribute('width','0');d.setAttribute('height','0');d.setAttribute('aria-hidden','true');d.style.cssText='position:absolute;width:0;height:0;overflow:hidden';d.innerHTML='<defs>'+ICO_DEFS+'</defs>';document.body.appendChild(d);};if(document.body)put();else document.addEventListener('DOMContentLoaded',put);})();

// ---------------- Albero delle Evoluzioni: tutte le icone disegnate ----------------
try{for(const id in ICO)if(TN[id])TICO[id]=ICO[id];}catch(e){}
// pannello del nodo selezionato e resoconto: icona al posto del simbolo
(function(){const _ni=nodeInfo;nodeInfo=function(){const r=_ni.apply(this,arguments);try{const n=TN[selNode],el=$('nodeInfo');const b=el&&el.querySelector('b.ru');if(n&&b&&ICO[n.id]&&b.textContent.indexOf(n.ic)===0)b.innerHTML=icoSvg(n.id,26)+' '+esc(n.n);}catch(e){}return r;};})();
(function(){if(typeof treeSummary!=='function')return;const _ts=treeSummary;treeSummary=function(){const r=_ts.apply(this,arguments);try{const ics={};for(const n of TREE)ics[n.ic]=n.id;
  document.querySelectorAll('.tsI').forEach(s=>{const id=ics[s.textContent.trim()];if(id&&ICO[id])s.innerHTML=icoSvg(id,22);});
  document.querySelectorAll('.tsUn span').forEach(s=>{const t=s.textContent,k=Object.keys(ics).find(ic=>t.indexOf(ic)===0);if(k&&ICO[ics[k]])s.innerHTML=icoSvg(ics[k],18)+esc(t.slice(k.length));});}catch(e){}return r;};})();
// ---------------- Potenziamenti in partita ----------------
(function(){const _bs=buildShop;buildShop=function(){_bs.apply(this,arguments);try{const el=$('shop');if(!el)return;
  el.querySelectorAll('button').forEach(b=>{if(b.querySelector('.ico3'))return;let id=b.dataset.id;if(!id){const nm=(b.querySelector('b')||{}).textContent||'';const it=SHOP.find(s=>nm.indexOf(s.n)>=0);id=it&&it.id;}
    if(id&&ICO[id]){b.classList.add('shIc');b.insertAdjacentHTML('beforeend',`<span class="shI">${icoSvg(id,30)}</span>`);}});}catch(e){}};})();
// ---------------- Moduli della Navicella ----------------
(function(){const _rt=renderTower;renderTower=function(){const r=_rt.apply(this,arguments);try{
  const rows=document.querySelectorAll('#twMods .modIc');rows.forEach((d,i)=>{const m=MODS[i];if(m&&ICO[m.id])d.innerHTML=icoSvg(m.id,34);});
  document.querySelectorAll('#twSlots .slot.full').forEach(d=>{const m=/toggleMod\('([^']+)'\)/.exec(d.getAttribute('onclick')||'');if(m&&ICO[m[1]])d.innerHTML=icoSvg(m[1],34);});}catch(e){}return r;};})();
// ---------------- Hangar: nodi e moduli ----------------
try{const HN={hull:'hull',shield:'hgShield',regen:'nano',gun:'gun',rate:'rate',range:'range'};for(const N of HG_NODES){if(HN[N.k])N.ic=icoSvg(HN[N.k],26);}
  const HM={bay:'bay',nano:'nano',phoenix:'phoenix'};for(const M of HG_MOD){if(HM[M.id])M.ic=icoSvg(HM[M.id],30);}}catch(e){}
(function(){if(typeof hgShip!=='function')return;const _hs=hgShip;hgShip=function(id){const r=_hs.apply(this,arguments);try{
  const col=id==='tCollector',alt={gun:'thrusters',rate:'turbo',range:'magnet'};
  document.querySelectorAll('.hgNode').forEach(b=>{const m=/hgBuyNode\('[^']+','([^']+)'\)/.exec(b.getAttribute('onclick')||'');if(!m)return;const k=m[1],ni=b.querySelector('.hgNi');if(!ni)return;
    if(/^r\d$/.test(k))ni.innerHTML=icoSvg('rank',26);else if(col&&alt[k])ni.innerHTML=icoSvg(alt[k],26);});}catch(e){}return r;};})();
(function(){const s=document.createElement('style');s.id='v31ico';s.textContent=`
.ico3{display:inline-block;vertical-align:middle;overflow:visible;filter:drop-shadow(0 1px 1.5px rgba(0,0,0,.55))}
#nodeInfo b.ru .ico3{margin:-4px 2px 0 0}
.tsI .ico3{display:block}
.tsUn span .ico3{margin-right:4px;vertical-align:-4px}
#shop button.shIc{position:relative;padding-left:44px!important;text-align:left}
#shop .shI{position:absolute;left:6px;top:50%;transform:translateY(-50%);width:34px;height:34px;border-radius:10px;display:grid;place-items:center;background:radial-gradient(circle at 40% 30%,rgba(255,255,255,.14),rgba(0,0,0,.25));box-shadow:inset 0 0 0 1px rgba(255,255,255,.12)}
#shop button[disabled] .shI{filter:grayscale(1) brightness(.6)}
#twMods .modIc .ico3,#twSlots .slot .ico3{display:block;margin:auto}
.hgNi .ico3,.hgMi .ico3{display:block;margin:auto}
`;document.head.appendChild(s);})();
// ======================= v3.1 · CAMPAGNA IRRINUNCIABILE =======================
// 1) Stelle: ogni missione vale fino a ★★★ (completa · con metà scafo · con l'80% di scafo). Le missioni già fatte si rigiocano.
// 2) Forzieri stelle: a 5/10/15/20/30/45 stelle si aprono forzieri con frammenti e nuclei.
// 3) Premi esclusivi: ogni capitolo completato regala una skin che si ottiene SOLO dalla campagna.
// 4) Bonus permanenti: ogni capitolo completato potenzia la navicella per sempre.
// 5) Sblocchi: Arena online dopo «Il Frantumatore», Raid dopo il Capitolo I, galassie Sombrero e Vortice dopo i capitoli I e II.
const CST=[{s:5,f:300,n:2},{s:10,f:800,n:3},{s:15,f:1500,n:5},{s:20,f:3000,n:6},{s:30,f:6000,n:10},{s:45,f:12000,n:20}];
const CBON={1:{t:'+5% danno',k:'dmg',v:1.05},2:{t:'+8% scafo',k:'hp',v:1.08},3:{t:'+10% danno e +5% cadenza',k:'all',v:1.10}};
const CSKIN={1:'campI',2:'campII',3:'campIII'};
let CAMPX=null; // missione già completata da rigiocare
function campSt(){const c=campS();c.st=c.st||{};c.chest=c.chest||{};if(!c.stV){c.stV=1;for(const id in c.done)if(c.done[id]&&!c.st[id])c.st[id]=1;}return c;} // le missioni già completate valgono almeno ★
function campStars(){const c=campSt();let t=0;for(const k in c.st)t+=c.st[k]|0;return t;}
function campChDone(ch){const c=campS();return chapMis(ch).every(m=>c.done[m.id]);}
function starsHtml(n,max){let h='';for(let i=0;i<(max||3);i++)h+=`<i class="cs${i<n?' on':''}">★</i>`;return `<span class="csRow">${h}</span>`;}
function campStarCalc(){if(!R||!R.st)return 1;const p=Math.max(0,R.hp)/R.st.maxHp;return p>=0.8?3:p>=0.5?2:1;}
// ---------------- skin esclusive della campagna ----------------
try{SKINS.push(
 {id:'campI',n:'Custode della Frattura',c:['#04202c','#0b4a62','#1fb8e8'],a:'#d8fbff',req:()=>campChDone(1),rt:'Campagna · Capitolo I'},
 {id:'campII',n:'Cuore di Magma',c:['#240600','#6a1600','#ff6a10'],a:'#fff0a0',req:()=>campChDone(2),rt:'Campagna · Capitolo II'},
 {id:'campIII',n:"Occhio del Vuoto",c:['#12001c','#3a0858','#ff2d8a'],a:'#ffa8e0',req:()=>campChDone(3),rt:'Campagna · Capitolo III'});}catch(e){}
// ---------------- bonus permanenti ----------------
(function(){const _c=calc;calc=function(){const st=_c.apply(this,arguments);try{if(campChDone(1))st.dmg*=1.05;if(campChDone(2)){st.maxHp*=1.08;if(st.shieldMax)st.shieldMax*=1.08;}
  if(campChDone(3)){st.dmg*=1.10;st.aspd=Math.min(12,st.aspd*1.05);}}catch(e){}return st;};})();
// ---------------- stelle al completamento ----------------
(function(){const _cc=campComplete;campComplete=function(m){const c=campSt(),old=c.st[m.id]|0,s=campStarCalc();
  if(R&&R.mis&&R.mis.replay){R.mis.done=true;if(s>old){c.st[m.id]=s;save();}
    R.banner={t:'★'.repeat(s)+'☆'.repeat(3-s),c:'#ffd54a',l:2.6,s:m.t+(s>old?' · nuovo record di stelle!':' · record: '+'★'.repeat(old)),sc:'#fff'};try{sfx('badge');buzz([50,30,50]);}catch(e){}comm(m.who,s>old?'Ancora meglio di prima, Custode!':m.win,4);return;}
  const r=_cc.apply(this,arguments);try{if(s>old){c.st[m.id]=s;save();}R.mis.stars=s;if(R.banner)R.banner.t='✓ '+'★'.repeat(s)+'☆'.repeat(3-s);}catch(e){}return r;};})();
// le missioni rigiocate partono da qui
(function(){const _sr=startRun;startRun=function(mpo){const x=CAMPX;CAMPX=null;const r=_sr.apply(this,arguments);try{if(x&&!mpo&&R&&!R.tut){const m=CAMP.find(q=>q.id===x);if(m&&R.sec===m.sec){R.mis={id:m.id,replay:1};const p=$('misPill');if(p)p.remove();misPill();setTimeout(()=>{if(R&&R.mis)comm(m.who,'Di nuovo in missione: punta alle ★★★!',4);},1200);}}}catch(e){}return r;};})();
function campReplay(id){const m=CAMP.find(q=>q.id===id);if(!m)return;sfx('click');const ch=CHAP[m.ch],c=campSt(),best=c.st[id]|0,cur=campCur();
  if(cur&&cur.id===id)return campPlay();if(!c.done[id]){toast('🔒 Completa prima le missioni precedenti');return;}
  modal(`<div class="brief" style="--cc:${ch.c}"><div class="brChap">CAPITOLO ${ch.r} · RIGIOCA</div><div class="brTitle"><small>MISSIONE</small>${m.t}</div>
   <div class="brObj"><span>🎯</span><div><small>OBIETTIVO</small><b>${objTxt(m.obj)}</b><i>${SECT[m.sec].n}</i></div></div>
   <div class="csRules"><div>${starsHtml(1)}<span>Completa la missione</span></div><div>${starsHtml(2)}<span>…con almeno metà scafo</span></div><div>${starsHtml(3)}<span>…con almeno l'80% di scafo</span></div></div>
   <div class="csBest"><small>IL TUO RECORD</small>${starsHtml(best)}</div>
   <button class="b3 red goMain" onclick="CAMPX='${id}';S.sector=${m.sec};save();hideModal();startRun()">🚀 RIGIOCA</button><button class="goLink" onclick="hideModal()">Chiudi</button></div>`);}
// ---------------- forzieri delle stelle ----------------
function campNextChest(){const c=campSt();return CST.find(x=>!c.chest[x.s])||null;}
function campChestReady(){const t=campStars(),c=campSt();return CST.find(x=>!c.chest[x.s]&&t>=x.s)||null;}
function campOpenChest(){const x=campChestReady();if(!x)return;const c=campSt();c.chest[x.s]=1;S.frag+=x.f;S.st.fragTot=(S.st.fragTot||0)+x.f;S.nuc+=x.n;save();try{sfx('badge');buzz([60,40,120]);}catch(e){}
  modal(`<div class="goBox csChest"><div class="csBox">🎁</div><div class="goTag">FORZIERE DELLE STELLE · ${x.s} ★</div><div class="goTitle">Forziere aperto!</div>
   <div class="csGot"><span class="rwF">+${fmt(x.f)} ◇</span><span class="rwN">+${x.n} ✦</span></div><button class="b3 red goMain" onclick="hideModal();renderHome()">Fantastico!</button></div>`);}
// ---------------- card della campagna: stelle, forziere, premio del capitolo ----------------
(function(){const _ch=campCardHtml;campCardHtml=function(){let h=_ch.apply(this,arguments);try{const c=campSt(),m=campCur(),t=campStars(),nx=campNextChest(),rd=campChestReady();
  const chN=m?m.ch:3,sk=SKINS.find(s=>s.id===CSKIN[chN]),b=CBON[chN];
  const bar=nx?`<div class="csBar"><div class="csBarT"><b>⭐ ${t}/45</b><span>${rd?'Forziere pronto!':'Prossimo forziere a '+nx.s+' ★'}</span></div><div class="csTrack"><i style="width:${Math.min(100,t/nx.s*100)}%"></i></div></div>${rd?`<button class="csOpen" onclick="event.stopPropagation();campOpenChest()">🎁 Apri</button>`:`<span class="csNext">🎁</span>`}`:`<div class="csBar"><div class="csBarT"><b>⭐ ${t}/45</b><span>Tutti i forzieri aperti</span></div><div class="csTrack"><i style="width:100%"></i></div></div>`;
  const prize=m&&!campChDone(chN)?`<div class="csPrize"><small>PREMIO DEL CAPITOLO ${CHAP[chN].r}</small><div><span class="csSk" style="--a:${sk?sk.a:'#fff'};--c1:${sk?sk.c[1]:'#333'};--c2:${sk?sk.c[2]:'#666'}"></span><b>Skin «${sk?sk.n:''}»</b><em>esclusiva</em></div><div><span class="csBo">⚡</span><b>${b.t}</b><em>per sempre</em></div></div>`:'';
  h=h.replace('<div class="cpMis"',`<div class="csRowW">${bar}</div><div class="cpMis"`);
  if(prize)h=h.replace(/(<div class="cpRw">[\s\S]*?<\/div>)/,'$1'+prize);}catch(e){}return h;};})();
(function(){const _cr=campRender;campRender=function(){const r=_cr.apply(this,arguments);try{const c=campSt(),m=campCur(),ch=m?m.ch:3,ms=chapMis(ch);
  document.querySelectorAll('#campBody .cpSteps i').forEach((el,i)=>{const q=ms[i];if(!q)return;const s=c.st[q.id]|0;el.dataset.st=c.done[q.id]?('★'.repeat(s)+'☆'.repeat(3-s)):'';el.style.cursor='pointer';el.onclick=ev=>{ev.stopPropagation();campReplay(q.id);};});}catch(e){}return r;};})();
// ---------------- rapporto di missione: stelle e premio del capitolo ----------------
(function(){const _cd=campDebrief;campDebrief=function(){const id=campS().deb;const r=_cd.apply(this,arguments);try{if(!id)return r;const m=CAMP.find(q=>q.id===id);if(!m)return r;const s=campSt().st[id]|0;
  const rw=document.querySelector('.brief.deb .brRw');if(rw)rw.insertAdjacentHTML('beforebegin',`<div class="csDeb">${starsHtml(s)}<small>${s<3?'Rigioca la missione dalla campagna per ottenere tutte le ★★★':'Missione perfetta!'}</small></div>`);
  const last=chapMis(m.ch).slice(-1)[0];if(last&&last.id===id&&campChDone(m.ch)){const sk=SKINS.find(x=>x.id===CSKIN[m.ch]),b=CBON[m.ch];
    if(rw)rw.insertAdjacentHTML('afterend',`<div class="csUnl"><small>CAPITOLO ${CHAP[m.ch].r} · PREMI SBLOCCATI</small><div><span class="csSk" style="--a:${sk.a};--c1:${sk.c[1]};--c2:${sk.c[2]}"></span><b>Skin «${sk.n}»</b><em>in 🚀 Navicella</em></div><div><span class="csBo">⚡</span><b>${b.t}</b><em>per sempre</em></div>${m.ch===1?'<div><span class="csBo">🌋</span><b>Galassia Sombrero e Raid</b><em>sbloccabili</em></div>':m.ch===2?'<div><span class="csBo">🌀</span><b>Galassia Vortice</b><em>sbloccabile</em></div>':''}</div>`);}}catch(e){}return r;};})();
// ---------------- sblocchi legati alla campagna ----------------
function campVet(){try{return (S.cups&&((S.cups.pvp|0)>0||(S.cups.coop|0)>0))||((S.st&&S.st.pvp)|0)>0;}catch(e){return false;}}
function arenaOpen(){const c=campS();return !!(c.done.m3)||campVet()||!!S.arenaOpen;}
function raidOpen(){try{return campChDone(1)||((S.cap&&S.cap.raids)|0)>0;}catch(e){return true;}}
(function(){const _om=openMulti;openMulti=function(){if(R)return;if(!arenaOpen()){sfx('click');const m=CAMP.find(q=>q.id==='m3');
  modal(`<div class="goBox"><div class="csLockI">🔒</div><div class="goTag">ARENA ONLINE</div><div class="goTitle">Prima dimostra il tuo valore</div><p class="small" style="margin:6px 0 12px">L'Arena si apre dopo la missione <b>${m?m.t:'3'}</b> della campagna: abbatti il primo Signore della Frattura.</p><button class="b3 red goMain" onclick="hideModal();campPlay()">▶ Vai alla campagna</button><button class="goLink" onclick="hideModal()">Chiudi</button></div>`);return;}
  S.arenaOpen=1;return _om.apply(this,arguments);};})();
try{const _ro=raidOk;raidOk=function(){return _ro.apply(this,arguments)&&raidOpen();};}catch(e){}
(function(){const gate={sector2:1,sector3:2};const _bn=buyNode;buyNode=function(){const n=TN[selNode];if(n&&gate[n.id]&&!T(n.id)&&!campChDone(gate[n.id])){sfx('click');toast('🔒 Completa prima il Capitolo '+CHAP[gate[n.id]].r+' della campagna');return;}return _bn.apply(this,arguments);};
  const _ni=nodeInfo;nodeInfo=function(){const r=_ni.apply(this,arguments);try{const n=TN[selNode];if(n&&gate[n.id]&&!T(n.id)&&!campChDone(gate[n.id])){const el=$('nodeInfo');if(el&&!el.querySelector('.csGate'))el.insertAdjacentHTML('beforeend',`<div class="csGate">🔒 Si sblocca completando il <b>Capitolo ${CHAP[gate[n.id]].r}</b> della campagna</div>`);}}catch(e){}return r;};})();
// card dell'Arena in Home: lucchetto finché non è aperta
(function(){if(typeof arenaCard!=='function')return;const _ac=arenaCard;arenaCard=function(mp){const r=_ac.apply(this,arguments);try{const b=mp&&mp.querySelector('#mpBtn');if(!b)return r;const lk=!arenaOpen();b.classList.toggle('arLock',lk);
  const go=b.querySelector('.arGo');if(go)go.innerHTML=lk?'🔒<i style="font-size:11px;display:block">Missione 3</i>':'GIOCA<i>›</i>';}catch(e){}return r;};})();
(function(){const s=document.createElement('style');s.id='v31camp';s.textContent=`
.csRowW{display:flex;align-items:center;gap:8px;margin:2px 0 10px}
.csBar{flex:1;min-width:0}.csBarT{display:flex;justify-content:space-between;align-items:baseline;font:700 11px system-ui,sans-serif;color:#cfc6ef;margin-bottom:4px}.csBarT b{font:13px 'Russo One',sans-serif;color:#ffd54a}
.csTrack{height:8px;border-radius:99px;background:rgba(0,0,0,.4);overflow:hidden;box-shadow:inset 0 0 0 1px rgba(255,213,74,.25)}.csTrack i{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,#ffb020,#ffe27a)}
.csNext{font-size:22px;opacity:.55;filter:grayscale(.6)}
.csOpen{border:0;border-radius:12px;padding:7px 10px;font:13px 'Russo One',sans-serif;color:#3a1600;background:linear-gradient(180deg,#ffe27a,#ffad1f);box-shadow:0 3px 0 #a35a00,0 0 14px rgba(255,200,60,.6);animation:csPulse 1.2s ease-in-out infinite;cursor:pointer}
@keyframes csPulse{50%{transform:scale(1.07)}}
#campBody .cpSteps i{position:relative}
#campBody .cpSteps i[data-st]:not([data-st=""])::after{content:attr(data-st);position:absolute;left:50%;top:100%;transform:translateX(-50%);margin-top:1px;font:9px system-ui,sans-serif;font-style:normal;letter-spacing:-1px;color:#ffd54a;white-space:nowrap;text-shadow:0 1px 2px #000}
#campBody .cpSteps{margin-bottom:14px!important}
.csPrize,.csUnl{margin-top:8px;padding:8px 10px;border-radius:12px;background:linear-gradient(135deg,rgba(255,213,74,.12),rgba(255,90,180,.1));border:1px solid rgba(255,213,74,.3)}
.csPrize small,.csUnl small{display:block;font:800 9.5px system-ui,sans-serif;letter-spacing:1.4px;color:#ffd54a;margin-bottom:4px}
.csPrize>div,.csUnl>div{display:flex;align-items:center;gap:8px;font:12.5px system-ui,sans-serif;color:#fff;margin-top:3px}.csPrize em,.csUnl em{font-style:normal;margin-left:auto;font:800 10px system-ui,sans-serif;color:#ff9ad8;text-transform:uppercase;letter-spacing:.6px}
.csSk{width:22px;height:22px;border-radius:7px;background:linear-gradient(135deg,var(--c1),var(--c2));box-shadow:0 0 0 2px var(--a),0 0 10px var(--a)}
.csBo{width:22px;height:22px;border-radius:7px;display:grid;place-items:center;background:rgba(0,0,0,.35);font-size:13px}
.csRow{display:inline-flex;gap:1px}.cs{font-style:normal;color:#3a3260;font-size:18px;text-shadow:0 1px 0 #000}.cs.on{color:#ffd54a;text-shadow:0 0 8px rgba(255,213,74,.7),0 1px 0 #7a4a00}
.csRules{display:flex;flex-direction:column;gap:5px;margin:10px 0;padding:10px;border-radius:12px;background:rgba(0,0,0,.25)}.csRules>div{display:flex;align-items:center;gap:10px;font:12.5px system-ui,sans-serif;color:#e8e4ff}.csRules .cs{font-size:14px}
.csBest{display:flex;align-items:center;justify-content:space-between;margin:0 0 10px;font:800 10px system-ui,sans-serif;letter-spacing:1.2px;color:#cfc6ef}.csBest .cs{font-size:24px}
.csDeb{display:flex;flex-direction:column;align-items:center;gap:2px;margin:8px 0}.csDeb .cs{font-size:34px}.csDeb small{font:12px system-ui,sans-serif;color:#cfc6ef;text-align:center}
.csChest .csBox{font-size:64px;animation:csPulse 1s ease-in-out infinite}.csGot{display:flex;gap:10px;justify-content:center;margin:12px 0;font-size:20px}
.csGate{margin-top:8px;padding:8px 10px;border-radius:10px;background:rgba(255,77,109,.12);border:1px solid rgba(255,77,109,.35);font:12.5px system-ui,sans-serif;color:#ffc0cc}
.csLockI{font-size:48px;margin-bottom:4px}
#campBody .cpLock{position:static!important;display:block!important;inset:auto!important;margin-top:8px;padding:8px 10px;border-radius:10px;background:rgba(255,213,74,.1);border:1px solid rgba(255,213,74,.3);font:700 12.5px system-ui,sans-serif!important;color:#ffd54a!important;text-shadow:none!important}
.hTidy #mpBtn.arCard.arLock{filter:saturate(.55) brightness(.85)}
.hTidy #mpBtn.arCard.arLock .arGo{background:linear-gradient(180deg,#5a5f78,#2a2d40);color:#fff;box-shadow:0 3px 0 #111;flex-direction:column;line-height:1.1;padding:6px 10px;font-size:16px}
`;document.head.appendChild(s);})();
// ======================= v3.1 · ANTEPRIMA ONDATA A TENDINA =======================
// L'anteprima dell'ondata ora si mostra chiusa: solo la riga «Ondata N · X nemici ▾». Toccandola si apre l'elenco dei nemici.
// La scelta (aperta/chiusa) viene ricordata; da aperta non sparisce da sola finché non la richiudi.
function wpApply(){const box=$('wavePrev');if(!box)return;const open=!!S.wpOpen;box.classList.add('wpFold');box.classList.toggle('wpOpen',open);
  const h=box.querySelector('.wh');if(h&&!h.querySelector('.wpArr')){h.insertAdjacentHTML('beforeend','<i class="wpArr">▾</i>');}
  if(h&&!h._wp){h._wp=1;h.addEventListener('click',ev=>{ev.stopPropagation();S.wpOpen=!S.wpOpen;save();try{sfx('click');}catch(e){}wpApply();
    clearTimeout(window.WPTO);clearTimeout(window.WPTO2);box.classList.remove('out');
    if(!S.wpOpen)window.WPTO=setTimeout(()=>{box.classList.add('out');window.WPTO2=setTimeout(()=>{box.style.display='none';box.classList.remove('out');},400);},2500);});}
  if(open){clearTimeout(window.WPTO);clearTimeout(window.WPTO2);box.classList.remove('out');}}
(function(){const _sw=showWavePreview;showWavePreview=function(){const r=_sw.apply(this,arguments);try{wpApply();}catch(e){}return r;};})();
(function(){const s=document.createElement('style');s.id='v31wave';s.textContent=`
#wavePrev.wpFold{pointer-events:auto;width:auto!important;min-width:230px}
#wavePrev.wpFold .wh{cursor:pointer;margin-bottom:0!important;align-items:center}
#wavePrev.wpFold .wl{display:none!important}
#wavePrev.wpFold.wpOpen .wh{margin-bottom:6px!important}
#wavePrev.wpFold.wpOpen .wl{display:flex!important}
#wavePrev .wpArr{font-style:normal;display:inline-block;margin-left:6px;font-size:13px;color:#bff6ff;transition:transform .2s}
#wavePrev.wpOpen .wpArr{transform:rotate(180deg)}
`;document.head.appendChild(s);})();
// ======================= v3.1 · NAVICELLA: SCHEDE NELLA COLONNA A SINISTRA =======================
// Le schede (Modello, Colori, Speciali, Colpi, Vetri, Accessori, Sfondo, Moduli) diventano una colonna di icone dentro
// l'anteprima, in alto a sinistra, speculare ai pulsanti dello zoom. La scheda attiva mostra anche il nome.
(function cuRail(){const hero=document.querySelector('#sTower .cuHero'),tabs=document.querySelector('#sTower .cuTabs');if(!hero||!tabs||tabs.classList.contains('cuRail'))return;
  tabs.classList.add('cuRail');hero.appendChild(tabs);
  tabs.querySelectorAll('button').forEach(b=>{const t=b.textContent.trim(),i=t.indexOf(' ');const ic=i>0?t.slice(0,i):t,nm=i>0?t.slice(i+1):'';b.title=nm;b.innerHTML=`<span class="crI">${ic}</span><span class="crN">${nm}</span>`;});})();
(function(){const s=document.createElement('style');s.id='v31tw';s.textContent=`
#sTower .cuHero{min-height:350px}
#sTower .cuTabs.cuRail{position:absolute;left:8px;top:8px;bottom:8px;z-index:3;display:flex;flex-direction:column;gap:4px;overflow:visible;padding:0;width:auto}
#sTower .cuRail button{display:flex;align-items:center;gap:6px;height:31px;min-width:31px;padding:0 6px;border-radius:12px;border:1px solid rgba(255,255,255,.2);background:rgba(10,6,30,.62);color:#fff;font:13px 'Russo One',sans-serif;white-space:nowrap;box-shadow:none;width:max-content;flex:none;transition:background .15s}
#sTower .cuRail .crI{font-size:15px;line-height:1}
#sTower .cuRail .crN{display:none}
#sTower .cuRail button.on{background:linear-gradient(90deg,#45e9ff,#8f6bff);border-color:transparent;box-shadow:0 0 14px rgba(95,241,255,.5);color:#0a0620}
#sTower .cuRail button.on .crN{display:inline}
`;document.head.appendChild(s);})();
// ======================= v3.1 · FRECCE VERSO I NEMICI FUORI SCHERMO =======================
// I nemici fuori dalla vista vengono segnalati da frecce sul bordo che puntano verso di loro: più sono vicini, più la freccia
// è grande e luminosa. Il boss ha una freccia rossa più grande, le élite una dorata.
const OFF={t:0,top:60,bot:60};
function offBounds(){try{const a=cv.getBoundingClientRect();if(!a.height)return;const k=VH/a.height;
  let top=a.top;document.querySelectorAll('#battle .bTop,#misPill,#autoBadge').forEach(e=>{const r=e.getBoundingClientRect();if(r.height&&r.bottom>top&&r.top<a.top+a.height*0.4)top=r.bottom;});
  let bot=a.bottom;const d=document.querySelector('#battle .ctrl')||document.getElementById('upDrawer');if(d){const r=d.getBoundingClientRect();if(r.height&&r.top<bot)bot=r.top;}
  OFF.top=Math.max(20,(top-a.top)*k+16);OFF.bot=Math.max(20,(a.bottom-bot)*k+16);}catch(e){}}
function drawOffArrows(){if(!R||R.over||!R.enemies||!R.enemies.length)return;if(++OFF.t%30===1)offBounds();
  const L=18,Rr=VW-18,T=OFF.top,B=VH-OFF.bot,cx=CAM.SX,cy=(T+B)/2,list=[];
  for(const e of R.enemies){if(e.dead||e.hp<=0)continue;const p=proj(e.x,0,e.y);const sx=p[0],sy=p[1];
    if(sx>=L-6&&sx<=Rr+6&&sy>=T-6&&sy<=B+6&&p[3]>40)continue;
    const dx=e.x-R.tx,dy=e.y-R.ty,dist=Math.hypot(dx,dy);list.push({e,sx,sy,dist});}
  if(!list.length)return;list.sort((a,b)=>(b.e.d&&b.e.d.boss?1:0)-(a.e.d&&a.e.d.boss?1:0)||a.dist-b.dist);
  g.save();
  for(const o of list.slice(0,10)){let ax=o.sx-cx,ay=o.sy-cy;if(!ax&&!ay)ay=-1;
    const tx=ax>0?(Rr-cx)/ax:ax<0?(L-cx)/ax:Infinity,ty=ay>0?(B-cy)/ay:ay<0?(T-cy)/ay:Infinity,k=Math.min(tx,ty);
    const x=cx+ax*k,y=cy+ay*k,ang=Math.atan2(ay,ax),boss=o.e.d&&o.e.d.boss,el=o.e.elite;
    const near=Math.max(0,Math.min(1,1-(o.dist-200)/700)),sz=(boss?17:el?13:11)*(0.8+near*0.45),pul=0.75+0.25*Math.sin(R.t*6+o.dist*0.01);
    const col=boss?'#ff2a4a':el?'#ffd54a':'#ff6a8a';
    g.translate(x,y);g.rotate(ang);g.globalAlpha=Math.min(1,(0.65+near*0.35)*pul);
    g.shadowColor=col;g.shadowBlur=boss?14:8;g.fillStyle=col;g.strokeStyle='rgba(10,6,32,.9)';g.lineWidth=1.6;
    g.beginPath();g.moveTo(sz,0);g.lineTo(-sz*0.8,-sz*0.75);g.lineTo(-sz*0.35,0);g.lineTo(-sz*0.8,sz*0.75);g.closePath();g.fill();g.shadowBlur=0;g.stroke();
    if(boss){g.rotate(-ang);g.globalAlpha=pul;g.fillStyle='#fff';g.font='bold 10px system-ui,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText('BOSS',-Math.cos(ang)*(sz+12),-Math.sin(ang)*(sz+12));g.rotate(ang);}
    g.setTransform(cv._d,0,0,cv._d,0,0);}
  g.restore();}
(function(){const _dr=draw;draw=function(){const r=_dr.apply(this,arguments);try{if(R&&!R.paused!==undefined)drawOffArrows();}catch(e){}return r;};})();
// ======================= v3.1 · MINIMAPPA =======================
// Radar in partita. Dalla PAUSA → «🗺 Sposta minimappa» la puoi trascinare e ridimensionare; con «Blocca» resta ferma
// e non riceve tocchi, così non dà fastidio mentre giochi. Si può anche spegnere dalla pausa.
const MM={R:900,edit:false};
function mmCfg(){if(!S.mm)S.mm={on:1,fx:null,fy:null,s:104};return S.mm;}
function mmPlace(c){const B=$('battle'),M=mmCfg();if(!B||!c)return;const bw=B.clientWidth||360,bh=B.clientHeight||640,sz=M.s;
  let L=M.fx==null?bw-sz-10:M.fx*bw,T=M.fy==null?Math.min(bh*0.24,190):M.fy*bh;L=Math.max(0,Math.min(bw-sz,L));T=Math.max(0,Math.min(bh-sz,T));
  c.style.left=L+'px';c.style.top=T+'px';c.style.width=c.style.height=sz+'px';}
function miniDraw(){const M=mmCfg();let c=$('miniMap');if(!R||R.over||!M.on||R.tut){if(c)c.style.display='none';return;}const B=$('battle');if(!B)return;
  const d=Math.min(2,devicePixelRatio||1);if(!c){c=document.createElement('canvas');c.id='miniMap';B.appendChild(c);mmDragInit(c);}
  c.style.display='';if(c._s!==M.s){c._s=M.s;c.width=c.height=Math.round(M.s*d);c._d=d;mmPlace(c);}if(!c._placed){c._placed=1;mmPlace(c);}
  const x=c.getContext('2d'),S2=M.s,h=S2/2;x.setTransform(c._d,0,0,c._d,0,0);x.clearRect(0,0,S2,S2);
  // fondo radar
  const gr=x.createRadialGradient(h,h,4,h,h,h);gr.addColorStop(0,'rgba(20,40,80,.85)');gr.addColorStop(1,'rgba(8,6,28,.9)');
  x.save();x.beginPath();x.arc(h,h,h-2,0,7);x.fillStyle=gr;x.fill();x.clip();
  x.strokeStyle='rgba(95,241,255,.18)';x.lineWidth=1;[0.33,0.66].forEach(k=>{x.beginPath();x.arc(h,h,(h-2)*k,0,7);x.stroke();});
  x.beginPath();x.moveTo(h,2);x.lineTo(h,S2-2);x.moveTo(2,h);x.lineTo(S2-2,h);x.stroke();
  // fascio rotante
  const a=(R.t*1.6)%(Math.PI*2);const sw=x.createConicGradient?x.createConicGradient(a-0.9,h,h):null;
  if(sw){sw.addColorStop(0,'rgba(95,241,255,0)');sw.addColorStop(0.14,'rgba(95,241,255,.28)');sw.addColorStop(0.15,'rgba(95,241,255,0)');x.fillStyle=sw;x.fillRect(0,0,S2,S2);}
  const k=(h-6)/MM.R;
  // gittata
  if(R.st&&R.st.range){x.beginPath();x.arc(h,h,R.st.range*k,0,7);x.strokeStyle='rgba(95,241,255,.45)';x.setLineDash([3,3]);x.stroke();x.setLineDash([]);}
  const P=(wx,wy)=>{let px=(wx-R.tx)*k,py=(wy-R.ty)*k;const l=Math.hypot(px,py),m=h-5;if(l>m){px*=m/l;py*=m/l;}return [h+px,h+py,l>m];};
  // truppe alleate
  for(const t of (R.troops||[])){if(t.dead)continue;const [px,py]=P(t.x,t.y);x.fillStyle='#5ff1ff';x.beginPath();x.arc(px,py,1.8,0,7);x.fill();}
  // nemici
  for(const e of R.enemies){if(e.dead||e.hp<=0)continue;const [px,py,edge]=P(e.x,e.y),boss=e.d&&e.d.boss;
    if(boss){const p=2.5+Math.sin(R.t*6)*1;x.fillStyle='#ff2a4a';x.shadowColor='#ff2a4a';x.shadowBlur=8;x.beginPath();x.arc(px,py,4+p,0,7);x.fill();x.shadowBlur=0;x.fillStyle='#fff';x.font='bold 7px sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText('☠',px,py+.5);}
    else{x.fillStyle=e.elite?'#ffd54a':'#ff5a7a';x.globalAlpha=edge?.6:1;x.beginPath();x.arc(px,py,e.elite?2.6:1.9,0,7);x.fill();x.globalAlpha=1;}}
  // giocatore
  x.translate(h,h);x.fillStyle='#fff';x.shadowColor='#5ff1ff';x.shadowBlur=6;x.beginPath();x.moveTo(0,-5);x.lineTo(4,4);x.lineTo(0,2);x.lineTo(-4,4);x.closePath();x.fill();x.shadowBlur=0;
  x.restore();x.beginPath();x.arc(h,h,h-2,0,7);x.strokeStyle='rgba(95,241,255,.6)';x.lineWidth=1.6;x.stroke();
  x.fillStyle='rgba(191,246,255,.75)';x.font='bold '+Math.max(8,S2*0.08|0)+'px system-ui,sans-serif';x.textAlign='center';x.fillText('N',h,S2*0.1);}
// ---------------- sposta / ridimensiona / blocca ----------------
function mmDragInit(c){let mode=null,sx=0,sy=0,L0=0,T0=0,S0=0;const B=()=>$('battle');
  const down=e=>{if(!MM.edit)return;const p=e.touches?e.touches[0]:e,r=c.getBoundingClientRect();sx=p.clientX;sy=p.clientY;L0=c.offsetLeft;T0=c.offsetTop;S0=mmCfg().s;
    mode=(p.clientX>r.right-26&&p.clientY>r.bottom-26)?'size':'move';e.preventDefault();e.stopPropagation();};
  const move=e=>{if(!mode)return;const p=e.touches?e.touches[0]:e,dx=p.clientX-sx,dy=p.clientY-sy,M=mmCfg(),b=B();
    if(mode==='size'){M.s=Math.round(Math.max(70,Math.min(190,S0+Math.max(dx,dy))));}
    else{M.fx=(L0+dx)/b.clientWidth;M.fy=(T0+dy)/b.clientHeight;}
    c._placed=0;miniDraw();mmPlace(c);e.preventDefault();};
  const up=()=>{mode=null;};
  c.addEventListener('touchstart',down,{passive:false});c.addEventListener('mousedown',down);
  addEventListener('touchmove',move,{passive:false});addEventListener('mousemove',move);addEventListener('touchend',up);addEventListener('mouseup',up);}
function mmEdit(){const M=mmCfg();M.on=1;hideModal();if(R)R.paused=true;MM.edit=true;miniDraw();const c=$('miniMap');if(c)c.classList.add('mmEd');
  let o=$('mmEdBar');if(!o){o=document.createElement('div');o.id='mmEdBar';$('battle').appendChild(o);}
  o.innerHTML='<div class="mmTip">🗺 Trascina la minimappa dove vuoi · tira l\'angolo ◢ per ingrandirla</div><div class="mmBtns"><button class="b3" onclick="mmReset()">↺ Ripristina</button><button class="b3 cyan" onclick="mmLock()">🔒 Blocca qui</button></div>';o.style.display='';}
function mmReset(){const M=mmCfg();M.fx=null;M.fy=null;M.s=104;const c=$('miniMap');if(c){c._placed=0;miniDraw();mmPlace(c);}}
function mmLock(){MM.edit=false;save();const c=$('miniMap');if(c)c.classList.remove('mmEd');const o=$('mmEdBar');if(o)o.style.display='none';try{sfx('click');toast('🔒 Minimappa bloccata');}catch(e){}pause();}
function mmToggle(){const M=mmCfg();M.on=M.on?0:1;save();miniDraw();pause();}
(function(){const _p=pause;pause=function(){const r=_p.apply(this,arguments);try{if(!R||R.over||MM.edit)return r;const M=mmCfg(),box=document.querySelector('#ov .modalBox, #ov > div')||$('ov');
  const btns=document.createElement('div');btns.className='mmPause';btns.innerHTML=`<button class="b3" onclick="mmEdit()">🗺 Sposta minimappa</button><button class="b3" onclick="mmToggle()">${M.on?'👁 Nascondi':'👁 Mostra'}</button>`;
  const red=[...document.querySelectorAll('#ov button')].find(b=>/Ritirati/.test(b.textContent));if(red)red.before(btns);}catch(e){}return r;};})();
(function(){const _dr=draw;draw=function(){const r=_dr.apply(this,arguments);try{miniDraw();}catch(e){}return r;};})();
(function(){const s=document.createElement('style');s.textContent=`#miniMap{position:absolute;z-index:5;pointer-events:none;filter:drop-shadow(0 4px 10px rgba(0,0,0,.6));border-radius:50%}
#miniMap.mmEd{border-radius:0;pointer-events:auto;z-index:60;outline:2px dashed #ffd54a;outline-offset:4px;cursor:move;touch-action:none;background:radial-gradient(circle at 100% 100%,#ffd54a 0 9px,transparent 10px)}
#mmEdBar{position:absolute;left:10px;right:10px;bottom:calc(90px + env(safe-area-inset-bottom));z-index:61;display:flex;flex-direction:column;gap:8px;padding:12px;border-radius:16px;background:rgba(10,6,30,.92);border:1px solid rgba(255,213,74,.5);box-shadow:0 8px 24px rgba(0,0,0,.6)}
#mmEdBar .mmTip{font:13px system-ui,sans-serif;color:#ffe9a6;text-align:center}
#mmEdBar .mmBtns{display:flex;gap:8px}#mmEdBar .mmBtns .b3{flex:1}
.mmPause{display:flex;gap:8px;margin-bottom:10px}.mmPause .b3{flex:1;font-size:13px!important;padding:10px 6px!important}`;document.head.appendChild(s);})();
// ======================= v3.1 · REPLAY DELLA CLASSIFICA DI OGGI =======================
// Ogni partita della campagna viene registrata in modo leggero (posizione della navicella, vita, ondata, uccisioni e i nemici
// vicini, due volte al secondo). Se la partita è il tuo miglior risultato di oggi, il replay viene caricato su
// Firestore in replays/{giorno}_{uid}. Sul podio della classifica di oggi, accanto al nome c'è ▶ per guardarlo.
const RP={dt:0.5,maxF:1800,ek:null,img:{},cur:null};
function rpOk(){return R&&!R.mp&&!R.pvp&&!R.net&&!R.coop&&!R.tut&&!R.sc&&!R.dm&&!R.rngW;}
function rpKeys(){return RP.ek||(RP.ek=Object.keys(ENEMY));}
(function(){const _sr=startRun;startRun=function(){const r=_sr.apply(this,arguments);try{if(rpOk())R.rec={f:[],acc:0,id:1,sec:R.sec||1};}catch(e){}return r;};})();
function rpFrame(){const C=R.rec,ks=rpKeys(),px=R.tx,py=R.ty,list=[];
  for(const e of R.enemies){if(e.dead||e.hp<=0)continue;const dx=e.x-px,dy=e.y-py;if(dx*dx+dy*dy>760*760)continue;if(!e._rid)e._rid=C.id++;list.push([dx*dx+dy*dy,e]);}
  list.sort((a,b)=>a[0]-b[0]);const en=[];
  for(const [,e] of list.slice(0,26)){en.push(e._rid%4096,Math.max(0,ks.indexOf(e.k)),Math.round((e.x-px)/3),Math.round((e.y-py)/3),(e.d&&e.d.boss?1:0)|(e.elite?2:0));}
  C.f.push([Math.round(px),Math.round(py),Math.round(Math.max(0,R.hp)/R.st.maxHp*100),R.wave,R.kills|0,en]);
  if(C.f.length>RP.maxF){C.f=C.f.filter((_,i)=>i%2===0);RP.dt*=1;C.step=(C.step||1)*2;}}
(function(){const _up=update;update=function(dt){const r=_up.apply(this,arguments);try{const C=R&&R.rec;if(C&&!R.over&&!R.paused){C.acc+=dt;const st=RP.dt*(C.step||1);if(C.acc>=st){C.acc-=st;rpFrame();}}}catch(e){}return r;};})();
async function rpPack(obj){const txt=JSON.stringify(obj);if(typeof CompressionStream!=='function')return 'J'+txt;
  const cs=new Blob([txt]).stream().pipeThrough(new CompressionStream('gzip'));const buf=new Uint8Array(await new Response(cs).arrayBuffer());let s='';for(let i=0;i<buf.length;i+=0x8000)s+=String.fromCharCode.apply(null,buf.subarray(i,i+0x8000));return 'G'+btoa(s);}
async function rpUnpack(d){if(d[0]==='J')return JSON.parse(d.slice(1));const bin=atob(d.slice(1)),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);
  const ds=new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'));return JSON.parse(await new Response(ds).text());}
async function rpUpload(C,wave,sec){try{if(!C||C.f.length<6||!FB||!FB.uid||S.tq)return;const day=dayKey(),d=await rpPack({v:1,dt:RP.dt*(C.step||1),sec,ks:rpKeys(),f:C.f});if(d.length>900000)return;
  const f={uid:{stringValue:FB.uid},day:{stringValue:day},name:{stringValue:String(S.prof.name||'Giocatore').slice(0,20)},wave:{integerValue:String(wave)},sec:{integerValue:String(sec)},n:{integerValue:String(C.f.length)},d:{stringValue:d},t:{timestampValue:fsNow()}};
  await fsReq(`/replays/${day}_${FB.uid}`,{method:'PATCH',body:JSON.stringify({fields:f})});S.rpDay=day+':'+wave;save();}catch(e){}}
(function(){const _fr=finishRun;finishRun=function(){const C=R&&R.rec,w=R&&R.wave,sec=R&&(R.sec||1);let best=false;
  try{const m=dlbMine(),pv=String(S.rpDay||'').split(':'),prev=pv[0]===dayKey()?(+pv[1]||0):0;best=!!C&&w>=m.w&&w>prev;}catch(e){}
  const r=_fr.apply(this,arguments);if(best)rpUpload(C,w,sec);return r;};})();
// ---------------- pulsante ▶ sul podio ----------------
function rpBtn(p){return `<button class="rpBtn" title="Guarda il replay" onclick="event.stopPropagation();rpOpen('${dlbEsc(p.uid)}','${dlbEsc(p.name).replace(/'/g,'')}',${p.wave|0})">▶</button>`;}
(function(){const _dp=dlbPodium;dlbPodium=function(L){let h=_dp.apply(this,arguments);try{[0,1,2].forEach(i=>{const p=L&&L[i];if(!p)return;const nm=`<div class="dlbPN">${dlbEsc(p.name)}</div>`;h=h.replace(nm,`<div class="dlbPN">${dlbEsc(p.name)}${rpBtn(p)}</div>`);});}catch(e){}return h;};})();
// ---------------- lettore ----------------
async function rpOpen(uid,name,wave){sfx('click');modal(`<div class="rpBox"><div class="rpHead"><div><small>REPLAY · CLASSIFICA DI OGGI</small><b>${name}</b></div><span class="rpWv">🌊 ${wave}</span></div>
  <div class="rpStage"><canvas id="rpCv" width="680" height="760"></canvas><div class="rpLoad" id="rpLoad"><span class="dlbSpin"></span> Carico il replay…</div></div>
  <div class="rpCtl"><button id="rpPlay" onclick="rpToggle()">⏸</button><input id="rpSeek" type="range" min="0" max="1000" value="0" oninput="rpSeek(this.value)"><button id="rpSpd" onclick="rpSpeed()">x2</button></div>
  <button class="goLink" onclick="rpClose();hideModal()">Chiudi</button></div>`);
  try{const j=await fsReq(`/replays/${dayKey()}_${uid}`);const d=j&&j.fields&&j.fields.d&&j.fields.d.stringValue;if(!d)throw new Error('none');
    const data=await rpUnpack(d);RP.cur={data,name,t:0,sp:2,play:true,last:performance.now()};const L=$('rpLoad');if(L)L.remove();rpLoop();}
  catch(e){const L=$('rpLoad');if(L)L.innerHTML='📼 Replay non disponibile<br><small>Il giocatore non ha ancora caricato la sua partita migliore di oggi.</small>';}}
function rpClose(){RP.cur=null;}
function rpToggle(){const c=RP.cur;if(!c)return;c.play=!c.play;const b=$('rpPlay');if(b)b.textContent=c.play?'⏸':'▶';}
function rpSpeed(){const c=RP.cur;if(!c)return;c.sp=c.sp===1?2:c.sp===2?4:1;const b=$('rpSpd');if(b)b.textContent='x'+c.sp;}
function rpSeek(v){const c=RP.cur;if(!c)return;c.t=(v/1000)*(c.data.f.length-1)*c.data.dt;}
function rpImg(ki,sec){const k=RP.cur.data.ks[ki]||'mini',key=k+'_'+sec;if(!RP.img[key]){const im=new Image();try{im.src=enemyIcon(k,sec);}catch(e){}RP.img[key]=im;}return RP.img[key];}
function rpLoop(){const c=RP.cur,cv2=$('rpCv');if(!c||!cv2||!document.body.contains(cv2)){RP.cur=null;return;}requestAnimationFrame(rpLoop);
  const now=performance.now(),dt=Math.min(0.1,(now-c.last)/1000);c.last=now;const D=c.data,F=D.f,dur=(F.length-1)*D.dt;if(c.play)c.t=Math.min(dur,c.t+dt*c.sp);if(c.t>=dur&&c.play){c.play=false;const b=$('rpPlay');if(b)b.textContent='↻';}
  const sk=$('rpSeek');if(sk&&c.play)sk.value=Math.round(c.t/Math.max(0.001,dur)*1000);
  const fi=Math.min(F.length-2,Math.floor(c.t/D.dt)),a=Math.max(0,Math.min(1,c.t/D.dt-fi)),A=F[Math.max(0,fi)],B=F[Math.min(F.length-1,fi+1)];
  const x=cv2.getContext('2d'),W=cv2.width,H=cv2.height,cxp=A[0]+(B[0]-A[0])*a,cyp=A[1]+(B[1]-A[1])*a,sc=0.62,ox=W/2,oy=H*0.56;
  // sfondo
  const sc3=SECT&&SECT[D.sec]?D.sec:1,bgc=sc3===2?['#2a0c06','#0c0408']:sc3===3?['#1a0630','#06020e']:['#0e1638','#04040e'];
  const gr=x.createRadialGradient(ox,oy,40,ox,oy,H);gr.addColorStop(0,bgc[0]);gr.addColorStop(1,bgc[1]);x.fillStyle=gr;x.fillRect(0,0,W,H);
  x.strokeStyle='rgba(95,241,255,.07)';x.lineWidth=1;const gs=80*sc,gx=((-cxp*sc)%gs+gs)%gs,gy=((-cyp*sc)%gs+gs)%gs;
  for(let X=gx;X<W;X+=gs){x.beginPath();x.moveTo(X,0);x.lineTo(X,H);x.stroke();}for(let Y=gy;Y<H;Y+=gs){x.beginPath();x.moveTo(0,Y);x.lineTo(W,Y);x.stroke();}
  // stelle fisse che scorrono
  x.fillStyle='rgba(255,255,255,.5)';for(let i=0;i<60;i++){const sx=((i*137.5-cxp*0.15)%W+W)%W,sy=((i*91.3-cyp*0.15)%H+H)%H;x.fillRect(sx,sy,1.4,1.4);}
  // nemici (interpolati per id)
  const ea={},eb={};for(let i=0;i<A[5].length;i+=5)ea[A[5][i]]=i;for(let i=0;i<B[5].length;i+=5)eb[B[5][i]]=i;
  const tg=[];
  for(let i=0;i<A[5].length;i+=5){const id=A[5][i],ki=A[5][i+1];let wx=A[0]+A[5][i+2]*3,wy=A[1]+A[5][i+3]*3;const j=eb[id];if(j!=null){const bx=B[0]+B[5][j+2]*3,by=B[1]+B[5][j+3]*3;wx+=(bx-wx)*a;wy+=(by-wy)*a;}else if(a>0.5)continue;
    const fl=A[5][i+4],sx=ox+(wx-cxp)*sc,sy=oy+(wy-cyp)*sc,boss=fl&1,el=fl&2,s=boss?130:el?66:54;
    const im=rpImg(ki,sc3);if(im.complete&&im.naturalWidth)x.drawImage(im,sx-s/2,sy-s/2,s,s);else{x.fillStyle='#ff5a7a';x.beginPath();x.arc(sx,sy,8,0,7);x.fill();}
    if(el){x.strokeStyle='#ffd54a';x.lineWidth=2;x.beginPath();x.arc(sx,sy,s*0.5,0,7);x.stroke();}
    tg.push([Math.hypot(sx-ox,sy-oy),sx,sy]);}
  // colpi verso i nemici più vicini
  tg.sort((p,q)=>p[0]-q[0]);x.lineCap='round';
  for(const [dd,sx,sy] of tg.slice(0,2)){if(dd>300)break;const f=(now/90)%1;x.strokeStyle='rgba(95,241,255,.75)';x.lineWidth=3;x.beginPath();x.moveTo(ox+(sx-ox)*f*0.8,oy+(sy-oy)*f*0.8);x.lineTo(ox+(sx-ox)*Math.min(1,f*0.8+0.15),oy+(sy-oy)*Math.min(1,f*0.8+0.15));x.stroke();}
  // navicella
  const hp=A[2]+(B[2]-A[2])*a;x.save();x.translate(ox,oy);const mv=Math.atan2(B[1]-A[1],B[0]-A[0]);const ang=(Math.abs(B[0]-A[0])+Math.abs(B[1]-A[1])>2)?mv+Math.PI/2:0;x.rotate(ang);
  x.shadowColor='#5ff1ff';x.shadowBlur=18;const sg=x.createLinearGradient(0,-26,0,20);sg.addColorStop(0,'#e6ffff');sg.addColorStop(1,'#1667c9');x.fillStyle=sg;
  x.beginPath();x.moveTo(0,-26);x.lineTo(18,18);x.lineTo(0,9);x.lineTo(-18,18);x.closePath();x.fill();x.shadowBlur=0;x.strokeStyle='#0a0620';x.lineWidth=2;x.stroke();
  x.fillStyle='#ffd54a';x.beginPath();x.arc(0,22,4+Math.sin(now/60)*1.5,0,7);x.fill();x.restore();
  // barra vita sopra la nave
  x.fillStyle='rgba(0,0,0,.6)';x.fillRect(ox-40,oy-46,80,8);x.fillStyle=hp>50?'#6aff8a':hp>25?'#ffd54a':'#ff4d6d';x.fillRect(ox-40,oy-46,80*hp/100,8);
  // HUD
  const wv=A[3],kl=Math.round(A[4]+(B[4]-A[4])*a);x.fillStyle='rgba(8,6,28,.7)';x.fillRect(0,0,W,58);
  x.font='bold 30px system-ui,sans-serif';x.textBaseline='middle';x.textAlign='left';x.fillStyle='#bff6ff';x.fillText('🌊 '+wv,18,30);
  x.textAlign='center';x.fillStyle='#ffd0d8';x.fillText('💀 '+fmt(kl),W/2,30);
  const tt=Math.floor(c.t);x.textAlign='right';x.fillStyle='#e8e4ff';x.fillText(Math.floor(tt/60)+':'+String(tt%60).padStart(2,'0'),W-18,30);
  if(c.t>=dur){x.fillStyle='rgba(0,0,0,.55)';x.fillRect(0,H/2-44,W,88);x.fillStyle='#ffd54a';x.textAlign='center';x.font='bold 40px system-ui,sans-serif';x.fillText('FINE · ONDATA '+wv,W/2,H/2);}}
// ricomincia dalla fine
(function(){const t=rpToggle;rpToggle=function(){const c=RP.cur;if(c&&!c.play&&c.t>=(c.data.f.length-1)*c.data.dt-0.01){c.t=0;}return t.apply(this,arguments);};})();
(function(){const s=document.createElement('style');s.id='v31replay';s.textContent=`
.rpBtn{display:inline-grid;place-items:center;width:20px;height:20px;margin-left:4px;padding:0;border:0;border-radius:50%;font-size:9px;line-height:1;color:#0a0620;background:linear-gradient(180deg,#9ffcff,#45c8ff);box-shadow:0 0 8px rgba(95,241,255,.6);vertical-align:middle;cursor:pointer}
.dlbPN{display:flex;align-items:center;justify-content:center;gap:2px}
.rpBox{display:flex;flex-direction:column;gap:10px}
.rpHead{display:flex;align-items:center;justify-content:space-between}.rpHead small{display:block;font:800 9.5px system-ui,sans-serif;letter-spacing:1.4px;color:#5ff1ff}.rpHead b{font:20px 'Russo One',sans-serif;color:#fff}
.rpWv{font:16px 'Russo One',sans-serif;color:#bff6ff;background:rgba(95,241,255,.12);border:1px solid rgba(95,241,255,.35);border-radius:12px;padding:6px 10px}
.rpStage{position:relative;border-radius:16px;overflow:hidden;border:1px solid rgba(143,107,255,.45);box-shadow:inset 0 0 30px rgba(0,0,0,.5)}
#rpCv{display:block;width:100%;height:auto;background:#04040e}
.rpLoad{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;text-align:center;padding:20px;font:14px system-ui,sans-serif;color:#cfc6ef;background:rgba(4,4,14,.75)}
.rpLoad small{color:#8f87bb}
.rpCtl{display:flex;align-items:center;gap:8px}.rpCtl button{width:44px;height:38px;border-radius:12px;border:1px solid rgba(255,255,255,.2);background:rgba(30,24,70,.9);color:#fff;font:15px 'Russo One',sans-serif}
.rpCtl input{flex:1;accent-color:#45e9ff}
`;document.head.appendChild(s);})();
// ======================= v32 · GILDA: FORTEZZA SPAZIALE (banca, sale, missioni, capitani) =======================
(function(){
const GLOTS=[{id:'conf',n:'Ponte di comando',d:'Qui si ritrovano i capitani della gilda',c:0},
 {id:'dock',n:'Hangar',d:'Raccolta AFK +5% per tutti',c:15000},
 {id:'gard',n:'Armeria',d:'+3% danno in ogni partita',c:30000},
 {id:'lab',n:'Sala laser',d:'+3% cadenza di fuoco',c:45000},
 {id:'core',n:'Generatore di scudo',d:'+8% scafo della navicella',c:70000},
 {id:'obs',n:'Sala radar',d:'Capienza AFK +30 minuti',c:90000},
 {id:'arena',n:'Nucleo al plasma',d:'+10% danno ai boss',c:120000}];
const GMIS=[{id:'k',f:'mk',ic:'execute',t:'Sterminio',d:'Distruggete 50.000 nemici',p:50000,bank:8000,me:{nuc:3}},
 {id:'b',f:'mb',ic:'warlord',t:'Cacciatori di boss',d:'Abbattete 25 boss',p:25,bank:6000,me:{nuc:2}},
 {id:'r',f:'mr',ic:'sector2',t:'Spedizioni',d:'Completate 60 partite',p:60,bank:5000,me:{frag:3000}},
 {id:'d',f:'md',ic:'coins',t:'Tesoro comune',d:'Donate 50.000 ¢ alla banca',p:50000,bank:0,xp:600,me:{nuc:4}}];
const GROAD=[[1,'core','Fortezza di gilda'],[2,'coins','Raccolta AFK +5%'],[3,'startC','Forziere più ricco'],[4,'coins','Raccolta AFK +10%'],[5,'frag','+1 ✦ al giorno'],[7,'coins','Raccolta AFK +15%'],[8,'over','Capienza AFK +30 min'],[10,'frag','+2 ✦ al giorno'],[12,'coins','Raccolta AFK +20%'],[15,'frag','+3 ✦ al giorno'],[18,'coins','Raccolta AFK +25%'],[20,'singular','Gilda leggendaria']];
const NUC_C=500;// un nucleo donato vale 500 crediti
const fmt2=n=>Math.round(n||0).toLocaleString('it-IT');
const gWeek=()=>Math.floor((Date.now()/86400000+3)/7);
const gLt=g=>new Set(String((g&&g.lt)||'').split(',').filter(Boolean));
const myLt=()=>gLt(S.guild&&S.guild.id?S.guild:null);
const isLead=()=>GD.g&&(GD.g.own===FB.uid||(GD.me&&(GD.me.r==='capo'||GD.me.r==='vice')));
const GF=window.GFX={tab:'mis',sel:null,t0:performance.now(),av:[],lots:[],seen:{},raf:0,poll:0,busy:0};
// ---------------- vantaggi delle sale (validi anche fuori dalla schermata) ----------------
try{const _c=calc;calc=function(){const st=_c.apply(this,arguments);try{const L=myLt();if(L.has('gard'))st.dmg*=1.03;if(L.has('lab'))st.aspd=Math.min(12,st.aspd*1.03);if(L.has('core')){st.maxHp*=1.08;if(st.shieldMax)st.shieldMax*=1.08;}}catch(e){}return st;};}catch(e){}
try{const _h=hit;hit=function(e,amt){try{if(e&&e.d&&e.d.boss&&myLt().has('arena'))arguments[1]=amt*1.10;}catch(x){}return _h.apply(this,arguments);};}catch(e){}
try{const _r=afkRate;afkRate=function(){return _r.apply(this,arguments)*(myLt().has('dock')?1.05:1);};const _c=afkCap;afkCap=function(){return _c.apply(this,arguments)+(myLt().has('obs')?30:0);};}catch(e){}
// ---------------- le partite fanno avanzare le missioni di gilda ----------------
try{const _fr=finishRun;finishRun=function(){try{if(R&&S.guild&&S.guild.id&&FB.uid&&!R.gfDone){R.gfDone=1;const k=R.kills|0,b=R.bossK|0;fsInc('/guilds/'+S.guild.id,{mk:k,mb:b,mr:1}).catch(()=>{});}}catch(e){}return _fr.apply(this,arguments);};}catch(e){}
// ---------------- capitani ----------------
const IMG={};
function gfImg(m){let eq=null,key;if(m.me){try{eq=capS().eq;}catch(e){eq={};}key='me'+JSON.stringify(eq);}else{key=m.uid+(m.cq||'');try{eq=m.cq?JSON.parse(m.cq):{};}catch(e){eq={};}}
 if(IMG[key])return IMG[key];let s='';try{s=capSvg(eq||{},{});}catch(e){}
 const a=s.indexOf('<g clip-path'),b=s.indexOf('<g class="cpBody">');if(a>0&&b>a)s=s.slice(0,a)+'<g>'+s.slice(b);
 s=s.replace(/<rect width="120" height="150" fill="url\(#[^)]*vig\)"\/>/,'');s=s.replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" width="120" height="150" ');const im=new Image();im.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(s);IMG[key]=im;return im;}
function gfAvatars(){const now=Date.now(),old={};for(const a of GF.av)old[a.m.uid]=a;
 const L=(GD.mem||[]).slice().sort((p,q)=>(q._id===FB.uid)-(p._id===FB.uid)||(Date.parse(q.a||0)||0)-(Date.parse(p.a||0)||0)).slice(0,10);
 GF.av=L.map((m,i)=>{const uid=m._id,o=old[uid];const mm={uid,n:m.n||'Custode',cq:m.cq||'',me:uid===FB.uid,on:uid===FB.uid||(m.a&&now-Date.parse(m.a)<600000)};
  if(o){o.m=mm;return o;}return {m:mm,i,x:Math.cos(i*1.26)*30,y:Math.sin(i*1.26)*30,tx:0,ty:0,say:'',st:0,ph:Math.random()*6};});
 GF.av.forEach((a,i)=>a.i=i);}
function gfSay(uid,tx){const a=GF.av.find(x=>x.m.uid===uid);if(a){a.say=tx;a.st=5;}}
function gfChat(){const L=GD.chat||[],first=!GF.chatInit;GF.chatInit=1;const now=Date.now();let d=0;
 for(const c of L){if(GF.seen[c._id])continue;GF.seen[c._id]=1;const age=now-(Date.parse(c.t)||0);if(first&&age>300000)continue;
  if(c.uid==='sys'){if(!first)try{toast(c.tx);}catch(e){}continue;}setTimeout(()=>gfSay(c.uid,c.tx),d);d+=first?1400:300;}}

const _st=document.createElement('style');_st.textContent="\n\n#sGuild.gfx .gxTop{display:flex;align-items:center;gap:10px;padding:calc(10px + env(safe-area-inset-top)) 12px 8px}\n#sGuild.gfx .gxBack{width:42px;height:42px;border-radius:14px;border:1px solid #ffffff22;background:#160c2e;color:#fff;font-size:20px}\n#sGuild.gfx .gxTt{flex:1;min-width:0}#sGuild.gfx .gxTt small{display:block;color:#ff9a3a;font:800 10px system-ui;letter-spacing:2px}#sGuild.gfx .gxTt b{font:22px 'Russo One',sans-serif;display:flex;align-items:center;gap:8px}\n#sGuild.gfx .gxLv{font:12px 'Russo One';color:#2a0e00;background:linear-gradient(180deg,#ffe27a,#ffad1f);border-radius:8px;padding:2px 7px}\n#sGuild.gfx .gxPills{display:flex;flex-direction:column;gap:4px;align-items:flex-end}\n#sGuild.gfx .gxScroll{flex:1;overflow-y:auto;padding:0 12px calc(20px + env(safe-area-inset-bottom))}\n#sGuild.gfx .gxStage{position:relative;height:400px;border-radius:24px;overflow:hidden;border:1px solid rgba(143,107,255,.45);box-shadow:inset 0 0 40px rgba(95,241,255,.08),0 6px 0 #0a0618}\n#sGuild.gfx .gxStage canvas{position:absolute;inset:0;width:100%;height:100%}\n#sGuild.gfx .gxXp{position:absolute;left:10px;right:10px;top:10px;display:flex;align-items:center;gap:8px;padding:6px 10px;border-radius:12px;background:rgba(10,6,30,.65);border:1px solid #ffffff18;font:11px 'Russo One'}\n#sGuild.gfx .gxXp i{flex:1;height:7px;border-radius:9px;background:#0008;overflow:hidden}#sGuild.gfx .gxXp i b{display:block;height:100%;background:linear-gradient(90deg,#ff8a2a,#ffd54a)}\n#sGuild.gfx .gxSay{position:absolute;left:10px;right:10px;bottom:10px;display:flex;gap:6px}\n#sGuild.gfx .gxSay input{flex:1;height:40px;border-radius:12px;border:1px solid #ffffff2a;background:rgba(10,6,30,.8);color:#fff;font:15px system-ui;padding:0 12px}\n#sGuild.gfx .gxSay button{width:48px;border-radius:12px;border:0;background:linear-gradient(180deg,#ff6fb0,#d0207a);color:#fff;font-size:17px;box-shadow:0 3px 0 #6a0a3a}\n#sGuild.gfx .gxSheet{position:absolute;left:10px;right:10px;bottom:58px;padding:10px 12px;border-radius:16px;background:rgba(14,8,40,.94);border:1px solid #45e9ff66;display:none;align-items:center;gap:10px;box-shadow:0 8px 20px #0009}\n#sGuild.gfx .gxSheet.on{display:flex}#sGuild.gfx .gxSheet b{font:15px 'Russo One';display:block}#sGuild.gfx .gxSheet small{color:#a99fd0;font-size:12px}\n#sGuild.gfx .gxSheet .b3{margin-left:auto;flex:none;padding:9px 12px!important;font-size:13px!important;width:auto!important}\n#sGuild.gfx .gxTabs{display:flex;gap:6px;margin:12px 0 10px}\n#sGuild.gfx .gxTabs button{flex:1;height:44px;border-radius:14px;border:1px solid #ffffff1c;background:#150c30;color:#a99fd0;font:13px 'Russo One';display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;line-height:1}\n#sGuild.gfx .gxTabs button .ico3{width:20px;height:20px}\n#sGuild.gfx .gxTabs button.on{background:linear-gradient(180deg,#45e9ff,#2a8bff);color:#04121e;border-color:transparent;box-shadow:0 3px 0 #0a3a6a,0 0 14px rgba(95,241,255,.4)}\n#sGuild.gfx .gxMi{display:flex;gap:10px;padding:12px;margin-bottom:10px}\n#sGuild.gfx .gxMi .mIc{width:46px;height:46px;flex:none;border-radius:14px;display:grid;place-items:center;background:radial-gradient(circle at 40% 30%,#3a6f9a,#122a4a)}\n#sGuild.gfx .gxMi b{font:15px 'Russo One';display:block}#sGuild.gfx .gxMi small{color:#a99fd0}\n#sGuild.gfx .gxPb{height:9px;border-radius:9px;background:#0008;overflow:hidden;margin:7px 0}#sGuild.gfx .gxPb i{display:block;height:100%;border-radius:9px;background:linear-gradient(90deg,#ff5ab4,#ffd54a)}\n#sGuild.gfx .gxMi.ok .gxPb i{background:linear-gradient(90deg,#6aff8a,#d6ff6a)}\n#sGuild.gfx .gxRw{display:flex;flex-wrap:wrap;gap:5px;align-items:center}#sGuild.gfx .gxRw span{font:700 11px system-ui;padding:3px 8px;border-radius:8px;background:#ffffff10;color:#ffe27a}#sGuild.gfx .gxRw span:first-child{background:#45e9ff22;color:#7ff3ff}\n#sGuild.gfx .gxRw .b3{margin-left:auto;padding:7px 12px!important;font-size:12px!important;width:auto!important}\n#sGuild.gfx .gxVault{display:flex;align-items:center;gap:12px}#sGuild.gfx .gxVault b{font:30px 'Russo One';color:#bff6ff}#sGuild.gfx .gxVault small{display:block;color:#45e9ff;font:800 10px system-ui;letter-spacing:1.5px}\n#sGuild.gfx .gxDon{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:12px}#sGuild.gfx .gxDon .b3{padding:10px 4px!important;font-size:14px!important;width:100%!important;line-height:1.1}#sGuild.gfx .gxDon small{display:block;font:600 10px system-ui;opacity:.8}\n#sGuild.gfx .gxTop3 div{display:flex;align-items:center;gap:8px;padding:6px 8px;border-radius:12px;background:#0005;margin-top:6px}#sGuild.gfx .gxTop3 img{width:30px;height:37px}#sGuild.gfx .gxTop3 em{margin-left:auto;font-style:normal;font:13px 'Russo One';color:#ffd54a}\n#sGuild.gfx .gxRoad{display:flex;gap:8px;overflow-x:auto;scroll-snap-type:x mandatory;padding:4px 2px 10px}\n#sGuild.gfx .gxNd{flex:0 0 108px;scroll-snap-align:center;text-align:center;padding:10px 6px;border-radius:16px;background:#ffffff08;border:1px solid #ffffff18;position:relative}\n#sGuild.gfx .gxNd .ico3{width:44px;height:44px}#sGuild.gfx .gxNd b{display:block;font:12px 'Russo One';margin-top:4px}#sGuild.gfx .gxNd small{display:block;font:700 10px system-ui;color:#a99fd0;margin-top:2px}\n#sGuild.gfx .gxNd.got{background:linear-gradient(180deg,#3a2408,#1a1035);border-color:#ff8a2a88}#sGuild.gfx .gxNd.got small{color:#6aff8a}\n#sGuild.gfx .gxNd.next{border-color:#ffd54a;box-shadow:0 0 0 2px #ffd54a44}#sGuild.gfx .gxNd.lock .ico3{filter:grayscale(1) brightness(.6)}\n#sGuild.gfx .gxNote{font:12px system-ui;color:#8f87bb;text-align:center;margin:10px 0 0}#sGuild.gfx{padding:0!important;gap:0!important}\n#sGuild.gfx .gxTop{padding:calc(8px + env(safe-area-inset-top)) 12px 8px}\n#sGuild.gfx .gxTt b{font-size:19px;min-width:0}#sGuild.gfx .gfNm{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}\n#sGuild.gfx .gxScroll{padding-bottom:calc(30px + env(safe-area-inset-bottom))}\n#sGuild.gfx .gfSec{font:14px 'Russo One';color:#efeaff;margin:6px 2px 8px;display:flex;align-items:baseline;gap:8px}#sGuild.gfx .gfSec small{font:600 11px system-ui;color:#8f87bb}\n#sGuild.gfx .gfDay{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px}\n#sGuild.gfx .gfDay .card{display:flex;flex-direction:column;align-items:center;gap:3px;padding:10px 6px;color:#efeaff;font:inherit;border:1px solid #ffffff1c}\n#sGuild.gfx .gfDay .card b{font:14px 'Russo One'}#sGuild.gfx .gfDay .card small{color:#ffe27a;font:700 11px system-ui}#sGuild.gfx .gfDay .card.done{opacity:.55}#sGuild.gfx .gfDay .card.done small{color:#6aff8a}\n#sGuild.gfx .gfP{font:13px system-ui;color:#a99fd0;margin:10px 0 0;line-height:1.35}\n#sGuild.gfx .gfLot{display:flex;align-items:center;gap:10px;padding:10px 12px;margin-bottom:8px;border-left:3px solid var(--rc)}\n#sGuild.gfx .gfLot b{font:14px 'Russo One';display:block}#sGuild.gfx .gfLot small{color:#a99fd0;font-size:12px}\n#sGuild.gfx .gfLot em,#sGuild.gfx .gfOk{font:700 12px system-ui;font-style:normal;color:#6aff8a;white-space:nowrap;margin-left:auto}#sGuild.gfx .lk{color:#ffd54a!important}\n#sGuild.gfx .gfLot .b3{flex:none;width:auto!important;padding:8px 10px!important;font-size:12px!important}\n#sGuild.gfx .gfLot.own{background:linear-gradient(90deg,color-mix(in srgb,var(--rc) 18%,transparent),transparent 70%)}\n#sGuild.gfx .gfLi{width:38px;height:38px;flex:none;border-radius:12px;display:grid;place-items:center;font-size:20px;background:#0a0620;border:1.5px solid var(--rc,#45e9ff)}\n#sGuild.gfx .gxSheet{border-color:var(--rc,#45e9ff)}\n#sGuild.gfx .gfMem img{width:46px;height:58px;flex:none}#sGuild.gfx .gfMem small{display:block}#sGuild.gfx .gfMem b small{display:inline;font:800 10px system-ui;color:#2a0e00;background:#ffd54a;border-radius:6px;padding:1px 5px;margin-left:4px}#sGuild.gfx .gxLv{white-space:nowrap;flex:none}\n#sGuild.gfx .gfOn{display:inline-block;width:8px;height:8px;border-radius:50%;background:#3dff7a;box-shadow:0 0 6px #3dff7a;margin-right:4px;vertical-align:0}\n#sGuild.gfx .gfOnN{display:flex;align-items:center;gap:2px;color:#9dffb8}\n#sGuild.gfx .gBtns{margin-top:10px}\n";document.head.appendChild(_st);
// ---------- fortezza: interno di nave spaziale, stile del gioco ----------
let cv=null,stg=null;let W=0,H=0,D=1,cx=0,cy=0,K=1,NEB=null,STR=[];
const RC={conf:'#ffd54a',dock:'#ff3d9e',gard:'#ffb020',lab:'#b07bff',arena:'#ff8a2a',obs:'#7a9bff',core:'#5ff1ff'};
const RI={dock:'🛸',gard:'🔫',lab:'⚡',arena:'☄️',obs:'📡',core:'🛡'};
function fit(){const r=stg.getBoundingClientRect();D=Math.min(2,devicePixelRatio||1);W=r.width;H=r.height;cv.width=W*D;cv.height=H*D;cx=W/2;cy=H*0.56;K=Math.min(W/385,H/345);
 // nebulosa pre-renderizzata con i colori del gioco
 NEB=document.createElement('canvas');NEB.width=W;NEB.height=H;const n=NEB.getContext('2d');n.globalCompositeOperation='lighter';let sd=7;const r2=()=>((sd=sd*16807%2147483647)/2147483647);
 for(let i=0;i<9;i++){const x=r2()*W,y=r2()*H,rad=W*(0.25+r2()*0.4),col=['#ff2d9a','#7a5cff','#00b4ff'][i%3];const gr=n.createRadialGradient(x,y,0,x,y,rad);gr.addColorStop(0,col+'40');gr.addColorStop(.5,col+'14');gr.addColorStop(1,col+'00');n.fillStyle=gr;n.fillRect(0,0,W,H);}
 STR=[0,1,2].map(l=>Array.from({length:[90,40,14][l]},()=>({x:r2()*W,y:r2()*H,s:[0.6,1.1,1.8][l],p:r2()*7})));}
addEventListener('resize',()=>{if(cv&&cv.isConnected)fit();});
const ISO=(x,y,z)=>[cx+x*K,cy+(y*0.5-(z||0))*K];
const RW=180,WH=70,HULL=26;
const vtx=i=>{const a=(-120+60*i)*Math.PI/180;return [Math.cos(a)*RW,Math.sin(a)*RW];};
const ROOM={dock:90,gard:-30,lab:30,arena:-90,obs:150,core:-150};
function lotPos(l){if(l.id==='conf')return [0,0];const a=ROOM[l.id]*Math.PI/180;return [Math.cos(a)*118,Math.sin(a)*118];}
function poly(g,P){g.beginPath();P.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();}
function lin(g,x1,y1,x2,y2,c){const gr=g.createLinearGradient(x1,y1,x2,y2);c.forEach((s,i)=>gr.addColorStop(i/(c.length-1),s));return gr;}
function glow(g,x,y,r,col,a){const gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,col+(a||'66'));gr.addColorStop(1,col+'00');g.fillStyle=gr;g.beginPath();g.arc(x,y,r,0,7);g.fill();}
function space(g,t,clipP){if(clipP){g.save();poly(g,clipP);g.clip();}
 const bg=g.createLinearGradient(0,0,0,H);bg.addColorStop(0,'#05030f');bg.addColorStop(.5,'#0c0624');bg.addColorStop(1,'#04020a');g.fillStyle=bg;g.fillRect(0,0,W,H);
 g.drawImage(NEB,Math.sin(t*0.05)*8,Math.cos(t*0.04)*5);
 STR.forEach((L,l)=>{const sp=[3,8,18][l];for(const s of L){const x=((s.x-t*sp)%W+W)%W;g.globalAlpha=.35+.65*Math.abs(Math.sin(t*(1+l*.5)+s.p));g.fillStyle=l===2&&s.p>5?'#bfe4ff':'#fff';g.fillRect(x,s.y,s.s,s.s);}});g.globalAlpha=1;
 if(clipP)g.restore();}
// pannello metallico con bordo luminoso (lo stile delle card del gioco)
function wallFace(g,a1,a2,h1,h2,i,t){const b1=[a1[0],a1[1]-h2],b2=[a2[0],a2[1]-h2];
 g.fillStyle=lin(g,0,b1[1],0,a1[1],['#2c2258','#1a1240','#0e0a26']);poly(g,[a1,a2,b2,b1]);g.fill();
 // oblò con lo spazio del gioco
 const L=(f,h)=>[a1[0]+(a2[0]-a1[0])*f,a1[1]+(a2[1]-a1[1])*f-h];
 const Wp=[L(.08,18*K),L(.92,18*K),L(.92,58*K),L(.08,58*K)];space(g,t,Wp);
 if(i===0){g.save();poly(g,Wp);g.clip();const px=cx+Math.sin(t*.15)*22*K,py=Wp[3][1]+30*K,pr=26*K;const pg=g.createRadialGradient(px-pr*.35,py-pr*.45,pr*.05,px,py,pr);pg.addColorStop(0,'#6a8aff');pg.addColorStop(.4,'#3a2a9a');pg.addColorStop(1,'#07031a');glow(g,px,py,pr*1.25,'#6ec8ff','55');g.fillStyle=pg;g.beginPath();g.arc(px,py,pr,0,7);g.fill();
  g.strokeStyle='rgba(200,180,255,.35)';g.lineWidth=2*K;g.beginPath();g.ellipse(px,py,pr*1.6,pr*.3,-.28,0,7);g.stroke();g.restore();}
 if(GF.lots.find(l=>l.id==='core').own){g.save();poly(g,Wp);g.clip();g.fillStyle=`rgba(95,241,255,${.08+.05*Math.sin(t*3)})`;g.fillRect(0,0,W,H);
  g.strokeStyle='rgba(95,241,255,.25)';g.lineWidth=1;for(let k=0;k<6;k++){const yy=Wp[3][1]+((t*14+k*12)%48)*K;g.beginPath();g.moveTo(0,yy);g.lineTo(W,yy);g.stroke();}g.restore();}
 // riflesso sul vetro
 g.save();poly(g,Wp);g.clip();g.fillStyle='rgba(255,255,255,.06)';g.beginPath();g.moveTo(Wp[3][0],Wp[3][1]);g.lineTo(Wp[3][0]+30*K,Wp[3][1]);g.lineTo(Wp[0][0]+8*K,Wp[0][1]);g.lineTo(Wp[0][0]-8*K,Wp[0][1]);g.fill();g.restore();
 g.strokeStyle='#6a5cb0';g.lineWidth=3*K;poly(g,Wp);g.stroke();
 for(const f of [.08,.5,.92]){const p=L(f,0);g.strokeStyle='#3e3478';g.lineWidth=5*K;g.beginPath();g.moveTo(p[0],p[1]-14*K);g.lineTo(p[0],p[1]-62*K);g.stroke();g.fillStyle='#5ff1ff';g.beginPath();g.arc(p[0],p[1]-62*K,1.8*K,0,7);g.fill();}
 // strisce neon: ciano in basso, rosa in alto
 g.shadowBlur=10;g.shadowColor='#5ff1ff';g.strokeStyle=`rgba(95,241,255,${.7+.3*Math.sin(t*2+i)})`;g.lineWidth=2*K;g.beginPath();g.moveTo(a1[0],a1[1]-8*K);g.lineTo(a2[0],a2[1]-8*K);g.stroke();
 g.shadowColor='#ff3d9e';g.strokeStyle='rgba(255,61,158,.8)';g.beginPath();g.moveTo(b1[0],b1[1]+4*K);g.lineTo(b2[0],b2[1]+4*K);g.stroke();g.shadowBlur=0;
 g.strokeStyle='#0a0620';g.lineWidth=1.5;poly(g,[a1,a2,b2,b1]);g.stroke();}
function deck(g,t){const V=[0,1,2,3,4,5].map(vtx),P=V.map(v=>ISO(...v,0)),Pb=V.map(v=>ISO(...v,-HULL));
 // scafo esterno visto in sezione (la fortezza galleggia nello spazio)
 for(const i of [2,3,4]){const j=(i+1)%6;g.fillStyle=lin(g,0,P[i][1],0,Pb[i][1]+10,['#2a2050','#140e30','#08061a']);poly(g,[P[i],P[j],Pb[j],Pb[i]]);g.fill();g.strokeStyle='#0a0620';g.lineWidth=1.5;g.stroke();
  for(let k=1;k<5;k++){const f=k/5,x=P[i][0]+(P[j][0]-P[i][0])*f,y=P[i][1]+(P[j][1]-P[i][1])*f+HULL*K*.55;const on=Math.sin(t*3+k+i*2)>0;g.fillStyle=on?'#ff8a2a':'#5a2a10';if(on){g.shadowColor='#ff8a2a';g.shadowBlur=8;}g.fillRect(x-2*K,y-1.2*K,4*K,2.4*K);g.shadowBlur=0;}}
 // propulsori sotto lo scafo
 for(const f of [.3,.7]){const x=Pb[3][0]+(Pb[4][0]-Pb[3][0])*f,y=Pb[3][1]+(Pb[4][1]-Pb[3][1])*f;glow(g,x,y+4*K,16*K,'#5ff1ff','88');}
 for(const i of [5,0,1])wallFace(g,P[i],P[(i+1)%6],0,WH*K,i,t);
 // pavimento
 g.fillStyle=lin(g,0,P[0][1],0,P[3][1],['#241a4c','#1a1340','#120c2e']);poly(g,P);g.fill();
 g.save();poly(g,P);g.clip();
 // griglia esagonale tenue
 g.strokeStyle='rgba(122,92,255,.16)';g.lineWidth=1;for(let k=-RW;k<=RW;k+=24){let [a,b]=ISO(k,-RW,0),[c,d]=ISO(k,RW,0);g.beginPath();g.moveTo(a,b);g.lineTo(c,d);g.stroke();[a,b]=ISO(-RW,k,0);[c,d]=ISO(RW,k,0);g.beginPath();g.moveTo(a,b);g.lineTo(c,d);g.stroke();}
 // luce di scansione che attraversa il ponte
 const sy=((t*40)%(RW*2.6))-RW*1.3,[s1,s2]=ISO(0,sy,0);const sg=g.createLinearGradient(0,s2-14*K,0,s2+14*K);sg.addColorStop(0,'rgba(95,241,255,0)');sg.addColorStop(.5,'rgba(95,241,255,.10)');sg.addColorStop(1,'rgba(95,241,255,0)');g.fillStyle=sg;g.fillRect(0,s2-14*K,W,28*K);
 // pedane colorate delle sale costruite
 for(const l of GF.lots){if(l.id==='conf'||!l.own)continue;const [x,y]=lotPos(l),[px,py]=ISO(x,y,0);g.save();g.translate(px,py);g.scale(1,.5);glow(g,0,0,52*K,RC[l.id],'40');g.restore();}
 // corridoi luminosi
 for(const l of GF.lots){if(l.id==='conf')continue;const a=ROOM[l.id]*Math.PI/180,[x1,y1]=ISO(Math.cos(a)*48,Math.sin(a)*48,0),[x2,y2]=ISO(Math.cos(a)*84,Math.sin(a)*84,0),c=l.own?RC[l.id]:'#3e3478';
  g.strokeStyle=c+(l.own?'66':'aa');g.lineWidth=8*K;g.lineCap='round';g.beginPath();g.moveTo(x1,y1);g.lineTo(x2,y2);g.stroke();
  if(l.own)for(let q=0;q<2;q++){const f=(t*.6+q*.5+ROOM[l.id]/360+1)%1;g.fillStyle='#fff';g.shadowColor=c;g.shadowBlur=8;g.beginPath();g.arc(x1+(x2-x1)*f,y1+(y2-y1)*f,2*K,0,7);g.fill();g.shadowBlur=0;}}
 // divisori tra le sale
 for(let i=0;i<6;i++){const [vx,vy]=V[i],a=Math.atan2(vy,vx),[x1,y1]=ISO(Math.cos(a)*72,Math.sin(a)*72,0),[x2,y2]=ISO(vx*.95,vy*.95,0),[x3,y3]=ISO(vx*.95,vy*.95,8);
  g.strokeStyle='#3e3478';g.lineWidth=5*K;g.beginPath();g.moveTo(x1,y1);g.lineTo(x2,y2);g.stroke();g.strokeStyle='rgba(255,61,158,.6)';g.lineWidth=1.4;g.beginPath();g.moveTo(x1,y1-2*K);g.lineTo(x2,y2-2*K);g.stroke();}
 g.restore();
 g.strokeStyle='#5ff1ff';g.lineWidth=2;g.shadowColor='#5ff1ff';g.shadowBlur=10;poly(g,P);g.stroke();g.shadowBlur=0;}
function rail(g,t){// ringhiera in vetro davanti
 for(const i of [2,3,4]){const [x1,y1]=vtx(i),[x2,y2]=vtx((i+1)%6);const a1=ISO(x1,y1,0),a2=ISO(x2,y2,0),b1=ISO(x1,y1,12),b2=ISO(x2,y2,12);
  g.fillStyle='rgba(95,241,255,.07)';poly(g,[a1,a2,b2,b1]);g.fill();g.strokeStyle=`rgba(95,241,255,${.6+.3*Math.sin(t*2+i)})`;g.lineWidth=2;g.shadowColor='#5ff1ff';g.shadowBlur=8;g.beginPath();g.moveTo(b1[0],b1[1]);g.lineTo(b2[0],b2[1]);g.stroke();g.shadowBlur=0;
  for(let k=0;k<=4;k++){const f=k/4;g.strokeStyle='rgba(143,160,220,.4)';g.lineWidth=1.2;g.beginPath();g.moveTo(a1[0]+(a2[0]-a1[0])*f,a1[1]+(a2[1]-a1[1])*f);g.lineTo(b1[0]+(b2[0]-b1[0])*f,b1[1]+(b2[1]-b1[1])*f);g.stroke();}}}
function box(g,x,y,w,d,h,top,side,rim){const P=[[x-w,y-d],[x+w,y-d],[x+w,y+d],[x-w,y+d]];const B=P.map(([a,b])=>ISO(a,b,0)),T=P.map(([a,b])=>ISO(a,b,h));
 g.fillStyle=side;poly(g,[B[3],B[2],T[2],T[3]]);g.fill();g.fillStyle=lin(g,0,0,1,0,[side,side]);poly(g,[B[1],B[2],T[2],T[1]]);g.fill();g.fillStyle='rgba(0,0,0,.25)';g.fill();g.fillStyle=top;poly(g,T);g.fill();g.strokeStyle=rim||'#0a0620';g.lineWidth=1.2;poly(g,T);g.stroke();return T;}
// la vera navicella del gioco, disegnata con il motore
function gameShip(ctx,sx,sy,span,rot,t){if(typeof drawTower!=='function')return false;const og=g,oc={...CAM},oR=R,osx=shX,osy=shY;
 try{R=null;shX=shY=0;g=ctx;const s=span/78;CAM.F=600*s;CAM.SX=sx;CAM.SY=sy+40*Math.cos(CAM.a)*s;
  drawTower(rot,'#5ff1ff',false,0,t,{noPad:1,shots:0,aim:rot,mods:[],model:S.model||'stealth',skin:S.skin});}catch(e){console.log('ship',e)}
 g=og;Object.assign(CAM,oc);R=oR;shX=osx;shY=osy;return true;}
function label(g,l,x,y){const c=RC[l.id],sel=GF.sel===l;g.textAlign='center';g.textBaseline='middle';
 if(!sel){g.fillStyle='rgba(14,8,34,.9)';g.beginPath();g.arc(x,y,9,0,7);g.fill();g.strokeStyle=c;g.lineWidth=1.5;g.stroke();g.font='10px system-ui';g.fillText(RI[l.id],x,y+.5);return;}
 g.font="10px 'Russo One',system-ui";const tx=RI[l.id]+' '+l.n,w=g.measureText(tx).width+14,h=18;g.fillStyle='rgba(14,8,34,.92)';g.beginPath();g.roundRect(x-w/2,y-h/2,w,h,9);g.fill();g.strokeStyle=c;g.lineWidth=1.5;g.stroke();g.fillStyle='#fff';g.fillText(tx,x,y+.5);}
function room(g,l,t){const [x,y]=lotPos(l),k=K,c=RC[l.id];
 if(!l.own){const T=[[x-28,y-18],[x+28,y-18],[x+28,y+18],[x-28,y+18]].map(([a,b])=>ISO(a,b,0));const pul=.5+.3*Math.sin(t*2+x);
  g.save();g.setLineDash([5,4]);g.lineDashOffset=-t*10;g.strokeStyle=`rgba(95,241,255,${pul})`;g.lineWidth=1.5;poly(g,T);g.stroke();g.fillStyle='rgba(95,241,255,.05)';g.fill();g.restore();
  // ologramma "in costruzione"
  const [hx,hy]=ISO(x,y,14);g.save();g.globalAlpha=.25+.15*Math.sin(t*3+x);g.strokeStyle='#5ff1ff';g.lineWidth=1;box(g,x,y,14,10,16,'rgba(95,241,255,.15)','rgba(95,241,255,.08)','#5ff1ff');g.restore();
  const [sx,sy]=ISO(x,y,30);g.font="11px 'Russo One',system-ui";const tx='🔒 '+fmt2(l.c)+' ¢',w=g.measureText(tx).width+14;
  g.fillStyle='rgba(14,8,34,.9)';g.beginPath();g.roundRect(sx-w/2,sy-9,w,18,9);g.fill();g.strokeStyle='#ffd54a88';g.lineWidth=1;g.stroke();g.fillStyle='#ffd54a';g.textAlign='center';g.textBaseline='middle';g.fillText(tx,sx,sy+.5);return;}
 if(l.id==='dock'){const [px,py]=ISO(x,y,0);g.save();g.translate(px,py);g.scale(1,.5);g.fillStyle='#1a1440';g.beginPath();g.arc(0,0,32*k,0,7);g.fill();g.strokeStyle='#ff3d9e';g.lineWidth=2.5;g.setLineDash([7,5]);g.lineDashOffset=t*8;g.stroke();g.setLineDash([]);
   g.strokeStyle='rgba(255,61,158,.35)';g.lineWidth=1.5;g.beginPath();g.arc(0,0,22*k,0,7);g.stroke();g.restore();
  g.save();g.translate(px,py);g.scale(1,.5);g.fillStyle='rgba(0,0,0,.4)';g.beginPath();g.arc(0,0,16*k,0,7);g.fill();g.restore();
  for(let q=0;q<3;q++){const f=(t*.8+q/3)%1;g.strokeStyle=`rgba(255,61,158,${.5*(1-f)})`;g.lineWidth=1.5;g.beginPath();g.ellipse(px,py-f*26*k,18*k*(1-f*.3),9*k*(1-f*.3),0,0,7);g.stroke();}
  if(!gameShip(g,px,py-(16+Math.sin(t*2)*3)*k,70*k,Math.PI+t*.4,t)){const [sx,sy]=ISO(x,y,22);g.fillStyle='#5ff1ff';g.beginPath();g.moveTo(sx,sy-14*k);g.lineTo(sx+16*k,sy+10*k);g.lineTo(sx-16*k,sy+10*k);g.fill();}}
 if(l.id==='gard'){box(g,x-12,y+2,13,9,13,'#3e3478','#221a4c');for(let i=0;i<3;i++){const [rx,ry]=ISO(x-20+i*8,y+2,13);g.fillStyle=lin(g,0,ry-8*k,0,ry,['#ffe27a','#ff8a2a']);g.fillRect(rx-2*k,ry-8*k,4*k,8*k);g.fillStyle='#fff8';g.fillRect(rx-2*k,ry-8*k,1.2*k,8*k);}
  box(g,x+14,y-4,9,9,16,'#2c2258','#160f38');const [tx,ty]=ISO(x+14,y-4,20);const ang=Math.sin(t*.9)*.9-.5;g.save();g.translate(tx,ty);g.fillStyle='#4a3e8a';g.beginPath();g.arc(0,0,7*k,0,7);g.fill();g.rotate(ang);g.fillStyle='#ffd54a';g.shadowColor='#ffb020';g.shadowBlur=8;g.fillRect(2*k,-3.5*k,20*k,2.6*k);g.fillRect(2*k,1*k,20*k,2.6*k);g.restore();
  if(Math.sin(t*4)>.85){const [fx,fy]=[tx+Math.cos(ang)*24*k,ty+Math.sin(ang)*24*k];glow(g,fx,fy,10*k,'#ffd54a','cc');}}
 if(l.id==='lab'){box(g,x,y,26,9,9,'#2c2258','#160f38');for(const dx of [-22,22]){box(g,x+dx,y,4,4,20,'#4a3e8a','#221a4c');}
  const [a1,b1]=ISO(x-22,y,16),[a2,b2]=ISO(x+22,y,16);g.strokeStyle='#b07bff';g.lineWidth=(5+Math.sin(t*9))*k;g.lineCap='round';g.shadowColor='#b07bff';g.shadowBlur=16;g.beginPath();g.moveTo(a1,b1);g.lineTo(a2,b2);g.stroke();g.strokeStyle='#fff';g.lineWidth=1.6*k;g.beginPath();g.moveTo(a1,b1);g.lineTo(a2,b2);g.stroke();g.shadowBlur=0;
  for(let q=0;q<4;q++){const f=(t*1.3+q*.25)%1;g.fillStyle='#e8d0ff';g.fillRect(a1+(a2-a1)*f-1,b1+(b2-b1)*f-6*k*Math.sin(f*Math.PI)-1,2,2);}}
 if(l.id==='obs'){box(g,x,y,11,11,10,'#3e3478','#221a4c');const [hx,hy]=ISO(x,y,30);g.save();g.globalCompositeOperation='lighter';
  g.fillStyle='rgba(122,155,255,.12)';g.beginPath();g.moveTo(...ISO(x-8,y,10));g.lineTo(hx-26*k,hy);g.lineTo(hx+26*k,hy);g.lineTo(...ISO(x+8,y,10));g.fill();
  g.strokeStyle='#7a9bff';g.lineWidth=1.3;for(const r of [26,17,8]){g.beginPath();g.ellipse(hx,hy,r*k,r*.5*k,0,0,7);g.stroke();}
  g.fillStyle='rgba(122,155,255,.35)';g.beginPath();g.moveTo(hx,hy);g.ellipse(hx,hy,26*k,13*k,0,t*1.6,t*1.6+.7);g.closePath();g.fill();
  for(const [a,r,cl] of [[1.1,20,'#ff3d6e'],[3.4,12,'#ff3d6e'],[5,23,'#5ff1ff']]){const al=Math.max(0,Math.cos(t*1.6-a))**4;g.fillStyle=cl;g.globalAlpha=.3+.7*al;g.beginPath();g.arc(hx+Math.cos(a)*r*k,hy+Math.sin(a)*r*.5*k,2*k,0,7);g.fill();}g.restore();}
 if(l.id==='core'){const [px,py]=ISO(x,y,0);box(g,x,y,13,13,6,'#2c2258','#160f38');const [hx,hy]=ISO(x,y,28);glow(g,hx,hy,30*k,'#5ff1ff','55');
  g.fillStyle='#5ff1ff';g.shadowColor='#5ff1ff';g.shadowBlur=20;g.beginPath();g.arc(hx,hy,7*k,0,7);g.fill();g.fillStyle='#fff';g.beginPath();g.arc(hx-2*k,hy-2*k,2.5*k,0,7);g.fill();g.shadowBlur=0;
  for(let i=0;i<3;i++){g.strokeStyle=`rgba(95,241,255,${.85-i*.22})`;g.lineWidth=2;g.beginPath();g.ellipse(hx,hy,(15+i*6)*k,(5+i*2)*k,t*(1+i*.5)*(i%2?-1:1),0,7);g.stroke();}
  g.strokeStyle='rgba(95,241,255,.3)';g.lineWidth=1;g.beginPath();g.moveTo(px,py-6*k);g.lineTo(hx,hy);g.stroke();}
 if(l.id==='arena'){const [px,py]=ISO(x,y,0);box(g,x,y,15,15,7,'#3a1a20','#1e0c10');const [hx,hy]=ISO(x,y,28);glow(g,hx,hy,34*k,'#ff8a2a','66');
  const pg=g.createRadialGradient(hx-3*k,hy-3*k,1,hx,hy,13*k);pg.addColorStop(0,'#fff3c0');pg.addColorStop(.45,'#ff7a1a');pg.addColorStop(1,'#6a1a00');g.fillStyle=pg;g.beginPath();g.arc(hx,hy,12*k*(1+.04*Math.sin(t*6)),0,7);g.fill();
  for(let i=0;i<5;i++){const a=t*2.4+i*1.26,r1=13*k,r2=(22+Math.sin(t*7+i)*4)*k;g.strokeStyle='#ffd54a';g.lineWidth=1.4;g.shadowColor='#ff8a2a';g.shadowBlur=8;g.beginPath();g.moveTo(hx+Math.cos(a)*r1,hy+Math.sin(a)*r1);g.lineTo(hx+Math.cos(a+.2)*(r1+r2)/2+3,hy+Math.sin(a+.2)*(r1+r2)/2);g.lineTo(hx+Math.cos(a)*r2,hy+Math.sin(a)*r2);g.stroke();}g.shadowBlur=0;
  for(const dx of [-13,13])box(g,x+dx,y+13,2.5,2.5,24,'#5a2a30','#2a1014');}
 const [lx,ly]=ISO(x,y+26,0);label(g,l,lx,ly+4);}
function bridge(g,t){const R0=58,L=7;const P=[];for(let i=0;i<6;i++){const a=(30+60*i)*Math.PI/180;P.push([Math.cos(a)*R0,Math.sin(a)*R0]);}
 const B=P.map(([x,y])=>ISO(x,y,0)),T=P.map(([x,y])=>ISO(x,y,L));g.fillStyle='#120c2e';for(let i=0;i<6;i++){const j=(i+1)%6;if(P[i][1]+P[j][1]<0)continue;poly(g,[B[i],B[j],T[j],T[i]]);g.fill();}
 for(let i=0;i<6;i++){const j=(i+1)%6;if(P[i][1]+P[j][1]<0)continue;const mx=(B[i][0]+B[j][0])/2,my=(B[i][1]+B[j][1])/2-L*K/2;g.fillStyle='#ffd54a';g.fillRect(mx-6*K,my-1,12*K,2);}
 g.fillStyle=lin(g,0,T[4][1],0,T[1][1],['#3a2e7a','#221a52']);poly(g,T);g.fill();
 g.save();poly(g,T);g.clip();g.strokeStyle='rgba(255,213,74,.18)';g.lineWidth=1;for(const r of [18,34,48]){const [a,b]=ISO(0,0,L);g.beginPath();g.ellipse(a,b,r*K,r*.5*K,0,0,7);g.stroke();}g.restore();
 g.strokeStyle='#ffd54a';g.lineWidth=2;g.shadowColor='#ffb020';g.shadowBlur=10;poly(g,T);g.stroke();g.shadowBlur=0;
 // tavolo olografico con la mappa della galassia
 const [px,py]=ISO(0,0,L);g.save();g.translate(px,py);g.scale(1,.5);g.fillStyle='#2c2258';g.beginPath();g.arc(0,0,13*K,0,7);g.fill();g.strokeStyle='#5ff1ff';g.lineWidth=2;g.stroke();g.restore();
 const [hx,hy]=ISO(0,0,L+36);g.save();g.globalCompositeOperation='lighter';g.fillStyle='rgba(95,241,255,.10)';g.beginPath();g.moveTo(px-11*K,py);g.lineTo(hx-24*K,hy);g.lineTo(hx+24*K,hy);g.lineTo(px+11*K,py);g.fill();
 g.strokeStyle='rgba(127,243,255,.85)';g.lineWidth=1.2;g.beginPath();g.ellipse(hx,hy,22*K,7*K,0,0,7);g.stroke();
 for(let q=0;q<26;q++){const a=q*.5+t*.4,r=(3+q*.75)*K;g.fillStyle=q%5?'rgba(191,246,255,.8)':'rgba(255,61,158,.9)';g.fillRect(hx+Math.cos(a)*r,hy+Math.sin(a)*r*.32,1.6,1.6);}
 glow(g,hx,hy,6*K,'#ffffff','cc');g.restore();
 return L;}
function bubble(g,x,y,txt,al){g.save();g.globalAlpha=al;g.font="12px 'Russo One',system-ui";const s=txt.length>26?txt.slice(0,25)+'…':txt,w=g.measureText(s).width+18,h=24;const bx=x-w/2,by=y-h;
 g.fillStyle='rgba(0,0,0,.35)';g.beginPath();g.roundRect(bx+2,by+3,w,h,9);g.fill();g.fillStyle='#fff';g.beginPath();g.roundRect(bx,by,w,h,9);g.fill();g.beginPath();g.moveTo(x-6,by+h-1);g.lineTo(x,by+h+7);g.lineTo(x+6,by+h-1);g.fill();
 g.fillStyle='#14082a';g.textAlign='center';g.textBaseline='middle';g.fillText(s,x,by+h/2+1);g.restore();}
let lastT=performance.now();
function frame(now){if(!cv||!cv.isConnected||curScreen!=='sGuild'){GF.raf=0;return;}GF.raf=requestAnimationFrame(frame);if(!W)fit();const dt=Math.min(.05,(now-lastT)/1000);lastT=now;const t=(now-GF.t0)/1000;const g=cv.getContext('2d');g.setTransform(D,0,0,D,0,0);
 space(g,t);deck(g,t);
 const rooms=GF.lots.filter(l=>l.id!=='conf').sort((p,q)=>lotPos(p)[1]-lotPos(q)[1]);
 for(const l of rooms)if(lotPos(l)[1]<0)room(g,l,t);
 const L=bridge(g,t);
 const A=GF.av;for(const a of A){if(!a.tx||Math.hypot(a.tx-a.x,a.ty-a.y)<2){const an=a.i*1.256+(Math.random()-.5)*1.1,r=22+Math.random()*24;a.tx=Math.cos(an)*r;a.ty=Math.sin(an)*r;}
  let dx=a.tx-a.x,dy=a.ty-a.y,ll=Math.hypot(dx,dy)||1,vx=dx/ll*13,vy=dy/ll*13;
  for(const b of A){if(b===a)continue;const ex=a.x-b.x,ey=(a.y-b.y)*2,d=Math.hypot(ex,ey);if(d<26&&d>0){vx+=ex/d*(26-d)*2.2;vy+=ey/d*(26-d)*1.1;}}
  a.x+=vx*dt;a.y+=vy*dt;const rr=Math.hypot(a.x,a.y);if(rr>48){a.x*=48/rr;a.y*=48/rr;}a.ph+=dt*8;if(a.st>0)a.st-=dt;}
 const drawAv=a=>{const [ax,ay]=ISO(a.x,a.y,L),s=0.25*K;g.globalAlpha=a.m.on?1:.55;const _=0,bob=Math.abs(Math.sin(a.ph))*2.5*K;
  g.save();g.translate(ax,ay);g.scale(1,.36);glow(g,0,0,16*K,a.m.me?'#ff8a2a':'#5ff1ff','77');g.fillStyle='rgba(0,0,0,.5)';g.beginPath();g.arc(0,0,10*K,0,7);g.fill();g.restore();
  const im=gfImg(a.m);if(im.complete&&im.naturalWidth)g.drawImage(im,ax-60*s,ay-138*s-bob,120*s,150*s);
  g.font="9px 'Russo One',system-ui";const w=g.measureText(a.m.n).width+10;g.fillStyle=a.m.me?'rgba(255,138,42,.92)':'rgba(14,8,34,.82)';g.beginPath();g.roundRect(ax-w/2,ay+5*K,w,13,6);g.fill();
  g.fillStyle=a.m.me?'#2a0e00':'#fff';g.textAlign='center';g.textBaseline='middle';g.fillText(a.m.n,ax,ay+5*K+7);
  g.globalAlpha=1;if(a.st>0)bubble(g,ax,ay-138*s-bob-6,a.say,Math.min(1,a.st));};
 A.slice().sort((p,q)=>p.y-q.y).forEach(drawAv);
 for(const l of rooms)if(lotPos(l)[1]>=0)room(g,l,t);
 rail(g,t);
 if(GF.sel){const [x,y]=lotPos(GF.sel),T=[[x-34,y-24],[x+34,y-24],[x+34,y+24],[x-34,y+24]].map(([a,b])=>ISO(a,b,0));g.strokeStyle='#ffd54a';g.lineWidth=2.5;g.setLineDash([5,4]);g.lineDashOffset=-t*12;poly(g,T);g.stroke();g.setLineDash([]);}
 const vg=g.createRadialGradient(W/2,H*.5,Math.min(W,H)*.35,W/2,H*.5,Math.max(W,H)*.75);vg.addColorStop(0,'rgba(0,0,0,0)');vg.addColorStop(1,'rgba(0,0,0,.5)');g.fillStyle=vg;g.fillRect(0,0,W,H);}
function gfBind(){cv.addEventListener('click',e=>{const r=cv.getBoundingClientRect(),mx=e.clientX-r.left,my=e.clientY-r.top;let best=null,bd=1e9;
 for(const l of GF.lots){if(l.id==='conf')continue;const [x,y]=lotPos(l),[sx,sy]=ISO(x,y,10),d=Math.hypot(sx-mx,sy-my);if(d<bd){bd=d;best=l;}}gfSel(bd<44*K?best:null);});}

// ---------------- interfaccia ----------------
function gfLots(){const L=gLt(GD.g);GF.lots=GLOTS.map(l=>{const o=GF.lots.find(x=>x.id===l.id)||{};return Object.assign(o,l,{own:l.id==='conf'||L.has(l.id)});});if(GF.sel)GF.sel=GF.lots.find(l=>l.id===GF.sel.id)||null;}
function gfWk(){if(!S.gwk||S.gwk.w!==gWeek())S.gwk={w:gWeek(),got:{}};return S.gwk;}
function gfBody(){const g=GD.g,t=GF.tab,dd=gDay(),L=gLvl(g.xp||0),wk=(g.mw|0)===gWeek();
 if(t==='mis'){const W=gfWk(),chest=Math.round(afkRate()*30*(1+L.lv*0.1)),cn=gChestN(L.lv);
  return `<div class="gfSec">Attività di oggi</div><div class="gfDay">
   <button class="card ${dd.chk?'done':''}" ${dd.chk?'disabled':''} onclick="gCheckIn()">${icoSvg('regen',28)}<b>Presenza</b><small>${dd.chk?'Fatto ✓':'+40 XP gilda'}</small></button>
   <button class="card ${dd.ch?'done':''}" ${dd.ch?'disabled':''} onclick="gChest()">${icoSvg('startC',28)}<b>Forziere</b><small>${dd.ch?'Domani ✓':'+'+fmt(chest)+' ◇'+(cn?' +'+cn+' ✦':'')}</small></button></div>
   <div class="gfSec">Missioni della settimana <small>tutta la gilda contribuisce</small></div>`+GMIS.map(m=>{const v=wk?(g[m.f]|0):0,ok=v>=m.p,got=W.got[m.id];
   const rw=[m.bank?'+'+fmt2(m.bank)+' ¢ gilda':'+'+m.xp+' XP gilda',m.me.nuc?'+'+m.me.nuc+' ✦ a testa':'+'+fmt2(m.me.frag)+' ◇ a testa'];
   return `<div class="card gxMi ${ok?'ok':''}"><div class="mIc">${icoSvg(m.ic,34)}</div><div style="flex:1;min-width:0"><b>${m.t}</b><small>${m.d}</small><div class="gxPb"><i style="width:${Math.min(100,v/m.p*100)}%"></i></div><div class="gxRw"><small>${fmt2(Math.min(v,m.p))}/${fmt2(m.p)}</small>${rw.map(r=>`<span>${r}</span>`).join('')}${ok&&!got?`<button class="b3 gold" onclick="gfClaim('${m.id}')">Riscuoti</button>`:got?'<span>✓</span>':''}</div></div></div>`;}).join('')+`<div class="gxNote">Le missioni ripartono ogni lunedì.</div>`;}
 if(t==='bank'){const top=(GD.mem||[]).filter(m=>m.dn>0).sort((a,b)=>b.dn-a.dn).slice(0,5);const nl=10-(dd.nd|0);
  return `<div class="card"><div class="gxVault">${icoSvg('startC',56)}<div><small>CREDITI DELLA GILDA</small><b>${fmt2(g.bank)} ¢</b></div></div>
   <p class="gfP">Dona per costruire le sale della fortezza: ogni ◇ vale 1 ¢, ogni ✦ vale ${NUC_C} ¢. Le donazioni fanno salire anche il livello della gilda.</p>
   <div class="gxDon"><button class="b3 cyan" onclick="gfDon('f',1000)">1.000 ◇<small>+1.000 ¢</small></button><button class="b3 cyan" onclick="gfDon('f',5000)">5.000 ◇<small>+5.000 ¢</small></button><button class="b3 red" ${nl<=0?'disabled':''} onclick="gfDon('n',1)">1 ✦<small>${nl>0?'+'+NUC_C+' ¢ · '+nl+'/10':'domani'}</small></button></div>
   <div class="gfSec" style="margin-top:14px">I più generosi</div><div class="gxTop3">${top.length?top.map((m,i)=>`<div>${['🥇','🥈','🥉','4°','5°'][i]}<img src="${gfImg({uid:m._id,cq:m.cq||'',me:m._id===FB.uid}).src}"><b>${esc(m.n||'Custode')}</b><em>${fmt2(m.dn)} ¢</em></div>`).join(''):'<p class="gfP">Nessuna donazione ancora: inizia tu!</p>'}</div></div>`;}
 if(t==='road'){const lead=isLead();
  return `<div class="gfSec">Sale della fortezza <small>${lead?'tocca per costruire':'le costruiscono capo e vice'}</small></div>`+GF.lots.filter(l=>l.id!=='conf').map(l=>`<div class="card gfLot ${l.own?'own':''}" style="--rc:${RC[l.id]}"><span class="gfLi">${RI[l.id]}</span><div style="flex:1;min-width:0"><b>${l.n}</b><small>${l.d}</small></div>${l.own?'<em>✓ Attiva</em>':lead?`<button class="b3 ${g.bank>=l.c?'cyan':''}" onclick="gfBuy('${l.id}')">${fmt2(l.c)} ¢</button>`:`<em class="lk">🔒 ${fmt2(l.c)} ¢</em>`}</div>`).join('')+
   `<div class="gfSec" style="margin-top:14px">Percorso della gilda <small>sale con il livello</small></div><div class="gxRoad">${GROAD.map(([l,ic,n])=>{const s=l<=L.lv?'got':(GROAD.find(r=>r[0]>L.lv)||[])[0]===l?'next':'lock';return `<div class="gxNd ${s}">${icoSvg(ic,44)}<b>${n}</b><small>${s==='got'?'✓ Sbloccato':'Livello '+l}</small></div>`;}).join('')}</div>`;}
 const R2={capo:'👑 Capo',vice:'⭐ Vice',membro:'Membro'},boss=g.own===FB.uid;
 return GD.mem.map(m=>{const me=m._id===FB.uid,on=me||(m.a&&Date.now()-Date.parse(m.a)<600000);return `<div class="card gxMi gfMem"><img src="${gfImg({uid:m._id,cq:m.cq||'',me}).src}"><div style="flex:1;min-width:0"><b>${esc(m.n||'Custode')}${me?' <small>TU</small>':''}</b><small>${R2[m.r]||'Membro'} · Lv ${m.pl||1} · ${on?'<i class="gfOn"></i>online':'offline'}</small><small>${fmt2(m.xp||0)} XP · ${fmt2(m.dn||0)} ¢ donati</small></div>${boss&&!me?`<button class="gMb" onclick="gManage('${m._id}')">⋯</button>`:''}</div>`;}).join('')+
  `<div class="gBtns">${boss?`<button class="paB" onclick="gEditForm()">✎ Modifica gilda</button>`:''}<button class="paB ghost" onclick="gLeaveAsk()">Lascia la gilda</button></div>`;}
function gfHead(){const g=GD.g,f=FACS[S.fac]||FACS.nucleo,L=gLvl(g.xp||0);
 return `<button class="gxBack" onclick="go('sHome')">‹</button><div class="gxTt"><small>${esc(f.n.toUpperCase())} · [${esc(g.tag)}]</small><b>${gCrest(g.em,g.col,28)}<span class="gfNm">${esc(g.n)}</span> <span class="gxLv">LV ${L.lv}</span></b></div>
  <div class="gxPills"><span class="pill frag">◇ ${fmt(S.frag)}</span><span class="pill" style="color:#7ff3ff">${fmt2(g.bank)} ¢</span></div>`;}
function gfXp(){const L=gLvl(GD.g.xp||0),on=GF.av.filter(a=>a.m.on).length;return `LV ${L.lv}<i><b style="width:${L.lv>=G_MAX?100:100*L.cur/L.need}%"></b></i>${L.lv>=G_MAX?'MAX':fmt(L.cur)+'/'+fmt(L.need)}<span class="gfOnN"><i class="gfOn"></i>${on}</span>`;}
function gfRender(){const s=gScreen();s.classList.add('gfx');gfLots();gfAvatars();
 if(!s.querySelector('#gfCv')){s.innerHTML=`<div class="gxTop" id="gfHead"></div><div class="gxScroll"><div class="gxStage" id="gfStage"><canvas id="gfCv"></canvas><div class="gxXp" id="gfXp"></div>
   <div class="gxSheet" id="gfSheet"></div><div class="gxSay"><input id="gfIn" maxlength="120" placeholder="Parla sul ponte di comando…" onkeydown="if(event.key==='Enter')gfSend()"><button onclick="gfSend()">➤</button></div></div>
   <div class="gxTabs">${[['mis','warlord','Missioni'],['bank','coins','Banca'],['road','skip','Fortezza'],['mem','troopCap','Membri']].map(([k,ic,n])=>`<button data-t="${k}" onclick="gfTab('${k}')">${icoSvg(ic,20)}${n}</button>`).join('')}</div><div id="gfBody"></div></div>`;
  cv=$('gfCv');stg=$('gfStage');W=0;gfBind();}
 $('gfHead').innerHTML=gfHead();$('gfXp').innerHTML=gfXp();$('gfBody').innerHTML=gfBody();s.querySelectorAll('.gxTabs button').forEach(b=>b.classList.toggle('on',b.dataset.t===GF.tab));gfSel(GF.sel);gfStart();}
function gfStart(){if(!GF.raf&&cv&&cv.isConnected){GF.raf=requestAnimationFrame(frame);}
 if(!GF.poll)GF.poll=setInterval(async()=>{if(curScreen!=='sGuild'){clearInterval(GF.poll);GF.poll=0;return;}try{await gChatLoad();gfChat();}catch(e){}},4000);}
function gfSel(l){GF.sel=l;const s=$('gfSheet');if(!s)return;if(!l){s.classList.remove('on');return;}const g=GD.g,lead=isLead();
 s.style.setProperty('--rc',RC[l.id]);s.innerHTML=`<div class="gfLi">${l.id==='conf'?'🛰':RI[l.id]}</div><div style="min-width:0"><b>${l.n}</b><small>${l.d}</small></div>${l.own?'<em class="gfOk">✓ Attiva</em>':lead?`<button class="b3 ${g.bank>=l.c?'cyan':''}" onclick="gfBuy('${l.id}')">${fmt2(l.c)} ¢</button>`:`<em class="gfOk lk">🔒 ${fmt2(l.c)} ¢</em>`}`;s.classList.add('on');}
window.gfTab=t=>{GF.tab=t;try{sfx('click');}catch(e){}gfRender();};
// ---------------- azioni ----------------
function gfSys(tx){fsReq('/guilds/'+S.guild.id+'/c',{method:'POST',body:JSON.stringify({fields:fsObj({n:'Gilda',uid:'sys',tx,t:fsNow()})})}).then(r=>{try{GF.seen[r.name.split('/').pop()]=1;}catch(e){}}).catch(()=>{});}
async function fsCommitIf(path,raw,o){const fields=fsObj(o);return fsReq(':commit',{method:'POST',body:JSON.stringify({writes:[{update:{name:FSN+path,fields},updateMask:{fieldPaths:Object.keys(o)},currentDocument:{updateTime:raw.updateTime}}]})});}
window.gfSend=async()=>{const i=$('gfIn');if(!i)return;const tx=i.value.trim();if(!tx)return;i.value='';gfSay(FB.uid,tx);
 try{const r=await fsReq('/guilds/'+S.guild.id+'/c',{method:'POST',body:JSON.stringify({fields:fsObj({n:S.prof.name,uid:FB.uid,tx:tx.slice(0,160),t:fsNow()})})});try{GF.seen[r.name.split('/').pop()]=1;}catch(e){}sfx('click');}catch(e){toast('Messaggio non inviato');}};
window.gfDon=async(k,n)=>{if(GF.busy)return;const d=gDay(),gid=S.guild.id;let cr;
 if(k==='f'){if(S.frag<n){toast('Servono '+fmt(n)+' ◇');return;}S.frag-=n;cr=n;}else{if((d.nd|0)>=10)return;if(S.nuc<n){toast('Non hai nuclei');return;}S.nuc-=n;d.nd=(d.nd|0)+n;cr=n*NUC_C;}
 save();GF.busy=1;try{await fsInc('/guilds/'+gid,{bank:cr,md:(GD.g.mw|0)===gWeek()?cr:0});await fsInc('/guilds/'+gid+'/m/'+FB.uid,{dn:cr});
  GD.g.bank=(GD.g.bank|0)+cr;GD.g.md=(GD.g.md|0)+cr;const me=GD.mem.find(m=>m._id===FB.uid);if(me)me.dn=(me.dn|0)+cr;
  gfSay(FB.uid,'Ho donato '+fmt2(cr)+' ¢! 💰');sfx('coin');toast('💰 +'+fmt2(cr)+' ¢ nella banca della gilda');await gAddXp(Math.max(10,Math.round(cr/20)));}
 catch(e){if(k==='f')S.frag+=n;else{S.nuc+=n;d.nd-=n;}save();toast('📡 Donazione non riuscita, riprova');}finally{GF.busy=0;gfRender();try{renderHome();}catch(e){}}};
window.gfClaim=async id=>{const m=GMIS.find(x=>x.id===id),W=gfWk(),g=GD.g;if(!m||W.got[id]||(g[m.f]|0)<m.p)return;W.got[id]=1;
 if(m.me.nuc)S.nuc+=m.me.nuc;if(m.me.frag){S.frag+=m.me.frag;S.st.fragTot+=m.me.frag;}save();sfx('badge');
 modal(`<div class="accBox">${icoSvg(m.ic,64)}<div class="goTag">MISSIONE DI GILDA COMPLETATA</div><div class="ru" style="font-size:24px">${m.t}</div><div class="accOk" style="font-size:18px">${m.me.nuc?'+'+m.me.nuc+' ✦':'+'+fmt2(m.me.frag)+' ◇'}</div><button class="b3 red goMain" onclick="hideModal()">Ritira</button></div>`);
 try{const raw=await fsReq('/guilds/'+S.guild.id),cur=fsDoc(raw),mg=String(cur.mg||'');if(mg.indexOf(id)<0&&(cur.mw|0)===gWeek()){const o={mg:mg+id};if(m.bank)o.bank=(cur.bank|0)+m.bank;await fsCommitIf('/guilds/'+S.guild.id,raw,o);Object.assign(GD.g,o);if(m.xp)await gAddXp(m.xp);
   gfSys('🏆 Missione «'+m.t+'» completata'+(m.bank?': +'+fmt2(m.bank)+' ¢ nella banca':''));}}catch(e){}
 gfRender();};
window.gfBuy=async id=>{if(GF.busy)return;const l=GLOTS.find(x=>x.id===id);if(!l||!isLead())return;GF.busy=1;
 try{const raw=await fsReq('/guilds/'+S.guild.id),cur=fsDoc(raw),L=gLt(cur);if(L.has(id)){toast('Sala già costruita');}else if((cur.bank|0)<l.c){toast('Servono '+fmt2(l.c-(cur.bank|0))+' ¢ in più');}
  else{L.add(id);const o={bank:(cur.bank|0)-l.c,lt:[...L].join(',')};await fsCommitIf('/guilds/'+S.guild.id,raw,o);Object.assign(GD.g,o);S.guild.lt=o.lt;save();sfx('badge');
   gfSys('🏗 '+S.prof.name+' ha costruito: '+l.n);
   modal(`<div class="accBox"><div style="font-size:52px">${RI[id]}</div><div class="goTag">NUOVA SALA NELLA FORTEZZA</div><div class="ru" style="font-size:24px">${l.n}</div><p class="small">${l.d}</p><button class="b3 red goMain" onclick="hideModal()">Grande!</button></div>`);}}
 catch(e){toast(String(e.message||'').indexOf('FAILED_PRECONDITION')>=0||String(e.message).indexOf('400')>=0?'La banca è cambiata, riprova':'📡 Riprova tra poco');}finally{GF.busy=0;gfRender();}};
// ---------------- aggancio al sistema delle gilde ----------------
const _gr=gRender;gRender=function(){const s=gScreen();if(S.guild&&S.guild.id&&GD.g&&S.guild.id===GD.g._id){try{gfRender();return;}catch(e){console.log('gf',e);}}
 s.classList.remove('gfx');if(s.querySelector('#gfCv'))s.innerHTML='';return _gr.apply(this,arguments);};
const _gf=gRefresh;gRefresh=async function(){const r=await _gf.apply(this,arguments);try{const g=GD.g;if(g&&S.guild&&S.guild.id){S.guild.lt=g.lt||'';save();
  if((g.mw|0)!==gWeek()){try{const raw=await fsReq('/guilds/'+S.guild.id),cur=fsDoc(raw);if((cur.mw|0)!==gWeek()){const o={mw:gWeek(),mk:0,mb:0,mr:0,md:0,mg:''};await fsCommitIf('/guilds/'+S.guild.id,raw,o);Object.assign(GD.g,o);}else Object.assign(GD.g,cur);}catch(e){}}
  let cq='';try{cq=JSON.stringify(capS().eq||{});}catch(e){}const me=GD.mem.find(m=>m._id===FB.uid);if(me&&me.cq!==cq){me.cq=cq;fsPatch('/guilds/'+S.guild.id+'/m/'+FB.uid,{cq}).catch(()=>{});}
  await gChatLoad();gfChat();if(curScreen==='sGuild')gRender();}}catch(e){}return r;};

})();

(function(){const s=document.createElement('style');s.id='v18css';s.textContent=`
/* ---- FAZIONI ---- */
#facPick{position:fixed;inset:0;z-index:9000;background:radial-gradient(ellipse at 50% 0,#2a1a5a,#05020e 70%);display:flex;flex-direction:column;gap:10px;padding:calc(16px + env(safe-area-inset-top)) 14px calc(14px + env(safe-area-inset-bottom));overflow:auto;animation:fpIn .5s ease-out}
@keyframes fpIn{from{opacity:0}}
.fpTop{text-align:center}.fpTop small{font-size:11px;letter-spacing:3px;color:#ffd54a;font-weight:700}.fpTop b{display:block;font-family:'Russo One',sans-serif;font-size:26px;margin:4px 0}.fpTop p{margin:0;font-size:13px;color:#ffffffb8}
.fpList{display:flex;flex-direction:column;gap:10px;flex:1}
.fpCard{display:flex;gap:12px;align-items:center;text-align:left;padding:12px;border-radius:6px;cursor:pointer;color:#fff;font-family:inherit;
 background:linear-gradient(100deg,color-mix(in srgb,var(--fc2) 85%,#000),#0b0716 70%);border:2px solid #ffffff1c;box-shadow:inset 0 0 0 1px #000,0 4px 0 #000;transition:transform .15s,border-color .15s;clip-path:polygon(0 10px,10px 0,100% 0,100% calc(100% - 10px),calc(100% - 10px) 100%,0 100%)}
.fpCard.on{border-color:var(--fc);transform:scale(1.02);box-shadow:inset 0 0 0 1px #000,0 4px 0 #000,0 0 22px color-mix(in srgb,var(--fc) 50%,transparent)}
.fpCr{flex:none;filter:drop-shadow(0 4px 0 #000)}
.fpTx b{display:block;font-family:'Russo One',sans-serif;font-size:18px;color:var(--fc)}.fpTx i{display:block;font-size:12px;color:#fff;margin:2px 0 4px}.fpTx p{margin:0;font-size:12px;line-height:1.35;color:#ffffffa8}
.fpPerk{display:inline-block;margin-top:6px;font-size:11px;font-weight:800;letter-spacing:.5px;padding:3px 8px;background:#000;border:1px solid var(--fc);color:var(--fc);text-transform:uppercase}
.fpGo{--fc:#ff3d6e}.fpGo:disabled{opacity:.45}
.facWel{display:flex;flex-direction:column;align-items:center;gap:6px;text-align:center}.facWel .crest{filter:drop-shadow(0 6px 0 #000);animation:brIn .7s ease-out}
.facWel small{font-size:11px;letter-spacing:3px;color:var(--fc);font-weight:800}.facWel>b{font-family:'Russo One',sans-serif;font-size:24px}.facWel>i{font-size:13px;color:#ffffffc0}
.facPerkBig{width:100%;padding:10px;background:#000a;border:2px solid var(--fc);clip-path:polygon(0 8px,8px 0,100% 0,100% calc(100% - 8px),calc(100% - 8px) 100%,0 100%)}.facPerkBig span{display:block;font-size:10px;letter-spacing:2px;color:#ffffff99;text-transform:uppercase}.facPerkBig b{display:block;font-family:'Russo One',sans-serif;font-size:18px;color:var(--fc)}.facPerkBig em{font-size:12px;font-style:normal}
#hFac{display:inline-flex;align-items:center;gap:3px;font:800 10px/1 sans-serif;letter-spacing:1px;margin-left:6px;vertical-align:middle}#hFac .crest{flex:none}
#hAv.hasShip{background:radial-gradient(circle at 50% 60%,#2a2070,#0c0820);overflow:visible;padding:0}#hAv .hShip{width:100%;height:100%;display:block;border-radius:inherit}
.cuBuy{background:linear-gradient(180deg,#ffd54a,#ff9a1a)!important;color:#2a1400!important;font-weight:800}
.skin.prem.rM{--rc:#ff3d6e}
/* ---- GILDA ---- */
#sGuild{gap:10px;padding-bottom:24px}
.gTopBar{display:flex;align-items:center;gap:10px}.gBack{width:42px;height:42px;border-radius:10px;border:2px solid #ffffff22;background:#120c2a;color:#fff;font-size:26px;line-height:1;cursor:pointer}
.gTT{flex:1}.gTT small{font-size:10px;letter-spacing:2px;color:var(--fc);font-weight:800}.gTT b{display:block;font-family:'Russo One',sans-serif;font-size:22px}
.gHero{display:flex;gap:12px;align-items:center;padding:14px;background:linear-gradient(110deg,color-mix(in srgb,var(--gc,var(--fc)) 30%,#0b0716),#0b0716 75%);border:2px solid color-mix(in srgb,var(--gc,var(--fc)) 60%,transparent);box-shadow:inset 0 0 0 1px #000,0 4px 0 #000;clip-path:polygon(0 12px,12px 0,100% 0,100% calc(100% - 12px),calc(100% - 12px) 100%,0 100%)}
.gHero.none{--gc:var(--fc)}.gHeroTx{flex:1;min-width:0}.gHeroTx small{font-size:11px;color:#ffffffa8;font-weight:700;letter-spacing:.5px}.gHeroTx b{display:block;font-family:'Russo One',sans-serif;font-size:22px;margin:2px 0 6px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.gHeroTx p{margin:0;font-size:13px;color:#ffffffb8}
.gCrest{flex:none;display:flex;align-items:center;justify-content:center;background:linear-gradient(180deg,var(--gc),color-mix(in srgb,var(--gc) 30%,#000));clip-path:polygon(50% 0,100% 14%,100% 55%,50% 100%,0 55%,0 14%);position:relative}
.gCrest:before{content:'';position:absolute;inset:3px;background:linear-gradient(180deg,#1a1230,#05020e);clip-path:inherit}.gCrest span{position:relative;filter:drop-shadow(0 2px 0 #000)}
.gLv{display:flex;align-items:center;gap:6px}.gLv span{font:800 12px/1 'Russo One',sans-serif;background:#000;border:1px solid var(--gc,var(--fc));padding:3px 6px;color:var(--gc,var(--fc))}.gLv div{flex:1;height:8px;background:#000;border:1px solid #ffffff22}.gLv i{display:block;height:100%;background:var(--gc,var(--fc))}.gLv em{font-size:10px;font-style:normal;color:#ffffffa0}
.gTabs{display:flex;gap:4px;background:#000;padding:3px;border:1px solid #ffffff1a}.gTabs button{flex:1;border:0;padding:10px 4px;background:transparent;color:#ffffff99;font:800 12px/1 sans-serif;cursor:pointer}.gTabs button.on{background:var(--fc);color:#05020e}
.gBody{display:flex;flex-direction:column;gap:8px}
.gSec{font-family:'Russo One',sans-serif;font-size:13px;letter-spacing:1px;color:#fff;margin-top:4px}.gSec small{font-family:sans-serif;font-size:11px;color:#ffffff80;letter-spacing:0;margin-left:6px}
.gActs{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.gAct{display:flex;flex-direction:column;align-items:flex-start;gap:2px;padding:10px;text-align:left;background:#120c2a;border:2px solid #ffffff1c;border-bottom:4px solid #000;color:#fff;font-family:inherit;cursor:pointer}
.gAct span{font-size:22px;color:var(--fc)}.gAct b{font-size:13px}.gAct small{font-size:11px;color:#ffffffa8}.gAct.chest{border-color:#ffd54a66}.gAct.done{opacity:.55}
.gPerks{display:flex;flex-direction:column;gap:4px}.gPerk{display:flex;align-items:center;gap:8px;padding:7px 10px;background:#0b0716;border-left:3px solid #ffffff22;font-size:12px;color:#ffffff70}.gPerk b{flex:1;font-weight:600}.gPerk em{font-style:normal;font-weight:800;font-size:11px}
.gPerk.on{border-left-color:var(--fc);color:#fff;background:linear-gradient(90deg,color-mix(in srgb,var(--fc) 16%,transparent),#0b0716)}.gPerk.on em{color:var(--fc)}
.gDesc{font-size:13px;color:#ffffffc0;padding:8px 10px;background:#0b0716;border-left:3px solid var(--fc)}
.gBtns{display:flex;gap:8px;margin-top:6px}
.gRow2{display:flex;gap:8px}.gRow2 input{flex:1;min-width:0;background:#0b0716;border:2px solid #ffffff22;color:#fff;padding:10px;font-size:14px}.gNew{border:0;background:var(--fc);color:#05020e;font-weight:800;padding:0 14px;cursor:pointer}
.gList{display:flex;flex-direction:column;gap:6px}
.gItem{display:flex;gap:10px;align-items:center;padding:10px;background:#120c2a;border:1px solid #ffffff1a;border-bottom:3px solid #000}.gIt{flex:1;min-width:0}.gIt b{display:block;font-size:14px}.gIt b small{color:#ffffff88}.gIt span{font-size:11px;color:var(--fc);font-weight:700}.gIt i{display:block;font-size:11px;color:#ffffff99;font-style:normal;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.gItem button{border:0;background:var(--fc);color:#05020e;font-weight:800;padding:9px 12px;cursor:pointer}.gItem button:disabled{background:#333;color:#888}
.gMem{display:flex;flex-direction:column;gap:5px}.gM{display:flex;align-items:center;gap:8px;padding:8px;background:#120c2a;border:1px solid #ffffff14}.gM.me{border-color:var(--fc)}
.gMp{width:22px;text-align:center;font:800 12px/1 'Russo One',sans-serif;color:#ffffff80}.gM .dlbAv{position:relative}.gOn{position:absolute;right:-2px;bottom:-2px;width:9px;height:9px;border-radius:50%;background:#7dff6a;box-shadow:0 0 0 2px #120c2a}
.gMt{flex:1;min-width:0}.gMt b{display:block;font-size:13px}.gMt b small{color:var(--fc)}.gMt span{font-size:11px;color:#ffffff99}.gMx{text-align:right}.gMx b{display:block;font:800 13px/1 'Russo One',sans-serif}.gMx small{font-size:9px;color:#ffffff80}
.gMb{border:1px solid #ffffff33;background:transparent;color:#fff;width:30px;height:30px;cursor:pointer}
.gChat{display:flex;flex-direction:column;gap:6px;max-height:52vh;overflow:auto;padding:4px}
.gC{align-self:flex-start;max-width:80%;background:#1a1236;border:1px solid #ffffff14;padding:6px 9px}.gC b{font-size:11px;color:var(--fc)}.gC p{margin:2px 0 0;font-size:13px;word-wrap:break-word}.gC small{font-size:9px;color:#ffffff70}
.gC.me{align-self:flex-end;background:color-mix(in srgb,var(--fc) 22%,#120c2a)}
.gSend{display:flex;gap:6px;position:sticky;bottom:0}.gSend input{flex:1;min-width:0;background:#0b0716;border:2px solid #ffffff22;color:#fff;padding:11px;font-size:14px}.gSend button{border:0;background:var(--fc);color:#05020e;font-size:18px;width:48px;cursor:pointer}
.gForm{display:flex;flex-direction:column;gap:8px;text-align:left}.gForm label{display:flex;flex-direction:column;gap:3px;font-size:11px;color:#ffffffa8;font-weight:700;letter-spacing:.5px}
.gForm input{background:#0b0716;border:2px solid #ffffff22;color:#fff;padding:10px;font-size:14px}.gFPrev{display:flex;justify-content:center}.gFl{font-size:11px;color:#ffffffa8;font-weight:700}
.gEmb,.gCol{display:flex;flex-wrap:wrap;gap:6px}.gEmb button{width:40px;height:40px;font-size:20px;background:#120c2a;border:2px solid #ffffff1a;cursor:pointer}.gEmb button.on{border-color:#ffd54a}
.gCol button{width:30px;height:30px;border:3px solid #000;cursor:pointer}.gCol button.on{outline:3px solid #fff}
.guildCard{cursor:pointer}.gHc{display:flex;align-items:center;gap:12px;padding:10px 14px;background:linear-gradient(110deg,#1a1236,#0b0716);border:2px solid #ffffff1c;border-bottom:4px solid #000;border-radius:16px;min-height:44px}
.gHc>div{flex:1;min-width:0}.gHc b{display:block;font-family:'Russo One',sans-serif;font-size:16px}.gHc b small{font-family:sans-serif;color:#ffffff88;font-size:12px}.gHc>div>small{font-size:12px;color:#ffffffa8}.gHi{font-size:30px}
.gTodo{min-width:22px;height:22px;border-radius:11px;background:#ff2d6f;color:#fff;font:800 12px/22px sans-serif;text-align:center;animation:mlPulse 1.6s infinite}
/* ---- PROFILO: carta del giocatore ---- */
#profHero.pcCard{position:relative;border-radius:0;padding:0 0 12px;text-align:left;overflow:visible;background:#0d0a1c;border:2px solid #000;box-shadow:0 0 0 2px var(--fr),0 6px 0 #000,inset 0 0 0 1px #ffffff14;clip-path:none}
.pcBan{position:relative;height:112px;background-size:cover;background-position:center;border-bottom:2px solid #000}
.pcBan.fac{background:linear-gradient(120deg,var(--fc2),#0d0a1c 80%)}
.pcHatch{position:absolute;inset:0;background:repeating-linear-gradient(135deg,#ffffff08 0 6px,transparent 6px 14px),linear-gradient(180deg,transparent 40%,#0d0a1cdd)}
.pcCr{position:absolute;left:10px;top:8px;filter:drop-shadow(0 3px 0 #000)}
.pcLg{position:absolute;right:10px;top:10px;text-align:right;background:#000c;border:1px solid #ffffff2a;padding:5px 9px}.pcLg b{display:block;font:20px/1 'Russo One',sans-serif}.pcLg span{font-size:10px;font-weight:800;letter-spacing:1px;color:#ffd54a}
.pcMid{display:flex;gap:12px;align-items:flex-end;padding:0 12px;margin-top:-40px;position:relative}
.pcPort{position:relative;width:104px;height:104px;flex:none;background:radial-gradient(circle at 50% 62%,#2a2070,#0a0618 75%);border:4px solid var(--fr);box-shadow:0 0 0 2px #000,0 5px 0 #000;clip-path:polygon(14px 0,calc(100% - 14px) 0,100% 14px,100% calc(100% - 14px),calc(100% - 14px) 100%,14px 100%,0 calc(100% - 14px),0 14px)}
.pcPort canvas{width:100%;height:100%;display:block}
.pcPort.fr-gold,.pcPort.fr-legend,.pcPort.fr-crystal{box-shadow:0 0 0 2px #000,0 5px 0 #000,0 0 18px var(--fr)}
.pcLv{position:absolute;left:0;bottom:0;width:34px;height:30px;background:var(--fr);clip-path:polygon(0 0,100% 30%,100% 100%,0 100%);display:flex;align-items:flex-end;justify-content:flex-start;padding:0 0 3px 5px;box-sizing:border-box}.pcLv b{font:16px/1 'Russo One',sans-serif;color:#0d0a1c}
.pcId{flex:1;min-width:0;padding-bottom:4px}
.pcName{display:block;width:100%;background:transparent;border:0;border-bottom:2px solid #ffffff1a;color:#fff;font:22px/1.1 'Russo One',sans-serif;padding:2px 0;text-transform:uppercase}
.pcTitle{font-size:12px;font-weight:800;letter-spacing:1px;color:var(--fc);text-transform:uppercase;margin-top:5px}
.pcGuild{display:flex;align-items:center;gap:5px;font-size:12px;color:#ffffffb0;margin-top:4px;cursor:pointer}.pcGuild b{color:#fff}
.pcXp{display:flex;align-items:center;gap:8px;margin:12px 12px 0;font:800 11px/1 sans-serif;color:#ffffffa0}.pcXp div{flex:1;height:10px;background:#000;border:1px solid #ffffff22}.pcXp i{display:block;height:100%;background:repeating-linear-gradient(90deg,var(--fc) 0 8px,color-mix(in srgb,var(--fc) 70%,#000) 8px 10px)}
.pcStats{display:grid;grid-template-columns:repeat(4,1fr);gap:0;margin:12px 12px 0;border:2px solid #000;background:#000}
.pcStats>div{display:flex;flex-direction:column;align-items:center;gap:3px;padding:9px 2px;background:#161130;color:var(--fc)}.pcStats>div+div{border-left:2px solid #000}
.pcStats b{font:17px/1 'Russo One',sans-serif;color:#fff}.pcStats b i{font-size:11px;font-style:normal;color:#ffffff70}.pcStats small{font-size:10px;font-weight:700;letter-spacing:.5px;color:#ffffff90;text-transform:uppercase}
.pcEdit{display:block;margin:12px 12px 0;width:calc(100% - 24px);padding:11px;border:2px solid #000;background:linear-gradient(180deg,#2a2250,#1a1438);color:#fff;font:14px/1 'Russo One',sans-serif;letter-spacing:1px;box-shadow:inset 0 1px 0 #ffffff22,0 4px 0 #000;cursor:pointer}
.pcPanel{background:#0d0a1c!important;border:2px solid #000!important;box-shadow:0 0 0 1px #ffffff1a,0 4px 0 #000!important;border-radius:0!important;padding:12px!important;display:flex;flex-direction:column;gap:8px}
.pcPh{font:12px/1 'Russo One',sans-serif;letter-spacing:2px;color:#ffffff80;display:flex;align-items:center;gap:8px}.pcPh:after{content:'';flex:1;height:2px;background:#ffffff14}
.pfRow{display:flex;gap:12px;align-items:center}.pfRow .crest{flex:none;filter:drop-shadow(0 3px 0 #000)}.pfRow b{display:block;font-family:'Russo One',sans-serif;font-size:17px;color:var(--fc)}.pfRow i{display:block;font-size:12px;color:#fff}.pfRow span{display:inline-block;margin-top:5px;font-size:11px;font-weight:800;padding:2px 7px;background:#000;border:1px solid var(--fc);color:var(--fc);text-transform:uppercase}
.pcSmall{border:2px solid #000;background:#1a1438;color:#fff;padding:10px;font-weight:700;font-size:13px;box-shadow:0 3px 0 #000;cursor:pointer}
#profAcc.pcPanel .paHead{margin-top:2px}#profAcc .paLogin{border-radius:0;border:2px solid #000;box-shadow:0 3px 0 #000}#profAcc .paB{border-radius:0}
#sProfile .profStatsC,#sProfile .profBadgesC{background:#0d0a1c;border:2px solid #000;box-shadow:0 0 0 1px #ffffff1a,0 4px 0 #000;border-radius:0}
.profStatsC #pStats>*{border-radius:0!important;background:#161130!important;border:0!important;border-left:3px solid var(--fcx,#45e9ff)!important}
.pcCus{display:flex;flex-direction:column;gap:8px;text-align:left}
.pcBans{display:grid;grid-template-columns:repeat(2,1fr);gap:6px}.pcBans button{height:56px;background-size:cover;background-position:center;border:3px solid #000;position:relative;cursor:pointer;display:flex;align-items:flex-end;padding:0}
.pcBans button span{width:100%;background:#000b;color:#fff;font-size:10px;font-weight:700;padding:3px}.pcBans button.on{outline:3px solid #ffd54a}.pcBans button.lock{filter:grayscale(.85) brightness(.55);cursor:default}
.pcFrs{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}.pcFrs button{display:flex;flex-direction:column;align-items:center;gap:3px;padding:8px 2px;background:#120c2a;border:2px solid #000;color:#fff;font-size:11px;cursor:pointer}.pcFrs button.on{outline:3px solid #ffd54a}.pcFrs button.lock{opacity:.4;cursor:default}.pcFrs small{color:#ffd54a;font-weight:800}
.pcFrs i{width:30px;height:30px;border-width:4px;border-style:solid;box-shadow:0 0 0 2px #000}
.fr-iron{border-color:#8a93a6}.fr-bronze{border-color:#cd7f32}.fr-silver{border-color:#d8e2ee}.fr-gold{border-color:#ffcc33}.fr-crystal{border-color:#7fe7ff}.fr-legend{border-color:#ff4d8a}
.pcFrs i.fr-gold,.pcFrs i.fr-crystal,.pcFrs i.fr-legend{box-shadow:0 0 0 2px #000,0 0 10px currentColor}
.pcTts{display:flex;flex-wrap:wrap;gap:6px}.pcTts button{border:2px solid #000;background:#1a1438;color:#fff;padding:7px 10px;font-size:12px;font-weight:700;cursor:pointer}.pcTts button.on{background:#ffd54a;color:#2a1400}

.shotB.paid{position:relative;border-color:#ffd54a66!important}.shotB.paid em{display:block;font-style:normal;font-size:10px;font-weight:800;color:#ffd54a;margin-top:2px}.shotB.paid.on em{color:#fff}

/* ---- MAESTRIA ---- */
#msPane{display:flex;flex-direction:column;gap:10px}
.msHead{display:flex;gap:12px;align-items:center}
.msLv{width:70px;height:76px;flex:none;display:flex;flex-direction:column;align-items:center;justify-content:center;background:linear-gradient(180deg,#ffd54a,#ff9a1a);clip-path:polygon(50% 0,100% 22%,100% 78%,50% 100%,0 78%,0 22%);color:#2a1400}
.msLv b{font:28px/1 'Russo One',sans-serif}.msLv small{font-size:8px;font-weight:900;letter-spacing:1px}
.msHT{flex:1;min-width:0}.msHT>small{font-size:10px;letter-spacing:2px;color:#ffd54a;font-weight:800}.msHT>b{display:block;font-family:'Russo One',sans-serif;font-size:20px}
.msStars{display:flex;gap:2px;margin:2px 0 4px}.msStars i{font-style:normal;font-size:13px;color:#ffffff22}.msStars i.on{color:#ffd54a;text-shadow:0 0 6px #ffd54a}
.msXp{display:flex;align-items:center;gap:8px}.msXp div{flex:1;height:9px;background:#000;border:1px solid #ffffff22}.msXp i{display:block;height:100%;background:linear-gradient(90deg,#ffd54a,#ff7be5)}.msXp span{font-size:11px;color:#ffffffb0;white-space:nowrap}
.msBon{display:flex;flex-wrap:wrap;gap:6px}.msBon span{font-size:12px;font-weight:700;padding:4px 8px;background:#0008;border:1px solid #ffffff1c}
.msNext{font-size:12px;color:#ffe9a0;background:#ffd54a14;border-left:3px solid #ffd54a;padding:7px 9px}
.msTrack{display:flex;gap:5px;overflow-x:auto;padding:4px 2px 8px;scroll-behavior:smooth}
.msN{flex:0 0 34px;height:46px;display:flex;flex-direction:column;align-items:center;justify-content:center;background:#120c2a;border:1px solid #ffffff14;font-size:10px;color:#ffffff60}
.msN b{font:12px/1 'Russo One',sans-serif}.msN span{font-size:12px;margin-top:2px}.msN.big{border-color:#ffd54a44;flex-basis:44px}
.msN.ok{background:linear-gradient(180deg,#3a2a10,#1a1206);color:#ffd54a;border-color:#ffd54a88}.msN.nx{border:2px solid #fff;color:#fff;box-shadow:0 0 10px #ffffff66}
.msComps{display:flex;flex-direction:column;gap:6px}
.msC{display:flex;gap:10px;align-items:center;padding:9px;background:#120c2a;border:1px solid #ffffff1a;border-left:3px solid var(--cc)}.msC.lock{opacity:.55}
.msCi{font-size:22px;color:var(--cc);width:28px;text-align:center}.msCt{flex:1;min-width:0}.msCt b{display:block;font-size:14px}.msCt b small{font-size:11px;color:#ffffff90;font-weight:600}.msCt i{font-size:12px;font-style:normal;color:var(--cc)}
.msC button{border:0;background:linear-gradient(180deg,#45e9ff,#1a9ab8);color:#05020e;font-weight:800;padding:9px 10px;min-width:84px;cursor:pointer;box-shadow:0 3px 0 #000}.msC button.no{background:#2a2442;color:#ffffff70}.msC em{font-style:normal}
.msAll{display:grid;grid-template-columns:repeat(2,1fr);gap:6px}
.msA{position:relative;display:flex;justify-content:space-between;align-items:center;padding:9px 10px;background:#120c2a;border:1px solid #ffffff1a;color:#fff;font-family:inherit;cursor:pointer;overflow:hidden}
.msA b{font-size:12px}.msA span{font:11px/1 'Russo One',sans-serif;color:#ffd54a}.msA i{position:absolute;left:0;bottom:0;height:2px;background:#ffd54a}.msA.on{border-color:#ffd54a}.msA.lock{opacity:.5}
.msTag{position:absolute;top:6px;left:6px;font:9px/1 'Russo One',sans-serif;color:#ffd54a;background:#000b;padding:3px 5px;border:1px solid #ffd54a55}
.msGo{margin:6px 0;padding:8px 10px;background:#ffd54a10;border:1px solid #ffd54a44;text-align:left}
.msGoT{display:flex;justify-content:space-between;font-size:13px}.msGoT span{color:#ffd54a;font-weight:800}
.msGoB{display:flex;align-items:center;gap:8px;margin-top:4px}.msGoB span{font:12px/1 'Russo One',sans-serif;color:#ffd54a}.msGoB div{flex:1;height:7px;background:#000;border:1px solid #ffffff22}.msGoB i{display:block;height:100%;background:linear-gradient(90deg,#ffd54a,#ff7be5)}
.msGoUp{margin-top:5px;font-size:12px;font-weight:700;color:#7dff6a}

/* ---- INTRO UFFICIALE ---- */
#i3{position:fixed;inset:0;z-index:99991;background:#020008}#i3c{width:100%;height:100%;display:block}
.i3bars i{position:absolute;left:0;right:0;height:7vh;background:#000;z-index:2}.i3bars i:first-child{top:0}.i3bars i:last-child{bottom:0}
#i3cap{position:absolute;left:8%;right:8%;bottom:11vh;z-index:3;text-align:center;pointer-events:none;font:16px/1.4 Georgia,'Times New Roman',serif;font-style:italic;color:#f2ecff;text-shadow:0 2px 8px #000}
#i3cap small{display:block;font:700 10px/1 sans-serif;font-style:normal;letter-spacing:3px;color:#ff7be5;margin-bottom:6px}
#i3s{position:absolute;top:calc(9vh + env(safe-area-inset-top));right:14px;z-index:4;background:#0008;border:1px solid #ffffff44;color:#fff;border-radius:20px;padding:8px 14px;font-size:12px}
#i3snd{position:absolute;left:0;right:0;margin:0 auto;width:max-content;top:calc(9vh + 60px);z-index:4;background:#0009;border:1px solid #ffffff33;color:#fff;border-radius:20px;padding:7px 14px;font-size:12px;pointer-events:none;animation:mlPulse 1.6s infinite}
#i3s{transition:opacity .4s}#i3.out{opacity:0;transition:opacity .6s}
.accDelB{display:block;margin:14px auto 0;background:none;border:0;color:#ff7a8a;font-size:12px;text-decoration:underline;opacity:.8}
`;document.head.appendChild(s);})();

(function(){const s=document.createElement('style');s.id='v21css';s.textContent=`#dmUi{position:absolute;right:14px;bottom:calc(24px + env(safe-area-inset-bottom));z-index:40;display:flex;gap:12px;align-items:flex-end}
#dmUi button{position:relative;width:74px;height:74px;border-radius:50%;border:3px solid #000;color:#fff;font-family:'Russo One',sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;overflow:hidden;box-shadow:0 5px 0 #000;touch-action:none}
#dmDash{background:conic-gradient(#45e9ff var(--p,100%),#1a2a44 0);font-size:26px}#dmDash small,#dmSup small{font-size:9px;letter-spacing:1px}#dmDash.cd{filter:saturate(.4)}
#dmSup{width:92px!important;height:92px!important;background:#1a1236;font-size:30px}#dmSup i{position:absolute;left:0;right:0;bottom:0;background:linear-gradient(0deg,#ff3d6e,#ffd54a);opacity:.55}#dmSup b,#dmSup small{position:relative}
#dmSup.rdy{animation:supP .6s infinite alternate;border-color:#ffd54a}@keyframes supP{to{box-shadow:0 5px 0 #000,0 0 26px #ffd54a}}
body.dmOn #upDrawer,body.dmOn #upHint,body.dmOn #bCoinW,body.dmOn #bWaveF,body.dmOn #bWave,body.dmOn #abBtn{display:none!important}
body.dmOn #battle .wavebar,body.dmOn #wavePrev,body.dmOn #misPill{display:none!important}
body.dmOn #bFrag,body.dmOn #battle .hpbar{display:none!important}
`;document.head.appendChild(s);})();

(function(){const s=document.createElement('style');s.id='v22hcss';s.textContent=`.hgM{text-align:left;max-height:84vh;display:flex;flex-direction:column}
.hgScroll{overflow-y:auto;flex:1;min-height:0;-webkit-overflow-scrolling:touch;padding-right:2px}
.hgHead{display:flex;justify-content:space-between;align-items:center;gap:8px}
.hgTitle{font-family:'Russo One',sans-serif;font-size:22px;color:#fff}
.hgSub{font-size:12.5px;opacity:.85;margin:6px 0 8px;line-height:1.35}
.hgList{display:flex;flex-direction:column;gap:8px}
.hgCard{display:flex;gap:10px;padding:10px;border-radius:14px;background:linear-gradient(135deg,rgba(255,255,255,.06),rgba(255,255,255,.02));border:1px solid color-mix(in srgb,var(--c) 45%,transparent);box-shadow:inset 0 0 18px color-mix(in srgb,var(--c) 12%,transparent)}
.hgCard.off{opacity:.55;filter:grayscale(.6)}
.hgPic{width:64px;flex:none;display:flex;flex-direction:column;align-items:center;justify-content:center;border-radius:12px;background:radial-gradient(circle,color-mix(in srgb,var(--c) 30%,transparent),transparent 70%)}
.hgPic img{width:64px;height:54px;object-fit:contain}.hgPic span{font-size:34px}
.hgRk{font-size:12px;color:#ffd54a;letter-spacing:1px;margin-top:2px}
.hgBody{flex:1;min-width:0}
.hgN{font-family:'Russo One',sans-serif;font-size:16px;color:var(--c);display:flex;justify-content:space-between;align-items:baseline}
.hgN small{font-family:inherit;font-size:11px;color:#ffd54a}
.hgD{font-size:12px;opacity:.8}
.hgSt{display:flex;gap:10px;font-size:11.5px;opacity:.9;margin:3px 0}
.hgBar{position:relative;height:14px;border-radius:7px;background:#0008;overflow:hidden;margin:4px 0 6px}
.hgBar i{position:absolute;left:0;top:0;bottom:0;background:linear-gradient(90deg,var(--c),#ffd54a);opacity:.75}
.hgBar span{position:relative;display:block;text-align:center;font-size:10px;line-height:14px;color:#fff;text-shadow:0 1px 2px #000}
.hgBtns{display:grid;grid-template-columns:1fr 1fr;gap:6px}
.hgUp{display:flex;flex-direction:column;align-items:flex-start;padding:6px 8px;border-radius:10px;border:1px solid #ffffff22;background:linear-gradient(180deg,#2a3a6a,#18224a);color:#fff;font:inherit;text-align:left;cursor:pointer}
.hgUp b{font-size:12.5px}.hgUp b i{font-style:normal;color:#9fd8ff;font-size:11px}
.hgUp small{font-size:10.5px;opacity:.8}.hgUp em{font-style:normal;font-size:12px;color:#5ff1ff;margin-top:2px}
.hgUp.no{opacity:.55}.hgUp.mx{background:linear-gradient(180deg,#5a4a10,#2a2208)}.hgUp.mx em{display:none}
.hgUp:active,.hgMod:active{transform:scale(.97)}
.hgRanks{list-style:none;margin:6px 0 0;padding:0;display:flex;flex-direction:column;gap:2px}
.hgRanks li{font-size:11px;opacity:.45;line-height:1.25}.hgRanks li b{display:inline-block;width:22px;color:#ffd54a}
.hgRanks li small{display:block;margin-left:22px;font-size:10px;opacity:.85}
.hgRanks li.on{opacity:1}.hgRanks li.on::after{content:''}
.hgSec{font-family:'Russo One',sans-serif;font-size:14px;margin:10px 0 6px;color:#ffd54a}
.hgMods{display:flex;flex-direction:column;gap:6px}
.hgMod{display:flex;align-items:center;gap:8px;padding:8px;border-radius:12px;border:1px solid #ffffff22;background:linear-gradient(180deg,#262046,#15102c);color:#fff;font:inherit;text-align:left;cursor:pointer}
.hgMi{font-size:24px}.hgMt{flex:1;min-width:0}.hgMt b{font-size:13px}.hgMt b i{font-style:normal;color:#9fd8ff;font-size:11px}
.hgMt small{display:block;font-size:10.5px;opacity:.8}
.hgMod em{font-style:normal;color:#5ff1ff;font-size:12px;white-space:nowrap}
.hgMod.no{opacity:.55}.hgMod.mx em{color:#ffd54a}

.hgHomeCard .afkTx{display:flex;flex-direction:column;align-items:flex-start}.hgHomeCard .afkTx b{font-size:16px}.hgHomeCard .afkTx small{font-size:11.5px;opacity:.8}
.hgHomeCard.hgReady{box-shadow:0 0 0 1px #5ff1ff88,0 0 18px #5ff1ff44}.hgDot{font-style:normal;color:#7dff6a}
.hgCard.tap{width:100%;text-align:left;color:#fff;font:inherit;cursor:pointer}.hgCard.tap:active{transform:scale(.98)}
.hgOpen{font-size:11.5px;color:var(--c);margin-top:2px}
.hgBack{width:36px;height:36px;border-radius:10px;border:1px solid #ffffff33;background:#ffffff12;color:#fff;font-size:22px;line-height:1;margin-right:8px;cursor:pointer}
.hgHero{display:flex;gap:10px;align-items:stretch}
.hgBig{width:104px;flex:none;border-radius:14px;display:flex;align-items:center;justify-content:center;background:radial-gradient(circle,color-mix(in srgb,var(--c) 38%,transparent),transparent 72%);border:1px solid color-mix(in srgb,var(--c) 40%,transparent)}
.hgBig img{width:100px;height:84px;object-fit:contain;animation:hgBob 2.4s ease-in-out infinite}.hgBig span{font-size:48px}
@keyframes hgBob{50%{transform:translateY(-5px) rotate(-2deg)}}
.hgStats{flex:1;display:grid;grid-template-columns:1fr 1fr;gap:4px}
.hgStats div{background:#0006;border-radius:8px;padding:4px 6px;display:grid;grid-template-columns:18px 1fr;column-gap:4px;align-items:center}
.hgStats span{grid-row:span 2;font-size:14px}.hgStats small{font-size:9.5px;opacity:.7;line-height:1.1}.hgStats b{font-size:11.5px;color:#fff;line-height:1.2}
.hgTree{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}
.hgTc{display:flex;flex-direction:column;align-items:stretch}
.hgTh{font-family:'Russo One',sans-serif;font-size:11.5px;text-align:center;color:#ffd54a;margin-bottom:4px}
.hgLink{width:3px;height:10px;margin:0 auto;background:linear-gradient(var(--c),#ffffff33);border-radius:2px}
.hgNode{display:flex;flex-direction:column;align-items:center;text-align:center;gap:1px;padding:6px 4px;border-radius:12px;border:1px solid #ffffff22;background:linear-gradient(180deg,#24305a,#141a38);color:#fff;font:inherit;cursor:pointer;min-height:118px}
.hgNode:active{transform:scale(.96)}
.hgNi{font-size:20px}.hgNode b{font-size:11px;line-height:1.15}.hgNode small{font-size:9.5px;opacity:.8;line-height:1.15;min-height:22px}
.hgNl{position:relative;width:100%;height:12px;border-radius:6px;background:#0008;overflow:hidden;margin-top:2px}
.hgNl i{position:absolute;left:0;top:0;bottom:0;background:linear-gradient(90deg,var(--c),#ffd54a)}.hgNl em{position:relative;font-style:normal;font-size:9px;line-height:12px;display:block}
.hgNc{font-size:10.5px;color:#5ff1ff;margin-top:2px}
.hgNode.ok{border-color:color-mix(in srgb,var(--c) 70%,transparent);box-shadow:0 0 12px color-mix(in srgb,var(--c) 35%,transparent)}
.hgNode.no{opacity:.75}.hgNode.no .hgNc{color:#ff9aa8}
.hgNode.lk{opacity:.45;filter:grayscale(.7)}.hgNode.lk .hgNc{color:#ccc;font-size:9px}
.hgNode.mx{background:linear-gradient(180deg,#5a4a10,#2a2208);border-color:#ffd54a88}.hgNode.mx .hgNc{color:#ffd54a}
.lvOpen{width:100%;display:grid;grid-template-columns:34px 1fr 16px;grid-template-rows:auto auto;column-gap:8px;align-items:center;text-align:left;padding:10px 12px;margin-bottom:8px;border-radius:14px;border:1px solid #c07bff88;background:linear-gradient(135deg,#3a1a6a,#141038);color:#fff;font:inherit;cursor:pointer;box-shadow:0 0 18px #c07bff44}
.lvOpen span{grid-row:span 2;font-size:26px}.lvOpen b{font-family:'Russo One',sans-serif;font-size:15px;letter-spacing:1px}.lvOpen small{font-size:11px;opacity:.8}.lvOpen i{grid-row:1/span 2;grid-column:3;font-style:normal;font-size:20px}
.lvBox{text-align:left;display:flex;flex-direction:column;max-height:88vh}
.lvHead{display:flex;align-items:center;gap:6px;margin-bottom:6px}
.lvOn{font-size:11px;color:#7dff6a;white-space:nowrap}
.lvStage{position:relative;height:min(52vh,430px);border-radius:16px;overflow:hidden;border:1px solid #ffffff22}
.lvStage canvas{width:100%;height:100%;display:block}
.lvHint{position:absolute;left:8px;right:8px;bottom:8px;padding:6px 10px;border-radius:10px;background:#000a;font-size:11.5px;color:#fff;text-align:center}
.lvGet{margin-left:6px;padding:3px 8px;border-radius:8px;border:none;background:linear-gradient(180deg,#ff5ab4,#c0147a);color:#fff;font:inherit;font-size:11px;font-weight:700;cursor:pointer}
.noXp{margin:4px auto 6px;display:inline-block;padding:4px 10px;border-radius:10px;background:#ff3d5a22;border:1px solid #ff3d5a66;color:#ff9aa8;font-size:12px;font-weight:700}
.hgLock{text-align:center;padding:6px 2px 10px}.hgLockIc{font-size:44px;filter:drop-shadow(0 0 12px #c07bff)}.hgLock p{font-size:13px;opacity:.9;margin:6px 0 10px}
.hgReq{position:relative;display:grid;grid-template-columns:28px 1fr auto;align-items:center;gap:6px;padding:10px 12px;margin-bottom:8px;border-radius:12px;background:#0007;border:1px solid #ffffff22;overflow:hidden;text-align:left}
.hgReq span{font-size:18px;position:relative}.hgReq b{position:relative;font-size:13px}.hgReq em{position:relative;font-style:normal;font-size:12px;color:#9fd8ff}
.hgReq i{position:absolute;left:0;top:0;bottom:0;background:linear-gradient(90deg,#5ff1ff33,#c07bff44)}.hgReq.ok{border-color:#7dff6a88}.hgReq.ok em{color:#7dff6a}
.hgCard.mis{border-style:dashed}.hgCard.mis.ready{box-shadow:0 0 0 1px #ffd54a,0 0 18px #ffd54a55}
.hgMisT{font-size:11.5px;opacity:.9;margin:2px 0 4px}.hgClaim{width:100%;margin-top:2px;padding:8px;font-size:13px}
.lvAv{width:42px;height:42px;border-radius:12px;display:flex;align-items:center;justify-content:center;font-size:26px;background:#ffffff14;border:1px solid #ffffff33;margin-right:4px}
.lvShip{margin-top:6px;border-radius:14px;background:radial-gradient(circle at 50% 60%,#3a1a6a,#0a0820 70%);border:1px solid #ffffff22}
.lvSkin{font-size:12.5px;margin-top:6px;text-align:center}
/* ---- Personalizza la carta (v2.4) ---- */
.pcCus2{display:flex;flex-direction:column;gap:8px;text-align:left;max-height:86vh}
.pcHd{display:flex;align-items:center;flex:none}
.pcScroll{overflow-y:auto;flex:1;min-height:0;-webkit-overflow-scrolling:touch;padding:2px 2px 4px}
.pcPrev{flex:none;border-radius:16px;overflow:hidden;background:#0d0a1c;border:2px solid transparent;background-clip:padding-box;position:relative;box-shadow:0 0 0 2px var(--fr),0 6px 18px #0008,0 0 22px color-mix(in srgb,var(--fr) 35%,transparent)}
.pcPrevBan{height:58px;background-size:cover;background-position:center;position:relative;overflow:hidden}
.pcPrevBan::after{content:'';position:absolute;inset:0;background:linear-gradient(180deg,transparent 40%,#0d0a1c)}
.pcPrevLg{position:absolute;right:8px;top:6px;z-index:2;padding:2px 8px;border-radius:10px;background:#000a;font-size:11px;font-weight:800;color:#fff}
.pcPrevRow{display:flex;gap:10px;align-items:center;padding:0 12px 10px;margin-top:-26px;position:relative;z-index:2}
.pcPrevPort{position:relative;width:62px;height:62px;flex:none;border-radius:12px;padding:4px;background:var(--frg)}
.pcPrevPort canvas{width:100%;height:100%;display:block;border-radius:8px;background:radial-gradient(circle at 50% 40%,color-mix(in srgb,var(--fc) 40%,#120c2a),#08061a)}
.pcPrevPort b{position:absolute;right:-6px;bottom:-6px;min-width:22px;height:22px;padding:0 4px;border-radius:11px;background:#ffd54a;color:#2a1400;font-size:11px;display:flex;align-items:center;justify-content:center;border:2px solid #0d0a1c}
.pcPrevId{min-width:0;padding-top:22px}.pcPrevN{font-family:'Russo One',sans-serif;font-size:17px;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pcPrevT{font-size:11px;font-weight:800;letter-spacing:1px;color:var(--fc);text-transform:uppercase}
.pcPrevTags{display:flex;gap:6px;margin-top:3px}.pcPrevTags span{font-size:10.5px;padding:2px 6px;border-radius:8px;background:#ffffff14;color:#ddd;display:inline-flex;align-items:center;gap:3px}
.pcSec{display:flex;align-items:center;gap:6px;margin:12px 0 7px}.pcSec span{font-size:15px}.pcSec b{font-family:'Russo One',sans-serif;font-size:13px;letter-spacing:2px;color:#cfc6ef}
.pcSec i{flex:1;height:2px;border-radius:2px;background:linear-gradient(90deg,#ffffff33,transparent)}.pcSec em{font-style:normal;font-size:11px;font-weight:800;color:#ffd54a;padding:2px 8px;border-radius:10px;background:#ffd54a1a;border:1px solid #ffd54a44}
.pcShine{position:absolute;inset:0;background:linear-gradient(110deg,transparent 35%,#ffffff40 50%,transparent 65%);transform:translateX(-120%);pointer-events:none;z-index:1}
.pcPrev .pcShine,.pcB2.on .pcShine{animation:pcSh 3.2s ease-in-out infinite}@keyframes pcSh{0%,55%{transform:translateX(-120%)}100%{transform:translateX(120%)}}
.pcBans2{display:grid;grid-template-columns:repeat(2,1fr);gap:8px}
.pcB2{position:relative;height:66px;border-radius:12px;overflow:hidden;background-size:cover;background-position:center;border:2px solid #ffffff1f;cursor:pointer;padding:0;color:#fff;font:inherit;box-shadow:inset 0 -30px 30px -10px #000c,0 3px 0 #000}
.pcB2:active,.pcF2:active,.pcT2:active{transform:scale(.96)}
.pcB2.on{border-color:#ffd54a;box-shadow:inset 0 -30px 30px -10px #000c,0 0 0 2px #ffd54a55,0 0 16px #ffd54a66}
.pcB2n,.pcB2l{position:absolute;left:8px;right:8px;bottom:6px;z-index:2;display:flex;flex-direction:column;align-items:flex-start;text-align:left}
.pcB2n b{font-size:12.5px;text-shadow:0 1px 3px #000}.pcB2n small{font-size:9.5px;opacity:.75}
.pcB2.lock{filter:saturate(.25) brightness(.55)}.pcB2l{align-items:center;bottom:50%;transform:translateY(50%)}.pcB2l b{font-size:18px}.pcB2l small{font-size:10.5px;font-weight:800;padding:2px 8px;border-radius:10px;background:#000b;filter:saturate(4) brightness(1.8)}
.pcChk{position:absolute;right:6px;top:6px;z-index:3;width:20px;height:20px;border-radius:50%;background:#ffd54a;color:#2a1400;font-style:normal;font-weight:900;font-size:12px;display:flex;align-items:center;justify-content:center;box-shadow:0 0 8px #ffd54a}
.pcFrs2{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.pcF2{position:relative;display:flex;flex-direction:column;align-items:center;gap:3px;padding:10px 4px 8px;border-radius:12px;background:linear-gradient(180deg,#1e1640,#120c2a);border:2px solid #ffffff14;color:#fff;font:inherit;cursor:pointer}
.pcF2s{width:46px;height:46px;border-radius:10px;padding:4px;background:var(--frg);box-shadow:0 0 12px color-mix(in srgb,var(--frc) 45%,transparent)}
.pcF2i{width:100%;height:100%;border-radius:7px;background:radial-gradient(circle,#2a1f5a,#08061a);display:flex;align-items:center;justify-content:center;font-size:18px}
.pcF2 b{font-size:12px}.pcF2 small{font-size:9.5px;color:#9fd8ff}.pcF2.on{border-color:#ffd54a;box-shadow:0 0 14px #ffd54a55}.pcF2.on small{color:#ffd54a}
.pcF2.lock{opacity:.55}.pcF2.lock .pcF2s{filter:grayscale(.8)}.pcF2.lock small{color:#ffd54a}
.pcTts2{display:flex;flex-wrap:wrap;gap:6px}
.pcT2{display:inline-flex;align-items:center;gap:5px;padding:6px 11px 6px 7px;border-radius:20px;border:1px solid #ffffff26;background:linear-gradient(180deg,#2a2058,#1a1438);color:#fff;font:inherit;font-size:12px;font-weight:700;cursor:pointer}
.pcT2 span{width:22px;height:22px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;background:#ffffff14;font-size:12px}
.pcT2.on{background:linear-gradient(180deg,#ffe066,#e0a000);color:#2a1400;border-color:#fff3b0;box-shadow:0 0 12px #ffd54a77}.pcT2.on span{background:#fff6}
.pcT2.lock{opacity:.45;font-weight:600}
.pcNote{font-size:11.5px;opacity:.75;margin:12px 0 2px;padding:8px 10px;border-radius:10px;background:#ffffff0d}
/* ======== AREA CAPITANO (v2.5) ======== */
.cpSvg{display:block;width:100%;height:100%}
.cpSvg .cpBody{animation:cpBreath 3.6s ease-in-out infinite;transform-origin:60px 150px}
@keyframes cpBreath{50%{transform:translateY(-1.6px) scale(1.008)}}
.cpSvg .cpVisor{animation:cpVis 2.4s ease-in-out infinite}@keyframes cpVis{50%{opacity:.65}}
.cpSvg .cpCape{animation:cpCape 4s ease-in-out infinite;transform-origin:60px 96px}@keyframes cpCape{50%{transform:skewX(3deg) scaleY(1.02)}}
.cpSvg .cpFlame{animation:cpCape 1.4s ease-in-out infinite}
.cpSvg .cpWings{animation:cpWing 2.6s ease-in-out infinite;transform-origin:60px 100px}@keyframes cpWing{50%{transform:scaleX(1.06) translateY(-2px)}}
.cpSvg .cpAura{animation:cpSpin 14s linear infinite;transform-origin:60px 88px}@keyframes cpSpin{to{transform:rotate(360deg)}}
.cpSvg .cpOrbit{animation:cpSpin 6s linear infinite;transform-origin:60px 70px}
.cpSvg .cpDrone{animation:cpDr 3s ease-in-out infinite}@keyframes cpDr{50%{transform:translate(-4px,5px)}}
.cpSvg .cpHalo{animation:cpVis 2s ease-in-out infinite}.cpSvg .cpBlink{animation:cpBl 1.2s steps(2) infinite}@keyframes cpBl{50%{opacity:.15}}
.cpSvg .cpLava{animation:cpVis 1.6s ease-in-out infinite}.cpSvg .cpEmb2{animation:cpVis 3s ease-in-out infinite}
.cpSvg .cpEmb{animation:cpRise 3s linear infinite}@keyframes cpRise{to{transform:translateY(-150px);opacity:0}}
.cpSvg .cpAurB{animation:cpAur 6s ease-in-out infinite}@keyframes cpAur{50%{transform:translateX(-8px);opacity:.7}}
.cpSvg .cpEye{animation:cpVis 4s ease-in-out infinite}.cpSvg .cpCrown{animation:cpVis 2.8s ease-in-out infinite}
.cpSvg.cpIco .cpBody,.cpSvg.cpIco .cpCape,.cpSvg.cpIco .cpAura,.cpSvg.cpIco .cpOrbit,.cpSvg.cpIco .cpDrone{animation:none}
/* carta profilo */
.pcCard{position:relative}
.cpMini{position:relative;flex:none;align-self:center;margin-left:auto;width:82px;height:102px;padding:0;border:0;border-radius:12px;background:#000;cursor:pointer;z-index:3;margin-bottom:8px;
  box-shadow:0 0 0 2px var(--tr),0 0 18px color-mix(in srgb,var(--tr) 55%,transparent),0 6px 0 #000;overflow:visible;animation:cpGlow 3s ease-in-out infinite}
@keyframes cpGlow{50%{box-shadow:0 0 0 2px var(--tr),0 0 28px color-mix(in srgb,var(--tr) 80%,transparent),0 6px 0 #000}}
.cpMini .cpSvg{border-radius:12px}
.cpMiniL{position:absolute;left:50%;bottom:-9px;transform:translateX(-50%);padding:2px 8px;border-radius:8px;background:var(--tr);color:#140a24;font:900 9px 'Russo One',sans-serif;letter-spacing:1.5px;white-space:nowrap;box-shadow:0 2px 0 #000}
.cpMiniB{position:absolute;right:-8px;top:-8px;padding:2px 6px;border-radius:10px;background:#ff3d7f;color:#fff;font-size:10px;font-weight:900;box-shadow:0 0 10px #ff3d7f;animation:cpBounce 1.2s ease-in-out infinite}
@keyframes cpBounce{50%{transform:translateY(-3px)}}
.cpMini:active{transform:scale(.96)}
#profHero .pcId{min-width:0;flex:1;margin-right:10px}#profHero .pcName{max-width:100%;width:100%;text-overflow:ellipsis}
/* finestra */
.cpBox{display:flex;flex-direction:column;gap:8px;text-align:left;max-height:88vh}
.cpHead{display:flex;justify-content:space-between;align-items:center;flex:none}
.cpScroll{overflow-y:auto;flex:1;min-height:0;-webkit-overflow-scrolling:touch;padding:2px 2px 6px}
.cpHero{display:flex;gap:12px;align-items:stretch}
.cpStage2{position:relative;width:46%;flex:none;aspect-ratio:120/150;border-radius:16px;overflow:hidden;box-shadow:0 0 0 2px var(--tr),0 0 26px color-mix(in srgb,var(--tr) 55%,transparent),0 8px 22px #000a}
.cpStage2.r4{animation:cpMyth 4s linear infinite}@keyframes cpMyth{0%{box-shadow:0 0 0 2px #ff3d7f,0 0 26px #ff3d7f88}33%{box-shadow:0 0 0 2px #ffd54a,0 0 26px #ffd54a88}66%{box-shadow:0 0 0 2px #5ff1ff,0 0 26px #5ff1ff88}100%{box-shadow:0 0 0 2px #ff3d7f,0 0 26px #ff3d7f88}}
.cpStage2::after{content:'';position:absolute;inset:0;background:linear-gradient(115deg,transparent 40%,#ffffff22 50%,transparent 60%);animation:pcSh 4s ease-in-out infinite;pointer-events:none}
.cpFloor{position:absolute;left:10%;right:10%;bottom:4px;height:10px;border-radius:50%;background:radial-gradient(var(--tr),transparent 70%);opacity:.6}
.cpInfo{flex:1;min-width:0;display:flex;flex-direction:column;gap:6px}
.cpNm{font-family:'Russo One',sans-serif;font-size:18px;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cpPr{display:flex;align-items:center;gap:6px;padding:6px 8px;border-radius:10px;background:linear-gradient(90deg,#ffd54a22,transparent);border:1px solid #ffd54a55}
.cpPr span{font-size:18px}.cpPr b{font-family:'Russo One',sans-serif;font-size:18px;color:#ffd54a}.cpPr small{font-size:10px;opacity:.75;letter-spacing:1px;text-transform:uppercase}
.cpEqList{display:flex;flex-direction:column;gap:3px}
.cpEqList div{display:flex;align-items:center;gap:5px;font-size:10.5px;padding:2px 6px;border-radius:7px;background:#0006;border-left:3px solid var(--rc)}
.cpEqList i{font-style:normal;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--rc)}
.cpCnt{font-size:10.5px;opacity:.8}.cpCnt b{color:#fff}
.cpChests{display:flex;gap:8px;overflow-x:auto;padding:4px 2px 8px}
.cpChest{flex:none;width:86px;padding:8px 4px 6px;border-radius:12px;border:1px solid color-mix(in srgb,var(--rc) 60%,transparent);background:radial-gradient(circle at 50% 30%,color-mix(in srgb,var(--rc) 30%,transparent),#120c2a 70%);color:#fff;font:inherit;cursor:pointer;animation:cpBounce 1.6s ease-in-out infinite}
.cpChest svg{width:64px;height:52px}.cpChest small{display:block;font-size:10px;font-weight:800;color:var(--rc)}
.cpNoCh{font-size:12px;opacity:.85;padding:10px 12px;border-radius:12px;background:#ffffff0c;border:1px dashed #ffffff33}
.cpTabs{display:grid;grid-template-columns:repeat(6,1fr);gap:4px;margin-bottom:8px}
.cpTab{display:flex;flex-direction:column;align-items:center;gap:1px;padding:6px 0 5px;border-radius:10px;border:1px solid #ffffff1f;background:#1a1438;color:#fff;font:inherit;cursor:pointer;border-bottom:3px solid var(--rc)}
.cpTab span{font-size:17px}.cpTab small{font-size:8.5px;opacity:.8}.cpTab.on{background:linear-gradient(180deg,#3a2a7a,#1e1646);border-color:#ffffff55;box-shadow:0 0 12px color-mix(in srgb,var(--rc) 50%,transparent)}
.cpItems{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.cpItem{position:relative;display:flex;flex-direction:column;align-items:center;gap:2px;padding:6px 4px 7px;border-radius:12px;border:1.5px solid color-mix(in srgb,var(--rc) 55%,transparent);background:linear-gradient(180deg,color-mix(in srgb,var(--rc2) 45%,#120c2a),#100a24);color:#fff;font:inherit;cursor:pointer;text-align:center}
.cpItem:active,.cpShopIt:active,.cpChest:active{transform:scale(.96)}
.cpItArt{position:relative;width:100%;aspect-ratio:120/150;border-radius:9px;overflow:hidden}
.cpItem b{font-size:10.5px;line-height:1.15;min-height:24px;display:flex;align-items:center}.cpItem small{font-size:9px;font-weight:800}
.cpItem.on{border-color:#ffd54a;box-shadow:0 0 14px #ffd54a66}
.cpItem.r3{box-shadow:0 0 10px color-mix(in srgb,var(--rc) 35%,transparent)}.cpItem.r4{animation:cpMythB 3s linear infinite}
@keyframes cpMythB{0%,100%{border-color:#ff3d7f}33%{border-color:#ffd54a}66%{border-color:#5ff1ff}}
.cpItem.lock .cpItArt{filter:brightness(.35) saturate(.4)}
.cpLock{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:20px;font-weight:900;color:#fff;text-shadow:0 2px 6px #000}
.cpShop{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.cpShopIt{display:flex;flex-direction:column;align-items:center;gap:2px;padding:6px 4px 8px;border-radius:12px;border:1.5px solid var(--rc);background:radial-gradient(circle at 50% 20%,color-mix(in srgb,var(--rc) 35%,transparent),#100a24 70%);color:#fff;font:inherit;cursor:pointer;box-shadow:0 0 12px color-mix(in srgb,var(--rc) 35%,transparent)}
.cpShopIt b{font-size:10.5px;text-align:center;line-height:1.15;min-height:24px;display:flex;align-items:center}.cpShopIt em{font-style:normal;font-size:12px;font-weight:900;color:#ff9ae0}
.cpShopIt.own em{color:#7dff6a}.cpShopIt.chest .cpItArt{aspect-ratio:auto;height:70px;display:flex;align-items:center;justify-content:center}.cpShopIt.chest svg{width:76px}
/* apertura scrigno */
.cpOpen,.cpBuy{text-align:center}
.cpChestStage{position:relative;height:230px;display:flex;align-items:center;justify-content:center;margin:6px 0}
.cpRays{position:absolute;width:360px;height:360px;left:50%;top:50%;margin:-180px 0 0 -180px;background:repeating-conic-gradient(from 0deg,color-mix(in srgb,var(--ri) 55%,transparent) 0 8deg,transparent 8deg 22deg);border-radius:50%;opacity:0;transform:scale(.3);transition:opacity .5s,transform .9s;-webkit-mask:radial-gradient(circle,#000 25%,transparent 68%);mask:radial-gradient(circle,#000 25%,transparent 68%)}
.cpChestStage.open .cpRays{opacity:1;transform:scale(1);animation:cpSpin 10s linear infinite}
.cpChestBig{position:relative;width:160px;transition:transform .5s,opacity .5s;filter:drop-shadow(0 0 18px var(--rc))}
.cpChestStage.shake .cpChestBig{animation:cpShake .12s linear infinite}@keyframes cpShake{25%{transform:translate(-3px,1px) rotate(-3deg)}75%{transform:translate(3px,-1px) rotate(3deg)}}
.cpChestStage.open .cpChestBig{transform:translateY(60px) scale(.8);opacity:.35}
.cpChestStage .cpLid{transition:transform .5s;transform-origin:12px 36px}.cpChestStage.open .cpLid{transform:rotate(-38deg) translate(-6px,-10px)}
.cpReveal{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none}
.cpRevCard{width:120px;aspect-ratio:120/150;border-radius:12px;overflow:hidden;opacity:0;transform:translateY(40px) scale(.3) rotate(-10deg);transition:all .7s cubic-bezier(.2,1.6,.4,1);box-shadow:0 0 0 2px var(--ri),0 0 34px var(--ri)}
.cpChestStage.open .cpRevCard{opacity:1;transform:translateY(-6px) scale(1) rotate(0)}
.cpRevTxt{opacity:0;transform:translateY(10px);transition:all .5s .3s}.cpRevTxt.on{opacity:1;transform:none}
.cpRevR{font:900 13px 'Russo One',sans-serif;letter-spacing:3px;text-shadow:0 0 12px currentColor}.cpRevN{font-family:'Russo One',sans-serif;font-size:20px;color:#fff;margin:2px 0}
.cpBuyArt{width:140px;margin:8px auto;aspect-ratio:120/150;border-radius:12px;overflow:hidden;box-shadow:0 0 0 2px var(--rc),0 0 30px var(--rc)}
.cpPv{display:flex;flex-direction:column;gap:8px;text-align:left;max-height:88vh}
.cpRarB{padding:3px 9px;border-radius:10px;color:#140a24;font:900 10px 'Russo One',sans-serif;letter-spacing:1px;white-space:nowrap}
.cpPvDuo{display:flex;align-items:center;gap:6px;justify-content:center}
.cpPvSide{display:flex;flex-direction:column;align-items:center;gap:3px}.cpPvSide small{font-size:10px;opacity:.7;max-width:90px;text-align:center}
.cpPvLbl{font:900 10px 'Russo One',sans-serif;letter-spacing:2px;text-transform:uppercase;opacity:.85}
.cpPvArt{width:190px;aspect-ratio:120/150;border-radius:14px;overflow:hidden;box-shadow:0 0 0 2px var(--rc),0 0 28px color-mix(in srgb,var(--rc) 60%,transparent)}
.cpPvArt.sm{width:86px;box-shadow:0 0 0 1px #ffffff44;filter:saturate(.8) brightness(.85)}
.cpPvArr{font-size:20px;color:var(--rc);text-shadow:0 0 10px var(--rc)}
.cpPvSrc{text-align:center;font-size:12px;padding:8px 10px;border-radius:10px;background:#ffffff0d;border:1px solid #ffffff1a}
.cpEye{position:absolute;right:4px;bottom:4px;width:20px;height:20px;border-radius:50%;background:#000a;font-size:11px;display:flex;align-items:center;justify-content:center;z-index:2}
.cpInfoL{display:block;font-size:9px;opacity:.7;margin-top:1px}
.cpChInfo{display:flex;gap:10px;align-items:center;padding:8px 10px;border-radius:12px;background:radial-gradient(circle at 15% 50%,color-mix(in srgb,var(--rc) 30%,transparent),#ffffff08 60%);border:1px solid color-mix(in srgb,var(--rc) 45%,transparent);margin-bottom:8px;font-size:12px}
.cpChInfo small{opacity:.75;font-size:10.5px}.cpChInfoArt{width:76px;flex:none}.cpChInfoArt svg{width:76px}
.cpDrop{margin-bottom:10px}
.cpDropH{position:relative;display:flex;justify-content:space-between;align-items:center;padding:5px 10px;border-radius:9px;background:#0007;overflow:hidden;margin-bottom:6px}
.cpDropH b{position:relative;color:var(--rc);font:900 12px 'Russo One',sans-serif;letter-spacing:1px}.cpDropH span{position:relative;font-weight:900;font-size:13px}
.cpDropH i{position:absolute;left:0;top:0;bottom:0;background:linear-gradient(90deg,color-mix(in srgb,var(--rc) 45%,transparent),transparent)}
.cpDropIts{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}
.cpDropIt{position:relative;display:flex;flex-direction:column;align-items:center;gap:2px;padding:3px 3px 5px;border-radius:10px;border:1px solid color-mix(in srgb,var(--rc) 50%,transparent);background:#120c2a;color:#fff;font:inherit;cursor:pointer}
.cpDropIt small{font-size:8.5px;line-height:1.1;text-align:center;min-height:19px}.cpDropIt.own{opacity:.6}
/* Area Capitano · palco */
.cpHero2{position:relative;height:340px;border-radius:18px;overflow:hidden;margin-bottom:4px;
  background:radial-gradient(ellipse at 50% 30%,color-mix(in srgb,var(--tr) 30%,#1a1240) 0,#0c0820 60%,#05030c 100%);box-shadow:inset 0 0 0 1px #ffffff1a,inset 0 -40px 60px #000a}
.cpHero2::before{content:'';position:absolute;inset:0;background-image:radial-gradient(#ffffff55 1px,transparent 1px);background-size:22px 22px;opacity:.12;mask:linear-gradient(#000,transparent 70%)}
.cpBeam{position:absolute;left:50%;top:-20px;width:240px;height:330px;margin-left:-120px;background:linear-gradient(180deg,color-mix(in srgb,var(--tr) 45%,transparent),transparent 85%);clip-path:polygon(38% 0,62% 0,100% 100%,0 100%);opacity:.55;animation:cpBeamA 4s ease-in-out infinite}
@keyframes cpBeamA{50%{opacity:.8}}
.cpRune{position:absolute;left:50%;bottom:30px;width:220px;margin-left:-110px;animation:cpRuneA 12s linear infinite}@keyframes cpRuneA{to{transform:rotate(0) scaleX(1)}50%{transform:scaleX(1.06)}}
.cpHeroArt{position:absolute;left:50%;top:50px;width:136px;margin-left:-68px;aspect-ratio:120/150;border-radius:18px;overflow:hidden;box-shadow:0 0 0 2px var(--tr),0 0 34px color-mix(in srgb,var(--tr) 60%,transparent),0 18px 30px #000c;animation:cpFloat 4s ease-in-out infinite}
@keyframes cpFloat{50%{transform:translateY(-6px)}}
.cpHero2.r4 .cpHeroArt{animation:cpFloat 4s ease-in-out infinite,cpMyth 4s linear infinite}
.cpTopL{position:absolute;left:10px;top:10px;display:flex;align-items:center;gap:5px;padding:4px 10px 4px 6px;border-radius:12px;background:linear-gradient(90deg,#ffd54a33,#0008);border:1px solid #ffd54a66;z-index:2}
.cpTopL span{font-size:16px}.cpTopL b{font:900 16px 'Russo One',sans-serif;color:#ffd54a}.cpTopL small{font-size:8px;letter-spacing:1.5px;opacity:.8}
.cpTopR{position:absolute;right:10px;top:8px;display:flex;flex-direction:column;align-items:center;gap:2px;z-index:2}
.cpTopR div{width:46px;height:46px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:radial-gradient(#140e30 58%,transparent 60%),conic-gradient(var(--tr) calc(var(--p)*1%),#ffffff22 0);font-family:'Russo One',sans-serif}
.cpTopR b{font-size:14px}.cpTopR small{font-size:9px;opacity:.7}.cpTopR span{font-size:7.5px;letter-spacing:1.5px;opacity:.75}
.cpMeds{position:absolute;top:70px;display:flex;flex-direction:column;gap:14px;z-index:2;width:80px}
.cpMeds.L{left:6px}.cpMeds.Rr{right:6px;align-items:flex-end}
.cpMed{display:flex;align-items:center;gap:5px;padding:0;border:0;background:none;color:#fff;font:inherit;cursor:pointer;text-align:left;max-width:80px}
.cpMeds.Rr .cpMed{flex-direction:row-reverse;text-align:right}
.cpMedI{flex:none;width:34px;height:34px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:16px;background:radial-gradient(circle at 35% 30%,color-mix(in srgb,var(--rc) 55%,#2a1f5a),#0c0820);box-shadow:0 0 0 2px var(--rc),0 0 12px color-mix(in srgb,var(--rc) 55%,transparent)}
.cpMed.r4 .cpMedI{animation:cpMyth 4s linear infinite}
.cpMedT{display:flex;flex-direction:column;min-width:0}.cpMedT small{font-size:7.5px;letter-spacing:1px;text-transform:uppercase;opacity:.6}.cpMedT b{font-size:9px;line-height:1.1;color:var(--rc);overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.cpMed:active .cpMedI{transform:scale(.9)}
.cpPlate{position:absolute;left:14px;right:14px;bottom:10px;z-index:2;text-align:center;padding:6px 10px;border-radius:12px;background:linear-gradient(90deg,transparent,#000b 20%,#000b 80%,transparent)}
.cpPlate b{display:block;font:900 18px 'Russo One',sans-serif;color:#fff;letter-spacing:1px;text-shadow:0 0 12px color-mix(in srgb,var(--tr) 70%,transparent);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cpPlate span{font-size:10px;opacity:.85}.cpPlate i{font-style:normal;font-weight:900}
.cpNoCh2{display:flex;gap:12px;align-items:center;padding:10px 12px;border-radius:14px;background:linear-gradient(135deg,#4da6ff14,#c07bff14);border:1px solid #ffffff1f}
.cpNoChArt{position:relative;width:62px;flex:none;filter:grayscale(.6) brightness(.7)}.cpNoChArt svg{width:62px}.cpNoChArt span{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font:900 22px 'Russo One',sans-serif;color:#fff;text-shadow:0 0 8px #000}
.cpNoCh2 b{font-size:13px}.cpNoCh2 small{display:block;font-size:11px;opacity:.8;margin-top:2px;line-height:1.3}
.cpChest em{display:block;margin-top:3px;font-style:normal;font:900 9px 'Russo One',sans-serif;letter-spacing:1px;padding:2px 0;border-radius:6px;background:var(--rc);color:#140a24}
.cpTabs{position:sticky;top:-2px;z-index:4;padding:4px 0;background:linear-gradient(#1c1440 70%,transparent)}
/* prova dal vivo */
.cpHeroArt.pop{animation:cpFloat 4s ease-in-out infinite,cpPop .35s cubic-bezier(.2,1.6,.4,1)}@keyframes cpPop{0%{transform:scale(.92)}100%{transform:scale(1)}}
.cpMed.sel .cpMedI{box-shadow:0 0 0 3px #fff,0 0 18px var(--rc);transform:scale(1.08)}
.cpMed.sel .cpMedT b{color:#fff}
.cpFly{position:absolute;left:8px;right:8px;bottom:8px;z-index:5;border-radius:14px;background:#0a0618ee;border:1px solid #ffffff2a;box-shadow:0 -6px 20px #000a;padding:6px;display:none;backdrop-filter:blur(6px)}
.cpHero2.flyOn .cpFly{display:block;animation:cpFlyIn .25s ease-out}@keyframes cpFlyIn{from{transform:translateY(20px);opacity:0}}
.cpHero2.flyOn .cpPlate,.cpHero2.flyOn .cpRune{opacity:0}
.cpHero2.flyOn{height:400px}
.cpFlyH{display:flex;align-items:center;gap:6px;padding:0 2px 5px}.cpFlyH span{font:900 12px 'Russo One',sans-serif;letter-spacing:1px}.cpFlyH small{font-size:10px;color:#ffd54a;flex:1}
.cpFlyH button{width:24px;height:24px;border-radius:50%;border:1px solid #ffffff33;background:#ffffff14;color:#fff;font-size:11px;cursor:pointer}
.cpFlyList{display:flex;gap:6px;overflow-x:auto;padding-bottom:2px;scroll-snap-type:x mandatory}
.cpFlyIt{flex:none;width:62px;scroll-snap-align:center;display:flex;flex-direction:column;align-items:center;gap:2px;padding:3px;border-radius:10px;border:1.5px solid color-mix(in srgb,var(--rc) 55%,transparent);background:#140e30;color:#fff;font:inherit;cursor:pointer}
.cpFlyIt small{font-size:8px;line-height:1.1;text-align:center;min-height:18px;display:flex;align-items:center}
.cpFlyIt.on{border-color:#fff;box-shadow:0 0 0 2px var(--rc),0 0 12px var(--rc)}
.cpFlyIt.lock .cpItArt{filter:brightness(.55) saturate(.6)}.cpFlyIt.lock.on .cpItArt{filter:none}
.cpFlyL{position:absolute;inset:auto 0 2px 0;text-align:center;font-size:9px;font-weight:900;color:#fff;text-shadow:0 1px 3px #000}
.cpFlyAct{display:flex;align-items:center;gap:6px;margin-top:6px;padding:6px;border-radius:10px;background:linear-gradient(90deg,color-mix(in srgb,var(--rc) 25%,transparent),#0006);border:1px solid color-mix(in srgb,var(--rc) 50%,transparent)}
.cpFlyAct span{flex:1;min-width:0;display:flex;flex-direction:column}.cpFlyAct b{font-size:11.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.cpFlyAct small{font-size:9.5px;color:var(--rc)}
.cpFlyAct .b3{padding:6px 10px;font-size:11.5px;width:auto;margin:0}
.cpHero2.flyOn.flyAct{height:450px}.cpHero2{transition:height .25s}
.cpFeat{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px}
.cpFeatIt{position:relative;overflow:hidden;display:flex;flex-direction:column;align-items:center;gap:1px;padding:22px 6px 8px;border-radius:16px;border:2px solid var(--rc);
  background:radial-gradient(circle at 50% 35%,color-mix(in srgb,var(--rc) 45%,transparent),color-mix(in srgb,var(--rc2) 35%,#0c0820) 55%,#0c0820);color:#fff;font:inherit;cursor:pointer;
  box-shadow:0 0 18px color-mix(in srgb,var(--rc) 45%,transparent),inset 0 0 20px color-mix(in srgb,var(--rc) 20%,transparent)}
.cpFeatIt .pcShine{animation:pcSh 3.2s ease-in-out infinite}
.cpFeatIt:active{transform:scale(.97)}
.cpFeatTag{position:absolute;top:6px;left:50%;transform:translateX(-50%);white-space:nowrap;padding:2px 8px;border-radius:8px;background:var(--rc);color:#140a24;font:900 8.5px 'Russo One',sans-serif;letter-spacing:1px;z-index:2}
.cpFeatArt{width:92px;filter:drop-shadow(0 0 12px var(--rc));animation:cpBounce 1.8s ease-in-out infinite}.cpFeatArt svg{width:92px}
.cpFeatIt b{font:900 13px 'Russo One',sans-serif;margin-top:2px}.cpFeatIt small{font-size:9px;opacity:.85;color:var(--rc);filter:brightness(1.3)}
.cpFeatIt em{font-style:normal;margin-top:5px;padding:4px 16px;border-radius:10px;background:linear-gradient(180deg,#ff6ad0,#c0147a);font-weight:900;font-size:14px;box-shadow:0 3px 0 #6a0a44}
.cpSvg .cpHolo{animation:cpHue 4s linear infinite}@keyframes cpHue{to{filter:hue-rotate(360deg)}}
.cpVars{display:flex;align-items:flex-start;gap:6px;margin-top:6px;padding:6px 4px 2px;border-top:1px solid #ffffff1a;overflow-x:auto}
.cpVarsL{flex:none;font:900 9px 'Russo One',sans-serif;letter-spacing:1px;opacity:.75;padding-top:8px;white-space:nowrap}
.cpVar{flex:none;display:flex;flex-direction:column;align-items:center;gap:2px;width:50px;padding:0;border:0;background:none;color:#fff;font:inherit;cursor:pointer}
.cpVar i{width:26px;height:26px;border-radius:50%;background:var(--sw);box-shadow:0 0 0 2px #ffffff33,inset 0 -4px 6px #0006,inset 0 3px 4px #fff5}
.cpVar.on i{box-shadow:0 0 0 2px #fff,0 0 12px var(--sw,#fff)}.cpVar small{font-size:8px;opacity:.85}.cpVar em{font-style:normal;font-size:8px;font-weight:900;color:#ffd54a}
.cpVar.lock i{filter:saturate(.6) brightness(.75)}.cpVar.lock.on i{filter:none}
.cpPv .cpVars{justify-content:center;border:0;background:#ffffff0a;border-radius:12px;padding:8px 6px 4px}
.cpHero2.flyOn.flyAct{height:500px}.cpHero2.flyOn{height:450px}
/* medaglioni slot: icona sopra, testo sotto (niente sovrapposizioni) */
.cpMeds{width:62px;gap:10px;top:64px}.cpMeds.L{left:4px}.cpMeds.Rr{right:4px;align-items:center}
.cpMed,.cpMeds.Rr .cpMed{flex-direction:column;align-items:center;text-align:center;gap:3px;max-width:62px;width:62px}
.cpMedI{width:44px;height:44px;font-size:0;background:radial-gradient(circle at 35% 28%,#3a2c78,#0c0820 75%);box-shadow:0 0 0 2px var(--rc),0 3px 0 #000,0 0 14px color-mix(in srgb,var(--rc) 50%,transparent)}
.cpSI{width:34px;height:34px;filter:drop-shadow(0 2px 0 rgba(0,0,0,.45))}
.cpMedT{align-items:center;max-width:62px}.cpMedT small{font-size:7px}.cpMedT b{font-size:8.5px}
.cpFlyI{display:inline-flex;width:22px;height:22px;vertical-align:middle;margin-right:6px}.cpFlyI .cpSI{width:22px;height:22px}.cpTab span .cpSI{width:22px;height:22px}
/* ===== Scontro Totale ===== */
body.scOn #battle .hud>:not(button){visibility:hidden}body.scOn #battle .wavebar,body.scOn #battle .hpbar,body.scOn #upDrawer{display:none!important}
#scUi{position:absolute;right:16px;bottom:calc(26px + env(safe-area-inset-bottom));z-index:40}
#scDash{position:relative;width:78px;height:78px;border-radius:50%;border:3px solid #000;color:#fff;font-family:'Russo One',sans-serif;font-size:26px;display:flex;flex-direction:column;align-items:center;justify-content:center;background:conic-gradient(#45e9ff var(--p,100%),#1a2a44 0);box-shadow:0 5px 0 #000,0 0 18px rgba(69,233,255,.45);touch-action:none}
#scDash small{font-size:9px;letter-spacing:1px}#scDash.cd{filter:saturate(.35) brightness(.8);box-shadow:0 5px 0 #000}
.scEntry{position:relative;margin:10px 0 12px;padding:12px;border-radius:16px;border:1.5px solid #ff7be5;background:radial-gradient(120% 140% at 0% 0%,rgba(95,241,255,.22),transparent 55%),radial-gradient(120% 140% at 100% 100%,rgba(255,180,74,.22),transparent 55%),#140c30;text-align:left;box-shadow:0 0 22px rgba(255,123,229,.3)}
.scEH{display:flex;align-items:center;justify-content:space-between;gap:8px}.scEH b{font-family:'Russo One',sans-serif;font-size:18px;color:#fff}.scPw{font:12px 'Russo One',sans-serif;color:#ffd54a;background:rgba(255,213,74,.12);border:1px solid rgba(255,213,74,.4);border-radius:10px;padding:2px 8px}
.scEntry>span{display:block;font-size:12px;opacity:.88;margin:6px 0 9px;line-height:1.35}
.scNew{position:absolute;top:-9px;right:12px;background:#ff3d5e;color:#fff;font:11px 'Russo One',sans-serif;padding:2px 8px;border-radius:8px}
.scBtns{display:flex;gap:8px}.scBtns .b3{flex:1;margin:0}
#scVs{position:absolute;inset:0;z-index:60;display:flex;align-items:center;justify-content:center;gap:6px;overflow:hidden;pointer-events:none;font-family:'Russo One',sans-serif;transition:opacity .5s}
#scVs.out{opacity:0}
.scVsBg{position:absolute;inset:0;background:linear-gradient(115deg,rgba(0,40,70,.92) 0 49.6%,#fff 49.6% 50.4%,rgba(70,30,0,.92) 50.4%);animation:scBgIn .45s ease-out}
.scVsSide{position:relative;display:flex;flex-direction:column;align-items:center;gap:6px;width:40%;animation:scInL .55s cubic-bezier(.2,1.4,.4,1) both}
.scVsSide.R{animation-name:scInR}
.scVsCap{width:118px;height:118px;border-radius:22px;overflow:hidden;border:3px solid #5ff1ff;box-shadow:0 0 26px rgba(95,241,255,.6);background:#0a0620}
.scVsSide.R .scVsCap{border-color:#ffb44a;box-shadow:0 0 26px rgba(255,180,74,.6)}
.scVsCap svg{width:100%;height:100%;display:block}
.scVsSide b{font-size:15px;color:#fff;text-shadow:0 2px 0 #000;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.scVsSide small{font-size:11px;color:#ffd54a}
.scVsMid{position:relative;display:flex;flex-direction:column;align-items:center;z-index:2}
.scVsMid i{font-style:normal;font-size:46px;color:#fff;text-shadow:0 0 18px #ff3d5e,0 4px 0 #000;animation:scVsPop .6s .35s cubic-bezier(.2,1.8,.4,1) both}
.scVsMid small{font-size:10px;color:#fff;opacity:.8;white-space:nowrap}
.scVsT{position:absolute;bottom:22%;left:0;right:0;text-align:center;font-size:12px;letter-spacing:2px;color:#fff;text-shadow:0 2px 0 #000;animation:scInL .6s .5s both}
@keyframes scBgIn{from{transform:scaleX(1.6);opacity:0}to{transform:none;opacity:1}}
@keyframes scInL{from{transform:translateX(-120%);opacity:0}to{transform:none;opacity:1}}
@keyframes scInR{from{transform:translateX(120%);opacity:0}to{transform:none;opacity:1}}
@keyframes scVsPop{from{transform:scale(3);opacity:0}to{transform:none;opacity:1}}
body.scOn #wavePrev,body.scOn #adBubble,body.scOn #autoBadge{display:none!important}
#scUi{display:flex;align-items:flex-end;gap:10px}
.scAb{position:relative;width:62px;height:62px;border-radius:50%;border:3px solid #000;color:#fff;font-family:'Russo One',sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;box-shadow:0 4px 0 #000;touch-action:none;margin-bottom:6px}
.scAb b{font-size:22px;line-height:1}.scAb small{font-size:7.5px;letter-spacing:.5px;margin-top:2px}
.scAb.atk{background:conic-gradient(#ff4d6d var(--p,100%),#3a1424 0);box-shadow:0 4px 0 #000,0 0 14px rgba(255,77,109,.45)}
.scAb.def{background:conic-gradient(#7dff6a var(--p,100%),#163a1c 0);box-shadow:0 4px 0 #000,0 0 14px rgba(125,255,106,.4)}
.scAb.cd{filter:saturate(.35) brightness(.75);box-shadow:0 4px 0 #000}
.scLoad{margin:0 0 9px}.scRow{display:flex;align-items:center;gap:5px;margin-bottom:6px}.scRow small{width:54px;font:9px 'Russo One',sans-serif;opacity:.7}
.scChip{flex:1;padding:6px 2px;border-radius:10px;border:1.5px solid rgba(255,255,255,.15);background:rgba(255,255,255,.05);color:#fff;font:600 11px system-ui,sans-serif;white-space:nowrap}
.scChip.on{border-color:#ff7be5;background:rgba(255,123,229,.18);box-shadow:0 0 10px rgba(255,123,229,.35)}
.scAbD{font-size:11px;opacity:.75;line-height:1.3}
#scOrdW{position:absolute;left:12px;bottom:calc(26px + env(safe-area-inset-bottom));z-index:40;display:flex;flex-direction:column;gap:7px}
.scOrd{width:58px;height:46px;border-radius:14px;border:2px solid #000;background:rgba(14,10,40,.9);color:#fff;font-family:'Russo One',sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;box-shadow:0 3px 0 #000;touch-action:none}
.scOrd b{font-size:17px;line-height:1}.scOrd small{font-size:8px;margin-top:2px}
.scOrd.on{background:linear-gradient(180deg,#1f6f8a,#0e3a4a);border-color:#5ff1ff;box-shadow:0 3px 0 #000,0 0 12px rgba(95,241,255,.5)}
.scSupRow{display:flex;flex-wrap:wrap;align-items:stretch;gap:5px;margin:2px 0 8px}.scSupRow>small{width:100%;font:9px 'Russo One',sans-serif;opacity:.7}.scSupRow>small i{font-style:normal;color:#ffd54a}
.scSupC{flex:1 1 30%;min-width:0;padding:5px 3px;border-radius:10px;border:1.5px solid rgba(255,255,255,.15);background:rgba(255,255,255,.05);color:#fff;display:flex;flex-direction:column;align-items:center;gap:1px}
.scSupC b{font-size:18px;line-height:1}.scSupC span{font:600 10px system-ui,sans-serif}.scSupC em{font-style:normal;font-size:8px;opacity:.65;text-align:center;line-height:1.1}
.scSupC.on{border-color:#5ff1ff;background:rgba(95,241,255,.16);box-shadow:0 0 10px rgba(95,241,255,.35)}
.scSupNo{font-size:11px;opacity:.7}
/* Resoconto dell'albero */
.tsBtn{display:block;width:100%;margin:6px 0 8px;padding:9px;border-radius:12px;border:1.5px solid #c08bff;background:linear-gradient(90deg,rgba(192,139,255,.22),rgba(95,241,255,.14));color:#fff;font:15px 'Russo One',sans-serif;box-shadow:0 0 14px rgba(192,139,255,.3)}
.tsBox{text-align:left}.tsHead{text-align:center;margin-bottom:10px}
.tsProg{display:flex;gap:10px;align-items:center;margin-bottom:12px}
.tsRing{flex:none;width:84px;height:84px;border-radius:50%;background:conic-gradient(#c08bff calc(var(--p)*1%),rgba(255,255,255,.08) 0);display:flex;flex-direction:column;align-items:center;justify-content:center;position:relative}
.tsRing::before{content:'';position:absolute;inset:7px;border-radius:50%;background:#140c30}.tsRing b,.tsRing small{position:relative}.tsRing b{font:20px 'Russo One',sans-serif}.tsRing small{font-size:9px;opacity:.7}
.tsBig{flex:1;display:grid;grid-template-columns:1fr 1fr;gap:6px}.tsBig div{background:rgba(255,255,255,.05);border:1px solid color-mix(in srgb,var(--c) 45%,transparent);border-radius:10px;padding:5px 7px;display:grid;grid-template-columns:auto 1fr;column-gap:6px;align-items:center}
.tsBig i{font-style:normal;grid-row:span 2;font-size:16px;color:var(--c)}.tsBig b{font:14px 'Russo One',sans-serif;color:var(--c)}.tsBig small{font-size:9px;opacity:.7}
.tsCat{background:rgba(255,255,255,.04);border:1px solid color-mix(in srgb,var(--c) 35%,transparent);border-radius:14px;padding:9px 10px;margin-bottom:9px}
.tsCT{font:13px 'Russo One',sans-serif;color:var(--c);margin-bottom:6px;display:flex;justify-content:space-between}.tsCT span{color:#fff;opacity:.7;font-size:11px}
.tsRow{display:flex;gap:8px;align-items:center;padding:5px 0;border-top:1px solid rgba(255,255,255,.06)}.tsRow:first-of-type{border-top:0}
.tsI{flex:none;width:30px;height:30px;border-radius:9px;display:flex;align-items:center;justify-content:center;background:color-mix(in srgb,var(--c) 18%,transparent);font-size:15px}
.tsM{flex:1;min-width:0}.tsN{display:flex;justify-content:space-between;gap:6px}.tsN b{font-size:12px;font-weight:700}.tsN span{font:14px 'Russo One',sans-serif;color:var(--c);white-space:nowrap}
.tsBar{height:5px;border-radius:3px;background:rgba(255,255,255,.08);margin:3px 0 2px;overflow:hidden}.tsBar i{display:block;height:100%;background:var(--c);border-radius:3px}
.tsS{display:flex;justify-content:space-between;gap:6px}.tsS small{font-size:9.5px;opacity:.6;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tsRow.off{opacity:.45}.tsRow.off .tsN span{color:#fff}
.tsUn{display:flex;flex-wrap:wrap;gap:5px}.tsUn span{font-size:11px;padding:3px 7px;border-radius:8px;background:rgba(192,139,255,.16);border:1px solid rgba(192,139,255,.4)}.tsUn span.off{opacity:.45;background:transparent;border-color:rgba(255,255,255,.15)}
.atNote{margin:10px 0;padding:8px 10px;border-radius:10px;background:rgba(255,180,74,.12);border:1px solid rgba(255,180,74,.4);color:#ffd28a;font-size:12px}
`;document.head.appendChild(s);})();

try{if(typeof renderHome==='function'&&curScreen==='sHome')renderHome();}catch(e){}
