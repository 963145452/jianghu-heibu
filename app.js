"use strict";
const $=id=>document.getElementById(id);
const el=(tag,cls,txt)=>{const x=document.createElement(tag);if(cls)x.className=cls;if(txt!==undefined)x.textContent=txt;return x};
const PAGE_SIZE=10;
let records=[],loaded=false,loading=false,page=1,viewerImages=[],viewerIndex=0,viewerZoomed=false,contactText="QQ群：双梦ID小超市（963145452）";
const validImage=s=>typeof s==="string"&&/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(s);
const imagePaths=r=>Array.isArray(r.images)?r.images.filter(s=>typeof s==="string"&&/^evidence\/[a-f0-9]{64}\.(jpg|png|webp)$/.test(s)):(validImage(r.evidence)?[r.evidence]:[]);
const normalize=s=>String(s??"").normalize("NFKC").toLocaleLowerCase().trim();
const stateClass=s=>({"已审核":"reviewed","争议复核":"review","争议解除":"resolved"}[s]||"");
const badge=s=>el("span","badge "+stateClass(s),s);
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
 const id=el("div","archive-id");id.append(el("span","","档案编号："+r.id),btn("复制编号","outline small",()=>copyText(r.id,"档案编号","detailFeedback")));d.append(line,id);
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
 d.append(notice,btn("申诉与更正","linkbtn",()=>{$("detail").close();$("appeal").scrollIntoView({block:"start"})}));
 $("detail").showModal();
}
function renderViewer(){
 const img=$("viewerImage");$("viewerError").hidden=true;viewerZoomed=false;
 $("viewerStage").classList.remove("zoomed");$("viewerZoom").textContent="原尺寸";$("viewerZoom").setAttribute("aria-pressed","false");
 img.hidden=false;img.src=viewerImages[viewerIndex];img.alt="脱敏凭证 "+(viewerIndex+1);
 $("viewerCount").textContent=(viewerIndex+1)+" / "+viewerImages.length;
 $("viewerPrev").disabled=viewerIndex===0;$("viewerNext").disabled=viewerIndex===viewerImages.length-1;
}
function openViewer(paths,index){viewerImages=paths;viewerIndex=index;renderViewer();$("viewer").showModal()}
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
function resetFilters(){$("search").value="";$("server").value="";$("status").value="";resetPage()}
function render(){
 if(!loaded)return;
 const q=normalize($("search").value),srv=$("server").value,st=$("status").value;
 const list=records.filter(r=>(!srv||r.server===srv)&&(!st||r.status===st)&&(!q||normalize([r.name,r.id,r.server,r.status,r.status==="争议复核"?"":r.description].join(" ")).includes(q)));
 const total=Math.max(1,Math.ceil(list.length/PAGE_SIZE));page=Math.min(total,Math.max(1,page));
 const start=(page-1)*PAGE_SIZE,end=Math.min(start+PAGE_SIZE,list.length);
 $("count").textContent="匹配 "+list.length+" 条"+(list.length?" · 显示 "+(start+1)+"–"+end:"")+" · 共 "+records.length+" 条";
 renderPager(total);const out=$("results");out.replaceChildren();out.setAttribute("aria-busy","false");
 if(!list.length){
  const empty=el("div","empty");empty.append(el("strong","",q||srv||st?"暂无匹配的风险记录":"暂无公开风险档案"),el("p","hint","未收录不代表交易安全。"));
  if(q||srv||st)empty.append(btn("清除搜索与筛选","outline",resetFilters));out.append(empty);return;
 }
 for(const r of list.slice(start,end)){
  const card=el("article","record"),top=el("div","record-top"),left=el("div","record-heading");
  left.append(el("h3","",r.name),el("div","meta",r.server+" · "+r.date+(r.demo?" · 演示":"")));
  top.append(left,badge(r.status));card.append(top);
  const idline=el("div","record-id");idline.append(el("span","meta",r.id),btn("复制","copy-link",()=>copyText(r.id,"档案编号")));card.append(idline);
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
  records=data.records.filter(r=>r&&["id","name","server","date","description","status"].every(k=>typeof r[k]==="string")&&["已审核","争议复核","争议解除"].includes(r.status)).reverse();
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
$("showNotice").addEventListener("click",showNotice);
$("acceptNotice").addEventListener("click",acceptNotice);
$("fullNotice").addEventListener("click",()=>{$("noticeDialog").close();$("about").scrollIntoView({block:"start"})});
$("search").addEventListener("input",resetPage);$("server").addEventListener("change",resetPage);$("status").addEventListener("change",resetPage);
$("reset").addEventListener("click",resetFilters);$("close").addEventListener("click",()=>$("detail").close());
$("copyContact").addEventListener("click",contactCopy);
$("viewerPrev").addEventListener("click",()=>moveViewer(-1));$("viewerNext").addEventListener("click",()=>moveViewer(1));
$("viewerZoom").addEventListener("click",toggleZoom);$("viewerClose").addEventListener("click",()=>$("viewer").close());
$("viewer").addEventListener("keydown",e=>{if(e.key==="ArrowLeft"){e.preventDefault();moveViewer(-1)}if(e.key==="ArrowRight"){e.preventDefault();moveViewer(1)}});
$("viewer").addEventListener("close",()=>{$("viewerImage").removeAttribute("src");viewerImages=[]});
$("viewerImage").addEventListener("error",()=>{$("viewerError").hidden=false;$("viewerImage").hidden=true});
$("backTop").addEventListener("click",()=>window.scrollTo({top:0,behavior:"auto"}));
window.addEventListener("scroll",()=>$("backTop").hidden=window.scrollY<550,{passive:true});
window.addEventListener("pageshow",e=>{if(e.persisted)firstNotice()});
function initMotion(){
 // Progressive enhancement: without the observer, all content stays visible.
 if(typeof IntersectionObserver==="undefined"||window.matchMedia?.("(prefers-reduced-motion: reduce)").matches)return;
 const observer=new IntersectionObserver(entries=>{
  for(const entry of entries){if(entry.isIntersecting){entry.target.classList.add("revealed");observer.unobserve(entry.target)}}
 },{threshold:0.12});
 document.querySelectorAll(".reveal").forEach(section=>{section.classList.add("reveal-ready");observer.observe(section)});
}
$("noticeDialog").addEventListener("close",()=>document.body.classList.add("notice-dismissed"));
contactUpdate(contactText);firstNotice();initMotion();load();

