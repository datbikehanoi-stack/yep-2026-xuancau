'use strict';
const $=s=>document.getElementById(s),KEY='xc-yep-2026-v1';
const fullscreenHost=document.querySelector('main');
['settings','confirm','celebration','toast'].forEach(id=>{const element=$(id);if(fullscreenHost&&element)fullscreenHost.append(element)});
const SUPABASE_URL='https://cddzrzixokhtxhidfmvp.supabase.co';
const SUPABASE_ANON_KEY='sb_publishable_33WA0AV2c5axNmvTOCFbkQ_ijkc_yBq';
const supabaseClient=window.supabase?.createClient?.(SUPABASE_URL,SUPABASE_ANON_KEY)||null;
const TARGET_TIME=new Date('2027-01-18T19:00:00+07:00').getTime();
const demoCountdownKey='yep_luckydraw_demo_mode';
let countdownDemo=localStorage.getItem(demoCountdownKey)==='1',countdownTimer=null;
const bgmAudio=new Audio();bgmAudio.loop=true;bgmAudio.volume=.7;
const winAudio=new Audio('/audio/win.MP3');winAudio.preload='auto';winAudio.volume=1.0;
const fallbackMusic={auto:'/audio/audio-luckydraw.mp3',energetic:'/audio/audio-luckydraw.mp3'};
let bgmFadeTimer=null,musicEnabled=true;
function playBgm(prize){
  clearInterval(bgmFadeTimer);bgmFadeTimer=null;
  const choice=$('musicSelect')?.value||'auto';if(!musicEnabled||choice==='off')return;
  const fallback=fallbackMusic[choice]||fallbackMusic.auto;
  const source=String(prize?.url_music||'').trim()||fallback;if(!source)return;
  const fallbackUrl=new URL(fallback,location.href).href;
  bgmAudio.onerror=()=>{
    bgmAudio.onerror=null;
    if(bgmAudio.src!==fallbackUrl){
      bgmAudio.src=fallbackUrl;bgmAudio.currentTime=0;bgmAudio.volume=.7;
      bgmAudio.play().catch(error=>console.warn('BGM fallback could not play:',error));
    }
  };
  bgmAudio.pause();bgmAudio.src=source;bgmAudio.currentTime=0;bgmAudio.volume=.7;
  bgmAudio.play().catch(error=>console.warn('BGM could not play:',error));
}
function stopBgm(fade=true){
  clearInterval(bgmFadeTimer);bgmFadeTimer=null;if(bgmAudio.paused){bgmAudio.currentTime=0;bgmAudio.volume=.7;return}
  if(!fade){bgmAudio.pause();bgmAudio.currentTime=0;bgmAudio.volume=.7;return}
  const initial=bgmAudio.volume,started=performance.now();bgmFadeTimer=setInterval(()=>{const ratio=Math.min(1,(performance.now()-started)/800);bgmAudio.volume=Math.max(0,initial*(1-ratio));if(ratio>=1){clearInterval(bgmFadeTimer);bgmFadeTimer=null;bgmAudio.pause();bgmAudio.currentTime=0;bgmAudio.volume=.7}},50)
}
function resetWinAudio(){winAudio.pause();winAudio.currentTime=0}
function normalizeWinnerAvatar(){
  const portrait=$('winAvatar');
  if(!portrait)return null;
  let wrap=portrait.parentElement?.classList.contains('winner-avatar-wrap')?portrait.parentElement:null;
  if(!wrap){wrap=node('div','winner-avatar-wrap');portrait.replaceWith(wrap);wrap.append(portrait)}
  let lucky=$('winNumber')||wrap.querySelector('.win-lucky')||document.querySelector('.celebrate-inner .win-lucky');
  if(lucky){lucky.id='winNumber';wrap.append(lucky)}
  return wrap;
}
const fallbackTiers=[{id:'ba',name:'Giải Ba',amount:500000,count:3},{id:'nhi',name:'Giải Nhì',amount:1000000,count:2},{id:'nhat',name:'Giải Nhất',amount:2000000,count:1}];
let tiers=fallbackTiers;
const fmt=n=>n.toLocaleString('vi-VN')+'đ', pad=n=>String(n).padStart(3,'0'), demo=()=>Array.from({length:60},(_,i)=>({id:pad(i+1),name:'CBNV '+String(i+1).padStart(2,'0'),dept:'Thành viên',seed:i,is_checked_in:true,eligible_for_prize:true}));
let state={members:demo(),wins:[],isDemo:true};try{let x=JSON.parse(localStorage.getItem(KEY));if(x&&Array.isArray(x.members)&&x.members.length&&Array.isArray(x.wins))state=x}catch{}let running=false,isLoading=false,confirmAction=null,cache=new Map(),realtimeChannel=null,lastWinner=null,rerollExcluded=new Set();
const saveState=()=>{try{localStorage.setItem(KEY,JSON.stringify(state));return true}catch{toast('Không lưu được trên trình duyệt. Hãy xuất kết quả.');return false}};
const totalPrizeSlots=()=>tiers.reduce((sum,t)=>sum+Number(t.count||0),0);
const tierRank=tierId=>{const index=tiers.findIndex(t=>t.id===tierId);return index<0?0:tiers.length-index};
const orderedWins=()=>state.wins.map((win,index)=>({...win,__index:index})).sort((a,b)=>{const aTime=Date.parse(a.won_at||a.updated_at||''),bTime=Date.parse(b.won_at||b.updated_at||'');if(Number.isFinite(aTime)&&Number.isFinite(bTime)&&aTime!==bTime)return bTime-aTime;const rankDiff=tierRank(b.tier)-tierRank(a.tier);return rankDiff||((b.won_order??-1)-(a.won_order??-1))||a.__index-b.__index}).map(({__index,...win})=>win);
state.wins=state.wins.map(w=>({...w,tier:tiers.some(t=>t.id===w.tier)?w.tier:tiers[0]?.id}));
const actualTier=()=>tiers.find(t=>state.wins.filter(w=>w.tier===t.id).length<t.count);
const remaining=()=>state.members.filter(p=>!p.has_won&&!state.wins.some(w=>w.id===p.id)&&p.is_checked_in===true&&p.eligible_for_prize!==false&&p.is_guest!==true);
const tierFromPrize=(name)=>tiers.find(t=>t.name===name)||tiers.find(t=>String(name||'').toLowerCase().includes(t.name.toLowerCase()))||tiers[0];
const mapParticipant=(row,index)=>{const lucky=row.lucky_number==null?'':String(row.lucky_number).padStart(2,'0');return {id:String(row.id??pad(index+1)),name:row.full_name||row.name||'Chưa có tên',dept:row.department||row.dept||'Thành viên',seed:index,avatar_url:row.avatar_url||'',number:lucky,code:lucky,supabase_id:row.id,is_checked_in:row.is_checked_in===true,has_won:row.has_won===true,won_prize:row.won_prize||'',checked_in_at:row.checked_in_at||''}};
const mapPrize=(row,index)=>({id:String(row.id??row.slug??row.display_order??index),name:row.name||row.prize_name||row.title||'Giải YEP 2026',amount:Number(row.amount??row.prize_amount??row.value??0),count:Number(row.count??row.quantity??row.winners_count??1),display_order:Number(row.display_order??index)});
async function loadSupabaseData(silent=false){
  if(!supabaseClient||isLoading)return false;
  isLoading=true;
  try{
    const [{data:participantRows,error:participantError},{data:prizeRows,error:prizeError}]=await Promise.all([
      supabaseClient.from('yep_participants').select('*').eq('is_checked_in',true),
      supabaseClient.from('yep_prizes').select('*').order('display_order',{ascending:true})
    ]);
    if(participantError)throw participantError;
    if(prizeError)throw prizeError;
    if(running)return false;
    if(Array.isArray(prizeRows)&&prizeRows.length)tiers=prizeRows.map((row,index)=>({...mapPrize(row,index),display_name:row.display_name||row.item_name||row.product_name||row.name||'Phần thưởng YEP 2026',url_img:row.url_img||row.image_url||row.image||'',url_music:row.url_music||row.music_url||row.audio_url||''})).sort((a,b)=>b.display_order-a.display_order);
    const members=(participantRows||[]).filter(row=>row.lucky_number!=null).map((row,index)=>({...mapParticipant(row,index),is_guest:row.is_guest===true,eligible_for_prize:row.eligible_for_prize!==false}));
    state.members=members;
    state.wins=members.filter(p=>p.has_won).map(p=>({id:p.id,tier:(tierFromPrize(p.won_prize)||tiers[0]).id,time:p.checked_in_at||new Date().toISOString(),won_prize:p.won_prize}));
    state.isDemo=false;saveState();buildCards();render();
    return true;
  }catch(error){
    console.error('Supabase sync failed:',error);
    if(!silent)toast('Đang dùng dữ liệu offline: '+(error?.message||'không kết nối được Supabase'));
    return false;
  }finally{
    isLoading=false;
  }
}
function subscribeRealtime(){
  if(!supabaseClient||realtimeChannel)return;
  realtimeChannel=supabaseClient.channel('luckydraw-yep-participants')
    .on('postgres_changes',{event:'*',schema:'public',table:'yep_participants'},()=>{if(!running)loadSupabaseData(true)})
    .subscribe();
}
const avatar=(seed)=>{
 if(cache.has(seed))return cache.get(seed);
 const c=document.createElement('canvas');c.width=144;c.height=144;let x=c.getContext('2d'),i=seed%60;
 const skin=['#f8c3a0','#eab08b','#c98d68','#f5d0ac','#b97956','#e5ad86'][i%6],hair=['#272331','#442e2a','#372525','#5b3b2b','#211d29','#714833'][(i*7)%6],shirts=['#dc7d66','#52a3a2','#789eea','#bfa2e1','#f0b85c','#73b391','#cf6f9b','#7996b9','#ed9b74','#92bfa2'],shirt=shirts[i%shirts.length];
 const ell=(a,b,r,s,fill)=>{x.fillStyle=fill;x.beginPath();x.ellipse(a,b,r,s,0,0,Math.PI*2);x.fill()};
 function path(fill,draw){x.fillStyle=fill;x.beginPath();draw();x.closePath();x.fill()}
 const round=(a,b,w,h,r,fill)=>{x.fillStyle=fill;x.beginPath();x.roundRect(a,b,w,h,r);x.fill()};
 ell(72,130,46,7,'#080c162e');
 // small body and shoulders
 path(shirt,()=>{x.moveTo(48,99);x.quadraticCurveTo(26,108,23,135);x.lineTo(121,135);x.quadraticCurveTo(118,108,96,99);x.closePath()});round(62,87,20,23,7,skin);
 path('#fff4df',()=>{x.moveTo(56,100);x.lineTo(72,112);x.lineTo(88,100);x.lineTo(86,111);x.lineTo(72,119);x.lineTo(58,111)});
 // hair silhouette, ears and face
 const long=i%4===0||i%7===3; if(long){ell(72,65,46,51,hair);round(31,61,82,54,16,hair)}else ell(72,51,45,44,hair);
 ell(31,70,8,13,skin);ell(113,70,8,13,skin);ell(72,66,39,42,skin);
 // hair styles
 if(i%5===0){path(hair,()=>{x.moveTo(33,54);x.quadraticCurveTo(25,11,75,10);x.quadraticCurveTo(120,9,117,57);x.quadraticCurveTo(100,26,79,33);x.quadraticCurveTo(67,55,33,54)})}
 else if(i%5===1){path(hair,()=>{x.moveTo(31,53);x.quadraticCurveTo(22,15,57,10);x.quadraticCurveTo(95,1,110,28);x.lineTo(114,51);x.quadraticCurveTo(87,46,76,28);x.quadraticCurveTo(52,54,31,53)})}
 else if(i%5===2){path(hair,()=>{x.moveTo(31,56);x.quadraticCurveTo(21,27,48,16);x.lineTo(54,5);x.lineTo(70,15);x.lineTo(83,6);x.lineTo(99,18);x.quadraticCurveTo(118,28,114,56);x.quadraticCurveTo(95,34,72,37);x.quadraticCurveTo(49,38,31,56)})}
 else if(i%5===3){path(hair,()=>{x.moveTo(31,55);x.quadraticCurveTo(22,17,67,11);x.quadraticCurveTo(114,8,118,51);x.quadraticCurveTo(91,37,68,32);x.quadraticCurveTo(49,54,31,55)})}
 else{path(hair,()=>{x.moveTo(30,63);x.quadraticCurveTo(23,9,73,10);x.quadraticCurveTo(117,12,115,63);x.quadraticCurveTo(100,48,92,39);x.quadraticCurveTo(67,52,46,42);x.lineTo(30,63)})}
 // little chibi brows and sparkling eyes
 x.strokeStyle=hair;x.lineCap='round';x.lineWidth=2.5;x.beginPath();x.moveTo(45,61);x.quadraticCurveTo(53,57,60,60);x.moveTo(84,60);x.quadraticCurveTo(91,57,99,61);x.stroke();
 [53,91].forEach(a=>{ell(a,70,6.1,8.1,'#2c2831');ell(a-1.8,67.4,2.2,2.7,'#fffaf2');ell(a+2,73,1,1,'#dfc7ac')});
 ell(44,83,7,3.7,'#e6807855');ell(100,83,7,3.7,'#e6807855');ell(72,77,2.4,2,'#bf826c');x.strokeStyle='#9a4e4d';x.lineWidth=2.8;x.beginPath();x.moveTo(64,88);x.quadraticCurveTo(72,95,80,88);x.stroke();
 if(i%6===1||i%11===0){x.strokeStyle='#5d4856';x.lineWidth=2.6;[53,91].forEach(a=>{x.beginPath();x.roundRect(a-14,59,28,22,7);x.stroke()});x.beginPath();x.moveTo(67,66);x.quadraticCurveTo(72,62,77,66);x.stroke()}
 if(i%8===5){ell(104,88,2.6,4,'#ffcd70');ell(40,88,2.6,4,'#ffcd70')}
 if(i%3===0){round(88,117,13,9,2,'#fff6dc');round(90,119,9,2,1,'#a8a7a4')}
 const url=c.toDataURL();cache.set(seed,url);return url
};
function node(tag,cls,text){let n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n}
function syncRosterLayout(){const grid=$('cards');if(!grid)return;const main=document.querySelector('main'),isFullscreen=document.fullscreenElement===main;const cards=[...grid.querySelectorAll('.card')];if(!isFullscreen){grid.style.removeProperty('display');grid.style.removeProperty('grid-template-columns');grid.style.removeProperty('grid-template-rows');grid.style.removeProperty('gap');grid.style.removeProperty('--fullscreen-number-scale');cards.forEach(card=>{['position','height','min-height','overflow'].forEach(prop=>card.style.removeProperty(prop));const img=card.querySelector('.avatar');if(img)['width','height','object-fit','object-position','display'].forEach(prop=>img.style.removeProperty(prop));const code=card.querySelector('.code');if(code)['position','bottom','left','right','transform','transform-origin','z-index','white-space'].forEach(prop=>code.style.removeProperty(prop))});return}const count=Math.max(1,state.members.length),cols=10,rows=Math.ceil(count/cols);grid.style.display='grid';grid.style.setProperty('grid-template-columns',`repeat(${cols}, minmax(0, 1fr))`,'important');grid.style.setProperty('grid-template-rows',`repeat(${rows}, minmax(0, 1fr))`,'important');grid.style.setProperty('gap','8px','important');grid.style.setProperty('--fullscreen-number-scale',rows>=5?'.7':'.75');cards.forEach(card=>{card.style.setProperty('position','relative','important');card.style.setProperty('height','100%','important');card.style.setProperty('min-height','0','important');card.style.setProperty('overflow','hidden','important');const img=card.querySelector('.avatar');if(img){img.style.setProperty('width','100%','important');img.style.setProperty('height','100%','important');img.style.setProperty('object-fit','cover','important');img.style.setProperty('object-position','top','important');img.style.setProperty('display','block','important')}const code=card.querySelector('.code');if(code){code.style.setProperty('position','absolute','important');code.style.setProperty('bottom','4px','important');code.style.setProperty('left','50%','important');code.style.setProperty('right','auto','important');code.style.setProperty('transform',`translateX(-50%) scale(${rows>=5?'.7':'.8'})`,'important');code.style.setProperty('transform-origin','bottom center','important');code.style.setProperty('z-index','10','important');code.style.setProperty('white-space','nowrap','important')}})}
function buildCards(){const grid=$('cards');grid.replaceChildren();state.members.forEach(p=>{const card=node('article','card');card.id='card-'+p.id;card.style.setProperty('--glow',['#f4ae65','#60c8ea','#e69cc6','#a3b3ff','#8fd3b5'][p.seed%5]);card.title=p.name+(p.dept?' – '+p.dept:'');const img=node('img','avatar');img.src=avatar(p.seed);img.alt='';card.append(node('span','code',p.id),img,node('span','name',p.name),node('span','department',p.dept||'CBNV'));grid.append(card)});syncRosterLayout();}
 function render(){const left=remaining(),t=actualTier();$('poolText').textContent=state.members.filter(p=>p.is_checked_in===true&&p.eligible_for_prize!==false&&p.is_guest!==true).length+' thợ săn · '+Math.max(0,totalPrizeSlots()-state.wins.length)+' con mồi còn lại';$('demoNote').textContent=state.isDemo?'Danh sách minh họa · Cập nhật danh sách thực tế trước sự kiện':'Danh sách nội bộ · '+state.members.length+' CBNV';$('winnerCount').textContent=state.wins.length+'/'+totalPrizeSlots();$('prizeName').textContent=t?t.name.toUpperCase():'HOÀN THÀNH';$('prizeAmount').textContent=t?fmt(t.amount):totalPrizeSlots()+'/'+totalPrizeSlots()+' giải';$('remaining').textContent=t?(t.count-state.wins.filter(w=>w.tier===t.id).length)+' phần thưởng còn lại':'Đã trao toàn bộ giải thưởng';$('prizes').replaceChildren();tiers.forEach(tier=>{let e=node('div','prize'+(t?.id===tier.id?' current':''));e.append(node('strong','',tier.name),node('small','',state.wins.filter(w=>w.tier===tier.id).length+'/'+tier.count));$('prizes').append(e)});$('draw').disabled=running||!t||!left.length;$('draw').innerHTML=running?'ĐANG BỐC THĂM…':t&&left.length?'<span class="draw-star">✦</span> BỐC THĂM NGAY':'ĐÃ KẾT THÚC';$('live').innerHTML='<i></i> '+(running?'Đang bốc thăm':t&&left.length?'Sẵn sàng':'Hoàn thành');$('drawNote').textContent=running?'Hồi hộp chờ người may mắn…':!t?'Tất cả giải thưởng đã có chủ nhân.':!left.length?'Không còn thành viên đủ điều kiện.':'Mỗi thành viên có một cơ hội trúng thưởng.';document.querySelectorAll('.card').forEach(c=>{c.classList.toggle('won',state.wins.some(w=>'card-'+w.id===c.id))});const box=$('winners');box.replaceChildren();if(!state.wins.length){let e=node('div','empty');e.append(node('span','','✧'),node('p','','Chưa có người trúng thưởng'));box.append(e)}else orderedWins().forEach(w=>{let p=state.members.find(v=>v.id===w.id);if(!p)return;let row=node('div','winner-row'),img=node('img'),info=node('div','wr-info'),tr=tiers.find(t=>t.id===w.tier);img.alt='';img.src=avatar(p.seed);info.append(node('b','',p.name),node('small','',tr.name+' · '+fmt(tr.amount)));row.append(img,info,node('span','number',p.id));box.append(row)})}
