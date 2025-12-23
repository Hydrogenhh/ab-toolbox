/* =========================
   TAB 3: Multi-dim drilldown
   ========================= */
const DEMO_CSV_TEXT = `组别,下钻类别,维度,用户数,7日内端到端开户成功率
9.5数字人 对照组,年龄,"[16,18]",27,1
9.5数字人 对照组,年龄,"[19,23]",137,24.09%
9.5数字人 对照组,年龄,"[24,29]",244,28.69%
9.5数字人 对照组,年龄,"[30,34]",188,22.61%
9.5数字人 对照组,年龄,"[35,39]",219,29.74%
9.5数字人 对照组,年龄,"[40,44]",262,32.06%
9.5数字人 对照组,年龄,"[45,49]",279,36.56%
9.5数字人 对照组,年龄,"[50,54]",253,37.55%
9.5数字人 对照组,年龄,"[55,59]",232,38.36%
9.5数字人 对照组,年龄,"[60,64]",140,46.43%
9.5数字人 对照组,年龄,"[65,69]",66,45.45%
9.5数字人 对照组,年龄,"[70,74]",29,51.72%
9.5数字人 对照组,年龄,"[75,79]",11,72.73%
9.5数字人 实验组,年龄,"[16,18]",27,0.8519
9.5数字人 实验组,年龄,"[19,23]",125,27.2%
9.5数字人 实验组,年龄,"[24,29]",238,30.67%
9.5数字人 实验组,年龄,"[30,34]",186,26.34%
9.5数字人 实验组,年龄,"[35,39]",207,31.88%
9.5数字人 实验组,年龄,"[40,44]",256,33.59%
9.5数字人 实验组,年龄,"[45,49]",280,37.86%`;

const dr = {
  file: document.getElementById('dr_file'),
  alpha: document.getElementById('dr_alpha'),
  rule: document.getElementById('dr_rule'),
  adjust: document.getElementById('dr_adjust'),
  status: document.getElementById('dr_status'),
  picker: document.getElementById('dr_metricPicker'),
  compute: document.getElementById('dr_compute'),
  download: document.getElementById('dr_download'),
  reset: document.getElementById('dr_reset'),
  demo: document.getElementById('dr_demo'),
  out: document.getElementById('dr_resultWrap'),
};

dr.demo.addEventListener('click', ()=>{
  downloadCSV_UTF8_BOM('demo.csv', DEMO_CSV_TEXT);
});

let drParsed=null;
let drLast=null;

function drSetStatus(html){ dr.status.innerHTML = html; }
function drGetSelectedMetrics(){
  const checks=[...dr.picker.querySelectorAll('input[type="checkbox"]')];
  return checks.filter(c=>c.checked).map(c=>c.getAttribute('data-m'));
}
function drHardReset(){
  drParsed=null; drLast=null;
  dr.file.value='';
  dr.picker.innerHTML='';
  dr.compute.disabled=true;
  dr.download.disabled=true;
  dr.out.innerHTML='';
  drSetStatus('<span class="pill">未上传</span>');
}
dr.reset.addEventListener('click', drHardReset);
drHardReset();

