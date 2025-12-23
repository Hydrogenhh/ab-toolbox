# AB-TOOLBOX

一个 **可离线使用的 A/B 实验分析工具箱**，将多个常用实验分析能力（如 SRM 检验、最小样本量计算等）整合为 **单一 HTML 文件**，无需后端、无需构建环境，打开即用。

适合数据分析师 / 产品经理 / 实验平台使用者，在本地快速验证实验设计与结果质量。

---

## ✨ Features

- 📊 **SRM（Sample Ratio Mismatch）检验**
  - 多分组 SRM 检测
  - 基于卡方拟合优度检验
  - 快速判断实验分流是否异常

- 📐 **最小样本量（Sample Size）计算**
  - 支持两比例检验
  - 可配置显著性水平（α）与统计功效（1-β）
  - 内置正态分布相关函数（`normInv / normCdf`）

- 🧰 **单文件 HTML**
  - 所有 JS / CSS 已内联
  - 可离线使用
  - 方便分享给非技术同学

- 🔌 **可扩展架构**
  - 功能模块化（`function / shared`）
  - 新工具可按模块直接接入
  - 通过打包脚本自动合并

---

## 📁 Project Structure

```text
AB-TOOLBOX
├── index.html                  # 主入口（开发态）
├── ab-toolbox-complete.html    # 单文件产物（发布态）
├── pack-single-html.js         # 单文件打包脚本（Node.js）
├── function/                   # 功能模块（SRM / Sample Size 等）
├── shared/                     # 公共工具与样式
└── README.md
