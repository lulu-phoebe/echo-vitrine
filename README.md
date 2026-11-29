# 第 3 周 · 3D 数字展柜《窗边小站》

> Three.js r170 ／ 无第三方控件 ／ 模型 6.82 MB

---

## 一、这是什么

把第 1 周那张「窗边小站」的书桌，做成一件可以走进去看的展品：

- **拖拽**：绕模型旋转（带惯性，松手后缓慢滑行）
- **滚轮**：推近 / 拉远（限制在合理范围，不会穿模）
- **滚动页面**：灯光从冷白切换成暖橘，相机随滚动推近——这是要求里的"一次叙事变化"
- **装载**：模型 6.82MB，载入时显示百分比与进度条

---

## 二、对照第三周要求

| 要求 | 完成 |
|---|---|
| 模型可鼠标拖拽旋转、滚轮缩放 | ✅ 手写轨道控制（球坐标 + 阻尼） |
| ≥1 组氛围设计（灯光颜色 / 环境贴图 / 背景粒子） | ✅ 四灯布光（主光 / 补光 / 暖点光 / 轮廓光）+ 展台 |
| 页面滚动时发生一次叙事变化 | ✅ 冷白 → 暖橘，相机推近，文字同步切换 |
| 加载有进度提示 | ✅ 百分比 + 细线进度条 |
| 模型 <10MB | ✅ 6.82MB |
| 部署上线 | ✅ [GitHub Pages](https://lulu-phoebe.github.io/echo-vitrine/) |

---

## 三、技术

| 项 | 说明 |
|---|---|
| 渲染 | WebGLRenderer + ACESFilmic 色调映射 + PCFSoft 阴影 |
| 相机 | PerspectiveCamera 33°，球坐标驱动，阻尼 0.94 |
| 灯光 | DirectionalLight（主）+ DirectionalLight（补）+ PointLight（暖）+ DirectionalLight（轮廓）+ HemisphereLight |
| 叙事 | `progress = scrollY / (scrollHeight - innerHeight)`，随页面进度缓动过渡 |
| 模型处理 | 载入后 `Box3` 归一化：缩放至最大边 4.6，居中并将可见模型落在台面上 |
| 依赖 | three.module.js + GLTFLoader + BufferGeometryUtils（全部本地，无 CDN） |

---

## 四、文件

```
week3-vitrine/
├─ index.html            页面与文字层
├─ stage.js              场景 / 控制 / 叙事
├─ model.glb             6.82 MB
├─ three.module.js       r170
└─ vendor/
   ├─ GLTFLoader.js
   └─ BufferGeometryUtils.js
```

> 注意：`GLTFLoader.js` 里是 `from '../three.module.js'`，所以 `three.module.js` 必须放在上一级目录，目录结构不能改。

---

## 五、本地预览

```powershell
cd "…\week3-vitrine"
python -m http.server 8138
```

打开 http://127.0.0.1:8138/ —— 不能用 `file://` 直接双击（ES module 会被浏览器拦）。

---

## 六、部署

本项目通过 GitHub Pages（main / root）发布：
`https://lulu-phoebe.github.io/echo-vitrine/`。

---

## 七、接进期末

- 可以直接作为《窗边小站》的「效果图」模式升级版；
- 也可以作为 AE 片子里"推开展柜"那一镜的素材；
- 冷 / 暖两态正好对应片子里的"白天 → 黄昏"。
