/* Public naming page: separate exact-ID exclusions, fresh on every batch. */
(async()=>{
 const $=id=>document.getElementById("ng-"+id),state={style:'all',length:'2',quality:'picked'};
 let bank,seen=new Set(),lastKey='',lastItems=[],timer,favorites=[],busy=false;
 const offline=!!$('bank');
 const STORAGE='jianghu-naming-fav-v1';
 function el(tag,text,cls){let n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls.split(/\s+/).map(c=>"ng-"+c).join(" ");return n;}
 function toast(s){$('toast').textContent=s;$('toast').hidden=false;clearTimeout(timer);timer=setTimeout(()=>$('toast').hidden=true,1800);}
 async function copy(s,success="已复制"){if(!s)return toast('暂无可复制的内容');try{await navigator.clipboard.writeText(s);}catch{let t=el('textarea');t.value=s;t.style.position='fixed';t.style.opacity='0';document.body.append(t);t.select();let ok=false;try{ok=document.execCommand('copy')}catch{}t.remove();if(!ok)return toast('请手动选中文字复制');}toast(success);}
 function disable(value){busy=value;for(const id of ['generate','again','reset','copyAll','copyFav'])$(id).disabled=value;}
 async function readJSON(url){const r=await fetch(url+'?t='+Date.now(),{cache:'no-store'});if(!r.ok)throw Error('读取失败 '+r.status);return r.json();}
 async function readPolicy(){return NameEngine.validateBlocklist(offline?JSON.parse($('blocklist').textContent):await readJSON('name-blocklist.json'));}
 function readFavorites(){try{let rows=JSON.parse(localStorage.getItem(STORAGE)||'[]');return Array.isArray(rows)?rows.filter(x=>typeof x==='string'):[]}catch{return [];}}
 function saveFavorites(){try{localStorage.setItem(STORAGE,JSON.stringify(favorites))}catch{}}
 function safe(name){return bank&&bank.policy&&NameEngine.safeName(name,bank.policy);}
 function purgeFavorites(){favorites=favorites.filter(s=>s.split(' / ').length<=2&&s.split(' / ').every(safe));saveFavorites();renderFav();}
 function setup(id,choices){let container=$(id);container.replaceChildren();for(const [value,label] of choices){const b=el('button',label,'chip'+(state[id]===value?' on':''));b.type='button';b.dataset.value=value;b.setAttribute('aria-pressed',String(state[id]===value));b.onclick=()=>{state[id]=value;for(const c of container.children){c.classList.toggle('ng-on',c===b);c.setAttribute('aria-pressed',String(c===b));}};container.append(b);}}
 function query(){return{...state,key:$('keyword').value,exclude:$('exclude').value,position:$('position').value,common:$('common').checked};}
 function toggle(name){if(!safe(name))return;if(favorites.includes(name))favorites=favorites.filter(x=>x!==name);else{if(favorites.length>=1000)return toast('收藏已满');favorites.push(name)}saveFavorites();renderFav();for(const b of document.querySelectorAll('[data-favorite]')){b.classList.toggle('ng-saved',favorites.includes(b.dataset.favorite));b.textContent=favorites.includes(b.dataset.favorite)?'已收藏':'收藏';}}
 function renderFav(){$('favCount').textContent='· '+favorites.length;$('favorites').replaceChildren();if(!favorites.length){$('favorites').append(el('span','还没有收藏。','hint'));return;}for(const name of favorites){let b=el('button',name+' ×');b.onclick=()=>{favorites=favorites.filter(x=>x!==name);saveFavorites();renderFav()};$('favorites').append(b);}}
 function card(entry){let name=entry.name,n=el('article',undefined,'namecard');n.append(el('span',entry.style+' · '+(entry.kind==='picked'?'精选':'规则组合'),'styletag'),el('div',name,'name'));if(entry.style==='诗词'&&bank.poetry[name]){let p=bank.poetry[name][0];n.append(el('div',p.author+'《'+p.title+'》 · '+p.line,'source'))}
 let actions=el('div',undefined,'actions'),c=el('button','复制'),f=el('button',favorites.includes(name)?'已收藏':'收藏',favorites.includes(name)?'saved':''),r=el('button','上报','report');
 c.onclick=()=>{if(safe(name))copy(name)};f.dataset.favorite=name;f.onclick=()=>toggle(name);
 r.onclick=()=>{copy('取名阁违规ID反馈：'+name+'\n请管理员核实处理。','已复制上报内容，请发至 QQ 群 963145452');};actions.append(c,f,r);n.append(actions);return n;}
 function updateCount(){
  const n=new Set();for(const v of Object.values(bank.styles))for(const name of v['2'].picked)if(safe(name))n.add(name);
  $('bankCount').replaceChildren(document.createTextNode(n.size.toLocaleString()),el('small','个双字精选候选'));
 }
 async function generate(reset=false){
  if(busy||!bank)return;
  disable(true);
  $('info').textContent='正在更新屏蔽名单…';$('cards').replaceChildren();lastItems=[];
  try{
   bank.policy=await readPolicy();purgeFavorites();updateCount();
   const q=query(),k=JSON.stringify(q);if(reset||lastKey!==k){seen.clear();lastKey=k;}
   const r=NameEngine.generate(bank,q,seen,24);lastItems=r.items;
   $('info').textContent='匹配 '+r.total.toLocaleString()+' 项 · 本批 '+r.items.length+' 项 · 剩余未展示 '+r.remaining.toLocaleString()+' 项';
   for(const entry of r.items){seen.add(entry.name);$('cards').append(card(entry));}
   if(!r.items.length)$('cards').append(el('div',r.total?'当前条件的候选已看完，可重置去重再选。':'没有符合条件的名字，请放宽字数、风格或指定用字。','empty'));
  }catch(e){$('info').textContent='暂时无法读取屏蔽名单或筛选条件有误，请重试：'+e.message;$('favorites').replaceChildren();$('favCount').textContent='';lastItems=[];bank.policy=null;}
  finally{disable(false);}
 }
 $('copyQQ').onclick=()=>copy('963145452');
 $('generate').onclick=()=>bank?generate():init();$('again').onclick=()=>bank?generate():init();$('reset').onclick=()=>bank?generate(true):init();
 $('copyAll').onclick=()=>copy(lastItems.filter(x=>safe(x.name)).map(x=>x.name).join('\n'));$('copyFav').onclick=()=>copy(favorites.filter(x=>x.split(' / ').every(safe)).join('\n'));
 async function init(){
  if(busy)return;
  disable(true);
  try{
   bank=offline?JSON.parse($('bank').textContent):await readJSON('name-bank.json');
   if(!bank||bank.schema!==3||!bank.styles)throw Error('词库格式异常');
   favorites=readFavorites();setup('length',[['2','2 字'],['3','3 字'],['4','4 字'],['5','5 字'],['6','6 字'],['all','不限']]);setup('style',[['all','全部'],...Object.keys(bank.styles).map(s=>[s,s])]);setup('quality',[['all','精选 + 组合'],['picked','仅精选']]);
  }catch(e){bank=null;$('info').textContent='词库加载失败，请点击生成重试。';disable(false);return;}
  disable(false);await generate();
 }
 async function refreshExisting(){
  if(busy)return;
  disable(true);
  try{
   bank.policy=await readPolicy();purgeFavorites();updateCount();
   lastItems=lastItems.filter(x=>safe(x.name));
   $('cards').replaceChildren(...lastItems.map(card));
   $('info').textContent=lastItems.length?'本批 '+lastItems.length+' 项 · 已更新屏蔽名单':'请点击生成一批 ID 获取候选。';
  }catch(e){bank.policy=null;lastItems=[];$('cards').replaceChildren();$('favorites').replaceChildren();$('favCount').textContent='';$('info').textContent='暂时无法读取屏蔽名单，请重试。';}
  finally{disable(false);}
 }
 window.JianghuNaming={open(){return bank?refreshExisting():init();}};
})();