dr.file.addEventListener('change', async ()=>{
  dr.out.innerHTML=''; dr.picker.innerHTML='';
  dr.compute.disabled=true; dr.download.disabled=true;
  drLast=null;

  const f=dr.file.files?.[0];
  if(!f) return;

  const text=await f.text();
  const arr=parseCSV(text);
  if(arr.length<2){ drSetStatus('<span class="pill">解析失败</span> CSV 行数不足'); return; }

  const header=arr[0].map(h=>(h??'').trim());
  const idxGroup=header.indexOf('组别');
  const idxCat=header.indexOf('下钻类别');
  const idxDim=header.indexOf('维度');
  const idxN=header.indexOf('用户数');
  if(idxGroup<0||idxCat<0||idxDim<0||idxN<0){
    drSetStatus('<span class="pill">解析失败</span> 缺少必需列：组别/下钻类别/维度/用户数'); return;
  }

  const metricCols=header.map((h,i)=>({h,i}))
    .filter(x=>![idxGroup,idxCat,idxDim,idxN].includes(x.i) && x.h!=='')
    .map(x=>x.h);
  if(metricCols.length===0){ drSetStatus('<span class="pill">解析失败</span> 未找到任何指标列'); return; }

  const rows=[];
  for(let r=1;r<arr.length;r++){
    const line=arr[r]; if(!line||line.length===0) continue;
    const g=(line[idxGroup]??'').trim();
    const cat=(line[idxCat]??'').trim();
    const dim=(line[idxDim]??'').trim();
    const n=toNumberMaybe(line[idxN]);
    if(!g||!cat||!dim||!Number.isFinite(n)||n<=0) continue;
    const obj={'组别':g,'下钻类别':cat,'维度':dim,'用户数':n};
    for(const m of metricCols){
      const mi=header.indexOf(m);
      obj[m]=line[mi]??'';
    }
    rows.push(obj);
  }
  if(rows.length===0){ drSetStatus('<span class="pill">解析失败</span> 没有有效数据行'); return; }

  const groups=[...new Set(rows.map(x=>x['组别']))];
  const cats=[...new Set(rows.map(x=>x['下钻类别']))];
  const dimsByCat=new Map();
  for(const r of rows){
    const c=r['下钻类别'];
    if(!dimsByCat.has(c)) dimsByCat.set(c,new Set());
    dimsByCat.get(c).add(r['维度']);
  }
  drParsed={metricCols,rows,groups,cats,dimsByCat};

  dr.picker.innerHTML='';
  metricCols.forEach(m=>{
    const lab=document.createElement('label');
    lab.innerHTML=`<input type="checkbox" data-m="${escapeHtml(m)}" checked> ${escapeHtml(m)}`;
    dr.picker.appendChild(lab);
  });

  drSetStatus(`<span class="pill">已解析</span><span class="pill">组别数：${groups.length}</span><span class="pill">类别数：${cats.length}</span><span class="pill">指标列：${metricCols.length}</span>`);
  dr.compute.disabled=false;
});

