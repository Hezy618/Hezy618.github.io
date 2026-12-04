# 星际野地 · Wild Meridian

在仓库根目录运行 `python3 -m http.server 8000`，打开 `http://localhost:8000/deep-space/`。支持 WebGL 的桌面浏览器和触屏界面。进度保存在当前浏览器。

- 新远征可从赤脊星或翡翠幕的岚栖城出发。旧存档可用星图前往翡翠幕，在勘察区着陆，沿雷达的岚栖城标记进入市集，靠近绫翅族居民按 E 交谈。
- 夜汐的城邦分布在不同经纬度。弦港自治领位于北极，铁潮工邦位于东部裂谷，镜岬联邦位于南半球。弦港 P01、铁潮堡 F02、镜岬 M03 均可飞抵、着陆和离舱。不同城邦之间用航空路线连接。
- 三座城市的高层地标可在街区图中设为步行目标。弦港的翅脉塔约 149 米，铁潮堡的悬炉塔约 163 米，镜岬的折光塔约 138 米。
- 夜汐的泊位与街道按场平标高修建，外围填坡逐渐接回原生岩地。沿接驳道可以步行出城，街区图上标有对应路段。
- 弦港的街道分向西湾与东脊，铁潮堡的加工区沿裂谷错开，镜岬的观测径围绕岩坡分岔。街区图按实际路网连接泊位和地标。
- 着陆后按 M 打开附近路线图。可切换「星球全图」和「星系图」。夜汐的城邦卡片可设置具体泊位为巡航目标。进入城邦后，可在街区图设置步行地标，关闭地图后，地标会出现在 HUD 和雷达。
- V 切换第一和第三人称，步行与驾驶分别记忆视角。步行时按住 Tab 用鼠标指向装备，松开确认。也可在转盘按 1、2、3 选择空手、脉冲激光或离子枪，Esc 取消。左键发射，停火后电容回充。触屏可点视角、装备、发射按钮。
- 按 Q 扫描，E 采集矿藏或记录附近物种，J 打开生物图鉴。行星地表附近会加载当地植被和动物。B 打开蓝图，选择建筑后用 E 放置。先建基地信标，再放太阳能阵列和制造工坊。靠近已供电的工坊可冶炼和合成燃料。
- 靠近飞船后按 F 入座，再按 F 预热引擎并垂直起飞。预热时空格可取消起飞。W/S 推进，A/D 侧移，R/C 升降，Shift 增推，空格制动。近地时可以调节下降速度，落地后等起落架承重结束，再按 E 离舱。
- M 选定目的地后启动巡航，飞船会连续完成上升、深空转移、捕获与再入，在着陆区上空等待接管。F 或空格可随时结束巡航。按住 C 进场，飞船在低空自动放下起落架。四颗星球均可绕行和着陆。
- 翡翠幕的巡航落点上空有随高度渐变的大气与云层。低速着陆后可沿着草地间的步道进入灯冠树谷地。贴地草和野花按距离加载，离开地表后卸载。
- 在星图中选择弧港航站，巡航到进场灯标附近后，保持低速并按 E 请求靠泊。停稳后按 E 离船。沿地灯穿过机库和气闸可抵达交易大厅，靠近人员后按 E 交谈。返回泊位后按 F 登船，再按 F 离港。
- 交易大厅可以出售矿物、购买燃料，也可以领取货运合同。到着陆区附近找地表勘察员核验货单，备齐矿物后返回弧港结算。也可沿观景廊看往来货船和附近的星球。
- I 打开货舱，可在船上或船旁加注已储备的燃料。舱内或靠近飞船可补给，供电后的居住舱也能恢复宇航服能源。
- 鼠标可锁定观察，浏览器未授权时可按住画面拖动。触屏长按方向或升降键，使用屏幕按钮采集和登船。

地形与三维设备由网页内程序化生成。地表材质采用 Poly Haven 的 CC0 [Dry Ground Rocks](https://polyhaven.com/a/dry_ground_rocks)、[Gray Rocks](https://polyhaven.com/a/gray_rocks) 与 [Aerial Grass Rock](https://polyhaven.com/a/aerial_grass_rock) 扫描，并叠加程序化分层。游戏包含自有宇航服模型和随附的 MIT Three.js。

夜汐道路的沥青采用 Poly Haven 的 CC0 扫描 [Worn Asphalt](https://polyhaven.com/a/worn_asphalt)。地形着色器将路面、压实碎石和裸岩混合，保留弦港湿路面反射。城市的混凝土与卷闸使用 [Concrete Panels](https://polyhaven.com/a/concrete_panels) 和 [Rusty Metal Shutter](https://polyhaven.com/a/rusty_metal_shutter)，随城市加载。

弦港城增加了 [Rusty Painted Metal](https://polyhaven.com/a/rusty_painted_metal) 和 [Painted Concrete 02](https://polyhaven.com/a/painted_concrete_02)。城市扫描的环境遮蔽、粗糙度与金属度打包为 ORM 贴图。宇航服两种视角共用 [Stretch Poplin](https://polyhaven.com/a/stretch_poplin) 和 [Leather White](https://polyhaven.com/a/leather_white) 的法线、粗糙度与纹理细节。

弦港收分塔楼的基础、幕墙和楼层外圈由同一套截面生成。高楼使用独立的玻璃窗格、窗框、设备层百叶与涂层金属材质。

悬轨站台、检修盖板和排水槽补用了 Poly Haven 的 CC0 [Metal Plate](https://polyhaven.com/a/metal_plate) 和 [Dirty Tiles](https://polyhaven.com/a/dirty_tiles)。
