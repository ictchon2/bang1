/* The background files are the approved Futuristic Premium artwork.
 * Only the dynamic fields are drawn over them. All exports are local to the
 * authenticated browser; personal data is not sent to a PDF service.
 */
(function(root){
'use strict';
const WIDTH=1491,HEIGHT=1055;
// The three approved images have individually positioned frames. Coordinates below
// are measured against their proportional 750 × 531 artwork previews.
const layouts={
  1:{name:[375,193,500,50],school:[375,216,500,30],divider:[455,181,222],event:[375,340,338,27],date:[375,365,330,27]},
  2:{name:[375,198,500,50],school:[375,221,500,30],divider:[445,187,230],event:[375,352,332,27],date:[375,372,330,27]},
  3:{name:[375,201,500,50],school:[375,224,500,30],divider:[424,191,229],event:[375,343,332,27],date:[375,367,330,27]}
};
const awards={
 1:{label:'รางวัลชนะเลิศเหรียญทอง',top:249,bottom:309,center:279,metal:['#fff8ca','#ffcd49','#fff1a7'],edge:'#e9b542'},
 2:{label:'รางวัลเหรียญเงิน',top:255,bottom:326,center:290,metal:['#ffffff','#c0d4ec','#ffffff'],edge:'#cbd5e1'},
 3:{label:'รางวัลเหรียญทองแดง',top:255,bottom:313,center:284,metal:['#ffe8c4','#eda264','#ffdfac'],edge:'#d58c51'}
};
const isWinner=r=>[1,2,3].includes(Number(r.rank));
const encoder=new TextEncoder();
function makePdf(pages){
 if(!pages.length)throw new Error('ไม่มีเกียรติบัตร');
 const pieces=[],offsets=[0];let length=0;
 const append=x=>{const bytes=typeof x==='string'?encoder.encode(x):x;pieces.push(bytes);length+=bytes.byteLength};
 const object=(id,content)=>{offsets[id]=length;append(id+' 0 obj\n');append(content);append('\nendobj\n')};
 const stream=(id,dict,bytes)=>{offsets[id]=length;append(id+' 0 obj\n<< '+dict+' /Length '+bytes.byteLength+' >>\nstream\n');append(bytes);append('\nendstream\nendobj\n')};
 append('%PDF-1.4\n');
 object(1,'<< /Type /Catalog /Pages 2 0 R >>');
 object(2,'<< /Type /Pages /Count '+pages.length+' /Kids ['+pages.map((_,i)=>(3+i*3)+' 0 R').join(' ')+'] >>');
 // Exact A4 landscape page size; preserve the near-A4 image aspect ratio.
 const pw=841.89,ph=595.276,scale=Math.min(pw/WIDTH,ph/HEIGHT),w=WIDTH*scale,h=HEIGHT*scale,x=(pw-w)/2,y=(ph-h)/2;
 pages.forEach((jpg,i)=>{
   const id=3+i*3,im=id+1,content=id+2;
   object(id,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+pw+' '+ph+'] /Resources << /XObject << /Cert '+im+' 0 R >> >> /Contents '+content+' 0 R >>');
   stream(im,'/Type /XObject /Subtype /Image /Width '+WIDTH+' /Height '+HEIGHT+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode',jpg);
   stream(content,'',encoder.encode('q\n'+w.toFixed(3)+' 0 0 '+h.toFixed(3)+' '+x.toFixed(3)+' '+y.toFixed(3)+' cm\n/Cert Do\nQ\n'));
 });
 const start=length,count=3+pages.length*3;
 append('xref\n0 '+count+'\n0000000000 65535 f \n');
 for(let i=1;i<count;i++)append(String(offsets[i]).padStart(10,'0')+' 00000 n \n');
 append('trailer\n<< /Size '+count+' /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF\n');
 return new Blob(pieces,{type:'application/pdf'});
}
function thaiDate(now=new Date()){return new Intl.DateTimeFormat('th-TH-u-ca-buddhist',{day:'numeric',month:'long',year:'numeric',timeZone:'Asia/Bangkok'}).format(now)}
function bangkokDay(now=new Date()){return new Intl.DateTimeFormat('en-CA',{year:'numeric',month:'2-digit',day:'2-digit',timeZone:'Asia/Bangkok'}).format(now)}
function schoolCertificates(all,school){return school?all.filter(r=>isWinner(r)&&r.school===school):[]}
if(typeof module==='object'&&module.exports){module.exports={makePdf,thaiDate,schoolCertificates,layouts,isWinner,awards,eventLabel};return}
const $=id=>document.getElementById(id);
let data=[],visible=[],chosen=null,loading=false,exporting=false,previewSeq=0;
const images=new Map();
let previewDialog=null,previewOpener=null;
function initPreviewDialog(){
 const target=$('certPreview');
 const dialog=el('dialog','cert-preview-dialog');dialog.id='certPreviewDialog';dialog.setAttribute('aria-labelledby','certPreviewTitle');
 const style=el('style');style.textContent=`
 #certPreviewDialog{box-sizing:border-box;position:fixed;inset:0;margin:auto;width:min(96vw,1120px);max-width:96vw;max-height:94dvh;padding:clamp(10px,2vw,20px);border:1px solid #49617d;border-radius:18px;background:#101a2e;color:#f8fafc;box-shadow:0 24px 90px #0009;overflow:auto;overscroll-behavior:contain;z-index:2147483647}
 #certPreviewDialog:not([open]){display:none}
 html:has(#certPreviewDialog[open]){overflow:hidden}
 body:has(#certPreviewDialog[open]){overflow:hidden}
 #certPreviewDialog::backdrop{background:rgba(2,6,23,.78);backdrop-filter:blur(7px)}
 #certPreviewDialog .cert-modal-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px}
 #certPreviewDialog .cert-modal-title{font-size:1.05rem;font-weight:700;margin:0}
 #certPreviewDialog .cert-modal-close{border:1px solid #64748b;border-radius:10px;color:#f8fafc;background:#25344b;font-size:1.3rem;line-height:1;min-width:44px;min-height:44px;cursor:pointer;flex:none}
 #certPreviewDialog #certPreview{width:100%;margin:0}
 #certPreviewDialog canvas{width:auto;max-width:100%;height:auto;max-height:calc(94dvh - 155px);object-fit:contain;margin:0 auto}
 #certPreviewDialog .cert-actions{justify-content:center;margin:12px 0 0}
 #certPreviewDialog .cert-modal-status{margin:6px 0 0;text-align:center;color:#cbd5e1;font-size:.9rem}
 #certPreviewDialog .cert-modal-status:empty{display:none}
 @media(max-width:600px){#certPreviewDialog{width:96vw;padding:10px}#certPreviewDialog canvas{max-height:calc(94dvh - 175px)}}
 `;
 const head=el('div','cert-modal-head'),title=el('h2','cert-modal-title','ตัวอย่างเกียรติบัตร');title.id='certPreviewTitle';
 const close=el('button','cert-modal-close','×');close.type='button';close.setAttribute('aria-label','ปิดตัวอย่างเกียรติบัตร');close.autofocus=true;close.onclick=()=>dialog.close();
 head.append(title,close);
 const status=el('p','cert-modal-status');status.id='certModalStatus';status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 dialog.append(head,target,status);document.head.append(style);document.body.append(dialog);
 dialog.addEventListener('click',e=>{if(e.target===dialog){const b=dialog.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)dialog.close()}});
 dialog.addEventListener('close',()=>{if(dialog.open)return;++previewSeq;chosen=null;target.replaceChildren();status.textContent='';if(previewOpener&&previewOpener.isConnected)previewOpener.focus({preventScroll:true});previewOpener=null});
 previewDialog=dialog;
}
function openPreview(r,opener){
 chosen=r;previewOpener=opener;$('certModalStatus').textContent='';
 if(!previewDialog.open)previewDialog.showModal();
 preview();
}
function closePreview(){if(previewDialog&&previewDialog.open)previewDialog.close();++previewSeq;chosen=null;$('certPreview').replaceChildren()}

function el(tag,cls,txt){const n=document.createElement(tag);if(cls)n.className=cls;if(txt!=null)n.textContent=txt;return n}
function eventLabel(r){
 const levelPattern=/^(?:ระดับ\s*)?(?:อนุบาล|ประถม(?:ศึกษา)?|มัธยม(?:ศึกษา)?)(?:ตอนต้น|ตอนปลาย)?$/u;
 const event=String(r.event||'').split(/\s*[•|·]\s*/u).map(x=>x.trim()).filter(x=>x&&!levelPattern.test(x)).join(' • ').replace(/(?:\s*[–-]\s*|\s+)(?:ระดับ\s*)?(?:อนุบาล|ประถม(?:ศึกษา)?|มัธยม(?:ศึกษา)?)(?:ตอนต้น|ตอนปลาย)?\s*$/u,'').trim();
 return [event,...[r.gender].filter(x=>x&&!event.includes(x))].filter(Boolean).join(' • ');
}
async function background(rank){
 const n=Number(rank);if(![1,2,3].includes(n))throw new Error('อันดับรางวัลไม่ถูกต้อง');
 if(!images.has(n)){const p=new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>{if(img.naturalWidth!==WIDTH||img.naturalHeight!==HEIGHT){reject(new Error('ขนาดภาพพื้นหลังไม่ถูกต้อง'));return}resolve(img)};img.onerror=()=>reject(new Error('โหลดภาพเกียรติบัตรอันดับ '+n+' ไม่สำเร็จ'));img.src='assets/bang1-certificate-medal-v5-'+n+'.jpg?v=20261201-medal-v5'});images.set(n,p);p.catch(()=>images.delete(n))}
 return images.get(n);
}
let fontReady;
function fonts(){if(!fontReady)fontReady=document.fonts?Promise.all([document.fonts.load('800 60px Prompt','รางวัลชนะเลิศเหรียญทอง รางวัลเหรียญเงิน รางวัลเหรียญทองแดง'),document.fonts.load('700 54px Prompt','เกียรติบัตรโรงเรียน'),document.fonts.load('600 28px Prompt','วันที่ออกเกียรติบัตร')]).catch(()=>{}):Promise.resolve();return fontReady}
function drawText(ctx,text,cx,cy,maxWidth,maxSize,weight=700){
 let size=maxSize;ctx.fillStyle='#0b104c';ctx.textAlign='center';ctx.textBaseline='alphabetic';
 const set=()=>{ctx.font=weight+' '+size+'px Prompt, Sarabun, Tahoma, sans-serif'};set();
 let m=ctx.measureText(text);if(m.width>maxWidth){size=Math.max(8,Math.floor(size*maxWidth/m.width));set();m=ctx.measureText(text)}
 const asc=m.actualBoundingBoxAscent||size*.8,desc=m.actualBoundingBoxDescent||size*.2;
 ctx.fillText(text,cx,cy+(asc-desc)/2,maxWidth);
}
// Repair only the narrow vertical divider inside the recipient frame.
// Interpolate the original adjacent pixels, preserving the surrounding artwork.
function removeDivider(ctx,layout){
 const [cx,top,bottom]=layout.divider;
 const x=Math.round((cx-5)*WIDTH/750),y=Math.round(top*HEIGHT/531);
 const w=Math.round(10*WIDTH/750),h=Math.round((bottom-top)*HEIGHT/531);
 const strip=ctx.getImageData(x-1,y,w+2,h),p=strip.data,stride=w+2;
 for(let row=0;row<h;row++){
   const left=row*stride*4,right=left+(stride-1)*4;
   for(let col=1;col<=w;col++){
     const t=col/(w+1),idx=left+col*4;
     for(let c=0;c<4;c++)p[idx+c]=Math.round(p[left+c]*(1-t)+p[right+c]*t);
   }
 }
 ctx.putImageData(strip,x-1,y);
}
// Replace ONLY the award lettering panel of the approved image.
 // Keep the outer metallic frame, corner medal, logo, signature and stadium.
