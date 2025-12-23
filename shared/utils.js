/* =========================
   Helper functions
   ========================= */
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}

function parsePctOrDec(s){
  if(s==null) return NaN;
  const t=String(s).trim().replace(/\s+/g,'');
  if(t==='') return NaN;
  if(t.endsWith('%')) return Number(t.slice(0,-1))/100;
  return Number(t);
}

function toNumberMaybe(x){
  if (x == null) return NaN;
  const t = String(x).trim();
  if (t === '') return NaN;
  if (t.endsWith('%')) {
    const v = Number(t.slice(0,-1));
    return Number.isFinite(v) ? v/100 : NaN;
  }
  return Number(t);
}

function pad2(n){ return String(n).padStart(2,'0'); }

function csvEscape(val){
  const s = String(val ?? '');
  return (s.includes(',') || s.includes('"') || s.includes('\n')) ? `"${s.replace(/"/g,'""')}"` : s;
}

// UTF-8 with BOM to avoid garbled Chinese in Excel
function downloadCSV_UTF8_BOM(filename, csvText){
  const BOM = '\uFEFF';
  const blob = new Blob([BOM + csvText], {type:'text/csv;charset=utf-8'});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

/* =========================
   Statistical functions
   ========================= */

// log-gamma (Lanczos)
function gammaln(z) {
  const p=[676.5203681218851,-1259.1392167224028,771.32342877765313,-176.61502916214059,12.507343278686905,-0.13857109526572012,9.9843695780195716e-6,1.5056327351493116e-7];
  if (z < 0.5) return Math.log(Math.PI) - Math.log(Math.sin(Math.PI*z)) - gammaln(1-z);
  z -= 1; let x=0.99999999999980993;
  for (let i=0;i<p.length;i++) x += p[i]/(z+i+1);
  const t=z+p.length-0.5;
  return 0.5*Math.log(2*Math.PI)+(z+0.5)*Math.log(t)-t+Math.log(x);
}

function gammaincP(a, x) {
  if (x < 0 || a <= 0) return NaN;
  if (x === 0) return 0;
  if (x < a + 1) {
    let ap=a, sum=1/a, del=sum;
    for (let n=1;n<=200;n++){
      ap += 1; del *= x/ap; sum += del;
      if (Math.abs(del) < Math.abs(sum)*1e-14) break;
    }
    return sum * Math.exp(-x + a*Math.log(x) - gammaln(a));
  } else {
    let b=x+1-a, c=1/1e-30, d=1/b, h=d;
    for (let i=1;i<=200;i++){
      const an=-i*(i-a);
      b += 2;
      d = an*d + b; if (Math.abs(d) < 1e-30) d = 1e-30;
      c = b + an/c; if (Math.abs(c) < 1e-30) c = 1e-30;
      d = 1/d;
      const del = d*c;
      h *= del;
      if (Math.abs(del-1) < 1e-14) break;
    }
    const q = h * Math.exp(-x + a*Math.log(x) - gammaln(a));
    return 1 - q;
  }
}

function chi2pRight(x, df){
  const cdf = (x<0)?0:gammaincP(df/2, x/2);
  return Math.max(0, Math.min(1, 1-cdf));
}

function erf(x){
  const sign = x<0?-1:1; x=Math.abs(x);
  const a1=0.254829592,a2=-0.284496736,a3=1.421413741,a4=-1.453152027,a5=1.061405429,p=0.3275911;
  const t=1/(1+p*x);
  const y=1-((((a5*t+a4)*t+a3)*t+a2)*t+a1)*t*Math.exp(-x*x);
  return sign*y;
}

function normCdf(z){ return 0.5*(1+erf(z/Math.SQRT2)); }

function pvalTwoProp(x1,n1,x2,n2){
  const pPool = (x1+x2)/(n1+n2);
  const se = Math.sqrt(pPool*(1-pPool)*(1/n1 + 1/n2));
  if (se === 0) return 1;
  const z = (x2/n2 - x1/n1)/se;
  const p = 2*(1 - normCdf(Math.abs(z)));
  return Math.max(0, Math.min(1, p));
}

function fmtP(p){
  if (!Number.isFinite(p)) return 'NA';
  if (p < 1e-6) return '<1e-6';
  if (p < 1e-4) return p.toExponential(2);
  return p.toFixed(6);
}

function fmtP_html(p){
  if (!Number.isFinite(p)) return 'NA';
  if (p < 1e-6) return '&lt;1e-6';
  if (p < 1e-4) return p.toExponential(2);
  return p.toFixed(6);
}

// Acklam inverse normal
function normInv(p){
  const a=[-39.69683028665376,220.9460984245205,-275.9285104469687,138.357751867269,-30.66479806614716,2.506628277459239];
  const b=[-54.47609879822406,161.5858368580409,-155.6989798598866,66.80131188771972,-13.28068155288572];
  const c=[-0.007784894002430293,-0.3223964580411365,-2.400758277161838,-2.549732539343734,4.374664141464968,2.938163982698783];
  const d=[0.007784695709041462,0.3224671290700398,2.445134137142996,3.754408661907416];
  const pl=0.02425, ph=1-pl;
  let q,r;
  if(p<pl){q=Math.sqrt(-2*Math.log(p));
    return (((((c[0]*q+c[1])*q+c[2])*q+c[3])*q+c[4])*q+c[5])/
           ((((d[0]*q+d[1])*q+d[2])*q+d[3])*q+1);}
  if(p>ph){q=Math.sqrt(-2*Math.log(1-p));
    return -(((((c[0]*q+c[1])*q+c[2])*q+c[3])*q+c[4])*q+c[5])/
            ((((d[0]*q+d[1])*q+d[2])*q+d[3])*q+1);}
  q=p-0.5; r=q*q;
  return (((((a[0]*r+a[1])*r+a[2])*r+a[3])*r+a[4])*r+a[5])*q/
         (((((b[0]*r+b[1])*r+b[2])*r+b[3])*r+b[4])*r+1);
}

function parseCSV(text) {
  if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
  const rows = [];
  let row = [], field = '', inQuotes = false;
  for (let i=0;i<text.length;i++){
    const c=text[i], next=text[i+1];
    if (inQuotes){
      if (c === '"' && next === '"'){ field+='"'; i++; }
      else if (c === '"'){ inQuotes=false; }
      else field+=c;
    } else {
      if (c === '"') inQuotes=true;
      else if (c === ','){ row.push(field); field=''; }
      else if (c === '\n'){ row.push(field); rows.push(row); row=[]; field=''; }
      else if (c === '\r'){ /* ignore */ }
      else field+=c;
    }
  }
  row.push(field); rows.push(row);
  while (rows.length && rows[rows.length-1].every(x => (x ?? '').trim() === '')) rows.pop();
  return rows;
}

function isRateValue(raw, rule){
  if (rule === 'force_rate') return true;
  const t = String(raw ?? '').trim();
  if (t.endsWith('%')) return true;
  const v = toNumberMaybe(t);
  return Number.isFinite(v) && v >= 0 && v <= 1;
}

function bonferroni(p, m){ return Math.min(1, p*m); }