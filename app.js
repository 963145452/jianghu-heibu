"use strict";
const $=id=>document.getElementById(id);
const el=(tag,cls,txt)=>{const x=document.createElement(tag);if(cls)x.className=cls;if(txt!==undefined)x.textContent=txt;return x};
const PAGE_SIZE=10;
let records=[],loaded=false,loading=false,page=1,viewerImages=[],viewerIndex=0,viewerZoomed=false,viewerLabel="脱敏凭证",contactText="QQ群：双梦ID小超市（963145452）";
const validImage=s=>typeof s==="string"&&/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(s);
const imagePaths=r=>Array.isArray(r.images)?r.images.filter(s=>typeof s==="string"&&/^evidence\/[a-f0-9]{64}\.(jpg|png|webp)$/.test(s)):(validImage(r.evidence)?[r.evidence]:[]);
const normalize=s=>String(s??"").normalize("NFKC").toLocaleLowerCase().trim();
const stateClass=s=>({"已审核":"reviewed","争议复核":"review","争议解除":"resolved"}[s]||"");
const badge=s=>el("span","badge "+stateClass(s),s);
const publicGrades=["证据充分","证据有限","未分级（历史档案）"];
const evidenceLevel=r=>r.evidence_level==null||r.evidence_level===""?"未分级（历史档案）":r.evidence_level;
const gradeBadge=r=>el("span","evidence-grade "+({"证据充分":"sufficient","证据有限":"limited"}[evidenceLevel(r)]||"legacy"),evidenceLevel(r));
function visibleEvidence(r){return publicGrades.includes(evidenceLevel(r))&&(evidenceLevel(r)!=="证据有限"||r.status!=="已审核"||(typeof r.evidence_note==="string"&&r.evidence_note.trim().length>0))}

