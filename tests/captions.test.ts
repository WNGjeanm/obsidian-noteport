import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import JSZip from 'jszip';
import {parseCaption} from '../src/captions';
import {exportMarkdown} from '../src/exporter';
import {DEFAULT_SETTINGS} from '../src/settings';
const image=async()=>({data:await readFile('examples/assets/reading-plan.png')});
async function output(md:string,resolve:any=image,render?:any){
 const result=await exportMarkdown(md,'Captions',DEFAULT_SETTINGS,resolve,render);
 const zip=await JSZip.loadAsync(result.buffer);
 return {...result,xml:await zip.file('word/document.xml')!.async('string'),styles:await zip.file('word/styles.xml')!.async('string'),settings:await zip.file('word/settings.xml')!.async('string')};
}
test('recognizes Chinese, English, chapter prefixes and emphasis; rejects multiline or invalid numbers',()=>{
 assert.deepEqual(parseCaption('图1流程图'),{kind:'figure',label:'图',prefix:'',number:1,title:'流程图'});
 assert.equal(parseCaption('**表1 矩阵表**')?.kind,'table');
 assert.equal(parseCaption('figure 2 Overview')?.label,'Figure');
 assert.deepEqual(parseCaption('表1-5 智能应用6大模块'),{kind:'table',label:'表',prefix:'1-',number:5,title:'智能应用6大模块'});
 assert.equal(parseCaption('图2-1 核退役治理行业特征与数据管理诉求关系图')?.prefix,'2-');
 assert.equal(parseCaption('Figure 1.2 Overview')?.prefix,'1.');
 for(const text of ['图1\n正文','图0 流程','图1-0 流程','普通正文'])assert.equal(parseCaption(text),null,text);
});
test('adjacent image and caption without blank lines become native fields and centered styles',async()=>{
 const r=await output('![示意](image.png)\n图1流程图');
 assert.match(r.xml,/<w:fldSimple w:instr="SEQ 图 \\\* ARABIC">/);
 assert.match(r.xml,/<w:pStyle w:val="Caption"/);
 for(const id of ['Image','Caption'])assert.match(r.styles.match(new RegExp(`<w:style[^>]*w:styleId="${id}"[\\s\\S]*?<\\/w:style>`))![0],/<w:jc w:val="center"/);
 assert.match(r.xml,/<w:keepNext\/>/);assert.match(r.settings,/<w:caption w:name="图"/);
 assert.match(r.settings,/<w:updateFields/);assert.equal(r.warnings.length,0);
});
test('table above and below captions have independent sequences with renumber warnings',async()=>{
 const table='| A | B |\n|---|---|\n| a | b |';
 const r=await output(`表1 矩阵表\n\n${table}\n\n![x](x.png)\n\n图9 示例\n\n${table}\n\nTable 1 Matrix`);
 for(const label of ['图','表','Table'])assert.ok(r.xml.includes(`SEQ ${label} \\* ARABIC`));
 assert.equal(r.warnings.filter(w=>w.code==='caption').length,1);
 assert.ok(r.xml.indexOf('SEQ 表')<r.xml.indexOf('<w:tbl>'));
});
test('ordinary nonadjacent text and nested or wrong-kind captions remain ordinary paragraphs',async()=>{
 const r=await output('图1 普通文字\n\n正文\n\n![x](x.png)\n\n表1 不是图片题注\n\n> 图2 引用\n\n- 图3 列表\n\n```text\n图4 代码\n```');
 assert.doesNotMatch(r.xml,/SEQ /);
});
test('unresolved images and failed Mermaid do not acquire native captions',async()=>{
 const r=await output('![missing](x.png)\n\n图1 缺失\n\n```mermaid\ninvalid\n```\n\n图2 失败',async()=>null,async()=>{throw Error('invalid');});
 assert.doesNotMatch(r.xml,/SEQ /);assert.equal(r.warnings.length,2);
});
test('successful Mermaid supports the supplied no-space caption syntax',async()=>{
 const r=await output('```mermaid\nflowchart LR\n A-->B\n```\n图1流程图',image,image);
 assert.ok(r.xml.includes('SEQ 图 \\* ARABIC'));assert.equal(r.warnings.length,0);
});
test('tall figures reserve page space for their caption',async()=>{
 const r=await output('```mermaid\nflowchart TD\n A-->B\n```\n图1 长图',image,async()=>({...await image(),displayWidth:200,displayHeight:2000}));
 const height=Number(r.xml.match(/<wp:extent cx="\d+" cy="(\d+)"/)![1]);
 assert.ok(height<=700*9525);
});
test('chapter captions preserve their starting ordinal and reset native sequences at chapter transitions',async()=>{
 const picture='![x](x.png)';
 const r=await output(`${picture}\n图2-1 关系图\n\n${picture}\n图2-2 后续\n\n${picture}\n图3-4 新章\n\n${picture}\n图1 普通序号`);
 const fields=[...r.xml.matchAll(/w:instr="([^"]+)"/g)].map(m=>m[1]);
 assert.deepEqual(fields,['SEQ 图 \\r 1 \\* ARABIC','SEQ 图 \\* ARABIC','SEQ 图 \\r 4 \\* ARABIC','SEQ 图 \\r 1 \\* ARABIC']);
 assert.match(r.xml,/>图 2-<\/w:t>/);assert.equal(r.warnings.length,0);
});
