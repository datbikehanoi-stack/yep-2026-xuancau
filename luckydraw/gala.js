'use strict';

function renderGalaPrizeBlocks(){
  const container=$('prizes');
  if(!container)return;
  container.replaceChildren();
  const displayTiers=tiers.length<4
    ? [...tiers,{id:'special-placeholder',name:'Đặc Biệt',amount:0,count:1,display_name:'Đang cập nhật',url_img:'/banner-lucky-draw.png',placeholder:true}]
    : tiers;
  displayTiers.forEach(tier=>{
    const winners=state.wins.filter(win=>win.tier===tier.id).slice(0,Number(tier.count||0));
    const isActive=actualTier()?.id===tier.id;
    const shell=node('div',`prize-shell${isActive?' current':''}`);
    shell.tabIndex=0;
    shell.title=`Chọn ${tier.name}`;
    shell.setAttribute('role','button');
    shell.setAttribute('aria-label',`Chọn ${tier.name}`);
    if(isActive){
      const glow=node('div','prize-shell-glow');
      shell.append(glow);
    }
    const body=node('div','prize-shell-body');
    const media=node('div','prize-block-media');
    const image=String(tier.url_img||'').trim();
    if(image){
      const img=node('img');
      img.src=image;
      img.alt=tier.display_name||tier.name;
      img.onerror=()=>{img.remove();media.textContent='✦'};
      media.append(img);
    }else media.textContent='✦';
    const content=node('div','prize-block-body');
    const heading=node('div','prize-block-head');
    heading.append(node('strong','',tier.display_name||tier.prize_name||tier.prize_name_display||tier.name||'Phần thưởng YEP 2026'));
    const list=node('div','prize-block-winners');
    Array.from({length:Number(tier.count||0)}).forEach((_,index)=>{
      const win=winners[index];
      const person=win&&state.members.find(member=>member.id===win.id);
      const row=node('div','prize-winner-line');
      if(person){
        const ball=node('span','prize-number-ball',String(person.number||person.code||person.id).padStart(2,'0'));
        row.append(ball,node('span','prize-winner-name',person.name));
      }else{
        row.append(node('span','prize-number-ball empty-ball'),node('span','prize-block-empty','..................'));
      }
      list.append(row);
    });
    content.append(heading,list);
    body.append(media,content);
    shell.append(body);
    const select=()=>{
      if(tier.placeholder||running||winners.length>=Number(tier.count||0))return;
      tiers=[tier,...tiers.filter(item=>item.id!==tier.id)];
      render();
    };
    shell.addEventListener('click',select);
    shell.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();select()}});
    container.append(shell);
  });
}

function renderGala(){
  const tier=actualTier();
  const eligible=remaining();
  const eligibleCount=state.members.filter(person=>person.is_checked_in===true&&person.eligible_for_prize!==false&&person.is_guest!==true).length;
  $('poolText').textContent=`${eligibleCount} thợ săn · ${Math.max(0,totalPrizeSlots()-state.wins.length)} con mồi còn lại`;
  $('demoNote').textContent=state.isDemo?'Danh sách minh họa · Cập nhật danh sách thực tế trước sự kiện':`Danh sách nội bộ · ${state.members.length} CBNV`;
  const countdownLocked=!countdownDemo&&Date.now()<TARGET_TIME;
  $('draw').disabled=countdownLocked||running||!tier||!eligible.length;
  $('draw').classList.toggle('countdown-button',countdownLocked&&!running);
  $('draw').innerHTML=running?'ĐANG SĂN...':countdownLocked?`<span class="countdown-icon">◷</span><span class="countdown-label">${formatGalaCountdown()}</span>`:tier&&eligible.length?'<span class="draw-star">✦</span> SĂN NGAY':'ĐÃ KẾT THÚC';
  $('live').innerHTML='<i></i> '+(running?'Đang săn':tier&&eligible.length?'Sẵn sàng':'Hoàn thành');
  $('drawNote').textContent=running?'Hồi hộp tìm con mồi may mắn…':!tier?'Tất cả giải thưởng đã có chủ nhân.':!eligible.length?'Không còn thợ săn đủ điều kiện.':'Mỗi thợ săn có một cơ hội trúng thưởng.';
  document.querySelectorAll('.card').forEach(card=>card.classList.toggle('won',state.wins.some(win=>'card-'+win.id===card.id)));
  renderGalaPrizeBlocks();
}

function formatGalaCountdown(){
  const total=Math.max(0,TARGET_TIME-Date.now()),seconds=Math.floor(total/1000);
  const days=Math.floor(seconds/86400),hours=Math.floor(seconds%86400/3600),minutes=Math.floor(seconds%3600/60),secs=seconds%60;
  return `${String(days).padStart(2,'0')} : ${String(hours).padStart(2,'0')} : ${String(minutes).padStart(2,'0')} : ${String(secs).padStart(2,'0')}`;
}

function syncGalaDemoIcon(){
  const icon=$('countdownDemoToggle');
  if(!icon)return;
  const demo=Boolean(countdownDemo);
  icon.classList.toggle('demo-active',demo);
  icon.title=demo?'Đang ở chế độ Demo (bấm để chuyển sang đếm ngược chạy thật)':'Đang hiển thị đếm ngược (bấm để bật chế độ Demo / SĂN NGAY)';
  icon.setAttribute('aria-label',icon.title);
}

render=renderGala;
renderGala();

setTimeout(()=>{
  const tools=document.querySelector('.headtools'),resetButton=$('reset');
  if(tools&&resetButton)tools.append(resetButton);
  const demoButton=$('countdownDemoToggle');
  if(demoButton)demoButton.addEventListener('click',()=>setTimeout(()=>{syncGalaDemoIcon();renderGala()},0));
  syncGalaDemoIcon();
},0);

setInterval(()=>{syncGalaDemoIcon();if(!running)renderGala()},1000);