function btn(label,cls,fn){const x=el("button",cls,label);x.type="button";x.addEventListener("click",fn);return x}
function showNotice(){if(!$("noticeDialog").open)$("noticeDialog").showModal()}
function acceptNotice(){$("noticeDialog").close()}
function firstNotice(){showNotice()}
let toastTimer,detailTimer;
function flash(message,target){
 const t=$(target||"toast");t.textContent=message;t.hidden=false;
 if(target==="detailFeedback"){clearTimeout(detailTimer);detailTimer=setTimeout(()=>{t.hidden=true},2500)}
 else if(!target){clearTimeout(toastTimer);toastTimer=setTimeout(()=>{t.hidden=true},2500)}
}
async function copyText(value,label,target){
 try{
  if(navigator.clipboard&&navigator.clipboard.writeText){try{await navigator.clipboard.writeText(value);flash(label+"已复制",target);return}catch(_){}}
  const active=document.activeElement;
  const parent=$("viewer").open?$("viewer"):$("detail").open?$("detail"):document.body;
  const input=el("textarea","copy-buffer");input.value=value;input.setAttribute("readonly","");parent.append(input);input.select();
  let ok=false;try{ok=document.execCommand("copy")}finally{input.remove();if(active?.focus)active.focus({preventScroll:true})}
  if(!ok)throw Error("clipboard");
  flash(label+"已复制",target);
 }catch(_){flash("复制失败，请手动选中复制。",target)}
}
function updateStats(){
 const actual=records.filter(r=>r.demo!==true);
 $("statTotal").textContent=String(actual.length);
 $("statReviewed").textContent=String(actual.filter(r=>r.status==="已审核").length);
 $("statReview").textContent=String(actual.filter(r=>r.status==="争议复核").length);
 $("statResolved").textContent=String(actual.filter(r=>r.status==="争议解除").length);
 $("homeTotal").textContent=$("statTotal").textContent;$("homeReviewed").textContent=$("statReviewed").textContent;$("homeReview").textContent=$("statReview").textContent;
}
function contactUpdate(text){
 contactText=text;$("contact").textContent=text;
 const isQQ=/QQ|企鹅|群/i.test(text);
 const number=isQQ?text.match(/\b\d{5,12}\b/):null;
 $("copyContact").textContent=number?"复制群号":"复制联系方式";
}
function contactCopy(){const number=/QQ|企鹅|群/i.test(contactText)?contactText.match(/\b\d{5,12}\b/):null;copyText(number?number[0]:contactText,number?"群号":"联系方式","contactFeedback")}
function detail(r){
 $("detailTitle").textContent=r.name;
 $("detailFeedback").hidden=true;
 const d=$("detailContent");d.replaceChildren();
 const line=el("div","detail-meta");
 line.append(badge(r.status),el("span","meta",r.server+" · "+r.date+(r.demo?" · 演示数据":"")),btn("复制游戏ID","copy-link",()=>copyText(r.name,"游戏ID","detailFeedback")));
 const id=el("div","archive-id");id.append(el("span","","档案编号："+r.id),btn("复制编号","outline small",()=>copyText(r.id,"档案编号","detailFeedback")));if(r.status==="已审核")line.append(gradeBadge(r));
 d.append(line,id);
 if(r.status==="已审核"){
  const level=evidenceLevel(r),note=typeof r.evidence_note==="string"?r.evidence_note.trim().slice(0,300):"";
  const box=el("div","evidence-assessment");
  box.append(el("strong","","证据审核 · "+level),el("p","",level==="证据充分"?"管理员根据现有材料认为主要事实能够相互印证，不代表责任认定。":level==="证据有限"?"部分材料缺失；仅供历史风险参考，不应据此认定个人责任。":"历史档案尚未逐一按新标准分级，不等同于证据充分。"));
  if(note&&level!=="未分级（历史档案）")box.append(el("p","evidence-missing","材料说明："+note));
  d.append(box);
 }
 d.append(el("h3","detail-label","历史事件说明"),el("p","description",r.status==="争议复核"?"争议细节暂不展示，等待复核。":r.description));
 const paths=r.status==="已审核"?imagePaths(r):[];
 if(paths.length){
  d.append(el("h3","detail-label","脱敏凭证 · "+paths.length+" 张"));
  const gallery=el("div","evidence-gallery");
  paths.forEach((src,i)=>{
   const b=btn("","evidence-tile",()=>openViewer(paths,i));b.setAttribute("aria-label","查看凭证 "+(i+1));
   const im=el("img","");im.src=src;im.alt="脱敏凭证 "+(i+1);im.loading="lazy";im.decoding="async";
   b.append(im,el("span","meta","凭证 "+(i+1)+" · 放大"));gallery.append(b);
  });d.append(gallery);
 }
 const notice=el("aside","detail-notice","本记录仅反映历史交易风险，不认定当前持有者存在过错。");
 d.append(notice,btn("申诉与更正","linkbtn",()=>{$("detail").close();navigateTo("appeal")}));
 $("detail").showModal();
}
function renderViewer(){
 const img=$("viewerImage");$("viewerError").hidden=true;viewerZoomed=false;
 $("viewerStage").classList.remove("zoomed");$("viewerZoom").textContent="原尺寸";$("viewerZoom").setAttribute("aria-pressed","false");
 img.hidden=false;img.src=viewerImages[viewerIndex];img.alt=viewerLabel+(viewerImages.length>1?" "+(viewerIndex+1):"");
 $("viewerCount").textContent=(viewerIndex+1)+" / "+viewerImages.length;
 $("viewerPrev").disabled=viewerIndex===0;$("viewerNext").disabled=viewerIndex===viewerImages.length-1;
}
function openViewer(paths,index,label="脱敏凭证"){
 viewerImages=paths;viewerIndex=index;viewerLabel=label;
 $("viewerTitle").textContent=label==="脱敏凭证"?"凭证预览":label;
 $("viewerPrev").hidden=paths.length<=1;$("viewerNext").hidden=paths.length<=1;$("viewerCount").hidden=paths.length<=1;
 renderViewer();$("viewer").showModal();
}
function moveViewer(delta){const n=viewerIndex+delta;if(n>=0&&n<viewerImages.length){viewerIndex=n;renderViewer()}}
function toggleZoom(){viewerZoomed=!viewerZoomed;$("viewerStage").classList.toggle("zoomed",viewerZoomed);$("viewerZoom").textContent=viewerZoomed?"适应窗口":"原尺寸";$("viewerZoom").setAttribute("aria-pressed",String(viewerZoomed))}
function setPage(next){
 page=next;render();$("results").focus({preventScroll:true});$("results").scrollIntoView({block:"start",behavior:"auto"});
}
function renderPager(total){
 const pager=$("pagination");pager.replaceChildren();pager.hidden=total<=1;if(total<=1)return;
 const add=(label,target,disabled=false,current=false)=>{
  const b=btn(label,"page-btn",()=>setPage(target));b.disabled=disabled;
  if(current){b.setAttribute("aria-current","page");b.classList.add("current")}pager.append(b);
 };
 add("上一页",page-1,page<=1);
 const indexes=[...new Set([1,total,page-1,page,page+1].filter(x=>x>=1&&x<=total))].sort((a,b)=>a-b);
 let prev=0;for(const i of indexes){if(i-prev>1)pager.append(el("span","page-gap","…"));add(String(i),i,i===page,i===page);prev=i}
 add("下一页",page+1,page>=total);
}
function resetPage(){page=1;render()}
function resetFilters(){$("search").value="";$("server").value="";$("status").value="";$("evidenceLevel").value="";resetPage()}
function render(){
 if(!loaded)return;
 const q=normalize($("search").value),srv=$("server").value,st=$("status").value,grade=$("evidenceLevel").value;
 const list=records.filter(r=>(!srv||r.server===srv)&&(!st||r.status===st)&&(!grade||r.status==="已审核"&&evidenceLevel(r)===grade)&&(!q||normalize([r.name,r.id,r.server,r.status,r.status==="争议复核"?"":r.description].join(" ")).includes(q)));
 const total=Math.max(1,Math.ceil(list.length/PAGE_SIZE));page=Math.min(total,Math.max(1,page));
 const start=(page-1)*PAGE_SIZE,end=Math.min(start+PAGE_SIZE,list.length);
 $("count").textContent="匹配 "+list.length+" 条"+(list.length?" · 显示 "+(start+1)+"–"+end:"")+" · 共 "+records.length+" 条";
 renderPager(total);const out=$("results");out.replaceChildren();out.setAttribute("aria-busy","false");
 if(!list.length){
  const empty=el("div","empty");empty.append(el("strong","",q||srv||st||grade?"暂无匹配的风险记录":"暂无公开风险档案"),el("p","hint","未收录不代表交易安全。"));
  if(q||srv||st||grade)empty.append(btn("清除搜索与筛选","outline",resetFilters));out.append(empty);return;
 }
 for(const r of list.slice(start,end)){
  const card=el("article","record"),top=el("div","record-top"),left=el("div","record-heading");
  left.append(el("h3","",r.name),el("div","meta",r.server+" · "+r.date+(r.demo?" · 演示":"")));
  top.append(left,badge(r.status));card.append(top);
  const idline=el("div","record-id");idline.append(el("span","meta",r.id),btn("复制","copy-link",()=>copyText(r.id,"档案编号")));if(r.status==="已审核")idline.append(gradeBadge(r));card.append(idline);
  const summary=r.status==="争议复核"?"争议细节暂不展示，等待复核。":r.description;
  card.append(el("p","summary",summary.length>100?summary.slice(0,100)+"…":summary));
  const bottom=el("div","bottom");bottom.append(el("span","meta",r.status==="已审核"&&imagePaths(r).length?"脱敏凭证 · "+imagePaths(r).length+" 张":"历史风险参考"),btn("查看档案 →","linkbtn",()=>detail(r)));card.append(bottom);out.append(card);
 }
}
function skeleton(){const out=$("results");out.replaceChildren();out.setAttribute("aria-busy","true");for(let i=0;i<2;i++){const d=el("div","skeleton");d.setAttribute("aria-hidden","true");d.append(el("i",""),el("i",""),el("i",""));out.append(d)}}
async function load(){
 if(loading)return;loading=true;loaded=false;skeleton();$("count").textContent="正在读取档案…";$("pagination").hidden=true;
 try{
  const res=await fetch("records.json?t="+Date.now(),{cache:"no-store"});if(!res.ok)throw Error("load");
  const data=await res.json();if(!Array.isArray(data.records))throw Error("format");
  records=data.records.filter(r=>r&&["id","name","server","date","description","status"].every(k=>typeof r[k]==="string")&&["已审核","争议复核","争议解除"].includes(r.status)&&visibleEvidence(r)).reverse();
  $("demo").hidden=!records.some(r=>r.demo===true);
  if(typeof data.contact==="string"&&data.contact.trim())contactUpdate(data.contact);
  const select=$("server"),old=select.value;select.replaceChildren(el("option","","全部服务器"));select.firstChild.value="";
  for(const srv of [...new Set(records.map(r=>r.server))].sort()){const op=el("option","",srv);op.value=srv;select.append(op)}
  select.value=records.some(r=>r.server===old)?old:"";
  updateStats();loaded=true;page=1;render();
 }catch(_){
  $("count").textContent="档案读取失败";$("results").setAttribute("aria-busy","false");
  const error=el("div","empty");error.append(el("strong","","暂时无法读取档案"),el("p","hint","读取失败不代表没有风险记录。"),btn("重新加载","outline",load));$("results").replaceChildren(error);
 }finally{loading=false}
}
$("acceptNotice").addEventListener("click",acceptNotice);
$("fullNotice").addEventListener("click",()=>{$("noticeDialog").close();navigateTo("notice")});
$("search").addEventListener("input",resetPage);$("server").addEventListener("change",resetPage);$("status").addEventListener("change",resetPage);$("evidenceLevel").addEventListener("change",resetPage);
$("reset").addEventListener("click",resetFilters);$("close").addEventListener("click",()=>$("detail").close());
$("copyContact").addEventListener("click",contactCopy);

