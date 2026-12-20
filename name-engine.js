/* Pure offline candidate picker; no external APIs. */
(function(root){
 const han=/^[\u4e00-\u9fff]*$/;
 const unusual=/[澪雫蘅珩岫渚汀岑绫镝箬篁沅晏昀芜]/;
 const policyCache=new WeakMap();
 function hash32(value){let h=2166136261;for(const c of value)h=Math.imul(h^c.codePointAt(0),16777619);return (h>>>0).toString(16).padStart(8,'0');}
 function nameId(name){return hash32(name)+hash32('jianghu-name:'+name);}
 function validateBlocklist(raw){
  if(!raw||raw.schema!==1||!Array.isArray(raw.blocked)||raw.blocked.length>10000||raw.blocked.some(x=>typeof x!=='string'||!/^[a-f0-9]{16}$/.test(x)))throw new Error('屏蔽名单格式异常');
  return {schema:1,blocked:[...new Set(raw.blocked)]};
 }
 function cleanText(value,policy){
  if(typeof value!=='string'||!policy||typeof policy!=='object')return false;
  let compiled=policyCache.get(policy);
  if(!compiled){compiled=new Set(validateBlocklist(policy).blocked);policyCache.set(policy,compiled);}
  return !compiled.has(nameId(value));
 }
 function safeName(name,policy){return typeof name==='string'&&/^[\u4e00-\u9fff]{2,6}$/.test(name)&&!/(.)\1\1/.test(name)&&cleanText(name,policy);}
 function validate(q){
  const key=(q.key||'').trim(),exclude=(q.exclude||'').trim();
  if(!han.test(key)||key.length>6)throw new Error('指定用字只能输入 1～6 个汉字（或留空）。');
  if(!han.test(exclude)||exclude.length>24)throw new Error('排除用字最多输入 24 个汉字。');
  if(q.length!=='all'&&(!/^[2-6]$/.test(String(q.length))))throw new Error('请选择 2～6 字。');
  return {key,exclude};
 }
 function matchName(name,q,normalized){
  let {key,exclude}=normalized;
  return (q.length==='all'||name.length===Number(q.length))&&(!key||(q.position==='start'?name.startsWith(key):q.position==='end'?name.endsWith(key):name.includes(key)))&&(!exclude||!Array.from(exclude).some(x=>name.includes(x)))&&(!q.common||!unusual.test(name));
 }
 function shuffle(a,rng=Math.random){for(let i=a.length-1;i>0;i--){let j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
 function candidates(bank,q){
  const normalized=validate(q),list=[];
  for(const [style,lens] of Object.entries(bank.styles)){
   if(q.style!=='all'&&q.style!==style)continue;
   const unique=new Set(),groups={picked:[],pattern:[]};
   for(const [len,items] of Object.entries(lens)){
    if(q.length!=='all'&&len!==String(q.length))continue;
    for(const kind of ['picked','pattern']){
     if(q.quality==='picked'&&kind==='pattern')continue;
     for(const name of items[kind]){
      if(!safeName(name,bank.policy)||unique.has(name)||!matchName(name,q,normalized))continue;
      unique.add(name);groups[kind].push({name,style,kind});
     }
    }
   }
   list.push({style,...groups});
  }
  return list;
 }
 function generate(bank,q,seen=new Set(),count=24,rng=Math.random){
  const groups=candidates(bank,q),totalNames=new Set(groups.flatMap(g=>[...g.picked,...g.pattern].map(x=>x.name)));
  for(const g of groups){g.picked=shuffle(g.picked.filter(x=>!seen.has(x.name)),rng);g.pattern=shuffle(g.pattern.filter(x=>!seen.has(x.name)),rng);}
  const output=[],used=new Set(seen);
  let order=shuffle(groups.slice(),rng);
  // Balance all-style sampling to keep large surname pools from dominating.
  // Mix hand-selected candidates and rule-generated candidates, normally ~2:1.
  while(output.length<count){
   let progressed=false;
   for(const g of order){
    if(output.length>=count)break;
    const preferPicked=q.quality==='picked'||rng()<0.68;
    const first=preferPicked?g.picked:g.pattern,second=preferPicked?g.pattern:g.picked;
    let entry;
    for(const arr of [first,second]){
     while(arr.length){const next=arr.pop();if(!used.has(next.name)){entry=next;break;}}
     if(entry)break;
    }
    if(!entry)continue;
    output.push(entry);used.add(entry.name);progressed=true;
   }
   if(!progressed)break;
   order=shuffle(order,rng);
  }
  let remaining=0;for(const n of totalNames)if(!used.has(n))remaining++;
  return {items:output,total:totalNames.size,remaining};
 }
 const api={generate,candidates,validate,safeName,cleanText,validateBlocklist,nameId};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.NameEngine=api;
})(typeof window!=='undefined'?window:globalThis);
