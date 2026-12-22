import { marked, type Token } from 'marked';
import { AlignmentType, Document, ExternalHyperlink, HeadingLevel, ImageRun, LevelFormat, LevelSuffix, Packer, Paragraph, ShadingType, SimpleField, Table, TableCell, TableRow, TextRun, WidthType, type IRunOptions, type IParagraphOptions } from 'docx';
import sizeOf from 'image-size';
import JSZip from 'jszip';
import type { ExportSettings } from './settings';
import {parseCaption,splitImageCaptionLines,type CaptionCandidate} from './captions';

export interface ImageAsset { data: Uint8Array; displayWidth?: number; displayHeight?: number; }
export type ImageResolver = (target: string) => Promise<ImageAsset | null>;
export type MermaidRenderer = (source: string) => Promise<ImageAsset>;
export interface ExportWarning { code: 'image' | 'mermaid' | 'caption' | 'unsupported' | 'duplicate'; detail: string; }
type Inline = TextRun | ExternalHyperlink | ImageRun;
type Block = Paragraph | Table;
const headingStyles = ['Heading1','Heading2','Heading3','Heading4','Heading5','Heading6'];
const headingLevels = [HeadingLevel.HEADING_1,HeadingLevel.HEADING_2,HeadingLevel.HEADING_3,HeadingLevel.HEADING_4,HeadingLevel.HEADING_5,HeadingLevel.HEADING_6];