$("viewerPrev").addEventListener("click",()=>moveViewer(-1));$("viewerNext").addEventListener("click",()=>moveViewer(1));
$("viewerZoom").addEventListener("click",toggleZoom);$("viewerClose").addEventListener("click",()=>$("viewer").close());
$("viewer").addEventListener("keydown",e=>{if(e.key==="ArrowLeft"){e.preventDefault();moveViewer(-1)}if(e.key==="ArrowRight"){e.preventDefault();moveViewer(1)}});
$("detail").addEventListener("close",startAdTimer);
$("viewer").addEventListener("close",()=>{$("viewerImage").removeAttribute("src");viewerImages=[];startAdTimer()});
$("viewerImage").addEventListener("error",()=>{$("viewerError").hidden=false;$("viewerImage").hidden=true});
$("backTop").addEventListener("click",()=>window.scrollTo({top:0,behavior:"auto"}));
window.addEventListener("scroll",()=>$("backTop").hidden=window.scrollY<550,{passive:true});
window.addEventListener("pageshow",e=>{if(e.persisted)firstNotice()});
$("noticeDialog").addEventListener("close",()=>{document.body.classList.add("notice-dismissed");startAdTimer()});

// Independent public ad configuration; never use remote HTML or executable URLs.
const defaultAd={id:"fuhei",title:"腹黑 · 亲友帮",subtitle:"主PVP · 副PVE｜轻松友好",label:"双梦 · 恶人",description:"招募福利以帮会最新公告为准。",image:"assets/fuhei-recruitment.webp"};
let ads=[],adIndex=0,adPaused=false,adHover=false,adTimer=0;
const AD_INTERVAL_MS=4000;
function safeAdImage(s){return typeof s==="string"&&(/^(?:ads\/[a-f0-9]{64}\.(?:jpg|png|webp)|assets\/fuhei-recruitment\.webp)$/.test(s)||/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(s))?s:""}
function normalizeAds(data){
 if(!data||data.schema!==1||!Array.isArray(data.ads))throw Error("ad format");
 return data.ads.slice(0,30).filter(a=>a&&typeof a.title==="string"&&a.title.trim()).map(a=>({title:a.title.slice(0,100),subtitle:typeof a.subtitle==="string"?a.subtitle.slice(0,160):"",label:typeof a.label==="string"?a.label.slice(0,40):"",description:typeof a.description==="string"?a.description.slice(0,500):"",image:safeAdImage(a.image)}));
}
function renderAd(){
 const slot=document.querySelector(".recruitment");
 if(!slot)return;
 slot.hidden=!ads.length;document.body.classList.toggle("no-ads",!ads.length);
 if(!ads.length)return;
 adIndex=(adIndex+ads.length)%ads.length;
 const a=ads[adIndex],out=$("adContent");out.replaceChildren();$("adLabel").textContent=a.label; $("adLabel").hidden=!a.label;
 const title=el("h2","",a.title);out.append(title);
 if(a.subtitle)out.append(el("p","recruit-sub",a.subtitle));
 if(a.image){
  const poster=btn("","poster-button",()=>openViewer([a.image],0,a.title+" · 广告图片"));poster.setAttribute("aria-label","查看 "+a.title+" 图片");
  const img=el("img","");img.src=a.image;img.alt=a.title;img.loading="lazy";
  img.addEventListener("error",()=>{poster.hidden=true;out.append(el("p","hint","图片暂时无法加载。"))});
  poster.append(img,el("span","poster-zoom","放大查看 ↗"));out.append(poster);
 }
 if(a.description)out.append(el("p","ad-description",a.description));
 $("adControls").hidden=ads.length<=1;$("adCount").textContent=(adIndex+1)+" / "+ads.length;
 out.classList.remove("ad-enter");void out.offsetWidth;out.classList.add("ad-enter");
}
function nextAd(delta){if(ads.length<2)return;adIndex=(adIndex+delta+ads.length)%ads.length;renderAd()}
function startAdTimer(){
 if(adTimer){clearInterval(adTimer);adTimer=0}
 if(ads.length<2||adPaused||adHover||document.hidden||!(activeRoute==="home"||activeRoute==="archive"))return;
 adTimer=setInterval(()=>{if(!adPaused&&!adHover&&!document.hidden&&!document.querySelector("dialog[open]"))nextAd(1)},AD_INTERVAL_MS);
}
async function loadAds(){
 try{
  const res=await fetch("ads.json?t="+Date.now(),{cache:"no-store"});
  ads=res.status===404?[defaultAd]:normalizeAds(res.ok?await res.json():null);
 }catch(_){ads=[]}
 adIndex=0;renderAd();startAdTimer();
}
$("adPrev").addEventListener("click",()=>{nextAd(-1);startAdTimer()});
$("adNext").addEventListener("click",()=>{nextAd(1);startAdTimer()});
$("adToggle").addEventListener("click",()=>{
 adPaused=!adPaused;
 $("adToggle").textContent=adPaused?"播放":"暂停";
 $("adToggle").setAttribute("aria-pressed",String(adPaused));
 $("adToggle").setAttribute("aria-label",adPaused?"恢复自动轮播":"暂停自动轮播");
 startAdTimer();
});
const adSlot=document.querySelector(".recruitment");
adSlot?.addEventListener("pointerenter",e=>{
 if(e.pointerType==="touch")return;
 adHover=true;startAdTimer();
});
function leaveAd(e){
 if(e.pointerType==="touch")return;
 adHover=false;startAdTimer();
}
adSlot?.addEventListener("pointerleave",leaveAd);
adSlot?.addEventListener("pointercancel",leaveAd);
document.addEventListener("visibilitychange",()=>{
 if(document.hidden)adHover=false;
 else if(window.matchMedia?.("(any-hover: hover)")?.matches)adHover=!!adSlot?.matches(":hover");
 startAdTimer();
});
// Separate hash-based pages: navigable, shareable links work on Pages and offline.
const routes={home:"首页",archive:"风险查询",naming:"起ID小助手",notice:"声明须知",appeal:"申诉纠错"};
const aliases={top:"home",about:"notice"};
let activeRoute="",motionEnabled=true;
const motionMedia=window.matchMedia?.("(prefers-reduced-motion: reduce)");
try{motionEnabled=localStorage.getItem("jianghu-motion")!=="off"}catch(_){}
function isRoute(key){return Object.prototype.hasOwnProperty.call(routes,key)}
function routeName(){const key=location.hash.slice(1).toLowerCase();return isRoute(key)?key:(Object.prototype.hasOwnProperty.call(aliases,key)?aliases[key]:"home")}
let pendingRoute="",routeTimer=0,quickFocus=false;
function navigateTo(name){if(!isRoute(name))return;if(location.hash!=="#"+name)location.hash=name;applyRoute(name)}
function commitRoute(name,initial=false){
 pendingRoute="";activeRoute=name;
 for(const section of document.querySelectorAll("[data-page]")){
  const active=section.dataset.page===name;section.hidden=!active;section.classList.remove("page-leave","page-enter");if(active&&!initial){void section.offsetWidth;section.classList.add("page-enter")}
 }
 for(const a of document.querySelectorAll("[data-route-link]")){
  if(a.dataset.routeLink===name)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current");
 }
 const ad=document.querySelector(".recruitment");
 if(ad&&name==="archive")$("archiveAd").append(ad);
 if(ad&&name==="home")$("homeAd").append(ad);
 adHover=!!window.matchMedia?.("(any-hover: hover)")?.matches&&!!ad?.matches(":hover");
 startAdTimer();
 document.title=routes[name]+" · 江湖黑簿";
 if(name==="naming")window.JianghuNaming?.open();
 if(name==="home")resizeHero();else if(name!=="archive")quickFocus=false;
 window.scrollTo({top:0,behavior:"instant"});
 if(!initial){const panel=$(name);panel?.setAttribute("tabindex","-1");if(quickFocus&&name==="archive"){$("search").focus({preventScroll:true});quickFocus=false}else panel?.focus({preventScroll:true})}
}
function applyRoute(name=routeName(),initial=false){
 if(!isRoute(name))name="home";
 if(pendingRoute===name)return;
 if(routeTimer){clearTimeout(routeTimer);routeTimer=0}
 if(activeRoute===name){pendingRoute="";$(name)?.classList.remove("page-leave");if(quickFocus&&name==="archive"){$("search").focus({preventScroll:true});quickFocus=false}return}
 if(initial||!activeRoute||!enabled()){commitRoute(name,initial);return}
 pendingRoute=name;$(activeRoute).classList.remove("page-enter");$(activeRoute).classList.add("page-leave");
 routeTimer=setTimeout(()=>{routeTimer=0;commitRoute(name)},230);
}
window.addEventListener("hashchange",()=>applyRoute());
$("quickSearch").addEventListener("submit",e=>{e.preventDefault();$("search").value=$("quickQuery").value;resetPage();quickFocus=true;navigateTo("archive")});
$("footerTop").addEventListener("click",()=>window.scrollTo({top:0,behavior:motionEnabled&&!motionMedia?.matches?"smooth":"instant"}));
$("reopenNotice").addEventListener("click",showNotice);

