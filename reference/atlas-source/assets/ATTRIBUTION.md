# 人体解剖三维模型来源与使用许可

## 成年男性全身参考

BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International.

使用 BodyParts3D 4.0 的几何、英文名称与结构关系。作者为 Nobutaka Mitsuhashi、Kaori Fujieda、Takuro Tamura、Shoko Kawamoto、Toshihisa Takagi 和 Kousaku Okubo。[官方数据下载](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html) · [数据库现行许可](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) · [原始论文](https://doi.org/10.1093/nar/gkn613)

Human Atlas（ashemag）将网格转换为以米为单位、头足方向沿 Y 轴的格式，并进行三角面简化和法线量化。undergravity 的版本加入了中文检索词。本站保留源网格 ID 与英文名，以简体中文展示部分经调整的标签和分组。应用使用本地数据文件。[上游固定版本](https://github.com/undergravity/human-atlas/tree/d82f3e04602b83cf9a0847fa7497d93a7827e1fe) · [Human Atlas 的 MIT 许可](Human-Atlas-LICENSE.txt)

2,234 个网格属于同一个男性参考模型。有些网格只描述一个器官的一部分，有些结构只有概念条目。肢体周围神经和大型滑膜关节的关节内结构覆盖有限。牙列中的 28 个网格已按英文名修正为恒牙；眼直肌节制韧带、甲状舌骨膜、腰升静脉等名称和部分系统分类也已调整。其他上游中文译名适合辅助查找，可结合源英文名核对。

男性标本中的 FJ1504、FJ1504M 是左右肩胛下肌。根据部件英文名、FMA 编号与模型位置，将两件由骨分类移入肌肉。原始几何保持原坐标。高清网格及可选静态骨面修整的加工与验证见[高清标本记录](../detail/SOURCES.md)。

## 成年女性器官联合参考

Kristen Browne、Heidi Schlehlein，Human Reference Atlas / HuBMAP，*3D Reference Organ Set for United, Female, v1.5*（2023）。本版本用到的联合参考与美国国家医学图书馆 Visible Human Project 有关。作者通过 DataCite 明确登记 CC BY 4.0。[数据 DOI](https://doi.org/10.48539/HBM352.BTSQ.586) · [版本与许可元数据](https://api.datacite.org/dois/10.48539/HBM352.BTSQ.586) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)

 Human Atlas 版本将不同器官参考组织到共同坐标中，并对几何做了顶点合并、简化和法线量化。本站保留 888 个网格及 1,073 个源节点概念，加入了中文检索名，按源节点较具体的身份修正部分展示分组。源英文标签缺失时，使用网格原名中的解剖词。女性参考含乳房、子宫、附件、肾、脑区以及双膝韧带、半月板和关节软骨。四肢、骨骼与肌肉只覆盖部分区域。胎盘与脐带的八个模型作为独立教学参考。源模型有一个编号为第 6 腰椎的网格，应按该模型编号理解。[HRA 参考器官库](https://humanatlas.io/3d-reference-library) · [网格转换版本](https://github.com/undergravity/human-atlas/tree/e6743fa18065e2469dfea58f478d7857464d2545)

## 周围神经与运动系统参考

Z-Anatomy — Gauthier Kervyn 和贡献者，基于 BodyParts3D / The Database Center for Life Science（原 Z-Anatomy 致谢所列 BodyParts3D 版本为 CC BY-SA 2.1 Japan）。Z-Anatomy 及本项目派生的神经肌骨模型文件 atlas-neuro.json 和 neuro-*.bin 按 CC BY-SA 4.0 分发。pernelluvsya 的 atlas-proto 项目从 FBX 转换为 glTF，移除引线，生成本地使用的简化版。[Z-Anatomy 项目](https://github.com/Z-Anatomy/Models-of-human-anatomy) · [源 GLB 与署名](https://github.com/pernelluvsya/atlas-proto/tree/236f3a183108bcccc1f95fda1558be19d7486d00) · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)

本站从上述版本的 NervousSystem100、SkeletalSystem100、Joints100、MuscularSystem100 读取共享坐标、展开实例及镜像变换，转换法线、分块存储网格，过滤单独的肌附着点示意片。骨骼、肌肉、关节和神经来自同一套 Z-Anatomy 模型。该参考单独展示。英文源名保留在网格索引中。

这三套数据各自具有独立坐标、展示范围与作者。切面由三角网格与指定平面的交线重建。组织灰度、骨小梁、微观组织类型及未建模的骨性标志需配合对应的影像、标本或组织切片学习。

### 侧别与显示边界核对

以鼻、眼、成对长骨、盆腔结构等检查了各模型的左右、前后、头足方向。女性联合参考中的 Allen 脑区有 141 对左右源标记，与身体坐标中的相对位置方向相反。女性脑区 282 个网格和两侧子宫圆韧带的中文展示标注“侧别待核”。男性全身参考另有 9 个网格，神经肌骨参考有 2 个颞下颌关节外侧韧带网格有同类标记。复核前学习相应结构的形态和位置时，请保留这一限制。源部件 ID 与源名可追溯。男性、女性全身参考的定位包围盒按简化后实际使用的顶点重新计算。

补校包括脑室与心室的区分、脉络丛与脑室分组、晶状体、尿道海绵体、指与趾、椎间盘及部分肺段血管命名。现有术语修订中包含 201 条男性源记录。[OpenStax 脑室系统](https://openstax.org/books/anatomy-and-physiology-2e/pages/13-3-circulation-and-the-central-nervous-system) · [OpenStax 男性生殖系统](https://openstax.org/books/anatomy-and-physiology-2e/pages/27-1-anatomy-and-physiology-of-the-male-reproductive-system)

### 肝段及器官分组复核

9 个英文名为 Hepatovenous segment 的网格对应 FMA 的肝实质分段，本版归入消化系统。目录保留源英文名与 FMA ID，修订记录保留上游展示分组。肝段涉及肝实质的分区；门静脉分支和肝静脉血管均以各自网格单独表示。常用 Couinaud 分段以门静脉分支供血区为基础，肝静脉提供重要段间标志。FMA15744 的同义词包括 Couinaud hepatic segment VI。源数据中 II–IX 是 8 个编号，其中 VIII 有两块网格，IX 保留该数据源编号。课程的常规 I–VIII 段应结合教材识别，不由模型编号直接推导。[FMA 词条](https://bioportal.bioontology.org/ontologies/FMA/?p=classes&conceptid=http%3A%2F%2Fpurl.org%2Fsig%2Font%2Ffma%2Ffma15744) · [肝分段解剖](https://www.ncbi.nlm.nih.gov/sites/books/NBK557460/)

同时核过男性源模型中的肺段支气管树、心房/心室壁与心腔、乳头肌及肾和输尿管网格。对照时应区分支气管树与肺实质，以及心腔与心肌壁。另校正了咽部肌肉、下鼻甲的展示分组和咽鼓管咽肌的误译。女性模型提供独立的肺段实质及肾分区参考。
