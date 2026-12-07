# 形态 Atlas | Morphology Atlas

基于线上 **v18** 的开源版。拖动旋转右上肢，先点选肌肉查看结构，再点同一块肌肉透视；可单独恢复透明组织。新版支持中英文切换、视角自动环绕和分步转动，以及更新后的液态玻璃界面和骨骼、肌肉、血管渲染。

- [完整线上演示](https://morphology-anatomy-atlas.yosemitenb667.chatgpt.site)
- [在线上肢地图](https://morphology-anatomy-atlas.yosemitenb667.chatgpt.site/shoulder.html?view=map&region=shoulder)

## 在 GitHub Codespaces 预览

在仓库的 **Code → Codespaces** 中新建工作区。环境启动后会自动运行预览服务器。在 VS Code 的 **Ports** 面板打开 **Morphology Atlas（8000）**，即可浏览上肢地图和肩关节课。无需把转发端口设成 Public。

## 本地运行

在仓库根目录运行：

```sh
python -m http.server 8000 --bind 127.0.0.1
```

打开 http://127.0.0.1:8000/。需要支持 WebGL 的浏览器。根目录包含可运行的右上肢地图和肩关节互动课，模型和界面不依赖外网；原文链接需要联网。首次从旧版已运行的地址更新时，可按 Ctrl+F5 刷新。

## 本仓库包含什么

`reference/atlas-source/` 是 v18 的全身图谱前端参考源码，包括关节运动界面和双语切换，不是可独立运行的完整全身版。仓库不包含全身模型数据、真人 CT 切片、教材 PDF、课程资料或网站构建历史。

## 许可

原项目代码采用 MIT（见 LICENSE）。第三方代码和数据保留各自许可，右上肢模型按 CC BY-SA 4.0 分发。见 [第三方声明](THIRD_PARTY_NOTICES.md)。仅用于学习，不用于诊断。