dr.compute.addEventListener('click', ()=>{
  if(!drParsed) return;
  dr.out.innerHTML='';
  dr.download.disabled=true;
  drLast=null;

  const alpha=Number(dr.alpha.value);
  const rule=dr.rule.value;
  const adjust=dr.adjust.value;
  const metrics=drGetSelectedMetrics();
  if(metrics.length===0){ dr.out.innerHTML='<div class="warn">请至少选择一个指标列。</div>'; return; }

  const idx=new Map();
  for(const r of drParsed.rows){
    const cat=r['下钻类别'], dim=r['维度'], g=r['组别'];
    if(!idx.has(cat)) idx.set(cat,new Map());
    if(!idx.get(cat).has(dim)) idx.get(cat).set(dim,new Map());
    idx.get(cat).get(dim).set(g,r);
  }

  let numPairs=0;
  for(const [,dimSet] of drParsed.dimsByCat.entries()) numPairs += dimSet.size;
  const mTests = numPairs * metrics.length;

  const groups=drParsed.groups;
  const detail=[];
  const catSummary=new Map();
  let skipped=0;

  for(const cat of drParsed.cats){
    const dimSet=drParsed.dimsByCat.get(cat)||new Set();
    let sigCount=0, nsCount=0, minPadj=Infinity;
    const dimSigSet=new Set();
    let skippedCat=0;

    for(const dim of dimSet){
      const gmap=idx.get(cat)?.get(dim)||new Map();
      for(const metric of metrics){
        let allPresent=true;
        const ns=[], rates=[];
        for(const g of groups){
          const row=gmap.get(g);
          if(!row){ allPresent=false; break; }
          ns.push(row['用户数']);
          const raw=row[metric];
          if(isRateValue(raw,rule)) rates.push(toNumberMaybe(raw));
          else rates.push(NaN);
        }
        if(!allPresent){ skipped++; skippedCat++; continue; }
        const allRate=rates.every(v=>Number.isFinite(v)&&v>=0&&v<=1);
        if(!allRate){ skipped++; skippedCat++; continue; }

        let p=NaN, testName='', df='—';
        if(groups.length===2){
          testName='两比例 z（双侧）';
          const x1=rates[0]*ns[0], x2=rates[1]*ns[1];
          p=pvalTwoProp(x1,ns[0],x2,ns[1]);
        } else {
          testName='卡方（2×k 同质性）';
          df=String(groups.length-1);
          const totalX=rates.reduce((a,v,i)=>a+v*ns[i],0);
          const totalN=ns.reduce((a,b)=>a+b,0);
          const pPool=totalX/totalN;
          let chi2=0;
          for(let i=0;i<groups.length;i++){
            const n=ns[i];
            const o1=rates[i]*n, o0=n-o1;
            const e1=n*pPool, e0=n*(1-pPool);
            if(e1>0) chi2 += (o1-e1)*(o1-e1)/e1;
            if(e0>0) chi2 += (o0-e0)*(o0-e0)/e0;
          }
          p=chi2pRight(chi2,groups.length-1);
        }

        const pAdj=(adjust==='bonf'&&Number.isFinite(p))?bonferroni(p,mTests):p;

        let direction='';
        if(groups.length===2){
          const diff=rates[1]-rates[0];
          const hi=diff>=0?groups[1]:groups[0];
          const lo=diff>=0?groups[0]:groups[1];
          direction=`${hi} 高 / ${lo} 低（${(Math.abs(diff)*100).toFixed(2)}pp）`;
        } else {
          const tmp=groups.map((g,i)=>({g,r:rates[i]})).sort((a,b)=>b.r-a.r);
          const top=tmp[0], bot=tmp[tmp.length-1];
          direction=`${top.g} 最高 / ${bot.g} 最低（${((top.r-bot.r)*100).toFixed(2)}pp）`;
        }

        const isSig=Number.isFinite(pAdj)&&pAdj<alpha;
        if(isSig){ sigCount++; dimSigSet.add(dim); if(pAdj<minPadj) minPadj=pAdj; }
        else nsCount++;

        detail.push({cat,dim,metric,testName,df,p,pAdj,isSig,direction,groups,ns,rates});
      }
    }

    catSummary.set(cat,{
      cat,sigCount,nsCount,dimSigCount:dimSigSet.size,
      minPadj:(minPadj===Infinity?NaN:minPadj),
      skippedCount:skippedCat
    });
  }

  const overviewRows=[...catSummary.values()].sort((a,b)=>{
    const as=a.sigCount>0?0:1, bs=b.sigCount>0?0:1;
    if(as!==bs) return as-bs;
    if(b.sigCount!==a.sigCount) return b.sigCount-a.sigCount;
    const ap=Number.isFinite(a.minPadj)?a.minPadj:1;
    const bp=Number.isFinite(b.minPadj)?b.minPadj:1;
    return ap-bp;
  });

  const sigCats=overviewRows.filter(x=>x.sigCount>0).length;
  const nsCats=overviewRows.length-sigCats;
  const adjText=(adjust==='bonf')?`已启用 Bonferroni（m=${mTests}）`:`未做多重比较校正`;

  let html=`
    <div class="mutedBox small">
      <b>A. 类别总览</b>：α=${alpha}，${escapeHtml(adjText)}。
      ${skipped?`<div class="warn" style="margin-top:6px;">有 ${skipped} 条（类别×维度×指标）未计算：缺组数据或指标非比例。</div>`:''}
    </div>
    <div class="kpiGrid">
      <div class="kpi"><div class="small">类别总数</div><div class="v">${overviewRows.length}</div></div>
      <div class="kpi"><div class="small">有显著差异类别</div><div class="v">${sigCats}</div></div>
      <div class="kpi"><div class="small">无显著差异类别</div><div class="v">${nsCats}</div></div>
      <div class="kpi"><div class="small">参与检验指标数</div><div class="v">${metrics.length}</div></div>
    </div>
    <table>
      <thead><tr>
        <th style="width:22%;">下钻类别</th>
        <th style="width:16%;">结论</th>
        <th style="width:16%;">显著条数</th>
        <th style="width:16%;">涉及维度数</th>
        <th style="width:16%;">最小校正后 p</th>
        <th style="width:14%;">未计算条数</th>
      </tr></thead><tbody>
  `;
  for(const c of overviewRows){
    const tag=c.sigCount>0?`<span class="tag sig">有显著差异</span>`:`<span class="tag ns">无显著差异</span>`;
    html += `<tr>
      <td>${escapeHtml(c.cat)}</td>
      <td>${tag}</td>
      <td>${c.sigCount}</td>
      <td>${c.dimSigCount}</td>
      <td class="mono">${Number.isFinite(c.minPadj)?fmtP_html(c.minPadj):'—'}</td>
      <td>${c.skippedCount}</td>
    </tr>`;
  }
  html += `</tbody></table>`;

  html += `<div class="mutedBox small" style="margin-top:12px;"><b>B. 明细对比</b>：维度×指标逐条展示（显著/不显著 + 方向）。</div>`;

  const detailByCat=new Map();
  for(const d of detail){
    if(!detailByCat.has(d.cat)) detailByCat.set(d.cat,[]);
    detailByCat.get(d.cat).push(d);
  }

  for(const c of overviewRows){
    const rows=(detailByCat.get(c.cat)||[]).slice().sort((a,b)=>{
      const as=a.isSig?0:1, bs=b.isSig?0:1;
      if(as!==bs) return as-bs;
      const ap=Number.isFinite(a.pAdj)?a.pAdj:1;
      const bp=Number.isFinite(b.pAdj)?b.pAdj:1;
      if(ap!==bp) return ap-bp;
      return (a.dim||'').localeCompare(b.dim||'');
    });
    const headTag=c.sigCount>0?`<span class="tag sig">有显著</span>`:`<span class="tag ns">无显著</span>`;
    html += `<details ${c.sigCount>0?'open':''}>
      <summary>${escapeHtml(c.cat)} ${headTag} <span class="tag">${rows.length} 条明细</span></summary>
      <table>
        <thead><tr>
          <th style="width:16%;">维度</th>
          <th style="width:16%;">指标</th>
          <th style="width:12%;">p 值</th>
          <th style="width:12%;">校正后 p</th>
          <th style="width:14%;">显著性</th>
          <th style="width:20%;">方向</th>
          <th style="width:10%;">各组值</th>
        </tr></thead><tbody>`;
    for(const r of rows){
      const sigTag=r.isSig?`<span class="tag sig">显著</span>`:`<span class="tag ns">不显著</span>`;
      const rateList=r.groups.map((g,i)=>`${escapeHtml(g)}=${(r.rates[i]*100).toFixed(2)}% (n=${r.ns[i]})`).join('；');
      html += `<tr>
        <td>${escapeHtml(r.dim)}</td>
        <td>${escapeHtml(r.metric)}<div class="small">${escapeHtml(r.testName)} ${r.df==='—'?'':('df='+escapeHtml(r.df))}</div></td>
        <td class="mono">${fmtP_html(r.p)}</td>
        <td class="mono">${fmtP_html(r.pAdj)}</td>
        <td>${sigTag}</td>
        <td>${escapeHtml(r.direction)}</td>
        <td class="small">${rateList}</td>
      </tr>`;
    }
    html += `</tbody></table></details>`;
  }

  dr.out.innerHTML = html;

  // prepare for download
  const overviewForDL = overviewRows.map(c=>({
    category: c.cat,
    conclusion: c.sigCount>0 ? '有显著差异' : '无显著差异',
    sig_count: c.sigCount,
    dim_sig_count: c.dimSigCount,
    min_p_adj: Number.isFinite(c.minPadj) ? c.minPadj : '',
    skipped_count: c.skippedCount
  }));
  const detailForDL = detail.map(d=>({
    category: d.cat,
    dimension: d.dim,
    metric: d.metric,
    significance: d.isSig ? '显著' : '不显著',
    test: d.testName,
    df: d.df,
    p: Number.isFinite(d.p) ? d.p : '',
    p_adj: Number.isFinite(d.pAdj) ? d.pAdj : '',
    direction: d.direction,
    group_values: d.groups.map((g,i)=>`${g}:${(d.rates[i]*100).toFixed(4)}%(n=${d.ns[i]})`).join(' | ')
  }));

  drLast = {alpha, adjust, mTests, metrics, overviewForDL, detailForDL};
  dr.download.disabled = false;
});

