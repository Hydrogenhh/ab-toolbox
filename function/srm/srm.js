/* =========================
   TAB 1: SRM
   ========================= */
const srm = {
  kEl: document.getElementById('srm_k'),
  alphaEl: document.getElementById('srm_alpha'),
  buildBtn: document.getElementById('srm_build'),
  resetBtn: document.getElementById('srm_reset'),
  fillBtn: document.getElementById('srm_fill'),
  calcBtn: document.getElementById('srm_calc'),
  tableWrap: document.getElementById('srm_table_wrap'),
  warnEl: document.getElementById('srm_warn'),
  resultEl: document.getElementById('srm_result'),
};

function srmBuildTable(k){
  const rows = [];
  rows.push(`<table>
    <thead><tr>
      <th style="width:22%;">组名</th>
      <th style="width:26%;">预期分流比例（可填 5% 或 0.05）</th>
      <th style="width:26%;">实际进组人数（Observed）</th>
      <th style="width:26%;">期望人数（Expected）</th>
    </tr></thead><tbody>`);
  for (let i=0;i<k;i++){
    const g = i===0 ? 'Group A' : `Group ${String.fromCharCode(65+i)}`;
    rows.push(`<tr>
      <td><input class="srm_name" value="${escapeHtml(g)}"></td>
      <td><input class="srm_share" placeholder="如 5% 或 0.05"></td>
      <td><input class="srm_obs" placeholder="如 1000"></td>
      <td class="mono srm_exp">—</td>
    </tr>`);
  }
  rows.push(`</tbody></table>`);
  srm.tableWrap.innerHTML = rows.join('');
  srm.calcBtn.disabled = false;
  srm.resultEl.style.display = 'none';
  srm.warnEl.style.display = 'none';
  const update = () => srmUpdateExpected();
  [...srm.tableWrap.querySelectorAll('.srm_share, .srm_obs')].forEach(el=>el.addEventListener('input', update));
}

function srmUpdateExpected(){
  const shareEls = [...srm.tableWrap.querySelectorAll('.srm_share')];
  const obsEls = [...srm.tableWrap.querySelectorAll('.srm_obs')];
  const expEls = [...srm.tableWrap.querySelectorAll('.srm_exp')];

  const shares = shareEls.map(e=>parsePctOrDec(e.value));
  const obs = obsEls.map(e=>Number(e.value));
  const sumShare = shares.filter(Number.isFinite).reduce((a,b)=>a+b,0);
  const sumObs = obs.filter(Number.isFinite).reduce((a,b)=>a+b,0);

  if (Number.isFinite(sumShare) && sumShare > 1 + 1e-12){
    srm.warnEl.style.display='block';
    srm.warnEl.innerHTML = `<b class="warn">警告：</b> 预期分流比例之和为 <span class="mono">${sumShare.toFixed(6)}</span>（> 1）。仍将按比例归一化计算期望人数。`;
  } else if (Number.isFinite(sumShare) && sumShare > 0){
    srm.warnEl.style.display='block';
    srm.warnEl.innerHTML = `<span class="ok"><b>提示：</b></span> 比例和为 <span class="mono">${sumShare.toFixed(6)}</span>，将自动归一化（无需等于 1）。`;
  } else {
    srm.warnEl.style.display='none';
  }

  if (sumObs > 0 && sumShare > 0){
    for (let i=0;i<expEls.length;i++){
      const si = shares[i];
      if (!Number.isFinite(si)) { expEls[i].textContent='—'; continue; }
      const ei = sumObs * (si/sumShare);
      expEls[i].textContent = ei.toFixed(2);
    }
  } else {
    expEls.forEach(e=>e.textContent='—');
  }
}

srm.buildBtn.addEventListener('click', ()=>{
  const k=Math.max(2,Math.min(50,Math.floor(Number(srm.kEl.value||2))));
  srm.kEl.value=k; srmBuildTable(k);
});

srm.resetBtn.addEventListener('click', ()=>{ srm.kEl.value=2; srmBuildTable(2); });

srm.fillBtn.addEventListener('click', ()=>{
  srm.kEl.value=2; srmBuildTable(2);
  const shareEls=[...srm.tableWrap.querySelectorAll('.srm_share')];
  const obsEls=[...srm.tableWrap.querySelectorAll('.srm_obs')];
  shareEls[0].value='50%'; shareEls[1].value='0.5';
  obsEls[0].value='1000'; obsEls[1].value='2000';
  srmUpdateExpected();
});

srm.calcBtn.addEventListener('click', ()=>{
  const alpha=Number(srm.alphaEl.value);
  const shareEls=[...srm.tableWrap.querySelectorAll('.srm_share')];
  const obsEls=[...srm.tableWrap.querySelectorAll('.srm_obs')];
  const shares=shareEls.map(e=>parsePctOrDec(e.value));
  const obs=obsEls.map(e=>Number(e.value));
  const k=shares.length;

  const sumShare=shares.filter(Number.isFinite).reduce((a,b)=>a+b,0);
  const sumObs=obs.filter(Number.isFinite).reduce((a,b)=>a+b,0);

  if (!(sumShare>0)){ srm.resultEl.style.display='block'; srm.resultEl.innerHTML=`<b>输入错误</b><div class="small">请填写至少一个有效分流比例。</div>`; return; }
  if (!(sumObs>0)){ srm.resultEl.style.display='block'; srm.resultEl.innerHTML=`<b>输入错误</b><div class="small">请填写至少一个有效人数。</div>`; return; }

  const exp=shares.map(s=>Number.isFinite(s)? (s/sumShare)*sumObs : 0);
  let chi2=0;
  for (let i=0;i<k;i++){
    const O=obs[i], E=exp[i];
    if (!Number.isFinite(O) || O<0 || E<=0) continue;
    chi2 += (O-E)*(O-E)/E;
  }
  const df=k-1;
  const p=chi2pRight(chi2,df);
  const concl=(p<alpha)?`<span class="warn"><b>SRM 异常</b></span>`:`<span class="ok"><b>未发现 SRM 异常</b></span>`;
  srm.resultEl.style.display='block';
  srm.resultEl.innerHTML = `<b>SRM 检验结果（卡方 GOF）</b>
    <div class="small" style="margin-top:6px;">
      χ²=<span class="mono">${chi2.toFixed(6)}</span>，df=<span class="mono">${df}</span>，p=<span class="mono">${fmtP(p)}</span>，α=<span class="mono">${alpha}</span>，结论：${concl}
    </div>`;
});

// Initialize SRM table
srmBuildTable(2);