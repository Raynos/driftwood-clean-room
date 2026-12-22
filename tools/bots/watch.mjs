// What the player is told and given, written down from inside the page (sides.mjs, activities.mjs).
/** in the page: write down every change of what the player is told and given */
export const WATCH = `(()=>{const g=__dw.game,L=window.__L=[],t0=g.time,last={};
const at=()=>{const p=g.player.pos;return Math.round(g.time-t0)+'s ['+[p.x,p.y,p.z].map((v)=>Math.round(v)).join(',')+' '+g.player.mode+']';};
const put=(k,v)=>{if(v===last[k])return;last[k]=v;if(v)L.push(at()+' '+k+': '+v);};
const txt=(s)=>[...document.querySelectorAll(s)].filter((e)=>e.offsetParent!==null&&getComputedStyle(e).visibility!=='hidden'&&+getComputedStyle(e).opacity>0.05).map((e)=>e.innerText.replace(/\\s+/g,' ').trim()).filter(Boolean).join(' | ');
let n=0;PK.each(()=>{if(++n%12)return;
put('TRACKER',txt('.tr').replace(/\\d+ ?m\\b/g,'#m'));put('SAID',txt('.said.on'));put('PROMPT',(()=>{const p=PK.prompt();return p?p.kind+' '+p.id+' "'+(p.text??p.label??p.verb??'')+'"':'';})());
put('NOTE',txt('.toasts > *:not(.hapclk)'));put('EVENT',txt('.hapclk.on > b,.hapclk.on > .n'));put('BANNER',txt('.banner'));put('PURSE',g.progress.sheet.dollars+'$ L'+g.progress.sheet.level);
put('PAGE',txt('.dlg .tx'));put('PANEL',__dw.panels.kind??'');});
g.bus.on('player:death',()=>L.push(at()+' DIED'));g.bus.on('quest:complete',(e)=>L.push(at()+' COMPLETE '+e.id));return 1;})()`;
