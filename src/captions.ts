import {marked,type Token} from 'marked';

export interface CaptionCandidate {
  kind:'figure'|'table';
  label:'图'|'表'|'Figure'|'Table';
  number:number;
  prefix:string;
  title:string;
}

/** Independent captions with optional chapter prefixes and an integer sequence. */
export function parseCaption(text:string):CaptionCandidate|null {
  let line=text.trim();
  if(/[\r\n]/.test(line))return null;
  const wrapped=/^(\*\*|__|\*|_)(.+)\1$/.exec(line);
  if(wrapped)line=wrapped[2].trim();
  const match=/^(图|表|Figure|Table)\s*([1-9]\d{0,5}(?:\s*[-－—–.．]\s*[1-9]\d{0,5})*)(?!\d|\s*[-－—–.．]\s*\d)\s*(.*)$/i.exec(line);
  if(!match)return null;
  const label=match[1]==='图'||match[1]==='表'?match[1]:match[1].toLowerCase()==='figure'?'Figure':'Table';
  const parts=/^(.*?)([1-9]\d*)$/.exec(match[2])!;
  return {kind:label==='图'||label==='Figure'?'figure':'table',label,prefix:parts[1].replace(/\s/g,''),number:Number(parts[2]),title:match[3].trim()};
}

function isImageLine(line:string) {
  const tokens=marked.Lexer.lexInline(line.trim(),marked.defaults) as any[];
  return tokens.length===1&&(tokens[0].type==='image'||tokens[0].type==='wiki'&&tokens[0].embed&&/\.(png|jpe?g|gif|bmp|svg|webp)(?:#.*)?$/i.test(tokens[0].target.split('|')[0]));
}

/** Markdown permits image + caption on adjacent lines within one paragraph. */
export function splitImageCaptionLines(tokens:Token[]):Token[] {
  return tokens.flatMap(token=>{
    if(token.type!=='paragraph'||!token.text.includes('\n'))return [token];
    const lines:string[]=token.text.split(/\r?\n/),images=lines.map(isImageLine);
    const captions=lines.map((line,i)=>!!parseCaption(line)&&(images[i-1]||images[i+1]));
    if(!captions.some(Boolean))return [token];
    const result:Token[]=[],buffer:string[]=[];
    const flush=()=>{if(buffer.length){result.push(...marked.lexer(buffer.join('\n'),marked.defaults));buffer.length=0;}};
    for(let i=0;i<lines.length;i++) {
      if(images[i]||captions[i]){flush();result.push(...marked.lexer(lines[i],marked.defaults));}
      else buffer.push(lines[i]);
    }
    flush();return result;
  });
}
