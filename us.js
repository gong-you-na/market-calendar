(async()=>{
const g=f=>fetch('data/'+f).then(r=>r.json()),[M,N]=await Promise.all(['market.json','newhigh.json'].map(g));
const f=(v,d=0)=>v.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d}),pc=p=>`<span class="us-p ${p>=0?'u':'d'}">${p>=0?'+':''}${p.toFixed(2)}%</span>`;
const md=d=>{const a=d.split('-');return +a[1]+'/'+ +a[2]};
const chart=(k,name)=>{const it=M.items.find(i=>i.key===k),s=it.spark,W=520,Ht=210,l=54,r=12,t=14,b=26,vs=s.map(q=>q.v),lo=Math.min(...vs),hi=Math.max(...vs),x=i=>l+i*(W-l-r)/(s.length-1),y=v=>t+(hi-v)*(Ht-t-b)/(hi-lo),c=it.pct>=0?'var(--up)':'var(--down)';
const mid=(lo+hi)/2,grid=[hi,mid,lo].map(v=>`<line x1="${l}" x2="${W-r}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line2)" stroke-width="1"/><text x="${l-8}" y="${y(v)+4}" text-anchor="end">${f(v)}</text>`).join('');
const xs=[0,Math.floor(s.length/2),s.length-1].map((i,n)=>`<text x="${x(i)}" y="${Ht-6}" text-anchor="${['start','middle','end'][n]}">${md(s[i].d)}</text>`).join('');
return `<div class="us-card"><div class="us-top"><b>${name}</b>${pc(it.pct)}</div><div class="us-val">${f(it.value)}</div><svg viewBox="0 0 ${W} ${Ht}" role="img" aria-label="${name} 최근 흐름">${grid}<polyline points="${s.map((q,i)=>x(i)+','+y(q.v)).join(' ')}" fill="none" stroke="${c}" stroke-width="2.4" stroke-linejoin="round"/><circle cx="${x(s.length-1)}" cy="${y(it.value)}" r="4.5" fill="${c}"/>${xs}</svg></div>`};
const esc=s=>String(s).replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';'),u=N.up,d=N.down,z=N.flat,top=N.items.slice(0,10),more=N.items.length-top.length;
document.getElementById('usAsof').textContent=md(N.asof)+' 마감 기준';
document.getElementById('us').innerHTML=`<div class="us-charts">${chart('spx','S&P 500')}${chart('ndx','나스닥')}</div>
<div class="us-card us-row"><div class="us-top"><b>52주 신고가</b><span class="us-note">S&P 500 중 ${N.items.length}종목 · 종가 기준</span></div><div class="nh">${top.map(a=>`<div><strong>${esc(a.t)}</strong><span>${esc(a.n)}<br>${esc(a.s)}</span>${pc(a.d1)}</div>`).join('')||'<p class="us-note">신고가 종목이 없습니다.</p>'}</div>${more>0?`<p class="us-note">시가총액 상위 10종목 표시 · 외 ${more}종목</p>`:''}</div>
<div class="us-card us-row"><div class="us-top"><b>오른 종목, 내린 종목</b><span class="us-note">S&P 500 집계 ${N.n}종목</span></div><div class="us-bar"><i style="flex:${u};background:var(--up)"></i><i style="flex:${z};background:var(--grey3)"></i><i style="flex:${d};background:var(--down)"></i></div><div class="us-top"><span class="us-p u">상승 ${u}</span><span class="us-note">보합 ${z}</span><span class="us-p d">하락 ${d}</span></div></div>`;
})().catch(()=>{const s=document.getElementById('sec-us');if(s)s.hidden=true});