// Two non-interactive canvas layers: moving ink scenery and a fine-pointer gold ink trail.
const ambient=$("ambientCanvas"),pointer=$("pointerCanvas");
const bg=ambient.getContext?.("2d"),fg=pointer.getContext?.("2d"),heroCanvas=$("heroCanvas"),heroCtx=heroCanvas.getContext?.("2d");
let heroW=0,heroH=0;
const fine=window.matchMedia?.("(pointer:fine) and (hover:hover)");
let W=0,H=0,dpr=1,raf=0,lastBg=0,lastFrame=0,paints=[],mx=-100,my=-100,inside=false,clicks=[],overLink=false;
const dust=Array.from({length:34},(_,i)=>({x:(i*.618033)%1,y:(i*.381966+.19)%1,r:2+(i%6)*1.1,s:18+(i%7)*7,p:i*1.78}));
const colors=["#ec8b97","#9dbcbc","#a0a1d4","#e6b079"];
function resizeCanvas(){
 W=Math.max(1,window.innerWidth||1);H=Math.max(1,window.innerHeight||1);dpr=Math.min(window.devicePixelRatio||1,1.5);
 for(const c of [ambient,pointer]){c.width=Math.round(W*dpr);c.height=Math.round(H*dpr)}
 for(const ctx of [bg,fg])ctx?.setTransform(dpr,0,0,dpr,0,0);
 drawBackground(0);resizeHero();
}
function resizeHero(){
 if(!heroCtx)return;
 heroW=heroCanvas.clientWidth;heroH=heroCanvas.clientHeight;
 if(!heroW||!heroH)return;
 heroCanvas.width=Math.round(heroW*dpr);heroCanvas.height=Math.round(heroH*dpr);
 heroCtx.setTransform(dpr,0,0,dpr,0,0);drawHero(0);
}
function spark(ctx,x,y,r,a,color,diamond){
 ctx.save();ctx.globalAlpha=a;ctx.fillStyle=color;ctx.translate(x,y);
 if(diamond){ctx.rotate(Math.PI/4);ctx.fillRect(-r*.58,-r*.58,r*1.16,r*1.16)}
 else{ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.fill()}
 ctx.restore();
}
function drawHero(t){
 if(!heroCtx||!heroW||!heroH||activeRoute!=="home")return;
 heroCtx.clearRect(0,0,heroW,heroH);
 const secs=t/1000;
 for(let i=0;i<dust.length;i++){
  const p=dust[i],w=heroW+40,h=heroH+40;
  const x=(p.x*w+secs*p.s)%w-20,y=(p.y*h+secs*(11+i%5*3))%h-20+Math.sin(secs*.9+p.p)*22;
  spark(heroCtx,x,y,p.r, .25+.15*Math.sin(secs*1.3+p.p),colors[i%4],i%4===0);
 }
}
function drawBackground(t){
 if(!bg)return;
 bg.clearRect(0,0,W,H);
 const g=bg.createLinearGradient(0,0,W,H);g.addColorStop(0,"#fcfaf7");g.addColorStop(.54,"#f6f6f4");g.addColorStop(1,"#f9f6f9");bg.fillStyle=g;bg.fillRect(0,0,W,H);
 const secs=t/1000;
 const a=[["rgba(247,174,184,.35)",.12,.21],["rgba(160,223,208,.34)",.85,.28],["rgba(193,187,244,.30)",.48,.82]];
 for(let i=0;i<a.length;i++){
  const x=W*(a[i][1]+Math.sin(secs*.24+i)*.13),y=H*(a[i][2]+Math.cos(secs*.29+i)*.15),r=Math.max(W,H)*.53;
  const f=bg.createRadialGradient(x,y,0,x,y,r);f.addColorStop(0,a[i][0]);f.addColorStop(1,"rgba(255,255,255,0)");bg.fillStyle=f;bg.fillRect(0,0,W,H)
 }
 for(let i=0;i<18;i++){const p=dust[i],x=(p.x*(W+30)+secs*p.s*.65)%(W+30)-15,y=(p.y*(H+30)+secs*13)%(H+30)-15;spark(bg,x,y,p.r*.75,.18,colors[i%4],i%3===0)}
}
function drawPointer(t){
 if(!fg)return;
 fg.clearRect(0,0,W,H);
 if(!enabled()||!fine?.matches||!inside||document.querySelector("dialog[open]"))return;
 paints=paints.filter(p=>t-p.t<620);
 for(let i=0;i<paints.length;i++){
  const p=paints[i],a=Math.max(0,1-(t-p.t)/620);
  spark(fg,p.x,p.y,1.7+a*3,a*.66,colors[i%4],i%3===0);
  if(i>0){const q=paints[i-1];fg.strokeStyle="rgba(205,111,145,"+(a*.22)+")";fg.lineWidth=1.2+a*2.7;fg.beginPath();fg.moveTo(q.x,q.y);fg.lineTo(p.x,p.y);fg.stroke()}
 }
 clicks=clicks.filter(p=>t-p.t<500);
 for(const p of clicks){const a=1-(t-p.t)/500;fg.strokeStyle="rgba(121,146,211,"+(a*.7)+")";fg.lineWidth=1.7;fg.beginPath();fg.arc(p.x,p.y,8+(1-a)*32,0,Math.PI*2);fg.stroke();for(let i=0;i<5;i++){const theta=i*Math.PI*2/5;spark(fg,p.x+Math.cos(theta)*(1-a)*36,p.y+Math.sin(theta)*(1-a)*36,2.6+2*a,a,colors[i%4],i%2===0)}}
 fg.save();fg.translate(mx,my);const r=overLink?15:9;fg.strokeStyle="#6556a4";fg.lineWidth=1.6;fg.beginPath();fg.arc(0,0,r,0,Math.PI*2);fg.stroke();fg.fillStyle="#e08c9e";fg.beginPath();fg.arc(0,0,2.8,0,Math.PI*2);fg.fill();fg.restore();
}
function enabled(){return motionEnabled&&!motionMedia?.matches}
function frame(t){
 raf=0;if(!enabled()||document.hidden)return;
 if(t-lastBg>30){drawBackground(t);drawHero(t);lastBg=t}
 if(t-lastFrame>12){drawPointer(t);lastFrame=t}
 raf=requestAnimationFrame(frame)
}
function syncMotion(){
 const on=enabled();
 if(!on&&pendingRoute){clearTimeout(routeTimer);routeTimer=0;commitRoute(pendingRoute)}
 document.body.classList.toggle("effects-off",!on);document.body.classList.toggle("custom-pointer",!!(on&&fine?.matches&&fg));
 $("motionToggle").textContent=on?"特效：开启":"特效：关闭";$("motionToggle").setAttribute("aria-pressed",String(on));
 if(raf)cancelAnimationFrame(raf);raf=0;fg?.clearRect(0,0,W,H);
 if(on&&!document.hidden&&(bg||fg))raf=requestAnimationFrame(frame);else {drawBackground(0);drawHero(0)}
}
$("motionToggle").addEventListener("click",()=>{motionEnabled=!motionEnabled;try{localStorage.setItem("jianghu-motion",motionEnabled?"on":"off")}catch(_){}syncMotion()});
window.addEventListener("pointermove",e=>{
 if(e.pointerType!=="mouse"||!enabled())return;
 mx=e.clientX;my=e.clientY;overLink=!!e.target?.closest?.("a,button");inside=!(e.target?.matches?.("input,textarea,select"));document.body.classList.toggle("pointer-present",inside);if(!inside){paints=[];fg?.clearRect(0,0,W,H);return}
 const now=performance.now();const p=paints[paints.length-1];if(!p||Math.hypot(mx-p.x,my-p.y)>=3){paints.push({x:mx,y:my,t:now});if(paints.length>36)paints.shift()}
},{passive:true});
document.addEventListener("pointerleave",()=>{inside=false;paints=[];document.body.classList.remove("pointer-present");fg?.clearRect(0,0,W,H)});
window.addEventListener("pointerdown",e=>{if(e.pointerType==="mouse"&&enabled())clicks.push({x:e.clientX,y:e.clientY,t:performance.now()})},{passive:true});
window.addEventListener("resize",resizeCanvas,{passive:true});
document.addEventListener("visibilitychange",syncMotion);
motionMedia?.addEventListener?.("change",syncMotion);fine?.addEventListener?.("change",syncMotion);
resizeCanvas();syncMotion();applyRoute(routeName(),true);contactUpdate(contactText);firstNotice();load();loadAds();
