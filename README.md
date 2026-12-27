<div align="center">

# 🗺️ 西安都市圈租金图册 · Demo

**主城六区 · 长安核心 · 西咸全域 — 每平方米月租交互式空间分析图册（模拟数据演示版）**

[![Live Demo](https://img.shields.io/badge/▶_在线演示-cao408.github.io/xian--rent--map--demo-5ce1e6?style=for-the-badge)](https://cao408.github.io/xian-rent-map-demo/)
![Zero Dependencies](https://img.shields.io/badge/纯原生-Canvas_%2B_Vanilla_JS-3dffb4?style=for-the-badge)
![Simulated Data](https://img.shields.io/badge/数据-程序生成模拟数据-ffd166?style=for-the-badge)

</div>

---

> ⚠️ **数据说明**：本项目展示的所有租金、房源样本与月度走势均为程序生成的**模拟数据**，仅用于空间热力图与选房决策工具的前端功能演示，不代表真实市场成交价。

---

## ✨ 核心功能一览

- 🔥 **原生 Canvas 租金热力图**：覆盖西安主城六区、长安核心及西咸全域，支持键盘方向键平移、`+/-` 缩放、自由调节热力透明度、单价标注、功能区边界与轨交站点图层。
- ⏱️ **月度时间轴回放**：支持逐月播放与单月切换，动态观察不同板块单价变化趋势。
- 🧭 **内置 8 大空间分析与决策工具**：
  - **绘制选区**：自定义圈选地图区域、保存并做多选区对比
  - **双图对比**：左右双地图同步缩放、独立筛选条件对照
  - **地铁分析**：沿线租金分布与站点单价排名
  - **通勤找房**：结合通勤时间、月租预算与换乘次数筛选片区
  - **租金评估**：同类房源与合理单价区间参考
  - **居住成本**：月度综合开销估算与多方案横向比较
  - **数据复核**：异常值、重复样本识别与纠错演示
  - **来源权重**：样本加权、等权或自定义权重切换
- 🔍 **全局搜索与区域统计侧栏**：快速检索小区、地铁站或功能板块，实时联动统计面板。

---

## 🚀 本地运行

纯静态前端，无需任何构建工具：

```bash
git clone https://github.com/cao408/xian-rent-map-demo.git
cd xian-rent-map-demo
# 用任意静态服务器打开，例如：
npx serve .
```

或直接访问在线演示版 👉 **<https://cao408.github.io/xian-rent-map-demo/>**

---

## 📄 许可与致谢

- 地图底图参考数据致谢 [OpenStreetMap contributors (ODbL)](https://www.openstreetmap.org/copyright)。
- Built by **Yoimiya**.
