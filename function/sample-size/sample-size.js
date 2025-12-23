/* =========================
   TAB 2: Sample Size (multi-arm)
   ========================= */
const ss = {
  p0: document.getElementById('ss_p0'),
  mde: document.getElementById('ss_mde'),
  alpha: document.getElementById('ss_alpha'),
  power: document.getElementById('ss_power'),
  m: document.getElementById('ss_m'),
  adjust: document.getElementById('ss_adjust'),
  calc: document.getElementById('ss_calc'),
  fill: document.getElementById('ss_fill'),
  reset: document.getElementById('ss_reset'),
  out: document.getElementById('ss_result'),
};

function ssShowErr(msg){
  ss.out.style.display='block';
  ss.out.innerHTML = `<b>输入错误</b><div class="small" style="margin-top:6px;">${escapeHtml(msg)}</div>`;
}

function ssComputePerGroup(p0, p1, alpha_each, power){
  const delta = Math.abs(p1 - p0);
  const pbar = (p0 + p1) / 2;

  const zA = normInv(1 - alpha_each/2);
  const zB = normInv(power);

  const term1 = zA * Math.sqrt(2 * pbar * (1 - pbar));
  const term2 = zB * Math.sqrt(p0*(1-p0) + p1*(1-p1));

  const n = Math.pow(term1 + term2, 2) / Math.pow(delta, 2);
  return { n, delta, pbar, zA, zB, term1, term2 };
}

ss.calc.addEventListener('click', ()=>{
  const p0 = parsePctOrDec(ss.p0.value);
  const rel = parsePctOrDec(ss.mde.value);
  const alpha = Number(ss.alpha.value);
  const power = Number(ss.power.value);
  const m = Math.max(1, Math.min(10, Math.floor(Number(ss.m.value || 1))));
  ss.m.value = m;
  const adjust = ss.adjust.value;

  if (!(p0>0 && p0<1)) return ssShowErr('p₀ 需在 (0,1)，如 0.046 或 4.6%。');
  if (!(rel>0)) return ssShowErr('相对 MDE 需为正数，如 10% 或 0.10。');

  const p1 = p0 * (1 + rel);
  if (!(p1>0 && p1<1)) return ssShowErr('p₁ 不在 (0,1)，请调整 p₀ 或 MDE。');

  const alpha_each = (adjust === 'bonf') ? (alpha / m) : alpha;
  if (!(alpha_each>0 && alpha_each<1)) return ssShowErr('α 设置不合法。');

  const comp = ssComputePerGroup(p0, p1, alpha_each, power);
  const n_per_group = Math.ceil(comp.n);

  const total_groups = 1 + m;
  const total_N = n_per_group * total_groups;
  const share = 1 / total_groups;
  const abs_pp = comp.delta * 100;

  ss.out.style.display='block';
  ss.out.innerHTML = `
    <b>计算结果（1 对照组 + ${m} 实验组；等分流）</b>
    <div class="kpiGrid">
      <div class="kpi"><div class="small">每组最小样本量</div><div class="v">${n_per_group}</div></div>
      <div class="kpi"><div class="small">总样本量</div><div class="v">${total_N}</div></div>
      <div class="kpi"><div class="small">每组分流占比</div><div class="v">${(share*100).toFixed(2)}%</div></div>
      <div class="kpi"><div class="small">绝对差 Δ</div><div class="v">${abs_pp.toFixed(4)}pp</div></div>
    </div>

    <div class="small" style="margin-top:10px;">
      p₀=${(p0*100).toFixed(2)}%，相对 MDE=${(rel*100).toFixed(4)}%，p₁=${(p1*100).toFixed(2)}%。<br/>
      整体 α=${alpha}（双侧），power=${power}。${adjust==='bonf' ? `Bonferroni：单次对比 α'=${alpha_each.toFixed(6)}=α/m（m=${m}）` : `未做多重比较校正：单次对比 α'=${alpha}` }。
    </div>

    <div class="mutedBox small" style="margin-top:10px;">
      <b>使用的公式（两比例检验近似，每组 n）</b><br/>
      n = [ z<sub>1-α'/2</sub> · √(2·p̄·(1-p̄)) + z<sub>power</sub> · √(p₀(1-p₀)+p₁(1-p₁)) ]² / (p₁-p₀)²
      <div style="margin-top:8px;">
        p̄=(p₀+p₁)/2=${comp.pbar.toFixed(6)}；Δ=p₁-p₀=${comp.delta.toFixed(6)}；<br/>
        z<sub>1-α'/2</sub>=${comp.zA.toFixed(6)}；z<sub>power</sub>=${comp.zB.toFixed(6)}；<br/>
        term1=${comp.term1.toFixed(6)}；term2=${comp.term2.toFixed(6)}；<br/>
        n(raw)=${comp.n.toFixed(6)} → n(ceil)=${n_per_group}
      </div>
      <div class="warn" style="margin-top:8px;">
        注：总样本量 = (1+m)×每组 n，用于保证每个实验组 vs 对照组都达到目标 power（不是机械乘法）。
      </div>
    </div>
  `;
});

ss.fill.addEventListener('click', ()=>{
  ss.p0.value='4.6%';
  ss.mde.value='10%';
  ss.alpha.value='0.05';
  ss.power.value='0.80';
  ss.m.value='2';
  ss.adjust.value='bonf';
  ss.out.style.display='none';
});

ss.reset.addEventListener('click', ()=>{
  ss.p0.value='';
  ss.mde.value='';
  ss.alpha.value='0.05';
  ss.power.value='0.80';
  ss.m.value='1';
  ss.adjust.value='none';
  ss.out.style.display='none';
});