function drawAward(ctx,rank){
 const a=awards[Number(rank)];if(!a)throw new Error('ไม่พบชื่อรางวัล');
 ctx.save();ctx.scale(WIDTH/750,HEIGHT/531);
 const top=a.top,bottom=a.bottom,mid=(top+bottom)/2;
 // A fitted inner faceted panel covers the old two-line lettering on every rank.
 ctx.beginPath();ctx.moveTo(232,top);ctx.lineTo(518,top);ctx.lineTo(538,mid);
 ctx.lineTo(508,bottom);ctx.lineTo(242,bottom);ctx.lineTo(212,mid);ctx.closePath();
 const g=ctx.createLinearGradient(0,top,0,bottom);g.addColorStop(0,'#123989');g.addColorStop(.47,'#080f58');g.addColorStop(1,'#123b93');
 ctx.fillStyle=g;ctx.fill();ctx.lineWidth=.8;ctx.strokeStyle=a.edge;ctx.stroke();
 ctx.textAlign='center';ctx.textBaseline='alphabetic';
 let size=rank===1||Number(rank)===1?27:31;
 const font=()=>{ctx.font='800 '+size+'px Prompt, Sarabun, Tahoma, sans-serif'};font();
 let m=ctx.measureText(a.label);if(m.width>286){size=Math.floor(size*286/m.width);font();m=ctx.measureText(a.label)}
 const baseline=a.center+((m.actualBoundingBoxAscent||size*.8)-(m.actualBoundingBoxDescent||size*.2))/2;
 const shine=ctx.createLinearGradient(0,a.center-size/2,0,a.center+size/2);
 a.metal.forEach((c,i)=>shine.addColorStop(i/2,c));ctx.fillStyle=shine;
 ctx.shadowColor=a.edge;ctx.shadowBlur=4;ctx.fillText(a.label,375,baseline,286);
 ctx.restore();
}
async function renderCanvas(r,date){
 const [img]=await Promise.all([background(r.rank),fonts()]);
 const canvas=document.createElement('canvas');canvas.width=WIDTH;canvas.height=HEIGHT;canvas.setAttribute('role','img');canvas.setAttribute('aria-label','เกียรติบัตร '+r.name+' '+r.school+' อันดับ '+r.rank);
 const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0,WIDTH,HEIGHT);
 const layout=layouts[Number(r.rank)];if(!layout)throw new Error('อันดับรางวัลไม่ถูกต้อง');
 removeDivider(ctx,layout);
 drawAward(ctx,r.rank);
 function field(text,key,weight=700){const [x,y,width,size]=layout[key];drawText(ctx,text,x*WIDTH/750,y*HEIGHT/531,width*WIDTH/750,size,weight)}
 field(r.name,'name');
 field(r.school,'school');
 field('รายการแข่งขัน : '+eventLabel(r),'event',600);
 field('ให้ไว้ ณ วันที่ '+thaiDate(date),'date',600);
 return canvas;
}
function opts(id,items){const s=$(id),old=s.value;s.replaceChildren(new Option(id==='certEvent'?'ทุกรายการ':'ทุกโรงเรียน',''));for(const [v,t] of items)s.add(new Option(t,v));if([...s.options].some(x=>x.value===old))s.value=old}
function updateButtons(){
 const school=$('certSchool').value,schoolCount=schoolCertificates(data,school).length;
 $('certSchoolPdf').disabled=exporting||loading||!schoolCount;
 $('certSchoolPdf').textContent=schoolCount?'ดาวน์โหลด PDF ทั้งโรงเรียน ('+schoolCount+' ฉบับ)':'ดาวน์โหลด PDF ทั้งโรงเรียน';
 $('certPrintAll').disabled=exporting||loading||!visible.length;
 $('certPrintAll').textContent='ดาวน์โหลด PDF รายการที่กรอง ('+visible.length+' ฉบับ)';
 $('certReload').disabled=exporting||loading;
 const single=$('certSinglePdf');if(single)single.disabled=exporting||loading;
}
function render(){
 $('certDate').textContent=thaiDate();
 visible=data.filter(r=>(!$('certEvent').value||r.eventKey===$('certEvent').value)&&(!$('certSchool').value||r.school===$('certSchool').value)&&(!$('certRank').value||String(r.rank)===$('certRank').value));
 $('certList').replaceChildren();for(const r of visible){const row=el('div','cert-row'),info=el('div');info.append(el('strong','',r.name+' | '+r.school),el('small','',eventLabel(r)+' • '+awards[Number(r.rank)].label));const b=el('button','btn btn-primary','ดูตัวอย่าง');b.type='button';b.onclick=()=>openPreview(r,b);row.append(info,b);$('certList').append(row)}
 if(chosen&&!visible.includes(chosen))closePreview();
 $('certStatus').textContent='พบเกียรติบัตร '+visible.length+' จาก '+data.length+' ฉบับ • '+[1,2,3].map(n=>awards[n].label+' '+visible.filter(r=>Number(r.rank)===n).length).join(' | ');updateButtons();
}
async function preview(){
 if(!previewDialog||!previewDialog.open||!chosen)return;
 const seq=++previewSeq,r=chosen,target=$('certPreview');target.replaceChildren();
 target.append(el('p','cert-note','กำลังโหลดภาพต้นฉบับ...'));
 try{const canvas=await renderCanvas(r,new Date());if(seq!==previewSeq)return;
 const actions=el('div','cert-actions'),btn=el('button','btn btn-primary','ดาวน์โหลด PDF ฉบับนี้');btn.id='certSinglePdf';btn.type='button';btn.onclick=()=>download([r],r.name+'-'+r.event);actions.append(btn);target.replaceChildren(canvas,actions);updateButtons();
 }catch(e){if(seq===previewSeq)target.replaceChildren(el('p','cert-note',e.message))}
}
async function download(list,title){
 if(exporting||!list.length)return;exporting=true;updateButtons();
 const date=new Date(),records=list.slice(),pages=[];const status=$('certExportStatus'),modalStatus=$('certModalStatus');const report=message=>{status.textContent=message;if(previewDialog.open)modalStatus.textContent=message};$('certDate').textContent=thaiDate(date);
 try{
 for(let i=0;i<records.length;i++){
   report('กำลังสร้าง PDF '+(i+1)+' / '+records.length+' หน้า');
   const canvas=await renderCanvas(records[i],date);const jpeg=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.95));
   if(!jpeg)throw new Error('สร้างภาพเกียรติบัตรไม่สำเร็จ');
   pages.push(new Uint8Array(await jpeg.arrayBuffer()));canvas.width=canvas.height=1;
   if(i%5===0)await new Promise(resolve=>setTimeout(resolve,0));
 }
 const file=makePdf(pages),url=URL.createObjectURL(file),a=el('a');a.href=url;
 const clean=String(title).replace(/[\\/:*?"<>|]/g,'-').trim().slice(0,120);
 a.download='เกียรติบัตร-'+clean+'-'+bangkokDay(date).replace(/\//g,'-')+'.pdf';
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
 report('สร้าง PDF '+records.length+' หน้าเรียบร้อยแล้ว');
 }catch(e){report('สร้าง PDF ไม่สำเร็จ: '+e.message)}finally{exporting=false;updateButtons();if(previewDialog.open)preview()}
}
async function load(){
 if(loading||exporting)return;loading=true;data=[];visible=[];closePreview();$('certList').replaceChildren();$('certWarnings').hidden=true;$('certStatus').textContent='กำลังตรวจสอบผลรอบชิงชนะเลิศ...';$('certExportStatus').textContent='';updateButtons();
 try{const r=await window.bang1Bridge.adminRequest('competition_certificates'+(typeof currentUser!=='undefined'&&['Admin','TopAdmin'].includes(currentUser?.role)?'&view=admin':''));data=Array.isArray(r.data)?r.data.filter(isWinner):[];opts('certEvent',new Map(data.map(x=>[x.eventKey,eventLabel(x)])));opts('certSchool',new Map(data.map(x=>[x.school,x.school]).sort((a,b)=>a[0].localeCompare(b[0],'th'))));const warn=Array.isArray(r.warnings)?r.warnings:[];$('certWarnings').hidden=!warn.length;$('certWarningList').replaceChildren(...warn.map(x=>el('li','',x.event+' • '+x.school+' • อันดับ '+x.rank+' : '+x.reason)));render()
 }catch(e){$('certStatus').textContent='โหลดเกียรติบัตรไม่สำเร็จ: '+e.message}finally{loading=false;updateButtons()}
}
function init(){initPreviewDialog();for(const id of ['certEvent','certSchool','certRank'])$(id).addEventListener('change',render);$('certDate').textContent=thaiDate();$('certReload').onclick=load;$('certPrintAll').onclick=()=>download(visible,$('certSchool').value||'รายการที่กรอง');$('certSchoolPdf').onclick=()=>{const school=$('certSchool').value;download(schoolCertificates(data,school),school)}}
window.loadBang1Certificates=load;if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})(typeof window==='undefined'?globalThis:window);
