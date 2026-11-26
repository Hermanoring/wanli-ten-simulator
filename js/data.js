/* 万历十年 · 数据层
 * 史实骨架：以《明史》职官志、地理志、食货志、兵志及张居正传为据。
 * 游戏数值：为试玩平衡所作的抽象，不等同于史料统计。
 */
(function (root) {
  'use strict';

  const DB = {
    meta: {
      title: '万历十年',
      subtitle: '帝国治理模拟器',
      version: '0.1.0',
      startYear: 1582,
      startSeason: 0,
      maxTurn: 12,
      maxAp: 3,
      seasons: ['春', '夏', '秋', '冬'],
      disclaimer: '历史基线 + 架空推演。制度、地理与人物依据《明史》等文献；数值、事件分支与部分基层官员为游戏化处理，非史实统计。'
    },

    sources: [
      { id: 'ms72', label: '《明史》卷七十二·职官一', url: 'https://zh.wikisource.org/zh-hans/明史/卷72', note: '内阁、六部、都察院、通政司、大理寺、六科、五军都督府等中央官制与品级。' },
      { id: 'ms75', label: '《明史》卷七十五·职官四', url: 'https://zh.wikisource.org/zh-hans/明史/卷75', note: '布政使司、按察使司、府、州、县、巡检司等地方官制与职掌。' },
      { id: 'ms40', label: '《明史》卷四十·地理一', url: 'https://zh.wikisource.org/zh-hans/明史/卷40', note: '两京十三布政使司、府州县总数、九边重镇。' },
      { id: 'ms41', label: '《明史》卷四十一至四十六·地理志', url: 'https://zh.wikisource.org/zh-hans/明史/卷41', note: '山东、山西、河南、陕西、四川、湖广、浙江、江西、福建、广东、广西、云南、贵州及辽东都司的府州县建置。' },
      { id: 'ms78', label: '《明史》卷七十八·食货二', url: 'https://zh.wikisource.org/zh-hans/明史/卷78', note: '夏税秋粮、里甲均徭、一条鞭法、太仓岁入与京边岁用。' },
      { id: 'ms91', label: '《明史》卷九十一·兵三', url: 'https://zh.wikisource.org/zh-hans/明史/卷91', note: '九边、卫所、募兵、戚继光蓟镇练兵与海防。' },
      { id: 'ms213', label: '《明史》卷二百十三·张居正传', url: 'https://zh.wikisource.org/zh-hans/明史/卷213', note: '考成法、清丈、一条鞭、张居正卒、冯保倒台等。' }
    ],

    factions: [
      { id: 'reform', name: '改革派', short: '改革', color: '#8b5a3c', power: 56, favor: 62, desc: '张居正一系与考成法受益的部院官员。主张课吏、清丈、集中事权。' },
      { id: 'eunuch', name: '内廷', short: '内廷', color: '#6b4c63', power: 52, favor: 48, desc: '司礼监、东厂与内官系统。掌握批红与厂卫，是皇权的延伸，也是独立的权力网络。' },
      { id: 'scholar', name: '清流言官', short: '清流', color: '#4f6b5d', power: 44, favor: 50, desc: '六科、十三道御史与在野士林。以名节、言路和成法为旗号，反对权相与内廷专擅。' },
      { id: 'military', name: '边军将门', short: '边军', color: '#6d5a3a', power: 40, favor: 54, desc: '九边总兵、督抚与京营将门。要求足饷、马市与战功，反对文臣遥制。' },
      { id: 'clan', name: '宗藩勋贵', short: '宗藩', color: '#7a6a58', power: 28, favor: 42, desc: '宗室、勋戚与庄田利益。维护禄米、庄田与世袭特权，是财政与土地改革的阻力。' }
    ],

    regions: [
      {
        id: 'beizhili', name: '北直隶', short: '北直', type: '京师', seat: '顺天府',
        divisions: '八府 · 二直隶州 · 十七属州 · 一百一十六县',
        prefectures: ['顺天', '保定', '河间', '真定', '顺德', '广平', '大名', '永平'],
        census: '顺天府：户10.1万 · 口70.7万（万历六年）',
        points: '610,150 720,140 752,175 742,230 710,270 660,285 618,250 600,200',
        label: { x: 665, y: 205 }, labelSize: 'normal',
        capital: { x: 690, y: 185, name: '京师' },
        stats: { tax: 60, control: 82, unrest: 18, defense: 72, corruption: 38, gentry: 70, welfare: 62, border: 55, coastal: 0 },
        note: '京师所在，六部、都察院与京营云集。北倚燕山，西接宣大，东连蓟辽，是政治与边防的双重中枢。'
      },
      {
        id: 'nanzhili', name: '南直隶', short: '南直', type: '南京', seat: '应天府',
        divisions: '十四府 · 四直隶州 · 十七属州 · 九十七县',
        prefectures: ['应天', '凤阳', '淮安', '扬州', '苏州', '松江', '常州', '镇江', '庐州', '安庆', '太平', '池州', '宁国', '徽州'],
        census: '财赋甲天下，苏松重赋；南京留都六部具焉',
        points: '720,375 780,390 835,355 858,420 835,485 780,515 720,500 690,430',
        label: { x: 770, y: 452 }, labelSize: 'normal',
        capital: { x: 792, y: 438, name: '南京' },
        stats: { tax: 120, control: 78, unrest: 24, defense: 55, corruption: 52, gentry: 88, welfare: 70, border: 18, coastal: 62 },
        note: '留都南京保留六部、都察院等机构；苏松常镇赋税最重，士绅力量亦最强。'
      },
      {
        id: 'shandong', name: '山东', short: '山东', type: '布政使司', seat: '济南府',
        divisions: '六府 · 十五属州 · 八十九县',
        prefectures: ['济南', '兖州', '东昌', '青州', '莱州', '登州'],
        census: '户137.2万 · 口566.4万（万历六年）',
        points: '700,270 742,230 800,255 835,300 830,355 780,390 720,375 690,330',
        label: { x: 765, y: 328 }, labelSize: 'normal',
        stats: { tax: 50, control: 74, unrest: 28, defense: 58, corruption: 45, gentry: 62, welfare: 58, border: 35, coastal: 72 },
        note: '运河纵贯，登莱濒海；辽东都司名义上隶山东布政司，实际由辽东巡抚、总兵统辖。'
      },
      {
        id: 'shanxi', name: '山西', short: '山西', type: '布政使司', seat: '太原府',
        divisions: '四府 · 三直隶州 · 十六属州 · 七十九县',
        prefectures: ['太原', '平阳', '大同', '潞安'],
        census: '户59.6万 · 口531.7万（万历六年）',
        points: '505,165 600,150 618,250 600,310 545,330 495,290 480,230',
        label: { x: 550, y: 242 }, labelSize: 'normal',
        stats: { tax: 35, control: 72, unrest: 26, defense: 62, corruption: 42, gentry: 60, welfare: 54, border: 65, coastal: 0 },
        note: '大同为九边重镇，太原为省城；汾州、泽州、沁州等为直隶州，雁门、宁武、偏头三关屏蔽京畿。'
      },
      {
        id: 'henan', name: '河南', short: '河南', type: '布政使司', seat: '开封府',
        divisions: '八府 · 一直隶州 · 十一属州 · 九十六县',
        prefectures: ['开封', '归德', '彰德', '卫辉', '怀庆', '河南', '南阳', '汝宁'],
        census: '户63.3万 · 口519.4万（万历六年）',
        points: '545,330 600,310 690,330 720,375 690,430 610,445 550,410 520,410',
        label: { x: 610, y: 382 }, labelSize: 'normal',
        stats: { tax: 45, control: 70, unrest: 35, defense: 50, corruption: 52, gentry: 64, welfare: 50, border: 42, coastal: 0 },
        note: '黄河屡决，漕运与河工并重；开封为周王封地，宗藩禄米与庄田问题突出。'
      },
      {
        id: 'shaanxi', name: '陕西', short: '陕西', type: '布政使司', seat: '西安府',
        divisions: '八府 · 二十一属州 · 九十五县',
        prefectures: ['西安', '凤翔', '汉中', '延安', '庆阳', '平凉', '巩昌', '临洮'],
        census: '户39.4万 · 口450.2万（万历六年）',
        points: '360,235 480,205 495,290 545,330 520,410 455,440 395,430 345,360',
        label: { x: 435, y: 325 }, labelSize: 'normal',
        stats: { tax: 30, control: 65, unrest: 38, defense: 58, corruption: 48, gentry: 55, welfare: 45, border: 72, coastal: 0 },
        note: '延绥、宁夏、甘肃、固原四镇环列，三边总督驻固原；边饷转输与河套威胁是长期难题。'
      },
      {
        id: 'sichuan', name: '四川', short: '四川', type: '布政使司', seat: '成都府',
        divisions: '八府 · 六直隶州 · 十五属州 · 一百一十一县；另有土府、土司',
        prefectures: ['成都', '保宁', '顺庆', '夔州', '重庆', '叙州', '龙安', '马湖'],
        census: '户26.3万 · 口310.2万（万历六年）',
        points: '300,400 395,430 455,440 505,470 485,535 430,570 355,560 300,510 275,450',
        label: { x: 385, y: 482 }, labelSize: 'normal',
        stats: { tax: 35, control: 68, unrest: 32, defense: 45, corruption: 50, gentry: 58, welfare: 52, border: 40, coastal: 0 },
        note: '成都平原富庶，川东、川南土司林立；播州杨氏、永宁奢氏等土司仍是潜在变数。'
      },
      {
        id: 'huguang', name: '湖广', short: '湖广', type: '布政使司', seat: '武昌府',
        divisions: '十五府 · 二直隶州 · 十七属州 · 一百零八县',
        prefectures: ['武昌', '汉阳', '黄州', '承天', '德安', '荆州', '襄阳', '郧阳', '长沙', '常德', '衡州', '永州', '宝庆', '辰州', '岳州'],
        census: '户54.1万 · 口439.9万（万历六年）',
        points: '550,410 610,445 690,430 700,500 660,565 590,585 530,540 505,470',
        label: { x: 595, y: 500 }, labelSize: 'normal',
        stats: { tax: 45, control: 72, unrest: 27, defense: 48, corruption: 44, gentry: 66, welfare: 60, border: 45, coastal: 0 },
        note: '“湖广熟，天下足”；武昌为省城，承天有兴都留守司，荆襄山区流民与土司事务交错。'
      },
      {
        id: 'zhejiang', name: '浙江', short: '浙江', type: '布政使司', seat: '杭州府',
        divisions: '十一府 · 一属州 · 七十五县',
        prefectures: ['杭州', '嘉兴', '湖州', '严州', '绍兴', '宁波', '台州', '金华', '衢州', '处州', '温州'],
        census: '户154.2万 · 口515.3万（万历六年）',
        points: '780,515 835,485 865,520 850,570 805,585 770,550',
        label: { x: 810, y: 528 }, labelSize: 'normal',
        stats: { tax: 80, control: 80, unrest: 20, defense: 52, corruption: 46, gentry: 85, welfare: 72, border: 18, coastal: 86 },
        note: '杭嘉湖丝棉、宁波海口、温台海防；士绅与商帮力量雄厚，赋役与海贸矛盾集中。'
      },
      {
        id: 'jiangxi', name: '江西', short: '江西', type: '布政使司', seat: '南昌府',
        divisions: '十三府 · 一州 · 七十七县',
        prefectures: ['南昌', '瑞州', '饶州', '南康', '九江', '广信', '建昌', '抚州', '吉安', '临江', '袁州', '赣州', '南安'],
        census: '户134.1万 · 口585.9万（万历六年）',
        points: '700,500 720,500 770,550 775,600 730,630 675,610 655,555',
        label: { x: 713, y: 556 }, labelSize: 'normal',
        stats: { tax: 55, control: 76, unrest: 24, defense: 40, corruption: 44, gentry: 74, welfare: 64, border: 30, coastal: 0 },
        note: '科举重省，吉安、抚州士人辈出；赣南山区与广东、福建交界，流民与矿盗时有发生。'
      },
      {
        id: 'fujian', name: '福建', short: '福建', type: '布政使司', seat: '福州府',
        divisions: '八府 · 一直隶州 · 五十七县',
        prefectures: ['福州', '建宁', '泉州', '延平', '汀州', '兴化', '邵武', '漳州'],
        census: '户51.5万 · 口173.9万（万历六年）',
        points: '805,585 850,570 875,620 850,675 805,690 780,640 775,600',
        label: { x: 820, y: 625 }, labelSize: 'small',
        stats: { tax: 40, control: 70, unrest: 30, defense: 45, corruption: 50, gentry: 66, welfare: 56, border: 25, coastal: 92 },
        note: '月港海贸繁盛，漳泉海防与倭寇记忆犹新；山多田少，沿海依赖海上贸易。'
      },
      {
        id: 'guangdong', name: '广东', short: '广东', type: '布政使司', seat: '广州府',
        divisions: '十府 · 一直隶州 · 七属州 · 七十五县',
        prefectures: ['广州', '韶州', '南雄', '惠州', '潮州', '肇庆', '高州', '廉州', '雷州', '琼州'],
        census: '户53.1万 · 口504.1万（万历六年）',
        points: '675,610 730,630 780,640 805,690 770,730 700,740 650,705 640,660',
        label: { x: 718, y: 680 }, labelSize: 'normal',
        stats: { tax: 35, control: 68, unrest: 32, defense: 42, corruption: 55, gentry: 62, welfare: 58, border: 35, coastal: 90 },
        note: '广州为唯一保留的市舶司所在；琼州隔海，雷廉多盐场，海贸与海盗并存。'
      },
      {
        id: 'guangxi', name: '广西', short: '广西', type: '布政使司', seat: '桂林府',
        divisions: '十一府 · 四十八州 · 五十县 · 四长官司',
        prefectures: ['桂林', '平乐', '梧州', '柳州', '庆远', '南宁', '思恩', '太平', '思明', '镇安', '浔州'],
        census: '户21.9万 · 口118.6万（万历六年）',
        points: '470,640 520,665 575,650 620,680 605,720 540,735 480,710',
        label: { x: 552, y: 690 }, labelSize: 'small',
        stats: { tax: 20, control: 58, unrest: 45, defense: 40, corruption: 58, gentry: 48, welfare: 42, border: 55, coastal: 25 },
        note: '桂林、梧州为汉官重镇，左右江土司林立；狼兵骁勇，是朝廷征调的重要兵源。'
      },
      {
        id: 'yunnan', name: '云南', short: '云南', type: '布政使司', seat: '云南府',
        divisions: '十九府 · 四十州 · 三十县 · 诸宣慰司',
        prefectures: ['云南', '曲靖', '临安', '澂江', '广西', '广南', '元江', '楚雄', '姚安', '武定', '大理', '鹤庆', '丽江', '永昌', '永宁', '顺宁'],
        census: '户13.6万 · 口147.7万（万历六年）',
        points: '300,560 355,560 470,585 470,700 420,730 345,700 300,640 285,600',
        label: { x: 390, y: 648 }, labelSize: 'normal',
        stats: { tax: 18, control: 55, unrest: 42, defense: 38, corruption: 60, gentry: 42, welfare: 40, border: 62, coastal: 0 },
        note: '黔国公沐氏世镇，土司与卫所并存；银矿、盐井与茶马贸易是财政要害，边徼控制成本高。'
      },
      {
        id: 'guizhou', name: '贵州', short: '贵州', type: '布政使司', seat: '贵阳府',
        divisions: '贵阳等府 · 九州 · 十四县 · 诸长官司',
        prefectures: ['贵阳', '思南', '思州', '镇远', '铜仁', '石阡', '黎平', '都匀', '平越'],
        census: '户4.3万 · 口29.1万（万历六年）',
        points: '470,585 505,540 560,550 590,585 575,650 520,665 470,640',
        label: { x: 525, y: 604 }, labelSize: 'small',
        stats: { tax: 12, control: 52, unrest: 48, defense: 35, corruption: 62, gentry: 40, welfare: 38, border: 58, coastal: 0 },
        note: '地瘠民贫，卫所、土司与流官错杂；朝廷用兵与驿道维系成本极高，是典型的“以少御多”边省。'
      },
      {
        id: 'liaodong', name: '辽东', short: '辽东', type: '都指挥使司', seat: '辽阳',
        divisions: '二十五卫 · 二州（名义隶山东布政司）',
        prefectures: ['辽阳', '广宁', '开原', '沈阳', '金州', '复州', '盖州', '宁远'],
        census: '都司与卫所体制，军民合治；女真、蒙古诸部环伺',
        points: '752,80 860,70 895,110 885,175 850,235 800,255 760,225 748,175 735,130',
        label: { x: 812, y: 165 }, labelSize: 'normal',
        stats: { tax: 10, control: 66, unrest: 30, defense: 78, corruption: 40, gentry: 30, welfare: 45, border: 90, coastal: 55 },
        note: '辽东都司名义上隶山东，实际由辽东巡抚、总兵统辖；李成梁镇辽，宽甸六堡与女真诸部是前线。'
      }
    ],

    offices: [
      { id: 'cabinet_1', name: '内阁首辅', org: '内阁', group: 'central', rank: '正五品（加官可至三公）', influence: 30, defaultHolder: 'zhang_juzheng', note: '票拟中枢，班次居六部上，无宰相之名而有宰相之实。' },
      { id: 'cabinet_2', name: '内阁次辅', org: '内阁', group: 'central', rank: '正五品', influence: 22, defaultHolder: 'zhang_siwei', note: '协理票拟，首辅去位时通常继任。' },
      { id: 'cabinet_3', name: '内阁群辅', org: '内阁', group: 'central', rank: '正五品', influence: 16, defaultHolder: 'shen_shixing', note: '分掌诰敕、实录、经筵等事。' },
      { id: 'eunuch_1', name: '司礼监掌印太监', org: '司礼监', group: 'inner', rank: '正四品（内官）', influence: 28, defaultHolder: 'feng_bao', note: '掌批红，提督东厂，内廷权柄之枢。' },
      { id: 'libu', name: '吏部尚书', org: '吏部', group: 'central', rank: '正二品', influence: 20, defaultHolder: 'shen_yan', note: '掌天下官吏选授、封勋、考课，六部之首。' },
      { id: 'hubu', name: '户部尚书', org: '户部', group: 'central', rank: '正二品', influence: 19, defaultHolder: 'zhou_wang', note: '掌户口、田赋、漕运、盐课与太仓。' },
      { id: 'libu2', name: '礼部尚书', org: '礼部', group: 'central', rank: '正二品', influence: 16, defaultHolder: 'gu_tingzhang', note: '掌礼仪、祭祀、贡举、宗藩与朝贡。' },
      { id: 'bingbu', name: '兵部尚书', org: '兵部', group: 'central', rank: '正二品', influence: 20, defaultHolder: 'lu_bingheng', note: '掌武官选授、军制、舆图、镇戍与征调。' },
      { id: 'xingbu', name: '刑部尚书', org: '刑部', group: 'central', rank: '正二品', influence: 15, defaultHolder: 'xu_huaijin', note: '掌刑名、徒隶、勾覆、关禁，与大理寺、都察院三法司会审。' },
      { id: 'gongbu', name: '工部尚书', org: '工部', group: 'central', rank: '正二品', influence: 14, defaultHolder: 'cui_ruxian', note: '掌营缮、河工、水利、器物与织造。' },
      { id: 'censorate', name: '都察院左都御史', org: '都察院', group: 'censor', rank: '正二品', influence: 18, defaultHolder: 'yang_chengzong', note: '掌纠劾百司、辨明冤枉，与刑部、大理寺为三法司。' },
      { id: 'jizhen', name: '蓟镇总兵官', org: '蓟镇', group: 'military', rank: '无定品（都督/公侯充）', influence: 16, defaultHolder: 'qi_jiguang', note: '拱卫京畿，辖蓟州、永平、山海等关；戚继光练车营、修空心敌台。' },
      { id: 'liaodong', name: '辽东总兵官', org: '辽东镇', group: 'military', rank: '无定品', influence: 17, defaultHolder: 'li_chengliang', note: '镇守辽东，面对土蛮、女真诸部；李成梁以骑战与捣巢著称。' },
      { id: 'xuanfu', name: '宣大总督', org: '宣大', group: 'military', rank: '差遣（常加兵部侍郎/都御史衔）', influence: 15, defaultHolder: 'wang_chongshan', note: '总督宣府、大同军务，九边腹心。' },
      { id: 'river', name: '总理河道', org: '河漕', group: 'central', rank: '差遣（都御史/尚书衔）', influence: 12, defaultHolder: 'pan_jixun', note: '总理黄河、运河治理；潘季驯主“束水攻沙”。' },
      { id: 'nanzhili', name: '应天巡抚', org: '南直隶', group: 'local', rank: '差遣（都御史衔）', influence: 13, defaultHolder: 'liu_shoujie', note: '巡抚苏松常镇，督理粮储与海防。' },
      { id: 'jingying', name: '京营总督', org: '京营', group: 'military', rank: '差遣（公侯/尚书领）', influence: 14, defaultHolder: 'zhao_desheng', note: '掌京营戎政，拱卫京师；营务积弊深重。' }
    ],

    officials: [
      {
        id: 'zhang_juzheng', name: '张居正', style: '叔大', age: 58, faction: 'reform', historical: true,
        ability: 96, integrity: 60, loyalty: 72, officeId: 'cabinet_1',
        titles: ['中极殿大学士', '太师', '江陵张氏'],
        bio: '江陵人，嘉靖二十六年进士。万历元年起为首辅，推行考成法、清丈田亩、一条鞭法，并以戚继光、李成梁守边。万历十年六月卒，赠上柱国、谥文忠，身后遭追夺。',
        trait: '强干任事 · 威权震主'
      },
      {
        id: 'zhang_siwei', name: '张四维', style: '子维', age: 57, faction: 'reform', historical: true,
        ability: 82, integrity: 55, loyalty: 46, officeId: 'cabinet_2',
        titles: ['武英殿大学士', '蒲州张氏'],
        bio: '蒲州人，嘉靖三十二年进士。万历初入阁，张居正卒后一度为首辅，与张居正所荐官员交恶，冯保倒台中起过作用。',
        trait: '机敏善交 · 晋党领袖'
      },
      {
        id: 'shen_shixing', name: '申时行', style: '汝默', age: 48, faction: 'reform', historical: true,
        ability: 84, integrity: 66, loyalty: 56, officeId: 'cabinet_3',
        titles: ['文渊阁大学士', '长洲申氏'],
        bio: '长洲人，嘉靖四十一年状元。万历六年入阁，张居正卒后渐掌阁务，长于调护，后世评为“守成之相”。',
        trait: '温厚圆融 · 善调停'
      },
      {
        id: 'feng_bao', name: '冯保', style: '永亭', age: 60, faction: 'eunuch', historical: true,
        ability: 85, integrity: 35, loyalty: 52, officeId: 'eunuch_1',
        titles: ['司礼监掌印太监', '提督东厂'],
        bio: '深州人，内官出身。隆庆、万历之际与张居正结盟，掌司礼监、提督东厂。万历十年十二月被劾，谪奉御南京，籍其家。',
        trait: '精于内廷 · 贪权好货'
      },
      {
        id: 'qi_jiguang', name: '戚继光', style: '元敬', age: 55, faction: 'military', historical: true,
        ability: 95, integrity: 80, loyalty: 76, officeId: 'jizhen',
        titles: ['蓟镇总兵官', '太子太保', '登州戚氏'],
        bio: '登州人，抗倭名将。隆庆二年总理蓟州、昌平、保定练兵，修空心敌台，练车营、步营、骑营。张居正卒后调广东，万历十五年卒。',
        trait: '练兵无双 · 持重善守'
      },
      {
        id: 'li_chengliang', name: '李成梁', style: '汝契', age: 57, faction: 'military', historical: true,
        ability: 90, integrity: 45, loyalty: 62, officeId: 'liaodong',
        titles: ['辽东总兵官', '宁远伯'],
        bio: '铁岭人，镇辽三十年，善于骑战、捣巢与分化诸部。万历七年封宁远伯。其家族与辽东将门网络盘根错节。',
        trait: '骁勇善战 · 养寇自重'
      },
      {
        id: 'pan_jixun', name: '潘季驯', style: '时良', age: 62, faction: 'scholar', historical: true,
        ability: 88, integrity: 78, loyalty: 62, officeId: 'river',
        titles: ['总理河道', '乌程潘氏'],
        bio: '乌程人，嘉靖二十九年进士。万历初总理河道，主张“筑堤束水、以水攻沙”，治理黄、淮、运交汇。',
        trait: '精于河工 · 持法严明'
      },
      {
        id: 'hai_rui', name: '海瑞', style: '汝贤', age: 69, faction: 'scholar', historical: true,
        ability: 75, integrity: 98, loyalty: 62, officeId: null,
        titles: ['在野', '琼山海氏'],
        bio: '琼山人，举人出身。嘉靖末上《治安疏》，直斥世宗；隆庆间巡抚应天，清丈田亩、打击豪强。万历十年前后家居，万历十三年起南京吏部右侍郎。',
        trait: '刚峰峻洁 · 不近人情'
      },
      {
        id: 'zou_yuanbiao', name: '邹元标', style: '尔瞻', age: 32, faction: 'scholar', historical: true,
        ability: 78, integrity: 92, loyalty: 58, officeId: null,
        titles: ['谪戍', '吉水邹氏'],
        bio: '吉水人，万历五年进士。因上疏反对张居正夺情，廷杖谪戍。张居正卒后复官，后为东林党重要人物。',
        trait: '风节自励 · 锋芒毕露'
      },
      {
        id: 'li_zhi', name: '李植', style: '汝培', age: 34, faction: 'scholar', historical: true,
        ability: 72, integrity: 60, loyalty: 50, officeId: null,
        titles: ['御史', '江都李氏'],
        bio: '江都人，万历八年进士。万历十年后与同官交章劾冯保，是倒冯的重要言官，后亦卷入党争。',
        trait: '敢言敢搏 · 善观风向'
      },
      {
        id: 'zhang_cheng', name: '张诚', style: '—', age: 45, faction: 'eunuch', historical: true,
        ability: 74, integrity: 42, loyalty: 70, officeId: null,
        titles: ['内官', '司礼监'],
        bio: '万历初内官，曾为冯保所恶贬外。冯保倒台后复入，掌司礼监，成为神宗后期倚重的内廷人物。',
        trait: '隐忍伺机 · 忠于皇权'
      },
      {
        id: 'wang_xijue', name: '王锡爵', style: '元驭', age: 49, faction: 'scholar', historical: true,
        ability: 83, integrity: 70, loyalty: 54, officeId: null,
        titles: ['翰林侍讲', '太仓王氏'],
        bio: '太仓人，嘉靖四十一年榜眼。万历初官翰林，张居正夺情时持异议；后官至礼部尚书、首辅。',
        trait: '老成持重 · 善处危局'
      },
      {
        id: 'shen_yan', name: '沈砚', style: '石溪', age: 54, faction: 'scholar', historical: false,
        ability: 78, integrity: 72, loyalty: 62, officeId: 'libu',
        titles: ['吏部尚书', '架空补位'],
        bio: '试玩版虚构补位人物。用以呈现吏部铨选、考功与廷推的运作，不代表真实历史人物。',
        trait: '谨慎守制 · 重资历'
      },
      {
        id: 'zhou_wang', name: '周望', style: '云川', age: 50, faction: 'reform', historical: false,
        ability: 82, integrity: 58, loyalty: 66, officeId: 'hubu',
        titles: ['户部尚书', '架空补位'],
        bio: '试玩版虚构补位人物。长于度支、漕运与盐课，是考成法在财政系统的执行者。',
        trait: '精于会计 · 急于事功'
      },
      {
        id: 'gu_tingzhang', name: '顾廷璋', style: '玉山', age: 58, faction: 'scholar', historical: false,
        ability: 75, integrity: 80, loyalty: 58, officeId: 'libu2',
        titles: ['礼部尚书', '架空补位'],
        bio: '试玩版虚构补位人物。主持礼仪、贡举与宗藩事务，与清流士林关系密切。',
        trait: '恪守礼法 · 爱惜名节'
      },
      {
        id: 'lu_bingheng', name: '陆秉衡', style: '衡之', age: 53, faction: 'reform', historical: false,
        ability: 76, integrity: 55, loyalty: 60, officeId: 'bingbu',
        titles: ['兵部尚书', '架空补位'],
        bio: '试玩版虚构补位人物。熟悉九边军饷与将官铨选，主张“以边将守边”。',
        trait: '晓畅军务 · 立场务实'
      },
      {
        id: 'xu_huaijin', name: '徐怀瑾', style: '慎之', age: 57, faction: 'scholar', historical: false,
        ability: 70, integrity: 74, loyalty: 60, officeId: 'xingbu',
        titles: ['刑部尚书', '架空补位'],
        bio: '试玩版虚构补位人物。持法平允，重视三法司会审与死刑复奏。',
        trait: '持法平允 · 不喜株连'
      },
      {
        id: 'cui_ruxian', name: '崔汝贤', style: '工甫', age: 51, faction: 'reform', historical: false,
        ability: 72, integrity: 66, loyalty: 58, officeId: 'gongbu',
        titles: ['工部尚书', '架空补位'],
        bio: '试玩版虚构补位人物。长于河工、营缮与器造，与潘季驯在治河方案上时有分歧。',
        trait: '精于工程 · 不避繁难'
      },
      {
        id: 'yang_chengzong', name: '杨承宗', style: '维岳', age: 56, faction: 'scholar', historical: false,
        ability: 77, integrity: 85, loyalty: 55, officeId: 'censorate',
        titles: ['左都御史', '架空补位'],
        bio: '试玩版虚构补位人物。掌都察院，主张整肃官邪、广开言路，对厂卫干预司法持保留态度。',
        trait: '风骨峻整 · 不畏权贵'
      },
      {
        id: 'wang_chongshan', name: '王崇山', style: '镇北', age: 55, faction: 'military', historical: false,
        ability: 74, integrity: 60, loyalty: 64, officeId: 'xuanfu',
        titles: ['宣大总督', '架空补位'],
        bio: '试玩版虚构补位人物。久历边镇，熟悉马市、互市与蒙古诸部情势。',
        trait: '熟悉边情 · 主守为主'
      },
      {
        id: 'liu_shoujie', name: '刘守节', style: '介夫', age: 52, faction: 'scholar', historical: false,
        ability: 71, integrity: 76, loyalty: 58, officeId: 'nanzhili',
        titles: ['应天巡抚', '架空补位'],
        bio: '试玩版虚构补位人物。巡抚苏松，面对重赋、士绅与海防三重压力。',
        trait: '清慎勤勉 · 不善权变'
      },
      {
        id: 'zhao_desheng', name: '赵德胜', style: '伯功', age: 49, faction: 'clan', historical: false,
        ability: 65, integrity: 50, loyalty: 68, officeId: 'jingying',
        titles: ['京营总督', '架空补位'],
        bio: '试玩版虚构补位人物。勋戚出身，掌京营，代表勋贵与京营将门的利益。',
        trait: '世故圆滑 · 长于营务'
      }
    ],

    policies: [
      {
        id: 'kaocheng', name: '考成法', category: '吏治', startLevel: 1, maxLevel: 1,
        cost: { ap: 0, silver: 0 }, tone: 'reform',
        summary: '以内阁稽查六科，六科稽查六部，部院稽查抚按；立限考成，误期抵罪。',
        effect: '腐败缓降 · 官心承压 · 皇权增强',
        passive: { corruption: -0.45, officialdom: -0.15, authority: 0.2 },
        history: '万历元年起，张居正“为考成法以责吏治……以大小缓急为限，误者抵罪”。'
      },
      {
        id: 'yitiaobian', name: '一条鞭法', category: '赋役', startLevel: 1, maxLevel: 1,
        cost: { ap: 0, silver: 0 }, tone: 'reform',
        summary: '总括一州县赋役，量地计丁，计亩征银，官为佥募；万历九年尽行。',
        effect: '税基稳定 · 士绅怨望 · 白银依赖',
        passive: { taxMult: 1.04, officialdom: 0.05, corruption: -0.1 },
        history: '《明史·食货志》：“一条鞭法者，总括一州县之赋役……至万历九年乃尽行之。”'
      },
      {
        id: 'qingzhang', name: '续丈田亩', category: '赋役', startLevel: 1, maxLevel: 2,
        cost: { ap: 1, silver: 80 }, tone: 'reform',
        summary: '继续清丈隐田、归并诡寄，把优免与包赔纳入一条鞭。',
        effect: '税基上升 · 士绅反弹 · 短期民扰',
        adopt: { authority: 2, corruption: -2, minxin: -2, reform: 5, scholar: -5, clan: -6, regionAll: { unrest: 3 }, taxBasePct: 0.04 },
        history: '万历六年起清丈天下田亩，万历九年一条鞭法尽行；清丈触动了士绅隐田与优免。'
      },
      {
        id: 'jingcha', name: '举行京察', category: '吏治', startLevel: 0, maxLevel: 1,
        cost: { ap: 1, silver: 30 }, tone: 'reform',
        summary: '京官六年一察：四品以上自陈去留，五品以下考察黜陟。',
        effect: '腐败下降 · 官心震荡 · 派系重组',
        adopt: { corruption: -5, officialdom: -3, authority: 2, reform: 2, scholar: -2, clan: -1 },
        history: '《明史·职官志》：京官六年一察，察以巳亥年；四品以上自陈，五品以下考察。'
      },
      {
        id: 'kaihai', name: '整顿市舶', category: '财政', startLevel: 0, maxLevel: 1,
        cost: { ap: 1, silver: 60 }, tone: 'pragmatic',
        summary: '以广东市舶司为主体，规范抽分、牙行与海防，弛部分海禁。',
        effect: '关税增加 · 沿海活跃 · 士林争议',
        adopt: { silver: 70, minxin: 2, corruption: 1, reform: 2, scholar: -3, regionIds: ['guangdong', 'fujian', 'zhejiang'], region: { taxBasePct: 0.05, coastal: 2 } },
        history: '嘉靖元年罢福建、浙江市舶司，惟存广东；隆庆以后月港开海，海贸渐盛。'
      },
      {
        id: 'bianbei', name: '整饬九边', category: '军事', startLevel: 0, maxLevel: 1,
        cost: { ap: 2, silver: 120 }, tone: 'military',
        summary: '补饷、修台、练兵，优先蓟辽与宣大；以戚继光、李成梁旧法整军。',
        effect: '军心上升 · 边患下降 · 财政承压',
        adopt: { army: 6, border: -8, authority: 2, military: 8, reform: -1, silver: -20, regionIds: ['liaodong', 'beizhili', 'shanxi'], region: { defense: 5, unrest: -2 } },
        history: '九边东起鸭绿、西抵嘉峪；戚继光镇蓟、李成梁镇辽，万历初边境相对安静，但军饷与马市成本巨大。'
      },
      {
        id: 'hegong', name: '修治河漕', category: '河工', startLevel: 0, maxLevel: 1,
        cost: { ap: 1, silver: 90 }, tone: 'pragmatic',
        summary: '支持潘季驯“筑堤束水、以水攻沙”，并疏浚运口，保全漕粮。',
        effect: '漕粮增加 · 民心回暖 · 河工腐败风险',
        adopt: { grain: 80, minxin: 3, corruption: -1, scholar: 2, regionIds: ['nanzhili', 'shandong', 'henan'], region: { welfare: 4, taxBasePct: 0.02 } },
        history: '万历初潘季驯总理河道，主张“筑堤束水、以水攻沙”，治理黄淮运交汇。'
      },
      {
        id: 'neifu', name: '发内帑赈灾', category: '民生', startLevel: 0, maxLevel: 1,
        cost: { ap: 1, inner: 60 }, tone: 'benevolent',
        summary: '皇帝出内帑银，遣官赈济灾伤，免被灾州县部分起运。',
        effect: '民心上升 · 内廷不满 · 皇权加分',
        adopt: { minxin: 6, authority: 3, corruption: -1, eunuch: -4, scholar: 4 },
        history: '内帑为皇帝私财；万历后期神宗吝于发帑，成为言官批评的焦点。试玩版允许提前做出不同选择。'
      },
      {
        id: 'yanlu', name: '广开言路', category: '政治', startLevel: 0, maxLevel: 1,
        cost: { ap: 1, silver: 0 }, tone: 'scholar',
        summary: '召还被谪言官，恢复六科封驳与御史巡按，宽弛文字之禁。',
        effect: '清流归心 · 内廷受压 · 皇权短期削弱',
        adopt: { scholar: 8, eunuch: -5, corruption: -1, authority: -2, officialdom: 2 },
        history: '张居正柄国时言路受抑；其卒后，被谪诸臣渐次起复，言路复开，党争亦随之而起。'
      },
      {
        id: 'zongfan', name: '裁抑宗藩', category: '财政', startLevel: 0, maxLevel: 1,
        cost: { ap: 1, silver: 40 }, tone: 'reform',
        summary: '核减远支宗室禄米，清理王府庄田与占役，把部分禄粮折银。',
        effect: '财政减负 · 宗藩怨望 · 礼法争议',
        adopt: { silver: 50, clan: -10, authority: 1, scholar: 2, minxin: 2, legitimacy: -3, regionAll: { unrest: 2 } },
        history: '宗室人口繁衍，禄米成为巨大财政负担；张居正未及大规模裁革，后世亦屡议屡阻。'
      }
    ],

    events: [
      {
        id: 'zhang_death', turn: 2, title: '元辅张居正薨', kicker: '万历十年六月二十日 · 京师',
        body: '内阁首辅张居正病逝，年五十八。自万历元年以来的考成、清丈、一条鞭诸法，皆出其手；戚继光、李成梁之任用亦得其支持。朝野震悼，言官已开始窥测风向。',
        choices: [
          {
            label: '追赠太师、谥文忠；诏令“考成法如故”',
            result: '你以师礼待元辅，保留其新政骨架。改革派暂得安定，清流则记下了这笔账。',
            effects: { authority: 3, officialdom: 1, reform: 8, scholar: -4, corruption: -1 }
          },
          {
            label: '清算张党，起复被贬言官',
            result: '你借言官之力清洗张氏旧部，朝局为之一变。改革派元气大伤，言路由此复开。',
            effects: { authority: -2, reform: -12, scholar: 10, corruption: 3, officialdom: -4 }
          },
          {
            label: '秘不发丧，先调边镇入卫',
            result: '你封锁消息，密调蓟辽兵马入卫。京城无事，但“天子疑大臣”的阴影笼罩朝堂。',
            effects: { authority: -4, military: 5, border: -3, scholar: -6, minxin: -2 }
          }
        ]
      },
      {
        id: 'fengbao', turn: 4, title: '冯保倒台', kicker: '万历十年十二月 · 司礼监',
        body: '御史李植等交章弹劾司礼监掌印冯保“挟诈通奸、僭侈贪横”。冯保掌批红、提督东厂，又与张居正结盟多年。现在，弹章摆在你的御案上。',
        choices: [
          {
            label: '籍没冯保，谪奉御南京',
            result: '你下旨籍没冯保家产，内廷震动。抄没所得充入内帑，司礼监暂由张诚掌事。',
            effects: { authority: 4, inner: 80, eunuch: -12, scholar: 5, corruption: -2 }
          },
          {
            label: '保全冯保，令其致仕',
            result: '你念旧情，仅令冯保致仕。内廷感恩，言官不满，厂卫旧网仍在。',
            effects: { authority: -2, eunuch: 8, scholar: -5, corruption: 2 }
          },
          {
            label: '留冯保牵制言官',
            result: '你留用冯保，以厂卫压制弹章。内廷权势更盛，朝臣侧目。',
            effects: { authority: 1, eunuch: 12, scholar: -9, corruption: 3, officialdom: -2 }
          }
        ]
      },
      {
        id: 'liaodong_raid', turn: 5, title: '辽东塘报', kicker: '万历十一年春 · 广宁',
        body: '辽东塘报称土蛮部众窥边，李成梁请率精骑出塞捣巢；蓟镇戚继光亦请增火器、修敌台。兵部担心两面用兵，户部则先问粮饷何在。',
        choices: [
          {
            label: '准李成梁出击，先发制人',
            result: '辽东铁骑出塞，斩获甚众，但也损耗马匹与粮饷。边镇士气大振。',
            effects: { border: -5, army: 2, military: 6, silver: -40, grain: -50, authority: 2 }
          },
          {
            label: '固守九边，增修敌台',
            result: '你令戚继光、李成梁严守边墙，增修敌台。边境暂无大警，但军费继续攀升。',
            effects: { border: -2, army: 3, military: 3, silver: -60, defenseAll: 2 }
          },
          {
            label: '开马市抚赏，暂缓兵锋',
            result: '你以马市与抚赏羁縻诸部，边费暂省。部分边将认为示弱，军心略挫。',
            effects: { border: 2, army: -2, military: -4, silver: 30, minxin: 1, authority: -1 }
          }
        ]
      },
      {
        id: 'jiangnan_flood', turn: 6, title: '江南大水', kicker: '万历十一年夏 · 苏松',
        body: '苏、松、常、镇四府大水，田庐被淹，漕粮受阻。应天巡抚请蠲免、请赈济；户部则担心太仓岁入不足。你面前是三份互相冲突的奏疏。',
        choices: [
          {
            label: '蠲免被灾州县，发仓赈济',
            result: '你下诏蠲免部分起运，开仓赈济。江南民心稍安，太仓收入受损。',
            effects: { minxin: 6, grain: -100, silver: -30, scholar: 4, officialdom: 2 }
          },
          {
            label: '折银征收，限期完纳',
            result: '你令受灾州县折银完纳，不许拖延。国库保住了，江南士绅与百姓怨声载道。',
            effects: { silver: 60, minxin: -6, scholar: -5, unrestAll: 3, corruption: 1 }
          },
          {
            label: '遣科道官勘灾，先勘后赈',
            result: '你派科道官实地勘灾，程序周备，但灾民等不及。官员称你谨慎，民间称你迟缓。',
            effects: { minxin: -2, corruption: -1, officialdom: 2, scholar: 1, grain: -30 }
          }
        ]
      },
      {
        id: 'yanlu_open', turn: 8, title: '言路求开', kicker: '万历十一年秋 · 六科廊',
        body: '被张居正贬谪的言官陆续上疏，请求复官、宽刑、恢复封驳。六科给事中联名请“还言路于公论”。内廷则提醒你：言官一开，弹章将无日无之。',
        choices: [
          {
            label: '起复被谪言官，恢复封驳',
            result: '你准言官复职，六科封驳渐复。清流归心，但弹章很快指向内廷与张党旧部。',
            effects: { scholar: 10, eunuch: -6, authority: -2, officialdom: 3, corruption: -2 }
          },
          {
            label: '只复官，不授实权',
            result: '你给被谪者官复原职，却不令其掌科道。清流略感失望，内廷亦无大损。',
            effects: { scholar: 4, eunuch: -1, authority: 1, officialdom: 1 }
          },
          {
            label: '维持现状，压制言路',
            result: '你驳回联名疏，重申“言官不得挟私攻讦”。内廷称快，士林寒心。',
            effects: { scholar: -9, eunuch: 6, authority: 2, corruption: 2, officialdom: -2 }
          }
        ]
      },
      {
        id: 'jingcha_event', turn: 10, title: '京察之年', kicker: '万历十二年 · 吏部',
        body: '六年一度的京察将至。吏部与都察院会商，四品以上自陈去留，五品以下考察黜陟。各派都在递条子，太仓的银子却只够再撑两季。',
        choices: [
          {
            label: '严察不职，裁汰冗官',
            result: '你支持吏部严察，一批冗官落马。官场震动，财政略纾，但被黜者怨望。',
            effects: { corruption: -6, officialdom: -4, silver: 40, authority: 2, clan: -2, scholar: 2 }
          },
          {
            label: '只黜贪酷，不问党附',
            result: '你把京察限定在贪酷不法，避免党争扩大。官心稍安，腐败问题只解决了一半。',
            effects: { corruption: -3, officialdom: 1, authority: 1, scholar: 1 }
          },
          {
            label: '留中不发，保全人心',
            result: '你把京察奏疏留中，暂不处置。各派都松了口气，吏治却继续废弛。',
            effects: { corruption: 4, officialdom: 2, authority: -2, scholar: -3 }
          }
        ]
      }
    ],

    officeRows: [
      { group: 'central', org: '内阁', name: '中极殿/建极殿/文华殿/武英殿/文渊阁/东阁大学士', rank: '正五品', duty: '献替可否，奉陈规诲，点检题奏，票拟批答；班次嘉靖以后列六部上。', note: '无宰相之名，有宰相之实；内阁之拟票不得不决于内监之批红。' },
      { group: 'central', org: '吏部', name: '尚书 / 左右侍郎', rank: '正二品 / 正三品', duty: '掌天下官吏选授、封勋、考课之政令；文选、验封、稽勋、考功四司。', note: '六部之首，铨衡重地。' },
      { group: 'central', org: '户部', name: '尚书 / 左右侍郎', rank: '正二品 / 正三品', duty: '掌天下户口田赋之政令；十三清吏司分省兼领两京、边镇粮饷、盐课钞关。', note: '太仓银库、内承运库、漕运皆系于此。' },
      { group: 'central', org: '礼部', name: '尚书 / 左右侍郎', rank: '正二品 / 正三品', duty: '掌礼仪、祭祀、宴飨、贡举、宗藩、朝贡；仪制、祠祭、主客、精膳四司。', note: '成弘以后多以翰林儒臣为之。' },
      { group: 'central', org: '兵部', name: '尚书 / 左右侍郎', rank: '正二品 / 正三品', duty: '掌武卫官军选授、简练、舆图、军制、城隍、镇戍、征讨；武选、职方、车驾、武库四司。', note: '五军都督府掌军籍，兵部掌调发，内外相维。' },
      { group: 'central', org: '刑部', name: '尚书 / 左右侍郎', rank: '正二品 / 正三品', duty: '掌天下刑名、徒隶、勾覆、关禁；十三清吏司分省。', note: '与都察院、大理寺为三法司；死刑三覆奏。' },
      { group: 'central', org: '工部', name: '尚书 / 左右侍郎', rank: '正二品 / 正三品', duty: '掌营缮、虞衡、都水、屯田；宫殿、陵寝、城郭、河工、器造。', note: '河工与织造是财政与民力的双重黑洞。' },
      { group: 'censor', org: '都察院', name: '左/右都御史、副都御史、佥都御史', rank: '正二品 / 正三品 / 正四品', duty: '纠劾百司，辨明冤枉，提督各道；十三道监察御史分理各省。', note: '巡按御史代天子巡狩，品卑权重。' },
      { group: 'censor', org: '六科', name: '都给事中 / 左右给事中 / 给事中', rank: '正七品 / 从七品', duty: '掌侍从、规谏、补阙、拾遗，稽察六部百司，封驳诏敕。', note: '官卑而权要，张居正考成法以六科为稽查枢纽。' },
      { group: 'censor', org: '通政使司', name: '通政使 / 左右通政 / 参议', rank: '正三品 / 正四品 / 正五品', duty: '掌受内外章疏、敷奏封驳之事。', note: '天下奏章由此入，是信息中枢。' },
      { group: 'censor', org: '大理寺', name: '卿 / 左右少卿 / 寺丞', rank: '正三品 / 正四品 / 正五品', duty: '掌审谳平反刑狱之政令，与刑部、都察院会审。', note: '三法司之一，死刑复奏的关键环节。' },
      { group: 'central', org: '翰林院', name: '学士 / 侍读学士 / 侍讲学士 / 修撰 / 编修 / 检讨', rank: '正五品 / 从五品 / 正六品 / 从六品 / 正七品 / 从七品', duty: '掌制诰、史册、文翰、经筵、侍讲，备天子顾问。', note: '非进士不入翰林，非翰林不入内阁。' },
      { group: 'central', org: '国子监', name: '祭酒 / 司业', rank: '从四品 / 正六品', duty: '掌国学诸生训导之政令。', note: '科举之外的最高学府。' },
      { group: 'central', org: '太常寺', name: '卿 / 少卿', rank: '正三品 / 正四品', duty: '掌祭祀礼乐、郊庙社稷陵寝之事。', note: '礼制与皇权合法性的仪式核心。' },
      { group: 'central', org: '五军都督府', name: '左/右都督、都督同知、都督佥事', rank: '正一品 / 从一品 / 正二品', duty: '分领在京卫所及在外都司卫所，掌军籍与操练；征调之令出于兵部。', note: '明初军权分立，后渐为文臣督抚所制。' },
      { group: 'inner', org: '司礼监', name: '掌印太监 / 秉笔太监 / 随堂太监', rank: '正四品（内官）', duty: '掌批红、传奉、内廷文书；提督东厂，监视百官。', note: '内阁票拟、司礼监批红，是明代中枢的实际双轨。' },
      { group: 'local', org: '总督 / 巡抚', name: '总督 / 巡抚', rank: '差遣，无定品；常加都御史、兵部侍郎衔', duty: '总督军务、巡抚地方，因事而设，后期渐成地方最高长官。', note: '三司之上又叠一层督抚，是明代地方体制的重要变化。' },
      { group: 'local', org: '承宣布政使司', name: '左/右布政使、参政、参议', rank: '从二品 / 从三品 / 从四品', duty: '掌一省之政，承流宣播，考核府州县，督理贡赋役。', note: '与按察使司、都指挥使司并称三司。' },
      { group: 'local', org: '提刑按察使司', name: '按察使、副使、佥事', rank: '正三品 / 正四品 / 正五品', duty: '掌一省刑名按劾，纠官邪，戢奸暴，平狱讼；分道巡察。', note: '兵备、提学、巡海、清军等道多由此出。' },
      { group: 'local', org: '都指挥使司', name: '都指挥使、同知、佥事', rank: '正二品 / 从二品 / 正三品', duty: '掌一方军政，统卫所，听五军都督府与兵部调遣。', note: '明中叶后卫所废弛，军权渐移督抚、总兵。' },
      { group: 'local', org: '府', name: '知府、同知、通判、推官', rank: '正四品 / 正五品 / 正六品 / 正七品', duty: '知府掌一府之政，宣风化、平狱讼、均赋役；同知、通判分掌清军、巡捕、管粮、水利等。', note: '府是省与州县之间的骨干层级。' },
      { group: 'local', org: '州', name: '知州、同知、判官', rank: '从五品 / 从六品 / 从七品', duty: '掌一州之政；直隶州视府，属州视县，品秩相同。', note: '州有直隶州与属州之别。' },
      { group: 'local', org: '县', name: '知县、县丞、主簿、典史', rank: '正七品 / 正八品 / 正九品 / 未入流', duty: '知县掌一县之政，赋役、养老、祀神、贡士、读法、保甲、缉捕、狱讼皆躬亲。', note: '“皇权不下县”的实际边界，依赖里甲、士绅与宗族。' },
      { group: 'local', org: '巡检司 / 驿', name: '巡检、驿丞', rank: '从九品 / 未入流', duty: '巡检缉捕盗贼、盘诘奸伪；驿丞典邮传迎送。', note: '基层治安与交通网络的末梢。' },
      { group: 'military', org: '总兵官', name: '总兵官、副总兵、参将、游击、守备', rank: '无定品，多以都督、公侯伯或都指挥充', duty: '镇守一方，统辖营兵；总兵为镇守，副总兵协守，参将分守，游击往来防禦。', note: '九边以总兵为核心，文臣督抚节制。' },
      { group: 'military', org: '卫所', name: '指挥使、指挥同知、指挥佥事、千户、百户', rank: '正三品 / 从三品 / 正四品 / 正五品 / 正六品', duty: '掌卫所军籍、屯田、操练与守御；世官世袭。', note: '明初二百七十余万军额，中叶后逃亡、占役严重。' }
    ],

    slg: {
      commands: 3,
      fronts: [
        { id: 'liaodong', name: '辽东镇', x: 835, y: 168, commander: '李成梁', troops: 8.6, enemy: 7.8, supply: 68, fort: 55, note: '土蛮、女真诸部；宽甸六堡为前哨。' },
        { id: 'jizhen', name: '蓟镇', x: 738, y: 248, commander: '戚继光', troops: 10.4, enemy: 5.2, supply: 82, fort: 88, note: '拱卫京畿；空心敌台与车营为骨干。' },
        { id: 'xuanfu', name: '宣大', x: 585, y: 250, commander: '王崇山', troops: 7.2, enemy: 5.6, supply: 64, fort: 62, note: '宣府、大同两镇；马市与边墙并重。' },
        { id: 'yulin', name: '延绥', x: 462, y: 338, commander: '—', troops: 5.8, enemy: 4.9, supply: 55, fort: 58, note: '河套威胁；榆林为重镇。' },
        { id: 'ningxia', name: '宁夏', x: 402, y: 302, commander: '—', troops: 4.6, enemy: 4.1, supply: 52, fort: 60, note: '贺兰山与黄河防线；饷道遥远。' },
        { id: 'guyuan', name: '固原', x: 388, y: 372, commander: '—', troops: 5.1, enemy: 4.3, supply: 50, fort: 57, note: '三边总督驻地；控扼河套与陇右。' }
      ]
    }
  };

  root.DB = DB;
  if (typeof module !== 'undefined' && module.exports) module.exports = DB;
})(typeof window !== 'undefined' ? window : globalThis);