dr.download.addEventListener('click', ()=>{
  if(!drLast) return;
  const ts=new Date();
  const fname=`ab_multidim_drilldown_${ts.getFullYear()}${pad2(ts.getMonth()+1)}${pad2(ts.getDate())}_${pad2(ts.getHours())}${pad2(ts.getMinutes())}${pad2(ts.getSeconds())}.csv`;

  const header = [
    '板块','alpha','校正','mTests',
    '下钻类别','结论/显著性','显著条数','涉及维度数','最小p_adj','未计算条数',
    '维度','指标','检验','df','p','p_adj','方向','各组值'
  ];

  const lines=[];
  lines.push(header.map(csvEscape).join(','));

  for(const r of drLast.overviewForDL){
    lines.push([
      'A-类别总览',
      drLast.alpha, drLast.adjust, drLast.mTests,
      r.category, r.conclusion, r.sig_count, r.dim_sig_count, r.min_p_adj, r.skipped_count,
      '', '', '', '', '', '', '', ''
    ].map(csvEscape).join(','));
  }

  lines.push(['B-明细对比', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', ''].map(csvEscape).join(','));

  for(const d of drLast.detailForDL){
    lines.push([
      'B-明细对比',
      drLast.alpha, drLast.adjust, drLast.mTests,
      d.category, d.significance, '', '', '', '',
      d.dimension, d.metric, d.test, d.df, d.p, d.p_adj, d.direction, d.group_values
    ].map(csvEscape).join(','));
  }

  downloadCSV_UTF8_BOM(fname, lines.join('\n'));
});