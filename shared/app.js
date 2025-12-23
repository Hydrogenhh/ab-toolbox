/* =========================
   Menu behavior (3 dots)
   ========================= */
const dotsBtn = document.getElementById('dotsBtn');
const dropdown = document.getElementById('dropdown');

function closeDropdown(){ dropdown.classList.remove('open'); }
function toggleDropdown(){ dropdown.classList.toggle('open'); }

dotsBtn.addEventListener('click', (e)=>{ e.stopPropagation(); toggleDropdown(); });
document.addEventListener('click', ()=> closeDropdown());
dropdown.addEventListener('click', (e)=> e.stopPropagation());

function switchTab(tabId){
  document.querySelectorAll('.panel').forEach(p=>p.classList.remove('active'));
  document.querySelectorAll('.menuItem').forEach(i=>i.classList.remove('active'));
  document.getElementById(tabId).classList.add('active');
  dropdown.querySelector(`.menuItem[data-tab="${tabId}"]`).classList.add('active');
  closeDropdown();
}

dropdown.querySelectorAll('.menuItem').forEach(item=>{
  item.addEventListener('click', ()=> switchTab(item.dataset.tab));
});

/* =========================
   Utility functions
   ========================= */
function pad2(n){ return String(n).padStart(2,'0'); }

/* =========================
   Application initialization
   ========================= */
console.log('AB工具箱已加载完成');
console.log('功能模块：SRM检验、最小样本量计算、多维下钻分析');

// 确保在DOM加载完成后执行
document.addEventListener('DOMContentLoaded', function() {
  console.log('DOM已完全加载');
  
  // 检查所有必需元素是否存在
  const requiredElements = [
    'dotsBtn', 'dropdown', 'tab-srm', 'tab-ss', 'tab-drill',
    'srm_k', 'srm_alpha', 'srm_build', 'srm_reset', 'srm_fill', 'srm_calc',
    'ss_p0', 'ss_mde', 'ss_alpha', 'ss_power', 'ss_m', 'ss_adjust', 'ss_calc',
    'dr_file', 'dr_alpha', 'dr_rule', 'dr_adjust', 'dr_compute', 'dr_download'
  ];
  
  const missingElements = requiredElements.filter(id => !document.getElementById(id));
  if (missingElements.length > 0) {
    console.warn('缺少以下元素：', missingElements);
  } else {
    console.log('所有必需元素都已找到');
  }
  
  // 初始化默认标签页
  switchTab('tab-srm');
});