export function safeFilename(name: string) {
  let clean = name.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').replace(/[. ]+$/g, '').slice(0, 120) || 'Note';
  if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(clean)) clean = '_' + clean;
  return clean + '.docx';
}
function decode(text: string): string {
  return text.replace(/&(amp|lt|gt|quot|apos|#39|#\d+|#x[\da-f]+);/gi, (raw, entity: string) => {
    const entities: Record<string,string> = {amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",'#39':"'"};
    const key = entity.toLowerCase();
    if (entities[key]) return entities[key];
    const n = key.startsWith('#x') ? parseInt(key.slice(2),16) : parseInt(key.slice(1),10);
    return Number.isFinite(n) && n <= 0x10ffff && n > 0 ? String.fromCodePoint(n) : raw;
  });
}
// A marked inline extension keeps Obsidian links out of code and fenced blocks.
marked.use({extensions:[{name:'wiki',level:'inline',start(src) { return src.search(/!?\[\[/); },tokenizer(src) {
  const m = /^(!?)\[\[([^\]\n]+)\]\]/.exec(src);
  return m ? {type:'wiki',raw:m[0],embed:!!m[1],target:m[2]} : undefined;
}}]});

export async function exportMarkdown(markdown: string, title: string, settings: ExportSettings, resolveImage: ImageResolver = async () => null, renderMermaid?: MermaidRenderer) {
  const warnings: ExportWarning[] = [];
  const warn = (code: ExportWarning['code'], detail: string) => { if (!warnings.some(w => w.code === code && w.detail === detail)) warnings.push({code,detail}); };
  let listSequence = 0;
  let diagramSequence = 0;
  const listConfigs: any[] = [];
  const captionCandidates=new WeakMap<Block,CaptionCandidate>();
  const mediaKinds=new WeakMap<Block,'figure'|'table'>();
  const figureOptions=new WeakMap<Block,IParagraphOptions>();
  const source = markdown.replace(/^\uFEFF/, '').replace(/^---\r?\n[\s\S]*?\r?\n(?:---|\.\.\.)(?:\r?\n|$)/, '');
  // Formulas are retained as literal source; they are not silently dropped.
  if (/\$[^\n$]+\$|^\s*\$\$/m.test(source)) warn('unsupported', 'LaTeX / $…$');
  if (/\^[a-zA-Z0-9-]+\s*$/m.test(source)) warn('unsupported', 'Obsidian block IDs');
  if (/^\s*\[\^[^\]]+\]:|\[\^[^\]]+\]/m.test(source)) warn('unsupported', 'Footnotes / 脚注');
  function imageRun(asset:ImageAsset,alt:string,maxWidth:number,size?:{width:number;height?:number}) {
    const dimensions = sizeOf(Buffer.from(asset.data));
    const type = dimensions.type === 'jpg' ? 'jpg' : dimensions.type;
    if (!['png','jpg','gif','bmp'].includes(type ?? '') || !dimensions.width || !dimensions.height) throw new Error('Unsupported or invalid image');
    const width=asset.displayWidth ?? dimensions.width,height=asset.displayHeight ?? dimensions.height;
    if(!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0)throw new Error('Invalid image dimensions');
    const requested = size ? Math.min(size.width/width,size.height?size.height/height:Infinity) : 1;
    // Reserve vertical space for a caption and nearby headings on an A4 page.
    const scale = Math.min(requested,maxWidth/width,700/height);
    return new ImageRun({data:asset.data,type:type as 'png'|'jpg'|'gif'|'bmp',transformation:{width:Math.max(1,Math.round(width*scale)),height:Math.max(1,Math.round(height*scale))},altText:{name:alt,description:alt,title:alt}});
  }
  function imageLabel(value:string) {
    const match=/^(.*?)\|([1-9]\d{0,4})(?:x([1-9]\d{0,4}))?$/.exec(value);
    return match ? {alt:match[1],size:{width:Number(match[2]),...(match[3]?{height:Number(match[3])}:{})}} : {alt:value,size:undefined};
  }
  async function image(target: string, label: string, style: IRunOptions = {}, maxWidth=600): Promise<Inline[]> {
    const {alt,size}=imageLabel(label);
    try {
      if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(target)) throw new Error('Non-vault image');
      const asset = await resolveImage(target);
      if (!asset) throw new Error('Missing image');
      return [imageRun(asset,alt || target,maxWidth,size)];
    } catch { warn('image', target); return [new TextRun({...style,text:`[${alt || target}]`})]; }
  }
  async function inlines(tokens: Token[] = [], style: IRunOptions = {}, maxWidth=600): Promise<Inline[]> {
    const result: Inline[] = [];
    for (const token of tokens) {
      const t = token as any;
      if (t.type === 'wiki') {
        const [target, ...aliases] = (t.target as string).split('|');
        const alias=aliases.join('|');
        if (t.embed && /\.(?:png|jpe?g|gif|bmp|svg|webp)(?:#.*)?$/i.test(target)) result.push(...await image(target, /^\d+(?:x\d+)?$/.test(alias)?`${target}|${alias}`:alias || target, style,maxWidth));
        else { if (t.embed) warn('unsupported', t.raw); result.push(new TextRun({...style,text:alias || target})); }
      } else if (['strong','em','del'].includes(t.type)) {
        result.push(...await inlines(t.tokens,{...style,...(t.type==='strong'?{bold:true}:t.type==='em'?{italics:true}:{strike:true})},maxWidth));
      } else if (t.type === 'codespan') result.push(new TextRun({...style,text:decode(t.text),font:'Consolas',shading:{type:ShadingType.CLEAR,fill:'F0F2F5'}}));
      else if (t.type === 'br') result.push(new TextRun({...style,break:1}));
      else if (t.type === 'image') result.push(...await image(t.href, t.text, style,maxWidth));
      else if (t.type === 'link') {
        const children = await inlines(t.tokens,{...style,color:'2563A6',underline:{}},maxWidth);
        if (/^(https?:|mailto:)/i.test(t.href)) result.push(new ExternalHyperlink({link:t.href,children}));
        else { result.push(...children); warn('unsupported', `Link kept as text / 链接保留为文字: ${t.href}`); }
      } else if (t.type === 'html') {warn('unsupported', 'HTML'); result.push(new TextRun({...style,text:t.raw}));}
      else if (t.tokens) result.push(...await inlines(t.tokens,style,maxWidth));
      else result.push(new TextRun({...style,text:decode(t.text ?? t.raw ?? '').replace(/\r?\n/g,' ')}));
    }
    return result;
  }
  async function blocks(tokens: Token[], context: {quote?: boolean; cell?: boolean; list?: {ref:string;level:number;first:boolean}} = {}): Promise<Block[]> {
    const result: Block[] = [];
    for (const token of tokens) {
      const t = token as any;
      const list = context.list;
      const paragraphOptions = (): IParagraphOptions => {
        const first=list?.first;
        if(list) list.first=false;
        return {style:context.cell?'TableText':context.quote?'Quote':list?'ListParagraph':'Normal',
          ...(list?{indent:{left:720*(list.level+1),hanging:first?360:0},...(first?{numbering:{reference:list.ref,level:list.level}}:{})}:{})};
      };
      switch(t.type) {
        case 'space': case 'def': break;
        case 'heading': {
          if (settings.numbering && /^\s*(?:\d+(?:\.\d+)*[.、)]?\s+|[一二三四五六七八九十]+[、.])/.test(t.text)) warn('duplicate',t.text);
          result.push(new Paragraph({heading:headingLevels[t.depth-1],...(settings.numbering?{numbering:{reference:'headings',level:t.depth-1}}:{}),children:await inlines(t.tokens)})); break;
        }
        case 'paragraph': case 'text': {
          const options=paragraphOptions();
          const content=await inlines(t.tokens ?? [{type:'text',raw:t.text,text:t.text}],{},Math.max(48,600-(list?48*(list.level+1):context.quote?32:0)));
          const imageOnly=content.length>0&&content.every(x=>x instanceof ImageRun);
          const imageParagraphOptions={...options,...(imageOnly&&!list&&!context.quote?{style:'Image'}:{}),children:content};
          const paragraph=new Paragraph(imageParagraphOptions);
          if(!list&&!context.quote&&!context.cell) {
            if(imageOnly){mediaKinds.set(paragraph,'figure');figureOptions.set(paragraph,imageParagraphOptions);}
            else {const caption=parseCaption(t.text??'');if(caption)captionCandidates.set(paragraph,caption);}
          }
          result.push(paragraph);break;
        }
        case 'blockquote': {
          if (/^\[![^\]]+\]/.test(t.text)) warn('unsupported','Callout → quote / 提示块转为引用');
          result.push(...await blocks(t.tokens,{...context,quote:true})); break;
        }
        case 'list': {
          const depth = Math.min((list?.level ?? -1)+1,8);
          const ref = 'list-'+(++listSequence);
          listConfigs.push({reference:ref,levels:Array.from({length:9},(_,i)=>({level:i,format:t.ordered?LevelFormat.DECIMAL:LevelFormat.BULLET,text:t.ordered?`%${i+1}.`:['•','◦','▪'][i%3],start:t.ordered ? Number(t.start) || 1 : 1,style:{paragraph:{indent:{left:720*(i+1),hanging:360}}}}))});
          for (const item of t.items) {
            const itemContext = {ref,level:depth,first:true};
            const itemTokens = item.tokens.map((x:any)=>({...x}));
            if(item.task && itemTokens[0]) {
              const first=itemTokens[0];first.tokens=[{type:'text',raw:'',text:item.checked?'[x] ':'[ ] '},...(first.tokens??[{type:'text',text:first.text,raw:first.text}])];
              warn('unsupported','Task checkbox → static text / 任务框转为静态文字');
            }
            const children = await blocks(itemTokens,{...context,list:itemContext});
            result.push(...children);
          }
          break;
        }
        case 'table': {
          const rows = [t.header,...t.rows];
          const tableRows: TableRow[] = [];
          for (let i=0;i<rows.length;i++) {
            const cells: TableCell[] = [];
            for(let j=0;j<rows[i].length;j++) cells.push(new TableCell({margins:{top:60,bottom:60,left:100,right:100},shading:i===0?{fill:'EDF1F6'}:undefined,children:[new Paragraph({style:'TableText',alignment:t.align[j]=== 'center'?AlignmentType.CENTER:t.align[j]==='right'?AlignmentType.RIGHT:AlignmentType.LEFT,children:await inlines(rows[i][j].tokens,{bold:i===0},Math.max(48,600/rows[i].length-14))})]}));
            tableRows.push(new TableRow({tableHeader:i===0,children:cells}));
          }
          const table=new Table({width:{size:100,type:WidthType.PERCENTAGE},rows:tableRows});
          if(!list&&!context.quote)mediaKinds.set(table,'table');
          result.push(table);break;
        }
        case 'code': {
          if(/^mermaid(?:\s|$)/i.test(t.lang || '')) {
            const id=++diagramSequence;
            try {
              if(!renderMermaid)throw new Error('Mermaid renderer is unavailable');
              const asset=await renderMermaid(t.text);
              const diagram=imageRun(asset,`Mermaid ${id}`,Math.max(48,600-(list?48*(list.level+1):context.quote?32:0)));
              const options={...paragraphOptions(),style:'Image',children:[diagram]};
              const paragraph=new Paragraph(options);
              if(!list&&!context.quote){mediaKinds.set(paragraph,'figure');figureOptions.set(paragraph,options);}
              result.push(paragraph);break;
            }catch(error){warn('mermaid',`Mermaid ${id}: ${error instanceof Error?error.message:String(error)}`);}
          }
          else if (/^(dataview|dataviewjs|query|math)$/i.test(t.lang || '')) warn('unsupported',t.lang);
          for(const line of t.text.split('\n')) result.push(new Paragraph({style:'CodeBlock',children:[new TextRun({text:line || ' '})]})); break;
        }
        case 'hr': result.push(new Paragraph({children:[new TextRun('──────────')],style:'TableText'})); break;
        case 'html': warn('unsupported','HTML'); result.push(new Paragraph({style:'CodeBlock',children:[new TextRun(t.raw)]})); break;
        default: if(t.raw) {warn('unsupported',t.type); result.push(new Paragraph({children:[new TextRun(t.raw)]}));}
      }
    }
    return result;
  }
  const children = await blocks(splitImageCaptionLines(marked.lexer(source,{...marked.defaults,gfm:true,breaks:false})));
  const captionCounts=new Map<CaptionCandidate['label'],{prefix:string;number:number}>();
  for(let i=0;i<children.length;i++) {
    const candidate=captionCandidates.get(children[i]);
    if(!candidate)continue;
    const before=children[i-1],after=children[i+1];
    const hasPrevious=before&&mediaKinds.get(before)===candidate.kind;
    const hasNext=after&&mediaKinds.get(after)===candidate.kind;
    if(!hasPrevious&&!hasNext)continue;
    const followsMedia=candidate.kind==='figure'?!!hasPrevious:!hasNext;
    const previous=captionCounts.get(candidate.label);
    const reset=previous?previous.prefix!==candidate.prefix:!!candidate.prefix;
    const number=reset?(candidate.prefix?candidate.number:1):(previous?.number??0)+1;
    captionCounts.set(candidate.label,{prefix:candidate.prefix,number});
    if(number!==candidate.number)warn('caption',`${candidate.label} ${candidate.prefix}${candidate.number} → ${candidate.label} ${candidate.prefix}${number}`);
    const titleRuns=candidate.title?await inlines(marked.Lexer.lexInline(candidate.title,marked.defaults)):[];
    children[i]=new Paragraph({style:'Caption',keepNext:!followsMedia,children:[
      new TextRun(`${candidate.label} ${candidate.prefix}`),new SimpleField(`SEQ ${candidate.label}${reset?` \\r ${number}`:''} \\* ARABIC`,String(number)),
      ...(titleRuns.length?[new TextRun(' '),...titleRuns]:[])
    ]});
    if(followsMedia&&candidate.kind==='figure'&&figureOptions.has(before)) {
      children[i-1]=new Paragraph({...figureOptions.get(before)!,keepNext:true});
    }
  }
  const headingNumbering = {reference:'headings',levels:headingStyles.map((style,i)=>({level:i,format:LevelFormat.DECIMAL,suffix:LevelSuffix.SPACE,text:Array.from({length:i+1},(_,j)=>`%${j+1}`).join('.'),start:1,style:{paragraph:{indent:{left:0,hanging:0}}}}))};
  const doc = new Document({creator:'NotePort',title,description:'Exported from an Obsidian note with NotePort',features:{updateFields:captionCounts.size>0},
    styles:{default:{document:{run:{font:{ascii:'Calibri',hAnsi:'Calibri',eastAsia:'宋体'},size:22,color:'202124'},paragraph:{spacing:{after:120,line:360}}},
      ...Object.fromEntries(headingStyles.map((id,i)=>[`heading${i+1}`,{basedOn:'Normal',next:'Normal',quickFormat:true,run:{font:{ascii:'Calibri',hAnsi:'Calibri',eastAsia:'黑体'},bold:true,size:[36,30,26,24,22,22][i],color:'202124'},paragraph:{outlineLevel:i,keepNext:true,keepLines:true,indent:{firstLine:0,left:0},spacing:{before:i===0?240:200,after:120},...(settings.numbering?{numbering:{reference:'headings',level:i}}:{})}}])),
      listParagraph:{basedOn:'Normal',next:'ListParagraph',paragraph:{indent:{firstLine:0},spacing:{after:60,line:300}}}
    },paragraphStyles:[
      {id:'Normal',name:'Normal',next:'Normal',quickFormat:true,paragraph:{indent:{firstLine:settings.indent?440:0},spacing:{after:120,line:360}}},
      {id:'Quote',name:'Quote',basedOn:'Normal',run:{color:'596579'},paragraph:{indent:{left:480,firstLine:0},spacing:{before:80,after:120}}},
      {id:'CodeBlock',name:'Code Block',basedOn:'Normal',run:{font:'Consolas',size:19},paragraph:{indent:{firstLine:0},spacing:{after:0,line:260},shading:{fill:'F3F5F8',type:ShadingType.CLEAR}}},
      {id:'TableText',name:'Table Text',basedOn:'Normal',paragraph:{indent:{firstLine:0},spacing:{after:80,line:280}}},
      {id:'Image',name:'Image',basedOn:'Normal',paragraph:{alignment:AlignmentType.CENTER,indent:{firstLine:0},spacing:{before:100,after:160,line:240},keepLines:true}},
      {id:'Caption',name:'caption',basedOn:'Normal',next:'Normal',quickFormat:true,run:{size:20,color:'202124'},paragraph:{alignment:AlignmentType.CENTER,indent:{firstLine:0},spacing:{before:80,after:120,line:240},keepLines:true}}
    ]},numbering:{config:[...(settings.numbering?[headingNumbering]:[]),...listConfigs]},
    sections:[{properties:{page:{size:{width:11906,height:16838},margin:{top:1440,bottom:1440,left:1440,right:1440}}},children:children.length?children:[new Paragraph('')]}]});
  // docx 9.6 has no public option for numbering-level pStyle or character indents.
  // Patch only our own generated XML, keeping both sides of the heading binding.
  const zip=await JSZip.loadAsync(await Packer.toBuffer(doc));
  let styleXml=await zip.file('word/styles.xml')!.async('string');
  // A numbering reference on a style makes docx inject a nested ListParagraph pStyle.
  // This is inappropriate inside a style definition and confuses Word inheritance.
  styleXml=styleXml.replace(/<w:style\b[^>]*w:styleId="Heading[1-6]"[\s\S]*?<\/w:style>/g,s=>s.replace('<w:pStyle w:val="ListParagraph"/>',''));
  if(settings.indent) styleXml=styleXml.replace('w:firstLine="440"','w:firstLineChars="200"');
  styleXml=styleXml.replace(/w:firstLine="0"/g,'w:firstLine="0" w:firstLineChars="0"');
  zip.file('word/styles.xml',styleXml);
  if(captionCounts.size) {
    const xml=await zip.file('word/settings.xml')!.async('string');
    const labels=[...captionCounts.keys()].map(label=>`<w:caption w:name="${label}" w:pos="${label==='表'||label==='Table'?'above':'below'}" w:numFmt="decimal"/>`).join('');
    zip.file('word/settings.xml',xml.replace('</w:settings>',`<w:captions>${labels}</w:captions></w:settings>`));
  }
  if(settings.numbering) {
    const xml=await zip.file('word/numbering.xml')!.async('string');
    zip.file('word/numbering.xml',xml.replace(/<w:abstractNum\b[\s\S]*?<\/w:abstractNum>/g,abstract=>{
      if(!abstract.includes('<w:lvlText w:val="%1"/>'))return abstract;
      return abstract.replace(/<w:lvl\b[^>]*w:ilvl="(\d+)"[\s\S]*?<\/w:lvl>/g,(level,i)=>level.replace(/(<w:numFmt[^>]*\/>)/,`$1<w:pStyle w:val="Heading${Number(i)+1}"/>`));
    }));
  }
  return {buffer:await zip.generateAsync({type:'nodebuffer',compression:'DEFLATE'}),warnings};
}
