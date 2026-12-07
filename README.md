# 形态 Atlas | Morphology Atlas

交互式中文人体解剖图谱。拖动旋转右上肢，直接点选三角肌使其透明，再观察深面的骨和神经。肩关节互动课可练习辨认肱骨头、关节盂与盂唇。

- [完整线上演示](https://morphology-anatomy-atlas.yosemitenb667.chatgpt.site)
- [在线肩部演示](https://morphology-anatomy-atlas.yosemitenb667.chatgpt.site/shoulder.html?view=map&region=shoulder)

## 本地运行

在仓库根目录运行 `python -m http.server 8000 --bind 127.0.0.1`，浏览器打开 http://127.0.0.1:8000/。需要启用 WebGL。右上肢和肩关节课可独立运行，不需要访问外网。

根目录是可运行的公开版。`reference/atlas-source/` 保留全身图谱的前端代码供参考，不是可直接运行的完整全身数据包。没有发布真人 CT 切片、医学影像、教材 PDF、课程资料、高清全身模型、私有构建数据或原仓库历史。

## 许可

原项目自己的独立界面与程序代码采用 MIT（见 LICENSE）。Three.js 和 OrbitControls 保留各自 MIT 许可。上肢模型及模型索引按 CC BY-SA 4.0，其他第三方资料不因收录而改为 MIT。见 THIRD_PARTY_NOTICES.md 及随附署名。仅作学习演示，不用于诊断。
