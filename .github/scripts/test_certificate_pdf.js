'use strict';
const fs=require('fs'),assert=require('assert'),{makePdf,thaiDate,schoolCertificates,layouts,awards}=require('../../run/competition-certificates.js');
(async()=>{
for(const l of Object.values(layouts)){assert.equal(l.name[0],l.school[0]);assert(l.name[1]<l.school[1]);assert(l.name[2]>=450&&l.school[2]>=450);assert(l.divider.length===3)}
assert.deepStrictEqual(Object.values(awards).map(a=>a.label),['รางวัลชนะเลิศเหรียญทอง','รางวัลเหรียญเงิน','รางวัลเหรียญทองแดง']);
const data=[{school:'A',rank:1},{school:'A',rank:3},{school:'B',rank:2},{school:'A',rank:4}];
assert.deepStrictEqual(schoolCertificates(data,'A'),[data[0],data[1]]);assert.equal(schoolCertificates(data,'').length,0);assert.deepStrictEqual(schoolCertificates(data,'B'),[data[2]],'Silver winner is included in school PDF');
assert.equal(thaiDate(new Date('2026-12-01T18:00:00Z')),'2 ธันวาคม 2569');
const bytes=await makePdf([Uint8Array.from([255,216,255,217]),Uint8Array.from([255,216,255,217])]).arrayBuffer();
const str=Buffer.from(bytes).toString('latin1');assert(str.includes('/Count 2'));assert(str.includes('/MediaBox [0 0 841.89 595.276]'));assert.equal((str.match(/\/Subtype \/Image/g)||[]).length,2);
const xref=Number(str.match(/startxref\n(\d+)/)[1]);assert.equal(str.slice(xref,xref+4),'xref');const lines=str.slice(xref).split('\n');for(let i=1;i<9;i++){const pos=Number(lines[i+2].slice(0,10));assert(str.slice(pos).startsWith(i+' 0 obj'))}
for(let i=1;i<=3;i++){const b=fs.readFileSync('run/assets/bang1-certificate-medal-v5-'+i+'.jpg');assert.equal(b[0],255);assert.equal(b[1],216);assert(b.length>100000);let p=2,found=false;while(p+9<b.length){assert.equal(b[p],255);const marker=b[p+1],len=b.readUInt16BE(p+2);if([192,193,194].includes(marker)){assert.equal(b.readUInt16BE(p+5),1055);assert.equal(b.readUInt16BE(p+7),1491);found=true;break}if(marker===218||len<2)break;p+=2+len}assert(found,'JPEG has the intended A4-ratio dimensions')}
console.log('PASS approved background assets, automatic Bangkok date, school batch and PDF cross-reference');
})().catch(e=>{console.error(e);process.exitCode=1});