function rand(n){if(n<1)throw Error('empty');const max=4294967296,lim=max-max%n;let a=new Uint32Array(1);do{crypto.getRandomValues(a)}while(a[0]>=lim);return a[0]%n}
function toast(t){const el=$('toast');el.textContent=t;el.classList.add('visible');clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove('visible'),2600)}
function countdownIsUnlocked(){return countdownDemo||Date.now()>=TARGET_TIME}
function updateCountdownUi(){
  const drawButton=$('draw');if(!drawButton)return;
  let panel=$('luckydrawCountdown');
  if(!panel){panel=node('div','luckydraw-countdown');panel.id='luckydrawCountdown';const anchor=drawButton.parentElement?.querySelector('.draw-note')||drawButton;drawButton.parentElement?.insertBefore(panel,anchor)}
  mountCountdownPanel(panel);
  const unlocked=countdownIsUnlocked();panel.style.display=unlocked?'none':'inline-flex';
  if(unlocked){panel.hidden=true;panel.style.display='none';if(!running)drawButton.disabled=false;return}
  const remaining=Math.max(0,TARGET_TIME-Date.now()),totalSeconds=Math.floor(remaining/1000),days=Math.floor(totalSeconds/86400),hours=Math.floor(totalSeconds%86400/3600),minutes=Math.floor(totalSeconds%3600/60),seconds=totalSeconds%60;
  panel.hidden=false;panel.innerHTML=`<strong>Sắp đến giờ G</strong><span class="countdown-values"><b>${String(days).padStart(2,'0')}</b><i>:</i><b>${String(hours).padStart(2,'0')}</b><i>:</i><b>${String(minutes).padStart(2,'0')}</b><i>:</i><b>${String(seconds).padStart(2,'0')}</b></span><small>Lượt quay đầu tiên bắt đầu lúc 19:00 ngày 18/01</small>`;
  drawButton.disabled=true;
}
function mountCountdownPanel(panel){
  const hero=document.querySelector('.hero-content');
  if(hero&&panel.parentElement!==hero)hero.append(panel);
  const tagline=hero?.querySelector('p');
  if(tagline)tagline.hidden=!countdownIsUnlocked();
}
function initSiteNavigation(){
}
function initCountdown(){
  initSiteNavigation();
  const tools=document.querySelector('.headtools');
  if(tools&&!tools.querySelector('#countdownDemoToggle')){const button=node('button','icon-btn ghost','⏱');button.id='countdownDemoToggle';button.title='Hiện lại đếm ngược / Demo';button.setAttribute('aria-label','Hiện lại đếm ngược / Demo');button.onclick=()=>{countdownDemo=!countdownDemo;localStorage.setItem(demoCountdownKey,countdownDemo?'1':'0');button.textContent='⏱';button.title=countdownDemo?'Hiện lại đếm ngược / Demo':'Chạy Demo / Bỏ qua đếm ngược';button.setAttribute('aria-label',button.title);updateCountdownUi()};tools.append(button)}
  updateCountdownUi();clearInterval(countdownTimer);countdownTimer=setInterval(updateCountdownUi,1000);
}
function celebrate(p,t){$('winPrize').textContent=t.name.toUpperCase();$('winName').textContent=p.name;$('winDept').textContent=(p.dept?p.dept+' · ':'')+'Mã '+p.id;$('winAmount').textContent=fmt(t.amount);let img=node('img');img.src=avatar(p.seed);img.alt='';$('winAvatar').replaceChildren(img);$('confetti').replaceChildren();for(let i=0;i<46;i++){let e=node('i');e.style.left=rand(100)+'%';e.style.background=['#ffcf76','#e77f7e','#fef4d5','#85d6bc'][i%4];e.style.animationDelay=(rand(2200)/1000)+'s';e.style.transform='rotate('+rand(180)+'deg)';$('confetti').append(e)}$('celebration').showModal()}
const DRAW_DURATION_MS=60000;
const setAvatarSource=(img,p)=>{img.onerror=null;img.src=p.avatar_url||avatar(p.seed);img.alt=p.name||'';img.onerror=()=>{img.onerror=null;img.src=avatar(p.seed)}};
async function persistWinner(p,t){if(!supabaseClient||state.isDemo||!p.supabase_id)return;const {error}=await supabaseClient.from('yep_participants').update({has_won:true,won_prize:t.name}).eq('id',p.supabase_id);if(error)console.error('Failed to persist winner:',error)}
async function resetSupabaseWinners(){if(!supabaseClient||state.isDemo)return true;const {error}=await supabaseClient.from('yep_participants').update({has_won:false,won_prize:null}).eq('is_checked_in',true);if(error){console.error('Failed to reset winners:',error);toast('Không thể đặt lại Supabase: '+error.message);return false}return true}
setTimeout(()=>{
  const originalBuildCards=buildCards;buildCards=()=>{originalBuildCards();state.members.forEach(p=>{const img=document.querySelector('#card-'+CSS.escape(p.id)+' img');if(img)setAvatarSource(img,p);const code=document.querySelector('#card-'+CSS.escape(p.id)+' .code');if(code)code.textContent=p.number||p.code||p.id})};
  const normalizeWins=()=>{state.wins=state.wins.map(w=>({...w,tier:tiers.some(t=>t.id===w.tier)?w.tier:tiers[0]?.id}))};normalizeWins();
   const winnerNumberObserver=new MutationObserver(()=>{[...document.querySelectorAll('#winners .number')].forEach((el,i)=>{const w=orderedWins()[i],p=state.members.find(v=>v.id===w?.id),t=tiers.find(x=>x.id===w?.tier),next=p&&(p.number||p.code||p.id),prize=t&&(t.display_name||'Phần thưởng YEP 2026'),small=el.parentElement?.querySelector('.wr-info small'),label=t&&prize?t.name+' · '+prize:'';if(next&&el.textContent!==next)el.textContent=next;if(small&&label&&small.textContent!==label)small.textContent=label})});winnerNumberObserver.observe($('winners'),{childList:true,subtree:true});
  const originalRender=render;render=()=>{originalRender();$('winnerCount').textContent=state.wins.length+'/'+totalPrizeSlots();if(!actualTier())$('prizeAmount').textContent=totalPrizeSlots()+'/'+totalPrizeSlots()+' giải';state.wins.forEach(w=>{const p=state.members.find(v=>v.id===w.id),img=document.querySelector('#winners .winner-row img');if(p&&img)setAvatarSource(img,p)})};
  const originalCelebrate=celebrate;celebrate=(p,t)=>{originalCelebrate(p,t);const img=$('winAvatar').querySelector('img');if(img)setAvatarSource(img,p);$('winDept').textContent=(p.dept?p.dept+' · ':'')+'Mã '+(p.number||p.code||p.id)};
  $('reset').onclick=()=>{if(running)return toast('Vui lòng chờ bốc thăm xong.');if(!state.wins.length)return toast('Chưa có kết quả để đặt lại.');ask('Đặt lại kết quả?','Tất cả người trúng sẽ được đưa trở lại danh sách bốc thăm.',async()=>{if(await resetSupabaseWinners()){state.members=state.members.map(p=>({...p,has_won:false,won_prize:null}));state.wins=[];saveState();buildCards();render();toast('Đã đặt lại kết quả')}})};
  enhanceLuckyDraw();buildCards();render();subscribeRealtime();loadSupabaseData(true);
},0);
function shortPrizeLabel(name){return String(name||'').replace(/^Giải\s+/i,'').trim()||'Giải thưởng'}
function setPrizeImage(container,src,alt){
  if(!container)return;
  const isMainPrize=container.classList.contains('prize-display');
  const setMainPrizeTextVisible=visible=>{if(!isMainPrize)return;['prizeName','prizeAmount'].forEach(id=>{const text=$(id);if(text)text.style.display=visible?'':'none'})};
  let img=container.querySelector('img.prize-item-image'),fallback=container.querySelector('.prize-image-fallback');
  if(!img){img=node('img','prize-item-image');container.append(img)}
  img.alt=alt||'Hình ảnh giải thưởng';
  if(!fallback){fallback=node('div','prize-image-fallback','Hình ảnh giải thưởng đang cập nhật');container.append(fallback)}
  const actionAnchor=container.querySelector('#continue');
  if(actionAnchor){container.insertBefore(img,actionAnchor);container.insertBefore(fallback,actionAnchor)}
  img.onerror=null;
  img.onload=null;
  if(src){setMainPrizeTextVisible(false);img.hidden=false;fallback.hidden=true;img.onload=()=>{setMainPrizeTextVisible(false);img.hidden=false;fallback.hidden=true};img.onerror=()=>{img.onerror=null;img.onload=null;setMainPrizeTextVisible(true);img.hidden=true;fallback.hidden=false};img.src=src}else{setMainPrizeTextVisible(true);img.hidden=true;fallback.hidden=false;img.removeAttribute('src')}
}
function syncPrizeUi(){
  const display=document.querySelector('.prize-display'),t=actualTier();
  if(!display)return;
  let badge=display.querySelector('.completion-badge');
  if(!badge){badge=node('span','completion-badge');display.append(badge)}
  if(!t){
    $('prizeName').textContent='HOÀN THÀNH';
    $('prizeAmount').textContent=totalPrizeSlots()+'/'+totalPrizeSlots()+' giải';
    $('remaining').textContent='';
    display.classList.add('is-complete');
    badge.textContent='HOÀN THÀNH '+totalPrizeSlots()+'/'+totalPrizeSlots()+' giải';
    badge.hidden=false;
    ['prizeName','prizeAmount','remaining'].forEach(id=>{const el=$(id);if(el)el.style.display='none'});
    setPrizeImage(display,'/banner-lucky-draw.png','Quà tặng may mắn YEP 2026');
  }else{
    display.classList.remove('is-complete');
    badge.hidden=true;
    $('prizeName').style.display='';$('prizeAmount').style.display='';$('remaining').style.display='';
    $('prizeName').textContent=String(t.name||'GIẢI THƯỞNG').toUpperCase();
    $('prizeAmount').textContent=t.display_name||'Phần thưởng YEP 2026';
    setPrizeImage(display,t.url_img,t.display_name);
  }
  document.querySelectorAll('#prizes .prize strong').forEach((el,i)=>{if(tiers[i])el.textContent=shortPrizeLabel(tiers[i].name)});
}
function enhanceLuckyDraw(){
  if(enhanceLuckyDraw.done)return;enhanceLuckyDraw.done=true;
  $('celebration').addEventListener('close',()=>{stopBgm(false);resetWinAudio()});
  $('musicSelect')?.addEventListener('change',()=>{if($('musicSelect').value==='off')stopBgm(false)});
  $('musicToggle')?.addEventListener('click',()=>{musicEnabled=!musicEnabled;$('musicToggle').textContent=musicEnabled?'🔊':'🔇';if(!musicEnabled)stopBgm(false)});
  const polish=document.createElement('link');polish.rel='stylesheet';polish.href='polish.css';polish.dataset.luckyDrawPolish='true';document.head.append(polish);
  const oldLogo=document.querySelector('.brandmark');if(oldLogo){const logo=document.createElement('img');logo.src='/logo.png';logo.alt='Xuân Cầu';logo.className='brand-logo';logo.onerror=()=>{logo.onerror=null;logo.replaceWith(oldLogo)};oldLogo.replaceWith(logo)}
  const baseRender=render;render=()=>{baseRender();syncPrizeUi();updateCountdownUi()};
  document.addEventListener('click',event=>{if(event.target?.id==='redraw'&&lastWinner?.supabase_id){supabaseClient?.from('yep_participants').update({has_won:false,won_prize:null}).eq('id',lastWinner.supabase_id).then(({error})=>{if(error)console.error('Failed to reroll winner:',error)})}},true);
  const baseCelebrate=celebrate;celebrate=(p,t)=>{baseCelebrate(p,t);$('winAmount').textContent=t.display_name||'Phần thưởng YEP 2026';let lucky=document.querySelector('.celebrate-inner .win-lucky');if(!lucky){lucky=node('div','win-lucky');$('winAvatar').after(lucky)}lucky.textContent=p.number||p.code||p.id;setPrizeImage(document.querySelector('.celebrate-inner'),t.url_img,t.display_name);let image=document.querySelector('.celebrate-inner .prize-item-image');if(image)image.id='winPrizeImage';let redraw=$('redraw');if(!redraw){redraw=node('button','ghost','Bỏ qua / Quay lại');redraw.id='redraw';$('continue').textContent='Xác nhận';$('continue').after(redraw);redraw.onclick=()=>{if(lastWinner){rerollExcluded.add(lastWinner.id);state.wins=state.wins.filter(w=>w.id!==lastWinner.id);saveState();render();lastWinner=null}$('celebration').close();toast('Đã bỏ qua, sẵn sàng quay lại người khác.')}};let actions=document.querySelector('.celebrate-actions');if(!actions){actions=node('div','celebrate-actions');$('continue').parentElement.insertBefore(actions,$('continue'));actions.append($('continue'),redraw)}
    const confetti=$('confetti');for(let i=0;i<26;i++){let e=node('i');e.className='corner-confetti';e.style.left=(i<13?rand(18):82+rand(18))+'%';e.style.animationDelay=(rand(700)/1000)+'s';e.style.background=['#ffcf76','#e77f7e','#fef4d5','#85d6bc'][i%4];confetti.append(e)}
  };
  syncPrizeUi();
  initCountdown();
  const celebrateWithPrizeAudio=celebrate;
  celebrate=(p,t)=>{stopBgm(false);celebrateWithPrizeAudio(p,t);normalizeWinnerAvatar();winAudio.currentTime=0;winAudio.play().catch(err=>console.warn('Không phát được win.mp3:',err))};
}
function drawInterval(elapsed){
  const phase=(from,to,low,high,power=1)=>low+(high-low)*Math.pow(Math.min(1,Math.max(0,(elapsed-from)/(to-from))),power);
  if(elapsed<35000)return phase(0,35000,65,110);
  if(elapsed<47000)return phase(35000,47000,110,320,1.5);
  if(elapsed<54000)return phase(47000,54000,320,950,1.6);
  if(elapsed<58000)return phase(54000,58000,950,1800,1.6);
  return phase(58000,60000,1800,2600,1.4);
}
function burstAt(element){
  if(!element)return;
  const rect=element.getBoundingClientRect(),burst=document.createElement('div');
  burst.className='mini-confetti-burst';burst.style.left=(rect.left+rect.width/2)+'px';burst.style.top=(rect.top+rect.height/2)+'px';
  for(let i=0;i<18;i++){const piece=document.createElement('i');piece.style.setProperty('--x',(Math.cos(i/18*Math.PI*2)*80)+'px');piece.style.setProperty('--y',(Math.sin(i/18*Math.PI*2)*80)+'px');piece.style.background=['#ffcf76','#ff671d','#fff4d5','#85d6bc'][i%4];piece.style.transform='rotate('+rand(180)+'deg)';burst.append(piece)}
  document.body.append(burst);setTimeout(()=>burst.remove(),2600);
}
function draw(){
  if(running||document.querySelector('dialog[open]'))return;
  if(!countdownIsUnlocked()){updateCountdownUi();toast('Vui lòng chờ đến 19:00 ngày 18/01/2027.');return}
  const t=actualTier(),eligiblePool=remaining().filter(p=>!rerollExcluded.has(p.id)),displayPool=state.members;if(!t||!eligiblePool.length)return;
  const winner=eligiblePool[rand(eligiblePool.length)],start=performance.now(),deadline=start+DRAW_DURATION_MS;
  winAudio.muted=true;
  winAudio.play().then(()=>{winAudio.pause();winAudio.currentTime=0;winAudio.muted=false}).catch(()=>{winAudio.muted=false});
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let last=null,lastId=null,frameTimer=null,countTimer=null,finishTimer=null,finished=false,lastSecond=-1,phase=-1;
  running=true;render();playBgm(t);
  function count(){
    const left=Math.max(0,deadline-performance.now()),seconds=Math.ceil(left/1000);
    if(seconds!==lastSecond){$('draw').textContent='ĐANG BỐC THĂM…';lastSecond=seconds}
    const nextPhase=seconds>25?0:seconds>12?1:seconds>5?2:3;
    if(nextPhase!==phase){phase=nextPhase;$('drawNote').textContent=['Hồi hộp chờ người may mắn…','Vòng quay đang chậm dần…','Sắp tìm ra chủ nhân giải thưởng!','Khoảnh khắc quyết định!'][phase]}
  }
  function finish(){
    if(finished)return;finished=true;clearTimeout(frameTimer);clearInterval(countTimer);clearTimeout(finishTimer);
    stopBgm(true);resetWinAudio();
    last?.classList.remove('active');
    const selected=$('card-'+winner.id);lastWinner=winner;
    const wonAt=new Date().toISOString();state.wins.unshift({id:winner.id,tier:t.id,time:wonAt,won_at:wonAt,won_order:Date.now(),won_prize:t.name});
    persistWinner(winner,t);
    saveState();
    selected?.classList.add('winner-reveal');
    $('draw').textContent='ĐÃ TÌM RA NGƯỜI MAY MẮN!';
    $('drawNote').textContent='Cùng chúc mừng chủ nhân giải thưởng!';
    $('live').innerHTML='<i></i> Đã có kết quả';
    burstAt(selected);
    finishTimer=setTimeout(()=>{
      selected?.classList.remove('winner-reveal');
      running=false;render();celebrate(winner,t);
    },3000);
  }
  function frame(){
    if(finished)return;
    const elapsed=performance.now()-start,left=deadline-performance.now();
    if(left<=0){finish();return}
    last?.classList.remove('active');
    const options=displayPool.filter(p=>p.id!==lastId),randomTarget=(options.length?options:displayPool)[rand(options.length||displayPool.length)],target=left<=2200?winner:randomTarget;
    lastId=target.id;last=$('card-'+target.id);last?.classList.add('active');
    clearTimeout(frameTimer);frameTimer=setTimeout(frame,Math.max(50,Math.min(left,reduced?Math.max(1000,drawInterval(elapsed)):drawInterval(elapsed))));
  }
  clearInterval(countTimer);count();countTimer=setInterval(count,100);frame();
  clearTimeout(finishTimer);finishTimer=setTimeout(finish,Math.max(50,deadline-performance.now()));
}
function ask(title,msg,action){$('confirmTitle').textContent=title;$('confirmText').textContent=msg;confirmAction=action;$('confirm').showModal()}
function openSettings(){if(running){toast('Vui lòng chờ lượt bốc thăm kết thúc.');return}const d=$('names');d.value=state.members.map(x=>x.name+(x.dept?' | '+x.dept:'')).join('\n');$('settingsCount').textContent=state.members.length+' thành viên';$('settings').showModal()}
function parse(){return $('names').value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean).map((x,i)=>{let [name,...rest]=x.split('|');return {id:pad(i+1),name:name.trim(),dept:rest.join('|').trim(),seed:i}}).filter(p=>p.name)}
$('manage')?.addEventListener('click',openSettings);$('closeSettings').onclick=$('cancel').onclick=()=>$('settings').close();$('names').oninput=()=>$('settingsCount').textContent=parse().length+' thành viên';$('sample').onclick=()=>{$('names').value=demo().map(p=>p.name+' | '+p.dept).join('\n');$('settingsCount').textContent='60 thành viên'};$('save').onclick=()=>{const list=parse();if(!list.length||list.length>120){toast('Vui lòng nhập từ 1 đến 120 thành viên.');return}const apply=()=>{state={members:list,wins:[],isDemo:list.every((p,i)=>p.name===demo()[i]?.name)};saveState();buildCards();render();$('settings').close();toast('Đã cập nhật '+list.length+' thành viên')};if(state.wins.length)ask('Thay danh sách?','Kết quả bốc thăm hiện tại sẽ bị xóa.',apply);else apply()};
$('draw').onclick=draw;$('continue').onclick=()=>$('celebration').close();$('celebration').addEventListener('cancel',e=>e.preventDefault());$('confirmCancel').onclick=()=>$('confirm').close();$('confirmYes').onclick=()=>{$('confirm').close();confirmAction?.();confirmAction=null};$('reset').onclick=()=>{if(running)return toast('Vui lòng chờ bốc thăm xong.');if(!state.wins.length)return toast('Chưa có kết quả để đặt lại.');ask('Đặt lại kết quả?','Tất cả người trúng sẽ được đưa trở lại danh sách bốc thăm.',()=>{state.wins=[];saveState();render();toast('Đã đặt lại kết quả')})};
$('export').onclick=()=>{if(!state.wins.length)return toast('Chưa có người trúng thưởng.');function csv(v){let s=String(v??'');if(/^[=+\-@]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'}const rows=[['Mã','Họ tên','Bộ phận','Giải thưởng','Giá trị (VND)','Thời gian'],...state.wins.map(w=>{let p=state.members.find(x=>x.id===w.id),t=tiers.find(x=>x.id===w.tier);return[w.id,p.name,p.dept,t.name,t.amount,new Date(w.time).toLocaleString('vi-VN')]})];const data='\uFEFF'+rows.map(r=>r.map(csv).join(',')).join('\r\n');const url=URL.createObjectURL(new Blob([data],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='Lucky-Draw-YEP-2026-Xuan-Cau.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);toast('Đã xuất kết quả')};
$('screen').onclick=async()=>{try{const target=document.querySelector('main');if(!document.fullscreenElement)await target.requestFullscreen();else await document.exitFullscreen()}catch{toast('Trình duyệt không hỗ trợ toàn màn hình.')}};
let fullscreenDrawPlaceholder=null;
function syncFullscreenStage(){
  const main=document.querySelector('main'),control=document.querySelector('.control'),drawButton=$('draw');
  if(!main||!control||!drawButton)return;
  const isFullscreen=document.fullscreenElement===main;
  if(isFullscreen){
    if(!fullscreenDrawPlaceholder){
      fullscreenDrawPlaceholder=document.createComment('draw-button-placeholder');
      drawButton.parentNode?.insertBefore(fullscreenDrawPlaceholder,drawButton);
    }
    if(drawButton.parentElement!==main)main.append(drawButton);
    main.classList.add('fullscreen-roster-only');
  }else{
    main.classList.remove('fullscreen-roster-only');
    if(fullscreenDrawPlaceholder?.parentNode){fullscreenDrawPlaceholder.parentNode.insertBefore(drawButton,fullscreenDrawPlaceholder.nextSibling);fullscreenDrawPlaceholder.remove()}
    fullscreenDrawPlaceholder=null;
  }
  syncRosterLayout();
}
document.addEventListener('fullscreenchange',()=>{$('screen').textContent='⛶';$('screen').title=document.fullscreenElement?'Thoát toàn màn hình':'Toàn màn hình';$('screen').setAttribute('aria-label',$('screen').title);syncFullscreenStage()});window.addEventListener('resize',syncRosterLayout);document.addEventListener('keydown',e=>{if(e.code==='Space'&&!e.repeat&&!document.querySelector('dialog[open]')&&!['BUTTON','INPUT','TEXTAREA'].includes(document.activeElement?.tagName)){e.preventDefault();draw()}});buildCards();render();syncFullscreenStage()
document.querySelectorAll('.brand img').forEach((image)=>{if(!image.closest('a')){const link=document.createElement('a');link.href='/';link.className='brand-home-link';link.setAttribute('aria-label','Trang chủ Xuân Cầu YEP');image.parentElement?.insertBefore(link,image);link.append(image)}});
const ADMIN_PIN='270118',PIN_SESSION_KEY='yep_ld_unlocked';let luckyDrawUnlocked=sessionStorage.getItem(PIN_SESSION_KEY)==='true';
const pinMarkup='<div id="pinGate" class="pin-gate" role="dialog" aria-modal="true" aria-labelledby="pinGateTitle"><div class="pin-card"><img src="/logo.png" alt="Xuân Cầu" class="pin-logo"><h2 id="pinGateTitle">KHU VỰC BAN TỔ CHỨC</h2><p>Vui lòng nhập mã PIN để mở khóa vòng quay Lucky Draw</p><form id="pinForm"><input id="pinInput" type="password" inputmode="numeric" autocomplete="one-time-code" placeholder="Nhập mã PIN" aria-label="Mã PIN" maxlength="12"><button type="submit" class="pin-submit">Mở khóa</button></form><div id="pinError" class="pin-error" role="alert" aria-live="polite"></div><div class="pin-links"><a href="/checkin">← Quay về Check-in</a><a href="/">Trang chủ</a></div></div></div>';
document.body.insertAdjacentHTML('afterbegin',pinMarkup);const pinGate=$('pinGate'),pinForm=$('pinForm'),pinInput=$('pinInput'),pinError=$('pinError');
function syncPinGate(){if(!pinGate)return;pinGate.hidden=luckyDrawUnlocked;pinGate.classList.toggle('is-hiding',luckyDrawUnlocked);const drawButton=$('draw');if(drawButton)drawButton.disabled=luckyDrawUnlocked?drawButton.disabled:true}
function showPinError(){pinError.textContent='Mã PIN không đúng, vui lòng thử lại!';pinCard?.classList.remove('pin-shake');void pinCard?.offsetWidth;pinCard?.classList.add('pin-shake');pinInput.value='';pinInput.focus()}
const pinCard=document.querySelector('.pin-card');pinForm?.addEventListener('submit',(event)=>{event.preventDefault();if(pinInput.value===ADMIN_PIN){sessionStorage.setItem(PIN_SESSION_KEY,'true');luckyDrawUnlocked=true;pinError.textContent='';pinGate.classList.add('is-hiding');window.setTimeout(()=>{pinGate.hidden=true;pinGate.classList.remove('is-hiding')},320);render()}else showPinError()});
const renderWithPin=render;render=()=>{renderWithPin();syncPinGate()};const drawWithPin=draw;draw=()=>{if(!luckyDrawUnlocked){syncPinGate();pinInput.focus();return}drawWithPin()};$('draw').onclick=draw;syncPinGate();if(!luckyDrawUnlocked)window.setTimeout(()=>pinInput.focus(),80);
const lockButton=document.createElement('button');lockButton.type='button';lockButton.className='icon-btn ghost';lockButton.id='lockLuckyDraw';lockButton.textContent='🔒';lockButton.title='Khóa / Mở khóa';lockButton.setAttribute('aria-label','Khóa / Mở khóa');$('screen')?.parentElement?.append(lockButton);lockButton.addEventListener('click',()=>{sessionStorage.removeItem(PIN_SESSION_KEY);luckyDrawUnlocked=false;syncPinGate();pinError.textContent='';pinInput.value='';pinInput.focus()});
