(() => {
'use strict';

const TEAMS=[
{id:'MEX',name:'Meksika',flag:'🇲🇽'},{id:'RSA',name:'Güney Afrika',flag:'🇿🇦'},{id:'KOR',name:'Güney Kore',flag:'🇰🇷'},{id:'CZE',name:'Çekya',flag:'🇨🇿'},
{id:'CAN',name:'Kanada',flag:'🇨🇦'},{id:'BIH',name:'Bosna-Hersek',flag:'🇧🇦'},{id:'QAT',name:'Katar',flag:'🇶🇦'},{id:'SUI',name:'İsviçre',flag:'🇨🇭'},
{id:'BRA',name:'Brezilya',flag:'🇧🇷'},{id:'MAR',name:'Fas',flag:'🇲🇦'},{id:'HAI',name:'Haiti',flag:'🇭🇹'},{id:'SCO',name:'İskoçya',flag:'🏴󠁧󠁢󠁳󠁣󠁴󠁿'},
{id:'USA',name:'ABD',flag:'🇺🇸'},{id:'PAR',name:'Paraguay',flag:'🇵🇾'},{id:'AUS',name:'Avustralya',flag:'🇦🇺'},{id:'TUR',name:'Türkiye',flag:'🇹🇷'},
{id:'GER',name:'Almanya',flag:'🇩🇪'},{id:'CUW',name:'Curaçao',flag:'🇨🇼'},{id:'CIV',name:'Fildişi Sahili',flag:'🇨🇮'},{id:'ECU',name:'Ekvador',flag:'🇪🇨'},
{id:'NED',name:'Hollanda',flag:'🇳🇱'},{id:'JPN',name:'Japonya',flag:'🇯🇵'},{id:'SWE',name:'İsveç',flag:'🇸🇪'},{id:'TUN',name:'Tunus',flag:'🇹🇳'},
{id:'BEL',name:'Belçika',flag:'🇧🇪'},{id:'EGY',name:'Mısır',flag:'🇪🇬'},{id:'IRN',name:'İran',flag:'🇮🇷'},{id:'NZL',name:'Yeni Zelanda',flag:'🇳🇿'},
{id:'ESP',name:'İspanya',flag:'🇪🇸'},{id:'CPV',name:'Yeşil Burun Adaları',flag:'🇨🇻'},{id:'KSA',name:'Suudi Arabistan',flag:'🇸🇦'},{id:'URU',name:'Uruguay',flag:'🇺🇾'},
{id:'FRA',name:'Fransa',flag:'🇫🇷'},{id:'SEN',name:'Senegal',flag:'🇸🇳'},{id:'IRQ',name:'Irak',flag:'🇮🇶'},{id:'NOR',name:'Norveç',flag:'🇳🇴'},
{id:'ARG',name:'Arjantin',flag:'🇦🇷'},{id:'ALG',name:'Cezayir',flag:'🇩🇿'},{id:'AUT',name:'Avusturya',flag:'🇦🇹'},{id:'JOR',name:'Ürdün',flag:'🇯🇴'},
{id:'POR',name:'Portekiz',flag:'🇵🇹'},{id:'COD',name:'Kongo DC',flag:'🇨🇩'},{id:'UZB',name:'Özbekistan',flag:'🇺🇿'},{id:'COL',name:'Kolombiya',flag:'🇨🇴'},
{id:'ENG',name:'İngiltere',flag:'🏴󠁧󠁢󠁥󠁮󠁧󠁿'},{id:'CRO',name:'Hırvatistan',flag:'🇭🇷'},{id:'GHA',name:'Gana',flag:'🇬🇭'},{id:'PAN',name:'Panama',flag:'🇵🇦'}];
const TEAM=Object.fromEntries(TEAMS.map(t=>[t.id,t]));

const TEAM_SKILL_DATA=window.PWC_TEAM_SKILLS||{ratings:{}};
const TEAM_SKILLS=TEAM_SKILL_DATA.ratings||{};
const DEFAULT_SKILL={overall:75,accuracy:75,power:75,curve:75,composure:75,keeper:75};
function teamSkill(teamId){return TEAM_SKILLS[teamId]||DEFAULT_SKILL}
function skillCardHtml(teamId,compact=false){
  const team=TEAM[teamId]||{name:teamId,flag:'🏳️'};
  const skill=teamSkill(teamId);
  const rows=[
    ['İsabet',skill.accuracy],['Güç',skill.power],['Falso',skill.curve],
    ['Soğukkanlılık',skill.composure],['Kaleci',skill.keeper]
  ];
  return `<div class="skill-head"><strong>${team.flag} ${escapeHtml(team.name)} · Oyun yetenekleri</strong><span class="skill-overall">${skill.overall}</span></div>
    <div class="skill-grid">${rows.map(([label,value])=>`<div class="skill-item"><span>${label}</span><b>${value}</b><div class="skill-track"><i style="width:${value}%"></i></div></div>`).join('')}</div>
    ${compact?'':'<div class="small" style="margin-top:8px">FIFA sıralaması ve güncel takım formu baz alınarak oyun dengesi için ayarlanmıştır.</div>'}`;
}
function renderTeamSkills(){
  const menuTeam=$('teamSelect')?.value||'TUR';
  const lobbyTeam=$('lobbyTeamSelect')?.value||menuTeam;
  if($('menuSkillCard'))$('menuSkillCard').innerHTML=skillCardHtml(menuTeam);
  if($('lobbySkillCard'))$('lobbySkillCard').innerHTML=skillCardHtml(lobbyTeam,true);
}
function updateCurveUi(){
  if(!$('curveDot'))return;
  const value=clamp(game.curve||0,-1,1);
  $('curveDot').style.left=`${50+value*43}%`;
  $('curveLabel').textContent=Math.abs(value)<.08?'DÜZ':value<0?`SOLA FALSO %${Math.round(Math.abs(value)*100)}`:`SAĞA FALSO %${Math.round(value*100)}`;
}
function adjustCurve(delta){
  if(game.role!=='attack'||game.phase!=='aim')return;
  game.curve=clamp((game.curve||0)+delta,-1,1);
  updateCurveUi();
}
function heightText(value){
  if(value<.20)return 'YERDEN';
  if(value<.42)return 'ALÇAK';
  if(value<.68)return 'ORTA';
  if(value<.86)return 'YÜKSEK';
  return 'ÜST KÖŞE';
}
function updateHeightUi(){
  if(!$('heightFill'))return;
  const value=clamp(game.height??.55,.05,.98);
  $('heightFill').style.width=`${Math.round(value*100)}%`;
  $('heightLabel').textContent=`${heightText(value)} · %${Math.round(value*100)}`;
}
function adjustHeight(delta){
  if(game.role!=='attack'||game.phase!=='aim')return;
  game.height=clamp((game.height??.55)+delta,.05,.98);
  updateHeightUi();
}

const $=id=>document.getElementById(id);
const screens={menu:$('menuScreen'),lobby:$('lobbyScreen'),game:$('gameScreen')};
const APP_CONFIG=window.PWC_CONFIG||{};
const ACCOUNT_ORIGIN=String(APP_CONFIG.accountServer||'').replace(/\/$/,'');
const configuredPublicSite=String(APP_CONFIG.publicSite||'').replace(/\/$/,'');
const isLocalApp=['localhost','127.0.0.1'].includes(location.hostname);
const PUBLIC_SITE_ORIGIN=(!isLocalApp&&/^https?:$/.test(location.protocol)?location.origin:configuredPublicSite).replace(/\/$/,'');
const ACCOUNT_KEY='pwc26AccountV2';
const REGION_KEY='pwc26SelectedRegionV1';
const DEFAULT_REGIONS=Array.isArray(APP_CONFIG.regions)?APP_CONFIG.regions:[];
let regions=[...DEFAULT_REGIONS];
let selectedRegionId=new URLSearchParams(location.search).get('region')||localStorage.getItem(REGION_KEY)||'eu';
let remoteOrigin=(regions.find(item=>item.id===selectedRegionId)||regions[0]||{}).url||'';
let account=null,socialState=null,authMode='login',socialRefreshBusy=false;
let ws=null,clientId=null,room=null,yourIndex=-1,lastPing=0,pingMs=0,resumeAttempted=false;
let game={players:[],score:[0,0],kicks:[[],[]],turn:0,shooterIndex:0,role:'waiting',phase:'waiting',aimX:0,curve:0,height:.55,charging:false,power:.05,powerDir:1,shot:null,result:null,peerGlove:{x:.5,y:.75}};
let reconnectTimer=null,pingTimer=null,lastGloveSent=0,connectionGeneration=0;
let pendingAutoJoin=null,pendingFriendChallenge=null,pendingAfterAuth=null,pendingGameCommand=null,serverPings={};

function clamp(v,min,max){return Math.max(min,Math.min(max,v))}
function showScreen(name){Object.entries(screens).forEach(([key,el])=>el.classList.toggle('hidden',key!==name));window.scrollTo(0,0)}
function showError(message){const el=$('errorBox');el.textContent=message;el.classList.add('show');clearTimeout(showError.timer);showError.timer=setTimeout(()=>el.classList.remove('show'),3300)}
function sessionKey(){return `penaltyOnlineSessionV2_${selectedRegionId}`}
function loadSession(){try{return JSON.parse(sessionStorage.getItem(sessionKey())||'null')}catch{return null}}
function saveSession(msg){sessionStorage.setItem(sessionKey(),JSON.stringify({code:msg.code,token:msg.token,playerId:msg.playerId}));}
function clearSession(clearUrl=true){sessionStorage.removeItem(sessionKey());clientId=null;resumeAttempted=false;if(clearUrl)history.replaceState(null,'',location.pathname)}
function invitedCode(){return String(new URLSearchParams(location.search).get('room')||'').toUpperCase().replace(/[^A-Z2-9]/g,'').slice(0,6)}
function showInviteFromUrl(){const code=invitedCode();if(code){$('roomCodeInput').value=code;$('joinRow').classList.remove('hidden')}}
function send(message){if(ws?.readyState===WebSocket.OPEN)ws.send(JSON.stringify(message));else showError('Seçili oyun sunucusuna bağlantı yok.')}
function fillTeamSelect(select){select.innerHTML=TEAMS.map(t=>`<option value="${t.id}">${t.flag} ${t.name} · ${teamSkill(t.id).overall}</option>`).join('')}

function renderServers(){
  const html=regions.map(region=>{
    const ping=serverPings[region.id];
    const pingText=ping===undefined?'Test edilmedi':ping<0?'Bağlantı yok':`${ping} ms`;
    return `<button type="button" class="server-card ${region.id===selectedRegionId?'active':''}" data-region="${escapeHtml(region.id)}">
      <b>${escapeHtml(region.label)}</b>
      <span>${escapeHtml(region.location)}</span>
      <em>${pingText}</em>
    </button>`;
  }).join('');
  $('serverGrid').innerHTML=html||'<div class="empty-social">Sunucu listesi bulunamadı.</div>';
}
async function loadRegionConfig(){
  regions=[...DEFAULT_REGIONS];
  if(!regions.length)throw new Error('Oyun sunucuları app-config.js dosyasında tanımlı değil.');
  if(ACCOUNT_ORIGIN){
    try{
      const controller=new AbortController();
      const timeout=setTimeout(()=>controller.abort(),12000);
      const response=await fetch(`${ACCOUNT_ORIGIN}/api/config`,{cache:'no-store',signal:controller.signal});
      clearTimeout(timeout);
      if(response.ok){
        const data=await response.json();
        if(Array.isArray(data.regions)&&data.regions.length){
          const configuredById=new Map(DEFAULT_REGIONS.map(item=>[item.id,item]));
          regions=data.regions
            .map(item=>({...configuredById.get(item.id),...item,url:item.url||configuredById.get(item.id)?.url}))
            .filter(item=>item.id&&item.url);
        }
      }
    }catch(error){
      console.warn('Hesap sunucusundan bölge listesi alınamadı; app-config.js kullanılacak.',error);
    }
  }
  if(!regions.some(item=>item.id===selectedRegionId))selectedRegionId=regions[0].id;
  remoteOrigin=regions.find(item=>item.id===selectedRegionId)?.url||'';
  localStorage.setItem(REGION_KEY,selectedRegionId);
  renderServers();
}
async function testServers(){
  if(!regions.length)return;
  $('recommendedServerText').textContent='Ping ölçülüyor…';
  const results={};
  await Promise.all(regions.map(async region=>{
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),15000);
    const start=performance.now();
    try{
      const response=await fetch(`${region.url}/health?ts=${Date.now()}`,{cache:'no-store',signal:controller.signal});
      results[region.id]=response.ok?Math.max(1,Math.round(performance.now()-start)):-1;
    }catch{
      results[region.id]=-1;
    }finally{
      clearTimeout(timeout);
    }
  }));
  serverPings=results;
  renderServers();
  const available=Object.entries(results).filter(([,value])=>value>=0).sort((a,b)=>a[1]-b[1]);
  if(!available.length){
    $('recommendedServerText').textContent='Sunucular uyanıyor olabilir';
    return;
  }
  const best=regions.find(item=>item.id===available[0][0]);
  $('recommendedServerText').textContent=`Önerilen: ${best.label} · ${available[0][1]} ms`;
}
function selectRegion(regionId,autoJoinCode=null){
  const target=regions.find(item=>item.id===regionId);
  if(!target){showError('Seçilen sunucu bulunamadı.');return}
  if(room&&!autoJoinCode){showError('Sunucu değiştirmek için önce mevcut odadan ayrıl.');return}
  selectedRegionId=target.id;
  remoteOrigin=target.url;
  localStorage.setItem(REGION_KEY,selectedRegionId);
  if(autoJoinCode)pendingAutoJoin=String(autoJoinCode).toUpperCase();
  clearSession(false);
  renderServers();
  connect();
}

