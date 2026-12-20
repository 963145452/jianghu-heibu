"use strict";
const $=id=>document.getElementById(id), el=(tag,cls,txt)=>{const x=document.createElement(tag);if(cls)x.className=cls;if(txt!==undefined)x.textContent=txt;return x};
let records=[], loaded=false, page=1;
const PAGE_SIZE=10;
const validImage=s=>typeof s==="string" && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(s);
const imagePaths=r=>Array.isArray(r.images)?r.images.filter(s=>typeof s==="string"&&/^evidence\/[a-f0-9]{64}\.(jpg|png|webp)$/.test(s)):(validImage(r.evidence)?[r.evidence]:[]);
const normalize=s=>String(s??"").normalize("NFKC").toLocaleLowerCase().trim();
const stateClass=s=>({"已审核":"reviewed","争议复核":"review","争议解除":"resolved"}[s]||"");
function badge(s){return el("span","badge "+stateClass(s),s)}
function detail(r){
 $("detailTitle").textContent=r.name;
 const d=$("detailContent");d.replaceChildren();
 d.append(badge(r.status),el("p","meta",r.server+" · "+r.date+" · "+r.id+(r.demo?" · 演示数据":"")));
 d.append(el("h3","","历史事件说明"),el("p","",r.status==="争议复核"?"争议细节暂不展示，等待复核。":r.description));
 if(r.status==="已审核" && imagePaths(r).length){
 d.append(el("h3","","脱敏凭证 · "+imagePaths(r).length+" 张"));
 const gallery=el("div","evidence-gallery");
 imagePaths(r).forEach((src,i)=>{
 const btn=el("button","evidence-tile");btn.type="button";btn.title="点击放大凭证 "+(i+1);
 const im=el("img","");im.src=src;im.alt="脱敏凭证 "+(i+1);im.loading="lazy";
 btn.append(im,el("span","meta","凭证 "+(i+1)+" · 点击放大"));btn.addEventListener("click",()=>{btn.classList.toggle("expanded")});gallery.append(btn);
 });d.append(gallery);
 }
 d.append(el("p","hint","本记录仅反映历史交易风险，不认定当前持有者存在过错。"));
 $("detail").showModal();
}
function setPage(next){
 page=next;render();
 const results=$("results");
 results.focus({preventScroll:true});
 results.scrollIntoView({block:"start",behavior:"auto"});
}
function renderPager(total){
 const pager=$("pagination");pager.replaceChildren();pager.hidden=total<=1;
 if(total<=1)return;
 const button=(label,target,disabled=false,current=false)=>{
  const b=el("button","page-btn",label);b.type="button";b.disabled=disabled;
  if(current){b.setAttribute("aria-current","page");b.classList.add("current")}
  if(!disabled)b.addEventListener("click",()=>setPage(target));
  pager.append(b);
 };
 button("上一页",page-1,page<=1);
 const indexes=[...new Set([1,total,page-1,page,page+1].filter(x=>x>=1&&x<=total))].sort((a,b)=>a-b);
 let prev=0;
 for(const i of indexes){
  if(i-prev>1)pager.append(el("span","page-gap","…"));
  button(String(i),i,i===page,i===page);prev=i;
 }
 button("下一页",page+1,page>=total);
}
function resetPage(){page=1;render()}
function render(){
 if(!loaded)return;
 const q=normalize($("search").value),srv=$("server").value,st=$("status").value;
 const list=records.filter(r=>(!srv||r.server===srv)&&(!st||r.status===st)&&(!q||normalize([r.name,r.id,r.server,r.status,r.status==="争议复核"?"":r.description].join(" ")).includes(q)));
 const total=Math.max(1,Math.ceil(list.length/PAGE_SIZE));
 page=Math.min(total,Math.max(1,page));
 const start=(page-1)*PAGE_SIZE,end=Math.min(start+PAGE_SIZE,list.length);
 $("count").textContent=list.length?"共收录 "+records.length+" 条 · 匹配 "+list.length+" 条 · 显示 "+(start+1)+"–"+end:"共收录 "+records.length+" 条 · 匹配 0 条";
 renderPager(total);
 const out=$("results");out.replaceChildren();
 if(!list.length){out.append(el("div","empty",q||srv||st?"暂无匹配的风险记录":"暂无公开风险档案"));return}
 for(const r of list.slice(start,end)){
 let card=el("article","record"),top=el("div","record-top"),left=el("div");
 left.append(el("h3","",r.name),el("div","meta",r.server+" · "+r.date+" · "+r.id+(r.demo?" · 演示":"")));
 top.append(left,badge(r.status));card.append(top);
 let summary=r.status==="争议复核"?"争议细节暂不展示，等待复核。":r.description;
 card.append(el("p","",summary.length>100?summary.slice(0,100)+"…":summary));
 const bottom=el("div","bottom");bottom.append(el("span","meta",r.status==="已审核"&&imagePaths(r).length?"含 "+imagePaths(r).length+" 张脱敏凭证":"历史风险参考"));
 const btn=el("button","linkbtn","查看档案 →");btn.addEventListener("click",()=>detail(r));bottom.append(btn);card.append(bottom);out.append(card);
 }
}
async function load(){
 try{
 const res=await fetch("records.json?t="+Date.now(),{cache:"no-store"});if(!res.ok)throw Error("load");
 const data=await res.json();if(!Array.isArray(data.records))throw Error("format");
 records=data.records.filter(r=>r&&["id","name","server","date","description","status"].every(k=>typeof r[k]==="string")&&["已审核","争议复核","争议解除"].includes(r.status)).reverse(); // 管理助手按新增顺序追加记录；事件日期不等于登记日期。
 $("demo").hidden=!records.some(r=>r.demo===true);
 if(typeof data.contact==="string"&&data.contact.trim())$("contact").textContent=data.contact;
 for(const srv of [...new Set(records.map(r=>r.server))].sort()){const op=el("option","",srv);op.value=srv;$("server").append(op)}
 loaded=true; render();
 }catch(e){$("count").textContent="档案读取失败";$("results").replaceChildren(el("div","empty","暂时无法读取档案，请刷新重试。读取失败不代表没有风险记录。"))}
}
$("search").addEventListener("input",resetPage);$("server").addEventListener("change",resetPage);$("status").addEventListener("change",resetPage);
$("reset").addEventListener("click",()=>{$("search").value="";$("server").value="";$("status").value="";resetPage()});
$("close").addEventListener("click",()=>$("detail").close());
load();
