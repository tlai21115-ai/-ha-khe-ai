import {timingSafeEqual} from 'node:crypto';
export const providers=Object.freeze(['OpenAI','Claude','Gemini','Perplexity']);
const fixtures=new Set(['fixture-code-review','fixture-research','fixture-design','fixture-test']);
const tasks=new Set(['code-review','research','design','test']);
export function authorized(header,secret){
 if(typeof secret!=='string'||secret.length<32||typeof header!=='string')return false;
 const a=Buffer.from(header),b=Buffer.from('Bearer '+secret);return a.length===b.length&&timingSafeEqual(a,b);
}
export function validate(body){
 if(typeof body!=='string'||Buffer.byteLength(body)>8192)return false;
 try{const x=JSON.parse(body);return !!x&&Object.keys(x).length===3&&providers.includes(x.provider)&&tasks.has(x.task)&&typeof x.fixture==='string'&&fixtures.has(x.fixture)&&x.fixture==='fixture-'+x.task;}catch{return false;}
}