function loadAccount(){try{return JSON.parse(localStorage.getItem(ACCOUNT_KEY)||'null')}catch{return null}}
function saveAccount(value){account=value;localStorage.setItem(ACCOUNT_KEY,JSON.stringify(value));syncAccountUi()}
function clearAccount(){account=null;localStorage.removeItem(ACCOUNT_KEY);syncAccountUi()}
function syncAccountUi(){
  const loggedIn=Boolean(account);
  $('accountName').textContent=loggedIn?`@${account.username}`:'Giriş yapılmadı';
  $('nameInput').value=account?.username||'Oyuncu';
  $('loginOpenBtn').classList.toggle('hidden',loggedIn);
  $('registerOpenBtn').classList.toggle('hidden',loggedIn);
  $('refreshSocialBtn').classList.toggle('hidden',!loggedIn);
  $('logoutBtn').classList.toggle('hidden',!loggedIn);
  $('friendUsernameInput').disabled=!loggedIn;
  $('addFriendBtn').disabled=!loggedIn;
}
function setAuthMode(mode){
  authMode=mode==='register'?'register':'login';
  const registering=authMode==='register';
  $('loginTabBtn').classList.toggle('active',!registering);
  $('registerTabBtn').classList.toggle('active',registering);
  $('authTitle').textContent=registering?'Yeni Hesap Oluştur':'Giriş Yap';
  $('authDescription').textContent=registering?'Kullanıcı adın ve şifren bütün cihazlarda hesabına erişmeni sağlar.':'Kullanıcı adın ve şifrenle hesabına giriş yap.';
  $('authSubmitBtn').textContent=registering?'HESAP OLUŞTUR':'GİRİŞ YAP';
  $('accountPasswordInput').autocomplete=registering?'new-password':'current-password';
  $('authStatus').className='rules';
  $('authStatus').textContent=ACCOUNT_ORIGIN?`Hesap sunucusu: ${ACCOUNT_ORIGIN}`:'Hesap sunucusu ayarlanmamış.';
}
function openAuth(mode='login'){
  setAuthMode(mode);
  $('accountModal').classList.remove('hidden');
  setTimeout(()=>$('accountUsernameInput').focus(),50);
}
function closeAuth(clearPending=true){
  $('accountModal').classList.add('hidden');
  $('authStatus').className='rules';
  if(clearPending)pendingAfterAuth=null;
}
function requireAccount(action,mode='login'){
  if(account){action();return true}
  pendingAfterAuth=action;
  openAuth(mode);
  return false;
}
async function accountApi(path,options={}){
  if(!ACCOUNT_ORIGIN)throw new Error('Hesap sunucusu ayarlanmamış. public/app-config.js dosyasını kontrol et.');
  const headers={'Content-Type':'application/json',...(options.headers||{})};
  if(account?.token)headers.Authorization=`Bearer ${account.token}`;
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),75000);
  try{
    const response=await fetch(`${ACCOUNT_ORIGIN}${path}`,{...options,headers,signal:controller.signal,cache:'no-store'});
    let data={};
    try{data=await response.json()}catch{}
    if(response.status===401&&path!=='/api/login'){
      clearAccount();openAuth('login');
    }
    if(!response.ok)throw new Error(data.error||`Hesap sunucusu HTTP ${response.status} hatası verdi.`);
    return data;
  }catch(error){
    if(error?.name==='AbortError')throw new Error(`Hesap sunucusu 75 saniye içinde yanıt vermedi. Önce ${ACCOUNT_ORIGIN}/health adresini açıp sunucunun uyanmasını bekle.`);
    if(error instanceof TypeError)throw new Error(`Hesap sunucusuna ulaşılamadı: ${ACCOUNT_ORIGIN}. Render'da hesap servisinin Live olduğundan emin ol.`);
    throw error;
  }finally{clearTimeout(timeout)}
}
async function submitAuth(){
  const username=$('accountUsernameInput').value.trim();
  const password=$('accountPasswordInput').value;
  const status=$('authStatus');
  status.className='rules';status.textContent='Hesap sunucusuna bağlanılıyor…';
  $('authSubmitBtn').disabled=true;
  try{
    const path=authMode==='register'?'/api/register':'/api/login';
    const data=await accountApi(path,{method:'POST',body:JSON.stringify({username,password})});
    saveAccount(data.account);
    $('accountPasswordInput').value='';
    closeAuth(false);
    await refreshSocial();
    const action=pendingAfterAuth;pendingAfterAuth=null;
    if(action)setTimeout(action,0);
  }catch(error){
    status.className='rules auth-error';status.textContent=error.message;
  }finally{$('authSubmitBtn').disabled=false}
}
async function verifyAccount(){
  account=loadAccount();syncAccountUi();
  if(!account)return false;
  try{
    const data=await accountApi('/api/me');
    saveAccount({...account,username:data.profile.username});
    return true;
  }catch(error){
    console.warn(error);clearAccount();socialState=null;renderSocial();
    return false;
  }
}
async function logoutAccount(){
  try{if(account)await accountApi('/api/logout',{method:'POST',body:'{}'})}catch{}
  clearAccount();socialState=null;renderSocial();showError('Hesaptan çıkış yapıldı.');
}
async function refreshSocial(){
  if(!account||socialRefreshBusy)return;
  socialRefreshBusy=true;
  try{
    const data=await accountApi('/api/social');
    socialState=data;renderSocial();
  }catch(error){showError(error.message)}
  finally{socialRefreshBusy=false}
}
function renderSocial(){
  if(!account){
    $('friendRequestsList').innerHTML='<div class="empty-social">Arkadaş eklemek için giriş yap.</div>';
    $('friendsList').innerHTML='<div class="empty-social">Arkadaşlarını görmek için giriş yap.</div>';
    $('matchInvitesList').innerHTML='<div class="empty-social">Maç davetlerini görmek için giriş yap.</div>';
    return;
  }
  const incoming=socialState?.incomingRequests||[],outgoing=socialState?.outgoingRequests||[];
  $('friendRequestsList').innerHTML=[
    ...incoming.map(item=>`<div class="social-item"><div><strong>@${escapeHtml(item.username)}</strong><span>Sana arkadaşlık isteği gönderdi</span></div><div class="mini-actions"><button class="mini-btn accept" data-friend-accept="${item.id}">Kabul</button><button class="mini-btn reject" data-friend-reject="${item.id}">Reddet</button></div></div>`),
    ...outgoing.map(item=>`<div class="social-item"><div><strong>@${escapeHtml(item.username)}</strong><span>İstek gönderildi</span></div></div>`)
  ].join('')||'<div class="empty-social">Bekleyen arkadaşlık isteği yok.</div>';

  const friends=socialState?.friends||[];
  $('friendsList').innerHTML=friends.map(item=>`<div class="social-item"><div><strong>@${escapeHtml(item.username)}</strong><span>${item.online?'🟢 Çevrimiçi':'⚪ Çevrimdışı'}</span></div><div class="mini-actions"><button class="mini-btn play" data-challenge="${escapeHtml(item.username)}">OYNA</button><button class="mini-btn reject" data-remove-friend="${escapeHtml(item.username)}">Sil</button></div></div>`).join('')||'<div class="empty-social">Henüz arkadaşın yok.</div>';

  const invites=socialState?.incomingInvites||[];
  $('matchInvitesList').innerHTML=invites.map(item=>{
    const region=regions.find(region=>region.id===item.region);
    return `<div class="social-item"><div><strong>@${escapeHtml(item.fromUsername)}</strong><span>${escapeHtml(region?.label||item.region)} sunucusunda maç daveti</span></div><div class="mini-actions"><button class="mini-btn accept" data-invite-accept="${item.id}">Katıl</button><button class="mini-btn reject" data-invite-reject="${item.id}">Reddet</button></div></div>`;
  }).join('')||'<div class="empty-social">Yeni maç daveti yok.</div>';
}
async function addFriend(){
  const username=$('friendUsernameInput').value.trim();
  if(!username)return;
  try{
    const data=await accountApi('/api/friends/request',{method:'POST',body:JSON.stringify({username})});
    $('friendUsernameInput').value='';showError(data.message||'Arkadaşlık isteği gönderildi.');await refreshSocial();
  }catch(error){showError(error.message)}
}
async function respondFriend(requestId,accept){
  try{
    await accountApi('/api/friends/respond',{method:'POST',body:JSON.stringify({requestId,accept})});
    await refreshSocial();
  }catch(error){showError(error.message)}
}
async function removeFriend(username){
  if(!confirm(`@${username} arkadaş listesinden çıkarılsın mı?`))return;
  try{
    await accountApi('/api/friends/remove',{method:'POST',body:JSON.stringify({username})});
    await refreshSocial();
  }catch(error){showError(error.message)}
}
function challengeFriend(username){
  requireAccount(()=>{
    pendingFriendChallenge=username;
    queueGameCommand({type:'create_room',name:account.username,team:$('teamSelect').value});
  });
}
async function sendPendingFriendInvite(code){
  if(!pendingFriendChallenge)return;
  const username=pendingFriendChallenge;pendingFriendChallenge=null;
  try{
    await accountApi('/api/matches/invite',{
      method:'POST',
      body:JSON.stringify({toUsername:username,region:selectedRegionId,roomCode:code})
    });
    showError(`@${username} kullanıcısına maç daveti gönderildi.`);
    await refreshSocial();
  }catch(error){showError(error.message)}
}
async function respondMatchInvite(inviteId,accept){
  try{
    const data=await accountApi('/api/matches/respond',{
      method:'POST',
      body:JSON.stringify({inviteId,accept})
    });
    await refreshSocial();
    if(data.accepted&&data.match){
      clearSession(false);room=null;
      selectRegion(data.match.region,data.match.roomCode);
      showError(`@${data.match.fromUsername} maçına bağlanılıyor…`);
    }
  }catch(error){showError(error.message)}
}
function queueGameCommand(message){
  if(ws?.readyState===WebSocket.OPEN){send(message);return}
  pendingGameCommand=message;
  showError('Seçili oyun sunucusuna bağlanılıyor…');
  connect();
}
function createRoomAction(){
  clearSession(false);
  queueGameCommand({type:'create_room',name:account.username,team:$('teamSelect').value});
}
function joinRoomAction(){
  const code=$('roomCodeInput').value.trim().toUpperCase();
  if(code.length!==6){showError('Altı karakterli geçerli bir oda kodu yaz.');return}
  clearSession(false);
  queueGameCommand({type:'join_room',code,name:account.username,team:$('teamSelect').value});
}
function connect(){
  clearTimeout(reconnectTimer);
  const generation=++connectionGeneration;
  const targetOrigin=remoteOrigin;
  if(ws){try{ws.close()}catch{}}
  $('connectionLed').classList.remove('on');
  $('connectionText').textContent=`${regions.find(item=>item.id===selectedRegionId)?.label||selectedRegionId} sunucusuna bağlanıyor…`;
  const originUrl=new URL(targetOrigin);
  const protocol=originUrl.protocol==='https:'?'wss':'ws';
  const socket=new WebSocket(`${protocol}://${originUrl.host}/ws`);
  ws=socket;
  socket.addEventListener('open',()=>{
    if(generation!==connectionGeneration){socket.close();return}
    $('connectionLed').classList.add('on');
    $('connectionText').textContent=`Bağlı · ${regions.find(item=>item.id===selectedRegionId)?.label||selectedRegionId} · ${originUrl.host}`;
    clearInterval(pingTimer);pingTimer=setInterval(()=>{lastPing=Date.now();send({type:'ping'})},3000);
    if(pendingAutoJoin){
      const code=pendingAutoJoin;pendingAutoJoin=null;clearSession(false);
      if(account)send({type:'join_room',code,name:account.username,team:$('teamSelect').value});
      else{$('roomCodeInput').value=code;$('joinRow').classList.remove('hidden');}
      return;
    }
    if(pendingGameCommand){
      const command=pendingGameCommand;pendingGameCommand=null;send(command);return;
    }
    const saved=loadSession(),invite=invitedCode();
    if(saved&&(!invite||invite===saved.code)&&!resumeAttempted){resumeAttempted=true;send({type:'resume_room',code:saved.code,token:saved.token})}
    else if(saved&&invite&&invite!==saved.code){clearSession(false);showInviteFromUrl()}
  });
  socket.addEventListener('message',event=>{if(generation!==connectionGeneration)return;try{handleMessage(JSON.parse(event.data))}catch{}});
  socket.addEventListener('close',()=>{
    if(generation!==connectionGeneration)return;
    $('connectionLed').classList.remove('on');$('connectionText').textContent='Bağlantı kesildi, yeniden deneniyor…';
    clearInterval(pingTimer);resumeAttempted=false;reconnectTimer=setTimeout(connect,1600);
  });
  socket.addEventListener('error',()=>{});
}
function handleMessage(msg){
  switch(msg.type){
    case 'connected':break;
    case 'session':saveSession(msg);clientId=msg.playerId;break;
    case 'resumed':break;
    case 'resume_failed':clearSession(false);showInviteFromUrl();showError('Önceki oda artık bulunamıyor. Yeni bir odaya katılabilirsin.');break;
    case 'room_created':sendPendingFriendInvite(msg.code);break;
    case 'room_joined':break;
    case 'room_state':updateRoom(msg);break;
    case 'game_started':startGame(msg);break;
    case 'game_resumed':startGame(msg);setTurn({...msg,shooterIndex:msg.turn%2,defenderIndex:1-(msg.turn%2)});showError('Maç bağlantısı yeniden kuruldu.');break;
    case 'turn':setTurn(msg);break;
    case 'shot_launched':launchShot(msg);break;
    case 'peer_glove':game.peerGlove={x:msg.x,y:msg.y};break;
    case 'shot_result':receiveResult(msg);break;
    case 'game_over':showGameOver(msg);break;
    case 'rematch_status':$('rematchText').textContent=msg.count===1?'Rakibin rövanş onayı bekleniyor…':'Rövanş başlıyor…';break;
    case 'opponent_reconnecting':game.phase='paused';$('kickBtn').disabled=true;showError(msg.message||'Rakibin yeniden bağlanması bekleniyor.');break;
    case 'opponent_reconnected':showError('Rakibin yeniden bağlandı.');break;
    case 'opponent_left':showError(msg.message||'Rakip ayrıldı.');$('resultModal').classList.add('hidden');showScreen('lobby');break;
    case 'pong':pingMs=Math.max(0,Date.now()-lastPing);$('pingText').textContent=`Online gecikme: ${pingMs} ms`;break;
    case 'error':showError(msg.message||'Bir hata oluştu.');break;
  }
}
function updateRoom(snapshot){
  room=snapshot;yourIndex=room.players.findIndex(p=>p.id===room.yourId);
  if(room.status==='lobby'){
    showScreen('lobby');$('roomCodeText').textContent=room.code;
    const base=PUBLIC_SITE_ORIGIN||location.origin;
    const invite=`${base}/online.html?room=${room.code}&region=${selectedRegionId}`;
    $('inviteLink').value=invite;
    history.replaceState(null,'',`?room=${room.code}&region=${selectedRegionId}`);
    renderLobby();
  }
}
function renderLobby(){
  const cards=[0,1].map(index=>{
    const p=room.players[index];
    if(!p)return `<div class="player-card empty"><div><div style="font-size:38px">⌛</div><strong>Oyuncu bekleniyor</strong></div></div>`;
    const t=TEAM[p.team];
    return `<div class="player-card"><div class="pflag">${t.flag}</div><h3>${escapeHtml(p.name)}</h3><div class="small">${escapeHtml(t.name)} · Genel ${teamSkill(p.team).overall}</div><span class="ready-pill ${p.ready&&p.connected?'on':''}">${!p.connected?'YENİDEN BAĞLANIYOR':p.ready?'HAZIR':'BEKLİYOR'}</span></div>`;
  });
  $('playersGrid').innerHTML=`${cards[0]}<div class="vs">VS</div>${cards[1]}`;
  const me=room.players[yourIndex];
  if(me){$('lobbyTeamSelect').value=me.team;$('readyBtn').textContent=me.ready?'HAZIRLIĞI İPTAL ET':'HAZIRIM';$('readyBtn').className=me.ready?'btn cyan big':'btn primary big';renderTeamSkills()}
  $('waitingText').textContent=room.players.length<2?'İkinci oyuncu bekleniyor…':room.players.every(p=>p.ready&&p.connected)?'Maç başlıyor…':room.players.some(p=>!p.connected)?'Oyuncunun yeniden bağlanması bekleniyor…':'İki oyuncunun da Hazırım demesi gerekiyor.';
}
function escapeHtml(value){return String(value).replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]))}
function startGame(msg){
  game.players=msg.players;game.score=msg.score;game.kicks=msg.kicks;game.phase='waiting';game.shot=null;game.result=null;
  yourIndex=msg.players.findIndex(p=>p.id===clientId);$('resultModal').classList.add('hidden');showScreen('game');resizeCanvas();renderScore();
  $('gamePrompt').innerHTML='<strong>Maç başlıyor</strong><span>İlk penaltı hazırlanıyor.</span>';
}
function setTurn(msg){
  game.turn=msg.turn;game.shooterIndex=msg.shooterIndex;game.score=msg.score;game.kicks=msg.kicks;game.shot=null;game.result=null;game.aimX=0;game.curve=0;game.height=.55;game.charging=false;game.power=.05;game.powerDir=1;game.peerGlove={x:.5,y:.75};
  game.role=yourIndex===game.shooterIndex?'attack':'defense';game.phase=game.role==='attack'?'aim':'defense_wait';
  $('powerFill').style.width='0%';renderScore();configureRole();resetScene();
}
function configureRole(){
  const attack=game.role==='attack';
  $('roleBadge').textContent=attack?'⚽ PENALTI ATIYORSUN':'🧤 KALECİSİN';
  $('powerTrack').classList.toggle('hidden',!attack);
  $('curvePanel').classList.toggle('hidden',!attack);
  $('heightPanel').classList.toggle('hidden',!attack);
  $('gameSkillCard').classList.toggle('hidden',!attack);
  if(attack){
    const shooter=game.players[game.shooterIndex];
    $('gameSkillCard').innerHTML=skillCardHtml(shooter?.team||'TUR',true);
  }
  updateCurveUi();
  updateHeightUi();
  $('kickBtn').className=attack?'kick-btn':'kick-btn defense';
  $('kickBtn').disabled=!attack;$('kickBtn').textContent=attack?'BASILI TUT: ŞUT':'ELDİVENLER FAREYİ TAKİP EDİYOR';
  $('gamePrompt').innerHTML=attack?'<strong>A/D nişan · W/S yükseklik · ←/→ falso</strong><span>Space yalnızca şut gücünü ayarlar; bırakınca vurur.</span>':'<strong>Rakibin şutunu bekle</strong><span>Top gelirken eldivenleri canlı olarak topun önüne götür.</span>';
  canvas.style.cursor=attack?'crosshair':'none';
}
function launchShot(msg){
  game.shot={...msg,localResult:null};game.phase='flight';
  if(game.role==='defense')$('gamePrompt').innerHTML='<strong>ŞUT GELİYOR!</strong><span>Eldivenleri topun önüne götür.</span>';
  else $('gamePrompt').innerHTML='<strong>Top kaleye gidiyor</strong><span>Rakibin kurtarışını bekle.</span>';
}
function receiveResult(msg){
  game.score=msg.score;game.kicks=msg.kicks;game.result=msg.result;game.phase='result';renderScore();
  const savedByYou=msg.result==='save'&&game.role==='defense';
  const goalByYou=msg.result==='goal'&&game.role==='attack';
  if(msg.result==='goal')showToast('GOL!',goalByYou);
  else if(msg.result==='save')showToast(savedByYou?'KURTARDIN!':'KURTARDI!',savedByYou);
  else showToast('DIŞARI!',game.role==='defense');
  $('kickBtn').disabled=true;
}
function renderScore(){
  if(game.players.length<2)return;
  const h=game.players[0],a=game.players[1],ht=TEAM[h.team],at=TEAM[a.team];
  $('homeInfo').innerHTML=`<span class="flag">${ht.flag}</span><div><strong>${escapeHtml(h.name)}</strong><div class="small">${escapeHtml(ht.name)}</div><div class="dots">${dots(game.kicks[0])}</div></div>`;
  $('awayInfo').innerHTML=`<div><strong>${escapeHtml(a.name)}</strong><div class="small">${escapeHtml(at.name)}</div><div class="dots">${dots(game.kicks[1])}</div></div><span class="flag">${at.flag}</span>`;
  $('scoreText').textContent=`${game.score[0]} - ${game.score[1]}`;
}
function dots(list){return list.map(v=>`<span class="dot ${v?'goal':'miss'}"></span>`).join('')}
function showToast(text,good){const el=$('toast');el.textContent=text;el.style.color=good?'var(--green)':'var(--red)';el.classList.add('show');setTimeout(()=>el.classList.remove('show'),900)}
function showGameOver(msg){
  game.score=msg.score;game.kicks=msg.kicks;renderScore();const won=msg.winnerIndex===yourIndex;const h=game.players[0],a=game.players[1];
  $('resultTitle').textContent=won?'Kazandın!':'Mağlup oldun';$('resultFlags').innerHTML=`<span>${TEAM[h.team].flag}</span><b>${msg.score[0]} - ${msg.score[1]}</b><span>${TEAM[a.team].flag}</span>`;
  $('resultText').textContent=won?'Canlı online penaltı serisini kazandın.':'Rakibin bu penaltı serisini kazandı.';$('rematchText').textContent='';$('rematchBtn').disabled=false;$('resultModal').classList.remove('hidden');
}

