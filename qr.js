/* QR-Code-Erzeugung (Byte-Modus, Version 1-20, EC L/M/Q/H) + Deckcode-Kodierung für Pokémon TCG Pocket. Ohne Abhängigkeiten. */
(function(root){
'use strict';
// ---- Galois-Feld ----
const EXP=new Uint8Array(512),LOG=new Uint8Array(256); { let x=1; for(let i=0;i<255;i++){ EXP[i]=x; LOG[x]=i; x<<=1; if(x&256) x^=0x11D; } for(let i=255;i<512;i++) EXP[i]=EXP[i-255]; }
const mul=(a,b)=>a&&b?EXP[LOG[a]+LOG[b]]:0;
function gen(n){ let g=[1]; for(let i=0;i<n;i++){ const r=new Array(g.length+1).fill(0); for(let j=0;j<g.length;j++){ r[j]^=g[j]; r[j+1]^=mul(g[j],EXP[i]); } g=r; } return g; }
function ecc(d,n){ const g=gen(n),r=new Array(n).fill(0); for(const b of d){ const f=b^r.shift(); r.push(0); for(let i=0;i<n;i++) r[i]^=mul(g[i+1],f); } return r; }
// ---- Tabellen (ISO 18004): EC-Codewörter je Block, Blockzahl ----
const ECW={L:[7,10,15,20,26,18,20,24,30,18,20,24,26,30,22,24,28,30,28,28],M:[10,16,26,18,24,16,18,22,22,26,30,22,22,24,24,28,28,26,26,26],Q:[13,22,18,26,18,24,18,22,20,24,28,26,24,20,30,24,28,28,26,30],H:[17,28,22,16,22,28,26,26,24,28,24,28,22,24,24,30,28,28,26,28]};
const BLK={L:[1,1,1,1,1,2,2,2,2,4,4,4,4,4,6,6,6,6,7,8],M:[1,1,1,2,2,4,4,4,5,5,5,8,9,9,10,10,11,13,14,16],Q:[1,1,2,2,4,4,6,6,8,8,8,10,12,16,12,17,16,18,21,20],H:[1,1,2,4,4,4,5,6,8,8,11,11,16,16,18,16,19,21,25,25]};
const FB={L:1,M:0,Q:3,H:2};
function rawBits(v){ let r=(16*v+128)*v+64; if(v>=2){ const a=Math.floor(v/7)+2; r-=(25*a-10)*a-55; if(v>=7) r-=36; } return r; }
const dataCw=(v,l)=>Math.floor(rawBits(v)/8)-ECW[l][v-1]*BLK[l][v-1];
function align(v){ if(v===1) return []; const n=Math.floor(v/7)+2; const step=v===32?26:Math.ceil((v*4+4)/(n*2-2))*2; const r=[6]; for(let p=v*4+10;r.length<n;p-=step) r.splice(1,0,p); return r; }
function encode(text,level,minV){ const bytes=typeof text==='string'?Array.from(new TextEncoder().encode(text)):text; let v=minV||1; for(;;v++){ if(v>20) throw new Error('Text zu lang'); const cap=dataCw(v,level)*8; if(4+(v<10?8:16)+bytes.length*8<=cap) break; }
  const bits=[]; const put=(x,n)=>{ for(let i=n-1;i>=0;i--) bits.push((x>>>i)&1); }; put(4,4); put(bytes.length,v<10?8:16); for(const b of bytes) put(b,8);
  const cap=dataCw(v,level)*8; put(0,Math.min(4,cap-bits.length)); while(bits.length%8) bits.push(0); const cw=[]; for(let i=0;i<bits.length;i+=8){ let x=0; for(let j=0;j<8;j++) x=x<<1|bits[i+j]; cw.push(x); } for(let p=0xEC;cw.length<cap/8;p^=0xEC^0x11) cw.push(p);
  // Blöcke verschränken
  const nb=BLK[level][v-1],el=ECW[level][v-1],tot=Math.floor(rawBits(v)/8),short=nb-tot%nb,sl=Math.floor(tot/nb); const D=[],C=[]; let k=0; for(let i=0;i<nb;i++){ const len=sl-el+(i<short?0:1); const d=cw.slice(k,k+len); k+=len; D.push(d); C.push(ecc(d,el)); } const out=[]; for(let i=0;i<sl-el+1;i++) for(let j=0;j<nb;j++) if(i<D[j].length) out.push(D[j][i]); for(let i=0;i<el;i++) for(let j=0;j<nb;j++) out.push(C[j][i]);
  // Matrix
  const n=v*4+17; const M=Array.from({length:n},()=>new Uint8Array(n)),F=Array.from({length:n},()=>new Uint8Array(n)); const set=(x,y,b)=>{ M[y][x]=b?1:0; F[y][x]=1; };
  for(let i=0;i<n;i++){ set(6,i,i%2===0); set(i,6,i%2===0); }
  const finder=(cx,cy)=>{ for(let dy=-4;dy<=4;dy++) for(let dx=-4;dx<=4;dx++){ const x=cx+dx,y=cy+dy; if(x<0||y<0||x>=n||y>=n) continue; const d=Math.max(Math.abs(dx),Math.abs(dy)); set(x,y,d!==2&&d!==4); } }; finder(3,3); finder(n-4,3); finder(3,n-4);
  const A=align(v); for(let i=0;i<A.length;i++) for(let j=0;j<A.length;j++){ if((i===0&&j===0)||(i===0&&j===A.length-1)||(i===A.length-1&&j===0)) continue; for(let dy=-2;dy<=2;dy++) for(let dx=-2;dx<=2;dx++) set(A[i]+dx,A[j]+dy,Math.max(Math.abs(dx),Math.abs(dy))!==1); }
  const fmt=mask=>{ const d=FB[level]<<3|mask; let r=d; for(let i=0;i<10;i++) r=(r<<1)^((r>>>9)*0x537); const b=(d<<10|r)^0x5412; const g=i=>(b>>>i)&1; for(let i=0;i<=5;i++) set(8,i,g(i)); set(8,7,g(6)); set(8,8,g(7)); set(7,8,g(8)); for(let i=9;i<15;i++) set(14-i,8,g(i)); for(let i=0;i<8;i++) set(n-1-i,8,g(i)); for(let i=8;i<15;i++) set(8,n-15+i,g(i)); set(8,n-8,1); };
  fmt(0); if(v>=7){ let r=v; for(let i=0;i<12;i++) r=(r<<1)^((r>>>11)*0x1F25); const b=v<<12|r; for(let i=0;i<18;i++){ const q=(b>>>i)&1,a=n-11+i%3,c=Math.floor(i/3); set(a,c,q); set(c,a,q); } }
  let bi=0; for(let right=n-1;right>=1;right-=2){ if(right===6) right=5; for(let vert=0;vert<n;vert++) for(let j=0;j<2;j++){ const x=right-j,up=((right+1)&2)===0,y=up?n-1-vert:vert; if(!F[y][x]&&bi<out.length*8){ M[y][x]=(out[bi>>>3]>>>(7-(bi&7)))&1; bi++; } } }
  const MF=[(x,y)=>(x+y)%2,(x,y)=>y%2,(x,y)=>x%3,(x,y)=>(x+y)%3,(x,y)=>(Math.floor(x/3)+Math.floor(y/2))%2,(x,y)=>x*y%2+x*y%3,(x,y)=>(x*y%2+x*y%3)%2,(x,y)=>((x+y)%2+x*y%3)%2];
  const ap=m=>{ for(let y=0;y<n;y++) for(let x=0;x<n;x++) if(!F[y][x]&&MF[m](x,y)===0) M[y][x]^=1; };
  const pen=()=>{ let p=0; const line=g=>{ for(let a=0;a<n;a++){ let run=1; for(let b=1;b<=n;b++){ if(b<n&&g(a,b)===g(a,b-1)) run++; else { if(run>=5) p+=run-2; run=1; } } for(let b=0;b+10<n;b++){ const s=[]; for(let k=0;k<11;k++) s.push(g(a,b+k)); const t=s.join(''); if(t==='10111010000'||t==='00001011101') p+=40; } } }; line((a,b)=>M[a][b]); line((a,b)=>M[b][a]); let dark=0; for(let y=0;y<n;y++) for(let x=0;x<n;x++){ dark+=M[y][x]; if(x+1<n&&y+1<n&&M[y][x]===M[y][x+1]&&M[y][x]===M[y+1][x]&&M[y][x]===M[y+1][x+1]) p+=3; } p+=Math.floor(Math.abs(dark*20-n*n*10)/(n*n))*10; return p; };
  let bm=0,bp=1e9; for(let m=0;m<8;m++){ ap(m); fmt(m); const p=pen(); if(p<bp){bp=p;bm=m;} ap(m); } ap(bm); fmt(bm); return {size:n,version:v,mask:bm,modules:M}; }
// ---- Deckcode: [nT][nT×3 Byte][nP][nP×3 Byte][nE][Energie] -> Base64 ----
const ENERGY=['Grass','Fire','Water','Lightning','Psychic','Fighting','Darkness','Metal'];
function b64(u){ if(typeof Buffer!=='undefined'&&typeof btoa==='undefined') return Buffer.from(u).toString('base64'); let s=''; for(const b of u) s+=String.fromCharCode(b); return btoa(s); }
function unb64(t){ const s=atob(t); const u=new Uint8Array(s.length); for(let i=0;i<s.length;i++) u[i]=s.charCodeAt(i); return u; }
// sub(id) liefert 'Item' | 'Fossil' | 'Tool' | 'Supporter' | 'Stadium'; Reihenfolge wie im Spiel
const ORD={Item:0,Fossil:0,Tool:1,Supporter:2,Stadium:3};
function encodeDeck(ids,energy,sub){ const T=[],P=[]; for(const q of ids) (q>=10000000?T:P).push(q); T.sort((a,b)=>(sub?(ORD[sub(a)]||0)-(ORD[sub(b)]||0):0)||a-b); if(!sub) P.sort((a,b)=>a-b); const u=[T.length]; for(const q of T) u.push(q>>>16&255,q>>>8&255,q&255); u.push(P.length); for(const q of P) u.push(q>>>16&255,q>>>8&255,q&255); const e=(energy||[]).slice(0,3); u.push(e.length); for(const t of e) u.push(typeof t==='number'?t:ENERGY.indexOf(t)+1); return b64(u); }
function decodeDeck(txt){ const u=unb64(txt.trim()); let i=0; const rd=()=>{ if(i>=u.length) throw new Error('Code unvollständig'); return u[i++]; }; const l=()=>{ const n=rd(),r=[]; if(n>20) throw new Error('Kein Deckcode'); for(let k=0;k<n;k++) r.push(rd()<<16|rd()<<8|rd()); return r; }; const trainers=l(),pokemon=l(); const ne=rd(),energy=[]; for(let k=0;k<ne;k++) energy.push(rd()); if(i!==u.length) throw new Error('Überzählige Bytes'); return {trainers,pokemon,energy}; }
const QR={encode,encodeDeck,decodeDeck,ENERGY};
if(typeof module!=='undefined'&&module.exports) module.exports=QR; else root.PQR=QR;
})(typeof globalThis!=='undefined'?globalThis:this);