const canvas=$('gameCanvas'),ctx=canvas.getContext('2d');let cw=1000,ch=600,dpr=1,lastFrame=performance.now();
const goal={x:210,y:90,w:580,h:285};
const scene={ballX:500,ballY:520,ballR:18,keeperX:500,keeperY:330,gloveX:.5,gloveY:.75,gloveTargetX:.5,gloveTargetY:.75,run:0};
function resizeCanvas(){const r=canvas.getBoundingClientRect();dpr=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(r.width*dpr);canvas.height=Math.round(r.height*dpr);cw=r.width;ch=r.height;ctx.setTransform(dpr,0,0,dpr,0,0);const portrait=cw/ch<1.15;goal.x=cw*(portrait?.08:.21);goal.w=cw*(portrait?.84:.58);goal.y=ch*(portrait?.12:.14);goal.h=ch*(portrait?.34:.42);resetScene()}
function resetScene(){scene.ballX=cw/2;scene.ballY=ch*(cw/ch<1.15?.79:.87);scene.ballR=Math.max(12,cw*.018);scene.keeperX=cw/2;scene.keeperY=goal.y+goal.h*.82;scene.gloveX=.5;scene.gloveY=.75;scene.gloveTargetX=.5;scene.gloveTargetY=.75;scene.run=0}
function canvasPoint(e){const r=canvas.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top}}
function handlePointer(e){if(screens.game.classList.contains('hidden'))return;const p=canvasPoint(e);if(game.role==='attack'&&game.phase==='aim'){game.aimX=clamp((p.x-cw/2)/(cw*.43),-1,1)}else if(game.role==='defense'&&(game.phase==='defense_wait'||game.phase==='flight')){scene.gloveTargetX=clamp(p.x/cw,.04,.96);scene.gloveTargetY=clamp(p.y/ch,.06,.94);const now=performance.now();if(now-lastGloveSent>28){lastGloveSent=now;send({type:'glove',x:scene.gloveTargetX,y:scene.gloveTargetY})}}}
canvas.addEventListener('pointermove',handlePointer);canvas.addEventListener('pointerdown',handlePointer);
function startCharge(e){if(e)e.preventDefault();if(game.role!=='attack'||game.phase!=='aim'||game.charging)return;game.charging=true;game.power=.05;game.powerDir=1}
function releaseCharge(){if(!game.charging||game.role!=='attack'||game.phase!=='aim')return;game.charging=false;game.phase='sent';$('kickBtn').disabled=true;send({type:'shot',aimX:game.aimX,curve:game.curve,power:game.power,height:game.height})}
$('kickBtn').addEventListener('pointerdown',startCharge);window.addEventListener('pointerup',releaseCharge);
window.addEventListener('keydown',e=>{
  if(screens.game.classList.contains('hidden'))return;
  if(game.role==='attack'){
    const key=e.key.toLowerCase();
    if(key==='a')game.aimX=clamp(game.aimX-.075,-1,1);
    if(key==='d')game.aimX=clamp(game.aimX+.075,-1,1);
    if(key==='w'){e.preventDefault();adjustHeight(.06)}
    if(key==='s'){e.preventDefault();adjustHeight(-.06)}
    if(e.key==='ArrowLeft'){e.preventDefault();adjustCurve(-.08)}
    if(e.key==='ArrowRight'){e.preventDefault();adjustCurve(.08)}
    if(e.key==='ArrowDown'){e.preventDefault();game.curve=0;updateCurveUi()}
    if(e.code==='Space'&&!game.charging){e.preventDefault();startCharge()}
  }else{
    const step=.035;
    if(e.key==='ArrowLeft'||e.key.toLowerCase()==='a')scene.gloveTargetX=clamp(scene.gloveTargetX-step,.04,.96);
    if(e.key==='ArrowRight'||e.key.toLowerCase()==='d')scene.gloveTargetX=clamp(scene.gloveTargetX+step,.04,.96);
    if(e.key==='ArrowUp'||e.key.toLowerCase()==='w')scene.gloveTargetY=clamp(scene.gloveTargetY-step,.06,.94);
    if(e.key==='ArrowDown'||e.key.toLowerCase()==='s')scene.gloveTargetY=clamp(scene.gloveTargetY+step,.06,.94);
    send({type:'glove',x:scene.gloveTargetX,y:scene.gloveTargetY});
  }
});
window.addEventListener('keyup',e=>{if(e.code==='Space')releaseCharge()});
function update(dt,now){
  scene.gloveX+=(scene.gloveTargetX-scene.gloveX)*Math.min(1,dt*.018);scene.gloveY+=(scene.gloveTargetY-scene.gloveY)*Math.min(1,dt*.018);
  if(game.charging){game.power+=game.powerDir*dt*.00103;if(game.power>=1){game.power=1;game.powerDir=-1}if(game.power<=.05){game.power=.05;game.powerDir=1}$('powerFill').style.width=`${Math.round(game.power*100)}%`;$('gamePrompt').innerHTML=`<strong>Şut gücü: %${Math.round(game.power*100)}</strong><span>Yükseklik ${heightText(game.height)} %${Math.round(game.height*100)} · Falso %${Math.round(Math.abs(game.curve)*100)} · Space bırakılınca vurur.</span>`}
  if(game.role==='defense'&&game.phase==='defense_wait')scene.run=(scene.run+dt*.00055)%1;
}
function shotPosition(now){if(!game.shot)return null;const t=clamp((Date.now()-game.shot.startAt)/game.shot.duration,0,1),e=t*t*(3-2*t),bend=Math.sin(Math.PI*t)*(game.shot.curve||0)*.14;return{t,x:.5+(game.shot.endX-.5)*e+bend,y:.39+(game.shot.endY-.39)*e-Math.sin(Math.PI*t)*.025,r:.009+.055*Math.pow(t,1.55)}}
function draw(){ctx.clearRect(0,0,cw,ch);if(game.role==='defense')drawDefense();else drawAttack()}
function drawAttack(){
  drawStadium();drawGoal();drawKeeper();if(game.phase==='aim'||game.phase==='sent')drawArrow();
  let bx=scene.ballX,by=scene.ballY,br=scene.ballR;const pos=shotPosition(Date.now());if(pos&&game.phase!=='result'){const normalizedGoalY=clamp(((game.shot.endY??.5)-.055)/(.94-.055),0,1);const targetY=goal.y+goal.h*normalizedGoalY;const eased=pos.t*pos.t*(3-2*pos.t);bx=cw*.5+(pos.x-.5)*cw*.92;by=scene.ballY+(targetY-scene.ballY)*eased-Math.sin(Math.PI*pos.t)*ch*.08;br=Math.max(7,scene.ballR*(1-pos.t*.48));scene.keeperX=cw*(game.peerGlove.x||.5);scene.keeperY=goal.y+goal.h*(game.peerGlove.y||.75)}drawBall(bx,by,br)
}
function drawDefense(){
  const horizon=ch*.34;const g=ctx.createLinearGradient(0,0,0,ch);g.addColorStop(0,'#06172c');g.addColorStop(horizon/ch,'#173d50');g.addColorStop(horizon/ch+.01,'#236a3e');g.addColorStop(1,'#2b8a4d');ctx.fillStyle=g;ctx.fillRect(0,0,cw,ch);ctx.fillStyle='rgba(0,0,0,.4)';ctx.fillRect(0,ch*.05,cw,ch*.25);drawCrowd(ch*.06,ch*.29);
  const f={l:cw*.055,r:cw*.945,t:ch*.055,b:ch*.94};ctx.strokeStyle='#fff';ctx.lineWidth=Math.max(6,cw*.009);ctx.lineCap='round';ctx.beginPath();ctx.moveTo(f.l,f.b);ctx.lineTo(f.l,f.t);ctx.lineTo(f.r,f.t);ctx.lineTo(f.r,f.b);ctx.stroke();ctx.strokeStyle='rgba(255,255,255,.16)';ctx.lineWidth=1;for(let i=1;i<9;i++){const x=f.l+(f.r-f.l)*i/9;ctx.beginPath();ctx.moveTo(x,f.t);ctx.lineTo(cw/2+(x-cw/2)*.82,f.b);ctx.stroke()}for(let i=1;i<7;i++){const y=f.t+(f.b-f.t)*i/7;ctx.beginPath();ctx.moveTo(f.l,y);ctx.lineTo(f.r,y);ctx.stroke()}
  drawShooter();const p=shotPosition(Date.now());if(p)drawBall(p.x*cw,p.y*ch,p.r*cw);drawGloves()
}
function drawStadium(){const g=ctx.createLinearGradient(0,0,0,ch);g.addColorStop(0,'#06172c');g.addColorStop(.38,'#0c2c43');g.addColorStop(.39,'#17603a');g.addColorStop(1,'#27834c');ctx.fillStyle=g;ctx.fillRect(0,0,cw,ch);ctx.fillStyle='rgba(0,0,0,.42)';ctx.fillRect(0,ch*.07,cw,ch*.30);drawCrowd(ch*.08,ch*.35);const fy=ch*.37;for(let i=0;i<7;i++){ctx.fillStyle=i%2?'rgba(8,79,40,.22)':'rgba(90,180,103,.12)';ctx.fillRect(0,fy+i*(ch-fy)/7,cw,(ch-fy)/7)}}
function drawCrowd(top,bottom){for(let i=0;i<160;i++){const x=(i*71%997)/997*cw,y=top+((i*137)%293)/293*(bottom-top);ctx.fillStyle=i%3===0?'rgba(255,211,91,.48)':'rgba(255,255,255,.26)';ctx.beginPath();ctx.arc(x,y,1.5+(i%3),0,Math.PI*2);ctx.fill()}}
function drawGoal(){ctx.fillStyle='rgba(255,255,255,.035)';ctx.fillRect(goal.x,goal.y,goal.w,goal.h);ctx.strokeStyle='rgba(255,255,255,.22)';ctx.lineWidth=1;for(let i=0;i<=12;i++){const x=goal.x+goal.w*i/12;ctx.beginPath();ctx.moveTo(x,goal.y);ctx.lineTo(x,goal.y+goal.h);ctx.stroke()}for(let i=0;i<=7;i++){const y=goal.y+goal.h*i/7;ctx.beginPath();ctx.moveTo(goal.x,y);ctx.lineTo(goal.x+goal.w,y);ctx.stroke()}ctx.strokeStyle='#fff';ctx.lineWidth=Math.max(5,cw*.007);ctx.beginPath();ctx.moveTo(goal.x,goal.y+goal.h);ctx.lineTo(goal.x,goal.y);ctx.lineTo(goal.x+goal.w,goal.y);ctx.lineTo(goal.x+goal.w,goal.y+goal.h);ctx.stroke()}
function drawArrow(){
  const start={x:scene.ballX,y:scene.ballY-scene.ballR};
  const end={x:goal.x+goal.w/2+game.aimX*goal.w*.45+game.curve*goal.w*.07,y:goal.y+goal.h*(.96-clamp(game.height??.55,.05,.98)*.93)};
  const control={x:(start.x+end.x)/2+game.curve*goal.w*.28,y:(start.y+end.y)/2-ch*.05};
  const tx=end.x-control.x,ty=end.y-control.y,len=Math.hypot(tx,ty)||1,ux=tx/len,uy=ty/len,head=Math.max(13,cw*.018);
  ctx.strokeStyle='rgba(255,211,91,.95)';ctx.fillStyle='rgba(255,211,91,.95)';ctx.lineWidth=Math.max(4,cw*.005);ctx.lineCap='round';
  ctx.beginPath();ctx.moveTo(start.x,start.y);ctx.quadraticCurveTo(control.x,control.y,end.x-ux*head,end.y-uy*head);ctx.stroke();
  ctx.beginPath();ctx.moveTo(end.x,end.y);ctx.lineTo(end.x-ux*head-uy*head*.55,end.y-uy*head+ux*head*.55);ctx.lineTo(end.x-ux*head+uy*head*.55,end.y-uy*head-ux*head*.55);ctx.closePath();ctx.fill();
}
function drawKeeper(){const sc=clamp(cw/1000,.55,1.05);ctx.save();ctx.translate(scene.keeperX,scene.keeperY);ctx.strokeStyle='#eac39d';ctx.lineWidth=11*sc;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(-10*sc,-8*sc);ctx.lineTo(-48*sc,-22*sc);ctx.moveTo(10*sc,-8*sc);ctx.lineTo(48*sc,-22*sc);ctx.stroke();ctx.fillStyle='#25a273';ctx.fillRect(-27*sc,-31*sc,54*sc,65*sc);ctx.fillStyle='#eac39d';ctx.beginPath();ctx.arc(0,-45*sc,15*sc,0,Math.PI*2);ctx.fill();ctx.restore()}
function drawShooter(){const t=game.phase==='defense_wait'?scene.run:1,x=cw/2-(1-t)*cw*.06,y=ch*.355+t*ch*.04,sc=clamp(cw/1000,.55,1),p=game.players[game.shooterIndex],team=p?TEAM[p.team]:null;ctx.save();ctx.translate(x,y);ctx.strokeStyle='#172331';ctx.lineWidth=6*sc;ctx.beginPath();ctx.moveTo(-4*sc,13*sc);ctx.lineTo(-12*sc,31*sc);ctx.moveTo(4*sc,13*sc);ctx.lineTo(12*sc,31*sc);ctx.stroke();ctx.fillStyle=team?.id==='BRA'?'#e2c33e':'#d94b54';ctx.fillRect(-13*sc,-17*sc,26*sc,34*sc);ctx.fillStyle='#eac39d';ctx.beginPath();ctx.arc(0,-24*sc,7*sc,0,Math.PI*2);ctx.fill();ctx.restore();if(!game.shot){ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(cw/2,ch*.415,Math.max(3,cw*.005),0,Math.PI*2);ctx.fill()}}
function drawGloves(){const sc=clamp(cw/1000,.58,1.08),x=scene.gloveX*cw,y=scene.gloveY*ch,spread=clamp(cw*.055,28,55),centers=[{x:x-spread,y},{x:x+spread,y}];ctx.strokeStyle='rgba(205,225,240,.56)';ctx.lineWidth=18*sc;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(cw*.27,ch);ctx.lineTo(centers[0].x,centers[0].y+12*sc);ctx.moveTo(cw*.73,ch);ctx.lineTo(centers[1].x,centers[1].y+12*sc);ctx.stroke();for(const c of centers){ctx.fillStyle='#f5f7fb';ctx.strokeStyle='#1b3146';ctx.lineWidth=3*sc;ctx.beginPath();ctx.roundRect(c.x-25*sc,c.y-28*sc,50*sc,58*sc,15*sc);ctx.fill();ctx.stroke();ctx.fillStyle='#58d7ff';ctx.beginPath();ctx.roundRect(c.x-20*sc,c.y-18*sc,40*sc,23*sc,8*sc);ctx.fill()}}
function drawBall(x,y,r){ctx.save();ctx.translate(x,y);ctx.fillStyle='rgba(0,0,0,.22)';ctx.beginPath();ctx.ellipse(4,r*.85,r,r*.32,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.fill();ctx.fillStyle='#1c2935';ctx.beginPath();ctx.arc(0,0,r*.34,0,Math.PI*2);ctx.fill();ctx.restore()}
function loop(now){const dt=Math.min(34,now-lastFrame);lastFrame=now;update(dt,now);draw();requestAnimationFrame(loop)}

$('copyInviteBtn').addEventListener('click',async()=>{
  const value=$('inviteLink').value;if(!value)return;
  try{await navigator.clipboard.writeText(value);$('copyInviteBtn').textContent='Kopyalandı';setTimeout(()=>$('copyInviteBtn').textContent='Bağlantıyı Kopyala',1400)}
  catch{$('inviteLink').focus();$('inviteLink').select();showError('Bağlantıyı seçtim; manuel olarak kopyalayabilirsin.')}
});
$('mainMenuBtn').addEventListener('click',()=>{location.href='/'});
$('createBtn').addEventListener('click',()=>requireAccount(createRoomAction));
$('showJoinBtn').addEventListener('click',()=>{$('joinRow').classList.toggle('hidden');$('roomCodeInput').focus()});
$('joinBtn').addEventListener('click',()=>requireAccount(joinRoomAction));
$('roomCodeInput').addEventListener('input',e=>e.target.value=e.target.value.toUpperCase().replace(/[^A-Z2-9]/g,'').slice(0,6));$('roomCodeInput').addEventListener('keydown',e=>{if(e.key==='Enter')$('joinBtn').click()});
$('teamSelect').addEventListener('change',renderTeamSkills);
$('curveLeftBtn').addEventListener('click',()=>adjustCurve(-.12));
$('curveRightBtn').addEventListener('click',()=>adjustCurve(.12));
$('heightDownBtn').addEventListener('click',()=>adjustHeight(-.08));
$('heightUpBtn').addEventListener('click',()=>adjustHeight(.08));
$('lobbyTeamSelect').addEventListener('change',e=>{renderTeamSkills();send({type:'set_team',team:e.target.value})});
$('readyBtn').addEventListener('click',()=>{const me=room?.players[yourIndex];if(me)send({type:'ready',ready:!me.ready})});
$('leaveLobbyBtn').addEventListener('click',leaveRoom);$('leaveGameBtn').addEventListener('click',()=>{if(confirm('Maçtan ayrılmak istiyor musun?'))leaveRoom()});
$('exitRoomBtn').addEventListener('click',leaveRoom);$('rematchBtn').addEventListener('click',()=>{$('rematchBtn').disabled=true;send({type:'rematch'});$('rematchText').textContent='Rakibin rövanş onayı bekleniyor…'});
function leaveRoom(){send({type:'leave_room'});clearSession();room=null;game.players=[];$('resultModal').classList.add('hidden');showScreen('menu')}
window.addEventListener('resize',resizeCanvas);
$('serverGrid').addEventListener('click',event=>{const button=event.target.closest('[data-region]');if(button)selectRegion(button.dataset.region)});
$('pingServersBtn').addEventListener('click',testServers);
$('refreshSocialBtn').addEventListener('click',refreshSocial);
$('loginOpenBtn').addEventListener('click',()=>openAuth('login'));
$('registerOpenBtn').addEventListener('click',()=>openAuth('register'));
$('authCloseBtn').addEventListener('click',()=>closeAuth(true));
$('accountModal').addEventListener('click',event=>{if(event.target===$('accountModal'))closeAuth(true)});
$('loginTabBtn').addEventListener('click',()=>setAuthMode('login'));
$('registerTabBtn').addEventListener('click',()=>setAuthMode('register'));
$('authSubmitBtn').addEventListener('click',submitAuth);
$('accountUsernameInput').addEventListener('keydown',event=>{if(event.key==='Enter')submitAuth()});
$('accountPasswordInput').addEventListener('keydown',event=>{if(event.key==='Enter')submitAuth()});
$('logoutBtn').addEventListener('click',logoutAccount);
$('addFriendBtn').addEventListener('click',addFriend);
$('friendUsernameInput').addEventListener('keydown',event=>{if(event.key==='Enter')addFriend()});
$('friendRequestsList').addEventListener('click',event=>{
  const accept=event.target.closest('[data-friend-accept]'),reject=event.target.closest('[data-friend-reject]');
  if(accept)respondFriend(accept.dataset.friendAccept,true);
  if(reject)respondFriend(reject.dataset.friendReject,false);
});
$('friendsList').addEventListener('click',event=>{const play=event.target.closest('[data-challenge]'),remove=event.target.closest('[data-remove-friend]');if(play)challengeFriend(play.dataset.challenge);if(remove)removeFriend(remove.dataset.removeFriend)});
$('matchInvitesList').addEventListener('click',event=>{
  const accept=event.target.closest('[data-invite-accept]'),reject=event.target.closest('[data-invite-reject]');
  if(accept)respondMatchInvite(accept.dataset.inviteAccept,true);
  if(reject)respondMatchInvite(reject.dataset.inviteReject,false);
});

fillTeamSelect($('teamSelect'));fillTeamSelect($('lobbyTeamSelect'));$('teamSelect').value='TUR';$('lobbyTeamSelect').value='TUR';renderTeamSkills();updateCurveUi();updateHeightUi();setAuthMode('login');
async function boot(){
  account=loadAccount();syncAccountUi();renderSocial();
  await loadRegionConfig();
  showInviteFromUrl();
  if(remoteOrigin){connect();testServers()}else throw new Error('Sunucu listesi yüklenemedi. app-config.js dosyasını kontrol et.');
  if(account){const valid=await verifyAccount();if(valid)await refreshSocial()}
  setInterval(()=>{if(account)refreshSocial()},8000);
}
boot().catch(error=>{console.error(error);showError(error.message||'Online bölüm başlatılamadı.')});
showScreen('menu');resizeCanvas();requestAnimationFrame(t=>{lastFrame=t;loop(t)});
})();
