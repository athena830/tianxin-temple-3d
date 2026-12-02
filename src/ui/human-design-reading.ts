import type { HumanDesignCenter, HumanDesignChart } from '../game/human-design-engine'
import { HD_GATES_KNOWLEDGE } from '../data/human-design-knowledge'

export interface OriginalChannelReading {
  channelKey: string
  name: string
  gates: [number, number]
  centers: [HumanDesignCenter, HumanDesignCenter]
  theme: string
  dailyFlow: string
  suitableDirections: string
  gentleReminder: string
}

export interface OriginalHangingGate {
  gate: number
  name: string
  center: HumanDesignCenter
  gentleInsight: string
  resonanceVibe: string
}

export interface OriginalCentersReading {
  definedCount: number
  openCount: number
  definedCenters: Array<{
    name: HumanDesignCenter
    naturalStability: string
    naturalGifts: string
    balanceNote: string
  }>
  openCenters: Array<{
    name: HumanDesignCenter
    openAntenna: string
    intakeNoticing: string
    boundaryPractice: string
  }>
  hangingGatesCount: number
  hangingGates: OriginalHangingGate[]
  hangingMetaphor: string
}

export interface OriginalCoreRhythm {
  type: string
  strategy: string
  authority: string
  profile: string
  profileTitle: string
  energyRhythm: string
  decisionClarity: string
  relationshipObservation: string
  balanceReminder: string
}

export interface OriginalPlanetaryPoint {
  body: string
  gate: number
  line: number
  gateName: string
  lifePrompt: string
}

export interface OriginalCrossReading {
  crossTypeTitle: string
  crossName: string
  coreTheme: string
  dailyPractice: string
  sunPoint: OriginalPlanetaryPoint
  earthPoint: OriginalPlanetaryPoint
  moonPoint: OriginalPlanetaryPoint
  northNodePoint: OriginalPlanetaryPoint
  southNodePoint: OriginalPlanetaryPoint
}

function channelKey(gates: [number, number]): string {
  return gates[0] < gates[1] ? `${gates[0]}-${gates[1]}` : `${gates[1]}-${gates[0]}`
}

function getGateInfo(gateNum: number) {
  return HD_GATES_KNOWLEDGE.find(g => g.gate === gateNum)
}

/** 靈光市集原創 36 條通道覺察字典（溫和、生活化、重覺察與發揮方向） */
const ORIGINAL_CHANNEL_DICT: Record<
  string,
  {
    name: string
    theme: string
    dailyFlow: string
    suitableDirections: string
    gentleReminder: string
  }
> = {
  '64-47': {
    name: '記憶沉澱與悟性通道',
    theme: '將過往歷練與生命片段，轉化為深層洞見的溫和智慧。',
    dailyFlow: '腦中常自然浮現過去的畫面或回憶片段，喜歡從點滴生活故事中品味因果與脈絡。',
    suitableDirections: '敘事寫作、影像敘事、心靈沉澱、文化故事提煉與陪伴傾聽。',
    gentleReminder: '回憶湧現時靜靜體會即可，不急著為過去的每一件事找出即刻解答。',
  },
  '61-24': {
    name: '思維探索與頓悟通道',
    theme: '對生命深處的運作與未知真理，保有天然純粹的探求心。',
    dailyFlow: '喜歡安靜閱讀或漫想，常在某個放鬆的瞬間感受到豁然開朗的靈感火花。',
    suitableDirections: '原創思考、哲思寫作、基礎研究、深度對談與啟發性分享。',
    gentleReminder: '思考本身就是一種享受，不必勉強自己將所有靈感都立刻證明給他人看。',
  },
  '63-4': {
    name: '理路求真與驗證通道',
    theme: '以嚴謹而客觀的視角，細緻梳理問題的核心與可能性。',
    dailyFlow: '對未經驗證的說法自帶敏銳觀察，習慣先查證根據，再推導出可行路徑。',
    suitableDirections: '系統除錯、資料分析、流程規劃、專業審核與邏輯教育。',
    gentleReminder: '嚴謹適合用於客觀事物，在人際日常相處中，多留一點隨性與包容。',
  },
  '43-23': {
    name: '獨特洞見與簡練表達通道',
    theme: '跳脫慣性框架，以出人意料的清澈觀點點出事情本質。',
    dailyFlow: '往往能看見別人忽略的角度，當心境放鬆時，能用三言兩語點醒盲點。',
    suitableDirections: '概念設計、顧問解題、精煉講授、原創寫作與觀念傳播。',
    gentleReminder: '遇到合適的談話氛圍或有人真誠求教時再開口，你的洞察更能被好好珍惜。',
  },
  '11-56': {
    name: '生動見聞與好奇漫遊通道',
    theme: '用生動的情節點亮他人的好奇心，分享生活中的吉光片羽。',
    dailyFlow: '善於把枯燥的經驗說成引人入勝的故事，常在旅行與閱讀中汲取靈感。',
    suitableDirections: '文化傳播、導覽主持、生活專欄、演說分享與品牌策劃。',
    gentleReminder: '分享旨在點燃想像，不必把聊到的每個有趣點子都當成非立刻實踐不可的負擔。',
  },
  '17-62': {
    name: '結構思維與細節落實通道',
    theme: '將龐雜無序的想法，整理成條理分明、清晰好行的架構。',
    dailyFlow: '看事情容易一眼看出順序與脈絡，能把大目標拆解成踏實的執行步驟。',
    suitableDirections: '專案管理、流程設計、組織規劃、實務教學與制度建立。',
    gentleReminder: '條理是為了讓事情好推進，記得留出彈性，接納計畫中的微調與驚喜。',
  },
  '16-48': {
    name: '專注打磨與深度才華通道',
    theme: '願意在一件事上細緻琢磨，讓手藝在時間淬鍊中自然純熟。',
    dailyFlow: '面對熱衷的領域能長久沉浸打底，對技術細節與品質有自然的堅持。',
    suitableDirections: '專業手藝、深層技術、樂器藝術、精密實務與專家型工作。',
    gentleReminder: '信任自己日積月累的底蘊，放下對「永遠不夠好」的過度挑剔。',
  },
  '20-57': {
    name: '當下感知與警醒通道',
    theme: '在瞬息萬變的環境中，依憑當下的身體直覺保持清晰感知。',
    dailyFlow: '對周遭環境的聲音、氣氛與微妙轉變非常敏銳，能在關鍵一刻靈活反應。',
    suitableDirections: '現場協調、安全風控、直覺導航、危機應對與身心調研。',
    gentleReminder: '直覺在當下最清晰；事後不用讓大腦過度反芻猜測，相信身體的即時判斷。',
  },
  '20-10': {
    name: '自在醒覺與真實表達通道',
    theme: '以不刻意迎合的從容姿態，在日常行動中活出真實的自己。',
    dailyFlow: '言行舉止自帶樸實的坦蕩感，重視發自內心的喜愛，不願勉強做作。',
    suitableDirections: '個人風格建立、生活美學倡導、生命陪伴與真實影響力引領。',
    gentleReminder: '好好安住在自己的步調裡，你的自在本身就是對身邊人最好的啟發。',
  },
  '20-34': {
    name: '即知即行與專注推進通道',
    theme: '當內心真正感應時，能以輕快俐落的速度投入並高效完成。',
    dailyFlow: '做事討厭拖拉，在熱愛的事物上專注力極高，往往在不知不覺中完成許多進度。',
    suitableDirections: '自主創業、專案突破、多面向開拓、現場實踐與高自主領域。',
    gentleReminder: '給身體安排適度的喝水與伸展，在忙碌節奏中隨時給自己半秒深呼吸。',
  },
  '12-22': {
    name: '真摯情感與氛圍共鳴通道',
    theme: '將深邃的情感體驗，轉化為具有感染力與溫度的社交與美感表達。',
    dailyFlow: '情緒好的時候待人溫暖生動，特別懂得在交流中營造舒服動人的氛圍。',
    suitableDirections: '藝術創作、音樂展演、人際破冰、美感品牌與心靈交流。',
    gentleReminder: '興致不高或感到疲倦時，給自己留個禮貌退回充電的安靜角落。',
  },
  '35-36': {
    name: '生活歷練與開闊探索通道',
    theme: '勇於走入未曾經歷的領域，在人生的各種體驗中拓寬胸襟。',
    dailyFlow: '好奇心豐富，不畏懼生活中的不同嘗試，每一次經歷都是成長的養分。',
    suitableDirections: '跨文化體驗、實地採訪、新領域開拓、生命故事分享與轉型輔導。',
    gentleReminder: '生命是一場逐步開展的旅程，享受走過的路，不必急著為每段路預設完美結局。',
  },
  '21-45': {
    name: '實務調度與邊界守護通道',
    theme: '對資源分配、自主掌控與實際成果有天然的責任感與清醒認知。',
    dailyFlow: '重視權限與責任的明晰，喜歡能獨立做主並妥善打理周遭資源的環境。',
    suitableDirections: '獨立運營、財務盤整、組織管理、實體資源分配與團隊把關。',
    gentleReminder: '信任並適度授權身邊的夥伴，不用事事攬在自己一人身上。',
  },
  '7-31': {
    name: '願景勾勒與自然引領通道',
    theme: '以開闊的願景與客觀視角，在眾人的認同中穩步帶領方向。',
    dailyFlow: '在團體中常能自然整合不同聲音，提出兼顧大局且令人信服的目標。',
    suitableDirections: '團隊舵手、社會公益倡議、方向引導、策略顧問與公眾發聲。',
    gentleReminder: '真正的引領來自大家自然的信賴，等待被看見與邀請，順應人心自能長久。',
  },
  '1-8': {
    name: '真誠原創與啟發之美通道',
    theme: '以與眾不同的獨特風貌展現自我，為世界帶來新鮮視角。',
    dailyFlow: '不喜盲從流行，做事自帶個人美學，能將心中純粹的想法化為獨特作品。',
    suitableDirections: '個人創作、獨立品牌、原創設計、風格展現與藝術引領。',
    gentleReminder: '專注於自己覺得動人的創作，不必為取悅每一雙眼睛而稀釋本色。',
  },
  '13-33': {
    name: '沉靜聆聽與故事沉澱通道',
    theme: '在安靜傾聽中收納世間百態，並從過往歷史中萃取長遠智慧。',
    dailyFlow: '容易讓人安心卸下心防傾訴，善於在夜深人靜時梳理人事物背後的意義。',
    suitableDirections: '深度訪談、生命紀錄、諮商輔導、歷史回顧與顧問建議。',
    gentleReminder: '傾聽他人之餘，記得定時為自己清理心靈空間，不把別人的故事當成自己的負擔。',
  },
  '25-51': {
    name: '精神躍升與突破震盪通道',
    theme: '在突發的轉折與考驗中展現韌性，喚醒內心純真的初心。',
    dailyFlow: '人生常有出其不意的際遇，卻總能在風雨平息後淬鍊出超脫從容的態度。',
    suitableDirections: '變革推動、逆境教練、心理韌性引導、新創開拓與靈性探索。',
    gentleReminder: '考驗是為了讓自我心靈更加堅韌，無需刻意為證明自己而冒險涉險。',
  },
  '2-14': {
    name: '資源脈動與方向指引通道',
    theme: '順應內在喜愛的方向投入，自然凝聚所需要的資源與活力。',
    dailyFlow: '只要做的是真心想做的事，就能散發讓人安心跟隨的充實氣場。',
    suitableDirections: '資源整合、方向決策、核心投資、專案啟動與長期經營。',
    gentleReminder: '跟著身體的願意走，不用過度為還沒發生的細瑣步驟焦慮。',
  },
  '5-15': {
    name: '自然節奏與多元包容通道',
    theme: '融入天地與生命的天然循環，包容各式各樣的生活姿態。',
    dailyFlow: '有自己舒服的作息與步調，能為周遭環境帶來沉著安定的節奏感。',
    suitableDirections: '跨文化交流、自然生態工作、節奏生活營造、社群協作與環境照護。',
    gentleReminder: '尊重自己專屬的生物鐘，不用強求自己隨時配合世俗單一的趕路步調。',
  },
  '29-46': {
    name: '全然投入與身心歷練通道',
    theme: '以飽滿的熱情全然置身於眼前事物，在體驗中體會生命豐盛。',
    dailyFlow: '只要認可便會全神貫注，在專注當下的每一步中常常迎來意想不到的收穫。',
    suitableDirections: '身心鍛鍊、深耕型專案、冒險探究、沉浸式工作與教導。',
    gentleReminder: '在說「好」之前確認身體確實有熱情，懂得為自己留出休息的時間。',
  },
  '27-50': {
    name: '照料關懷與健康維繫通道',
    theme: '重視守護生活品質與彼此安全，以溫柔耐心滋養身邊的人。',
    dailyFlow: '天生自帶關照他人的敏銳度，注重飲食衛生、生活安全與彼此心靈狀態。',
    suitableDirections: '照護服務、社區營造、營養生活、家庭陪伴與健康管理。',
    gentleReminder: '先好好照料自己的身心狀態，在溫暖自己的基礎上，再將關愛延伸出去。',
  },
  '34-57': {
    name: '直覺敏銳與生命本能通道',
    theme: '在當下一瞬依循身體純粹的警覺反應，守護自身的健康與清澈。',
    dailyFlow: '對周遭環境的氛圍有如動物般靈巧的感應，能在微妙時刻做出利落選擇。',
    suitableDirections: '直覺應變、身心健康調理、危機敏銳協調、戶外探索與環境判斷。',
    gentleReminder: '相信身體第一時間的感覺，不用事後用過多藉口試圖推翻身體的本能。',
  },
  '10-57': {
    name: '自在生活與優雅生存通道',
    theme: '在依循直覺的探索中，找到讓自己心安理得、舒適優雅的生活方式。',
    dailyFlow: '能在陌生的環境中順其自然找到舒服自在的立足點，重視生活質地。',
    suitableDirections: '生活美學、心靈陪伴、空間整理、自然療癒與舒適節奏引導。',
    gentleReminder: '允許生活有不完美，將直覺用在照顧自己，而非過度要求身邊人。',
  },
  '26-44': {
    name: '價值傳遞與互惠合作通道',
    theme: '懂得看出人事物真正的亮點，以真誠互利的方式連結人脈與資源。',
    dailyFlow: '擅長推介好點子，能清楚掌握受眾的需求與痛點，搭建彼此共贏的橋樑。',
    suitableDirections: '合作洽談、品牌傳播、人際連結、好物推薦與商務協同。',
    gentleReminder: '以真誠與信任為核心，不把心智放在過度精巧的算計上。',
  },
  '32-54': {
    name: '長遠抱負與務實積累通道',
    theme: '心中懷抱長遠期許，一步一腳印在日常中累積專業與價值。',
    dailyFlow: '耐得住性子，懂得在對的時間與對的夥伴合作，為長遠的願景打底。',
    suitableDirections: '長期事業、務實規劃、專業耕耘、團隊骨幹與生涯提升。',
    gentleReminder: '登高需要時間，記得定時停下腳步深呼吸，不過度透支體力。',
  },
  '28-38': {
    name: '意義追尋與堅定前行通道',
    theme: '為心中真正有價值、有靈魂重量的信念而堅定前行。',
    dailyFlow: '不甘於隨波逐流，對真正認可的事情有一股不屈不撓的熱忱與執著。',
    suitableDirections: '理念倡導、突破性專案、深度探索、為少數發聲與自我超越。',
    gentleReminder: '在出發前辨別這件事是否值得消耗精力，給自己更多溫和寬容。',
  },
  '18-58': {
    name: '完善精進與美好改善通道',
    theme: '看見事物未盡完善之處，以建設性的心態推動其更加美好。',
    dailyFlow: '對瑕疵與流程不順暢有天然的雷達，善於提出優化方案與精進建議。',
    suitableDirections: '品質提升、服務優化、編輯校閱、環境美化與流程改進。',
    gentleReminder: '將挑剔用在精進專業與事務，對待自己與親友多給予欣賞與接納。',
  },
  '59-6': {
    name: '真誠靠近與情感融通通道',
    theme: '以親切溫和的態度化解人際隔閡，建立踏實溫暖的深度連結。',
    dailyFlow: '自帶讓人放鬆的氣氛，容易在交流中讓彼此敞開心扉展開真心互動。',
    suitableDirections: '人際陪伴、團隊溝通、深層諮商、社區關懷與情感交流。',
    gentleReminder: '在情緒波動時給彼此留出沉澱時間，等心平氣和再做重要討論。',
  },
  '3-60': {
    name: '蘊釀生機與蓄勢突破通道',
    theme: '在看似平靜的蓄力期中耐心沉澱，靜候突破性的生機萌芽。',
    dailyFlow: '生活常在平淡醞釀與突然的新突破之間交替，能接納轉型期的摸索。',
    suitableDirections: '原創轉型、創新孵化、新品研發、靈感等待與生命轉折輔導。',
    gentleReminder: '接納生命的休整期，平淡時安心過日子，時機到了自然會開花結果。',
  },
  '9-52': {
    name: '凝神專注與深度沉澱通道',
    theme: '能屏除外界雜音，安靜地將注意力聚焦於眼前的核心事物。',
    dailyFlow: '在不被打擾的環境中能長時間專心致志，把一件複雜的事細細梳理清楚。',
    suitableDirections: '深度寫作、研究分析、精密操作、手藝創作與長時間閱讀。',
    gentleReminder: '專注時記得設定適度的休息提醒，起身活動筋骨、遠眺放鬆雙眼。',
  },
  '42-53': {
    name: '循環步調與始終圓滿通道',
    theme: '重視一段經歷從開端到收尾的完整性，在週期中收穫成長。',
    dailyFlow: '擅長有頭有尾地推進專案，能在走完一個循環後沉澱出寶貴的心得。',
    suitableDirections: '專案統籌、階段性輔導、週期性活動、生命成長工作坊。',
    gentleReminder: '在開啟新篇章前先確認自己真心願意陪伴全程，不隨意分散心神。',
  },
  '37-40': {
    name: '互助承諾與溫馨連結通道',
    theme: '重視彼此的互信約定，在互敬互助中營造溫暖安心的歸屬感。',
    dailyFlow: '看重承諾與義氣，喜歡大家各司其職、互相支持並分享成果的溫馨感。',
    suitableDirections: '團隊凝聚、社群協調、家庭生活經營、合作夥伴關係維護。',
    gentleReminder: '付出的同時明定彼此的權利與界線，避免一味承擔導致委屈。',
  },
  '30-41': {
    name: '美好憧憬與願景想像通道',
    theme: '心中常保純真的渴望與想像，為生活增添動人的色彩與期待。',
    dailyFlow: '對美好的未來充滿好奇與憧憬，能以豐富的情感豐富周遭人的心靈。',
    suitableDirections: '創意企劃、故事創作、活動構思、情感陪伴與夢想啟發。',
    gentleReminder: '在心中留一片純真的想像花園，同時在現實生活裡踏實安穩地走每一步。',
  },
  '39-55': {
    name: '心靈音符與深層感受通道',
    theme: '擁抱豐富多變的情感韻律，將心靈的觸動化為動人的表達。',
    dailyFlow: '對音樂、文字、風景與微小心境變化很有共鳴，情感世界深邃豐滿。',
    suitableDirections: '詞曲創作、心靈文字、美學欣賞、情感支持與藝術創作。',
    gentleReminder: '情緒起伏如同四季更迭，低谷時安靜休息或創作，毋須對情緒妄加批判。',
  },
  '19-49': {
    name: '細微體貼與原則底線通道',
    theme: '關心身邊人與夥伴的切身需求，同時清楚守護內心良善的原則。',
    dailyFlow: '能細心察覺同伴的身心狀態，重視人際間的互相尊重與信諾。',
    suitableDirections: '夥伴照顧、社群守護、友善環境推廣、身心需求照料與調和。',
    gentleReminder: '有不適時溫和清晰地表達自己的原則，不長期隱忍壓抑心聲。',
  },
  '34-10': {
    name: '探索前行與自尊自愛通道',
    theme: '順從內在真實的信念過生活，在每一次踏實選擇中建立自信。',
    dailyFlow: '不喜隨波逐流，對自己的生活風格有堅定的熱愛，重視自立自強。',
    suitableDirections: '獨立探索、自主生活實踐、自立品牌、生活導航與典範前行。',
    gentleReminder: '堅定過好自己的同時，也給予周圍的人摸索屬於他們節奏的自由。',
  },
}

/** 靈光市集原創九大中心覺察（已定義 vs 開放） */
const ORIGINAL_CENTER_INSIGHTS: Record<
  HumanDesignCenter,
  {
    definedStability: string
    definedGifts: string
    definedBalance: string
    openAntenna: string
    openNoticing: string
    openBoundary: string
  }
> = {
  頭頂: {
    definedStability: '大腦自帶穩定的靈感來源，習慣自行在腦中思考、推演感興趣的問題。',
    definedGifts: '適合概念構思、原創探究與需要獨立智力投入的領域。',
    definedBalance: '思考時容易讓頭部保持緊繃，記得多喝溫水，睡前少看螢幕給頭腦放空。',
    openAntenna: '如同開闊的天線，能敏銳接收外界五花八門的想法與問題。',
    openNoticing: '容易被身邊人的困惑所牽動，誤以為出現在眼前的每個問題都必須立刻由自己去想通。',
    openBoundary: '常對腦中的雜念說：「這很有趣，但不一定需要我來解決」，享受留白的寧靜。',
  },
  邏輯: {
    definedStability: '有固定且清晰的思考濾鏡與整理習慣，能把零碎的想法梳理成自己的觀點。',
    definedGifts: '適合脈絡分析、理論架構、內容整理與條理清晰的教學。',
    definedBalance: '尊重身邊人不同的理解方式，不強求他人完全照著自己的思維邏輯走。',
    openAntenna: '思維開闊無框架，能從各種不同的角度同理他人，不預設立場。',
    openNoticing: '容易因害怕被認為缺乏定見，而勉強自己擺出堅持的姿態，形成心理負擔。',
    openBoundary: '接納思想的彈性：「我不一定要有固定定見，能看清各種可能性就是我的智慧」。',
  },
  喉嚨: {
    definedStability: '擁有專屬的表達語調與說話脈絡，是將內在想法化為具體行動與話語的穩定出口。',
    definedGifts: '適合說話分享、文字創作、理念宣傳與推動事情落地。',
    definedBalance: '在真正被尊重與重視的環境下說話，保護好自己的嗓子與身心氣場。',
    openAntenna: '表達風格多變靈活，能自然配合當下的聽眾與場合調整溝通節奏。',
    openNoticing: '在團體中可能為了引人注意而急著發言，說完後反而感到些許空虛或疲憊。',
    openBoundary: '等待時機自然成形或受邀時再表達，你的每句話都會特別有份量。',
  },
  'G 中心': {
    definedStability: '內心自帶清晰的自我價值感與人生方向感，較不易被外界的喧囂動搖初衷。',
    definedGifts: '適合引領方向、自立經營、傳遞核心使命感與安定人心。',
    definedBalance: '忠於自己的核心初心，同時允許身邊人擁有探索他們自己方向的摸索期。',
    openAntenna: '對環境與人群的氛圍極其敏銳，能在不同的生活圈子中體驗多樣的美好。',
    openNoticing: '過度糾結於「我到底要去哪裡、我是誰」，容易因身處不對的環境而感到心慌。',
    openBoundary: '把焦點放在「挑選舒服的環境」：只要待在身心放鬆的空間，合適的機遇自會出現。',
  },
  意志力: {
    definedStability: '自帶穩定的自律力、承諾擔當與意志力，答應的事會盡心盡力完成。',
    definedGifts: '適合商務承諾、專案把關、資源掌控與實踐長期目標。',
    definedBalance: '意志力需要張弛有度，衝刺一段時間務必安排徹底放鬆的休假，不可持續透支。',
    openAntenna: '本質上沒有持續證明自己能耐的內在壓力，天生享有自在寬鬆的福分。',
    openNoticing: '常為了證明自己有用、有價值，而勉強給予過多承諾，事後陷入疲累。',
    openBoundary: '提醒自己：「我的存在本自具足，無需向世界證明什麼」，只做真心認同的事。',
  },
  情緒: {
    definedStability: '體內有如海洋潮汐般自然起伏的情緒週期，能醞釀出深刻動人的情感厚度。',
    definedGifts: '適合藝術創作、深層人際共鳴、文化美感與溫暖同理。',
    definedBalance: '重大決定給予自己沉澱時間，「當下沒有絕對真相」，等情緒浪潮平復再做定奪。',
    openAntenna: '如同平靜的湖泊，能精準映照並感知身邊人的喜怒哀樂與環境氣壓。',
    openNoticing: '容易把旁人的焦慮、悶氣或不滿吸收進體內，甚至為了息事寧人而壓抑自己。',
    openBoundary: '當感到心煩時先退回安靜角落深呼吸：「這是外界的氣氛，不是我的本色」。',
  },
  薦骨: {
    definedStability: '擁有持續穩健的生命力與實踐電池，只要做熱愛的事，就能源源不絕投入。',
    definedGifts: '適合專業深耕、技術打磨、動手實踐與長期累積成果的事務。',
    definedBalance: '只對身體薦骨發出真實願意的喜愛事物投入；白天充實用電，夜晚自然安眠。',
    openAntenna: '懂得借力使力與明智分配精力，能敏銳察覺他人是否疲累，具備客觀指導力。',
    openNoticing: '誤以為自己該像他人一樣不知疲倦地連續工作，導致身心過度勞損。',
    openBoundary: '在感到疲累前主動休息，尊重自己「間歇性投入、充分喘息」的生理步調。',
  },
  脾臟: {
    definedStability: '自帶可靠的即時生存直覺與身體健康雷達，能在一瞬間察覺微妙的對或不對。',
    definedGifts: '適合即時判斷、身心安全調理、危機調停與生活健康守護。',
    definedBalance: '相信身體第一秒的直覺訊號，不讓事後過多的大腦分析抹去了最初的直覺。',
    openAntenna: '對環境衛生、病氣、他人身心狀態格外敏銳，善於感知環境是否安全清爽。',
    openNoticing: '因為留戀習慣的依賴感或恐懼未知，而遲遲不願離開讓自己不舒服的環境或關係。',
    openBoundary: '溫和勇敢地對讓自己身心沉重的人事物說再見，常常透過大自然淨化身心。',
  },
  根部: {
    definedStability: '體內有穩定的抗壓推進動能，能在時間緊迫的階段沉著應對並完成任務。',
    definedGifts: '適合限時交付、重大節點推進、需要定力穩住局面的場合。',
    definedBalance: '給自己安排散步或溫和運動釋放身心張力，不將壓力長久鎖在身體裡。',
    openAntenna: '生性嚮往不疾不徐的從容步調，在寬鬆平和的節奏中往往產出最高品質。',
    openNoticing: '容易被身邊人的催促與急迫感牽著跑，總想著「趕快把事情做完才能安心休息」。',
    openBoundary: '溫和地告訴自己：「別人的急迫不等於我的急迫，按照我的呼吸節奏來最穩當」。',
  },
}

/** 靈光市集原創 12 種人生角色生活型態解讀 */
const ORIGINAL_PROFILE_DICT: Record<
  string,
  {
    title: string
    rhythmSummary: string
    lifeStyle: string
    relationshipAdvice: string
    balanceReminder: string
  }
> = {
  '1/3': {
    title: '探究與實踐之光',
    rhythmSummary: '內在習慣先透過閱讀鑽研建立安全感，身體則喜歡親自嘗試、摸索與調整。',
    lifeStyle: '不怕從不完美中摸出門道，生活像是親身實證的實驗室，越挫越能摸清本質。',
    relationshipAdvice: '伴侶能給予充足的安靜鑽研空間與摸索餘裕，相處起來最為自在合拍。',
    balanceReminder: '把你親自試出來的心得視為寶貴資產，你的經驗正是身邊人最好的避坑指南。',
  },
  '1/4': {
    title: '深耕與信任之友',
    rhythmSummary: '擁有扎實專精的知識底子，生活中的好機會大多來自熟人朋友的真誠引薦。',
    lifeStyle: '在熟悉的圈子裡最放鬆，重視互信與口碑，不喜歡過度功利的社交場合。',
    relationshipAdvice: '往往從志同道合、彼此理解的朋友逐漸昇華為伴侶，陪伴與安心感最重要。',
    balanceReminder: '先把自己熱愛的事做好做扎實，好緣分自然會透過溫暖的人際網絡流淌而來。',
  },
  '2/4': {
    title: '安靜天賦與溫暖社交',
    rhythmSummary: '平時喜歡沉浸在自己的小天地裡充電，但身上自帶讓朋友想主動親近的特質。',
    lifeStyle: '在「安靜宅家」與「赴好朋友的溫暖聚會」之間自然切換，不適合長時間在喧鬧中。',
    relationshipAdvice: '最好的相處來自朋友般的長久默契，伴侶要懂得欣賞你的安靜時光。',
    balanceReminder: '等待真心欣賞你的人來敲門，不用勉強自己主動去迎合不舒服的圈子。',
  },
  '2/5': {
    title: '獨處隱士與實用解方',
    rhythmSummary: '喜歡保持神秘與獨立空間，但在大家遇到棘手難題時，總能給出實用好解法。',
    lifeStyle: '平時深居簡出，在真正需要自己的關鍵時刻俐落出手，自帶安定人心的信賴感。',
    relationshipAdvice: '伴侶容易對你寄予過高想像，適時在對方面前展現真實脆弱，關係更踏實。',
    balanceReminder: '只答應自己有把握且有餘力的事情，拿捏好外界期待與內在充電的界線。',
  },
  '3/5': {
    title: '經驗開拓與實戰良師',
    rhythmSummary: '口頭禪往往是「試了才知道」，不怕嘗試碰撞，在一次次生活實測中提煉智慧。',
    lifeStyle: '討厭一成不變的枯燥教條，生活經歷豐富多元，越經歷風雨越顯幽默通透。',
    relationshipAdvice: '伴侶需要足夠開闊、有趣且懂幽默，能理解你親身探索、不願受限的心。',
    balanceReminder: '不用追求永遠不犯錯，你從摸索中總結出的真實經驗，能帶給世人莫大的啟迪。',
  },
  '3/6': {
    title: '實戰歷練與典範遠見',
    rhythmSummary: '前半生在各種生活嘗試中汲取深厚經驗，隨著年歲漸長，越發展現從容宏觀的格局。',
    lifeStyle: '早年經歷多姿多彩，中後期越發通透超然，懂得站在高處看懂人生的全貌。',
    relationshipAdvice: '看透繁華後更渴望心靈上的純粹真誠，重視彼此靈魂的深度共鳴與尊重。',
    balanceReminder: '過去經歷的每一次波折都在為你的成熟鋪路，溫柔擁抱走過的每一步。',
  },
  '4/6': {
    title: '溫暖社群與成熟引領',
    rhythmSummary: '重視朋友情義與團隊氛圍，身上自帶溫暖可親又清醒超然的大人氣質。',
    lifeStyle: '常是一群人中的信任紐帶，懂得照顧大家，心底深處卻保有對崇高境界的追求。',
    relationshipAdvice: '從彼此信任的深厚情誼發展出的愛情最穩固，重視雙方精神價值觀的契合。',
    balanceReminder: '在給予他人溫暖引導的同時，也為自己保留不受打擾的安靜私領域。',
  },
  '4/1': {
    title: '堅定天命與友善傳遞',
    rhythmSummary: '像一列鋪好軌道的列車，內心有堅定不移的原則與方向，待人真誠和善。',
    lifeStyle: '不易受外界風潮左右，沿著自己認可的道路踏實前行，人際交往重視長久穩定。',
    relationshipAdvice: '需要能全然尊重你的既有步調與生活軌道的伴侶，相濡以沫、互不牽絆。',
    balanceReminder: '堅持走自己的路，透過溫暖的知心好友將你踏實的成果平穩傳遞出去。',
  },
  '5/1': {
    title: '扎實底蘊與實踐解方',
    rhythmSummary: '外在給人值得託付的可靠形象，私底下則花大量時間扎實研究、打好地基。',
    lifeStyle: '在公共場合沉著專業，回到家需要絕對安靜的放鬆時間來褪去外界的期待。',
    relationshipAdvice: '容易被伴侶崇拜，更需要一個能讓自己安心卸下所有武裝與期待的溫暖懷抱。',
    balanceReminder: '只在自己底蘊扎實的領域給出承諾，量力而行，實力便是你最好的底氣。',
  },
  '5/2': {
    title: '自在清幽與關鍵出手',
    rhythmSummary: '更喜歡在舒服的角落打理自己的小天地，只在被真誠召喚時施展天然的才華。',
    lifeStyle: '懂得保持優雅的舒適距離，不熱衷於無意義的寒暄，出手時往往精準到位。',
    relationshipAdvice: '需要伴侶能理解並保護你的安靜時光，不強求你隨時應付外界的社交。',
    balanceReminder: '挑選真正適合你的時機再站上台前，把才華留給懂得欣賞的人事物。',
  },
  '6/2': {
    title: '超然典範與悠然隱士',
    rhythmSummary: '骨子裡追求崇高真實的生活境界，待人保持溫和距離，自帶讓人敬重的大器風範。',
    lifeStyle: '中年後越發懂得退一步看懂全局，不涉入瑣碎紛爭，活出屬於自己的清幽典範。',
    relationshipAdvice: '追求高質量的靈魂默契，寧可安靜等待對的人，也不願在勉強的關係中消耗。',
    balanceReminder: '安住在自己的生活高度上，好好生活本身就是對周圍世界最美好的啟迪。',
  },
  '6/3': {
    title: '宏觀格局與活力實踐',
    rhythmSummary: '心中懷抱成熟開闊的人生觀，同時身體永遠保有一股願意嘗試新事物的新鮮活力。',
    lifeStyle: '在崇高理想與現實歷練中不斷調和，笑看風雲，生命充滿韌性與層次感。',
    relationshipAdvice: '伴侶需要有開朗豁達的胸襟，能陪你一起在世界中隨興探索、自在漫遊。',
    balanceReminder: '接納生活偶爾的小插曲，每一次嘗試都是讓自己更加通透圓融的禮物。',
  },
}

/** 依使用者命盤生成第一層：核心節奏與生活導航 */
export function buildCoreRhythmGuide(chart: HumanDesignChart): OriginalCoreRhythm {
  const type = chart.type || '生產者'
  const strategy = chart.strategy || '順應生活流動'
  const authority = chart.authority || '內在權威'
  const profileKey = (chart.profile || '3/5').trim()
  const profileInfo = ORIGINAL_PROFILE_DICT[profileKey] || {
    title: `人生角色 ${profileKey}`,
    rhythmSummary: '順應個人的生活步調，在日常中活出舒服的自己。',
    lifeStyle: '保持身心平衡，不過度受外界催促影響。',
    relationshipAdvice: '尋找能尊重彼此生活邊界的良好夥伴。',
    balanceReminder: '走穩每一步，給自己充足的呼吸空間。',
  }

  // 1. 能量運作節奏（精煉原創）
  let energyRhythm = ''
  if (type.includes('顯示生產者')) {
    energyRhythm =
      '你的步調輕快且自帶多工切換的活力，做事情常比旁人更快抓住關鍵。當身體有共鳴時能迅速啟動，若中途發現方向不符，也能靈活調整軌跡，不必被死板流程困住。'
  } else if (type.includes('生產者')) {
    energyRhythm =
      '你的能量有如持續蓄電的長跑好手，穩定而踏實。當生活中出現能引起身體真實共鳴的事情時，你會展現出驚人的專注與耐力，一步一腳印地將事情做到極致。'
  } else if (type.includes('投射者')) {
    energyRhythm =
      '你的運作如同智慧的探照燈，擅長在靜觀中看清全局與他人的盲點。你的節奏是間歇性且高密度的，不需拿體力跟別人拼時間，在有質量的休息中更能保持敏銳。'
  } else if (type.includes('顯示者')) {
    energyRhythm =
      '你自帶獨立開拓的動能，靈感來臨時能迅速衝破現狀、點燃嶄新可能。出發前主動向相關夥伴知會一聲去向，能讓身邊的人安心，換來一路通暢的自由步調。'
  } else {
    energyRhythm =
      '你的氣息如同平靜清澈的湖面，隨著時令與環境的流轉慢慢感知周圍的真實狀態。給予自己足夠的時間在不同場合取樣，在悠閒觀察中自然收穫通透智慧。'
  }

  // 2. 決策與順流提醒（溫和覺察）
  let decisionClarity = ''
  if (authority.includes('情緒')) {
    decisionClarity =
      '核心要訣在於「給情緒留出安靜沉澱的時間」。身處熱烈興奮或一時低落時，都不急著給出重大承諾；讓心情睡過一覺、等浪潮平息為寧靜湖面時，真正的答案自會清晰浮現。'
  } else if (authority.includes('薦骨')) {
    decisionClarity =
      '留意身體在當下的真實反饋。面對是非選擇時，感受下腹部是否有一股放鬆、願意的輕快動能；身體細胞的第一反應，往往比腦海裡盤算的利弊得失更加誠實可靠。'
  } else if (authority.includes('直覺') || authority.includes('脾臟')) {
    decisionClarity =
      '信任第一秒掠過身體的直覺體感。直覺通常微弱卻清晰，在當下提醒你「這很踏實」或「怪怪的」；當下順著直覺走，不讓事後的大腦焦慮推翻身體的安全提醒。'
  } else if (authority.includes('意志') || authority.includes('心臟')) {
    decisionClarity =
      '問問自己的內心：「這是我真心想投入並感到值得的事嗎？」不為向外在證明能力而勉強許諾，愛惜自己的精力與身心界線。'
  } else if (authority.includes('自我') || authority.includes('G')) {
    decisionClarity =
      '與信任的好友輕鬆談天，在自然的傾訴中聽見自己親口說出的話；自己的聲音會引領你看清心中真正的嚮往。'
  } else {
    decisionClarity =
      '置身在讓自己放鬆舒服的環境裡，讓時間給出答案；身心放鬆時，前行的方向會自然浮現。'
  }

  // 3. 關係與協作觀察
  const relationshipObservation = `在人際相處上，${profileInfo.relationshipAdvice} 與人共事時，${profileInfo.rhythmSummary}`

  // 4. 核心平衡提醒
  const balanceReminder = `依隨「${strategy}」的自然節奏，配合「${authority}」的內在明晰，${profileInfo.balanceReminder}`

  return {
    type,
    strategy,
    authority,
    profile: profileKey,
    profileTitle: profileInfo.title,
    energyRhythm,
    decisionClarity,
    relationshipObservation,
    balanceReminder,
  }
}

/** 依使用者命盤生成第二層：九大能量中心深度對照（已定義 vs 開放） */
export function buildOriginalCentersReading(chart: HumanDesignChart): OriginalCentersReading {
  const definedCenters: OriginalCentersReading['definedCenters'] = []
  const openCenters: OriginalCentersReading['openCenters'] = []

  for (const c of chart.centers) {
    const info = ORIGINAL_CENTER_INSIGHTS[c.name]
    if (c.defined) {
      definedCenters.push({
        name: c.name,
        naturalStability: info?.definedStability || '擁有穩定的能量流動方式，是個人日常的核心支柱。',
        naturalGifts: info?.definedGifts || '適合在相關領域穩定展現個人長處。',
        balanceNote: info?.definedBalance || '保持身心平衡，不過度透支體力。',
      })
    } else {
      openCenters.push({
        name: c.name,
        openAntenna: info?.openAntenna || '具備靈敏的環境感知天線，能深刻體會外界多元面向。',
        intakeNoticing: info?.openNoticing || '留意是否容易接收外界的焦慮或催促。',
        boundaryPractice: info?.openBoundary || '隨時允許自己留白充電，找回本質的放鬆。',
      })
    }
  }

  // 找出所有已接通通道所涵蓋的閘門
  const channelGateSet = new Set<number>()
  for (const ch of chart.channels) {
    channelGateSet.add(ch.gates[0])
    channelGateSet.add(ch.gates[1])
  }

  // 掛門（Hanging Gates）：單端啟動未連通通道的閘門
  const hangingGatesList = chart.gates.filter(g => !channelGateSet.has(g))
  const hangingGates: OriginalHangingGate[] = hangingGatesList.map(g => {
    const gk = getGateInfo(g)
    return {
      gate: g,
      name: gk?.name || `第 ${g} 號閘門`,
      center: (gk?.center as HumanDesignCenter) || '未知',
      gentleInsight: gk?.coreImagery || '自帶獨特的感知天線，對此領域有細膩的敏銳度。',
      resonanceVibe: gk?.awarenessAdvice || '在遇見合適的夥伴或時機時，能自然激發出靈感的化學反應。',
    }
  })

  const hangingMetaphor =
    hangingGates.length > 0
      ? `目前盤面共有 ${hangingGates.length} 個單端啟動的「掛門」。在靈光市集中，我們把掛門比喻為「一首旋律的前奏，或是隨時保有好奇心的單向插座」——這代表你對這個面向自帶敏銳的感知力；當在生活、合作或交流中遇見擁有對面閘門的夥伴時，雙方的能量就會自然點亮整條通道，帶來互補的火花與共鳴。`
      : '目前盤面所有啟動的閘門皆已順暢整合於已接通通道中，能量呈現高度集中與穩固的特點。'

  return {
    definedCount: definedCenters.length,
    openCount: openCenters.length,
    definedCenters,
    openCenters,
    hangingGatesCount: hangingGates.length,
    hangingGates,
    hangingMetaphor,
  }
}

/** 依使用者命盤生成第三層：已接通天賦通道原創解析 */
export function buildOriginalChannelReadings(chart: HumanDesignChart): OriginalChannelReading[] {
  if (!chart.channels || chart.channels.length === 0) {
    return []
  }

  return chart.channels.map(ch => {
    const key = channelKey(ch.gates)
    const dict = ORIGINAL_CHANNEL_DICT[key]
    if (dict) {
      return {
        channelKey: key,
        name: dict.name,
        gates: ch.gates,
        centers: ch.centers,
        theme: dict.theme,
        dailyFlow: dict.dailyFlow,
        suitableDirections: dict.suitableDirections,
        gentleReminder: dict.gentleReminder,
      }
    }

    return {
      channelKey: key,
      name: `通道 ${key}`,
      gates: ch.gates,
      centers: ch.centers,
      theme: `連結「${ch.centers[0]}」與「${ch.centers[1]}」，將閘門 ${ch.gates[0]} 與閘門 ${ch.gates[1]} 的能量自然串聯。`,
      dailyFlow: `在日常生活中，能自然靈活地調動 ${ch.centers[0]} 與 ${ch.centers[1]} 兩端的資源。`,
      suitableDirections: '適合能發揮自主性、彈性運用雙向能量的領域。',
      gentleReminder: '順應身心真實的節奏，允許這股能量在需要的時候自然發揮。',
    }
  })
}

/** 依使用者命盤生成第四層：入世十字與星體生活覺察延伸 */
export function buildOriginalCrossReading(chart: HumanDesignChart): OriginalCrossReading {
  const pSun = chart.personality.find(p => p.body === '太陽') || { gate: 43, line: 3, longitude: 0 }
  const pEarth = chart.personality.find(p => p.body === '地球') || { gate: 23, line: 3, longitude: 0 }
  const pMoon = chart.personality.find(p => p.body === '月亮') || { gate: 53, line: 5, longitude: 0 }
  const pNNode = chart.personality.find(p => p.body === '北交點') || { gate: 20, line: 5, longitude: 0 }
  const pSNode = chart.personality.find(p => p.body === '南交點') || { gate: 34, line: 5, longitude: 0 }

  const sunK = getGateInfo(pSun.gate)
  const earthK = getGateInfo(pEarth.gate)
  const moonK = getGateInfo(pMoon.gate)
  const nNodeK = getGateInfo(pNNode.gate)
  const sNodeK = getGateInfo(pSNode.gate)

  const prof = chart.profile || '3/5'
  let crossTypeTitle = '右角度交叉（個人探索取向）'
  let crossTypeDesc = '生命的重心偏向於踏實探索自我專屬的道路，在個人經驗的積累中體會生命真締。'

  if (prof === '4/1') {
    crossTypeTitle = '並列交叉（定點軌道取向）'
    crossTypeDesc = '生命自帶一條專屬而穩固的軌道，沿著自己的原則踏實前進，為周遭帶來定力。'
  } else if (['5/1', '5/2', '6/2', '6/3'].some(p => prof.includes(p))) {
    crossTypeTitle = '左角度交叉（跨人際使命取向）'
    crossTypeDesc = '生命的軌跡與身邊的人群及環境有著深厚交織，常在不經意間促成身邊人的啟發與轉變。'
  }

  const crossName = `人生主題：${sunK?.name || `閘門 ${pSun.gate}`} ↔ ${earthK?.name || `閘門 ${pEarth.gate}`}`
  const coreTheme = `${crossTypeDesc} 透過意識太陽【${sunK?.name || pSun.gate}】向外展現真誠心意，並以意識地球【${earthK?.name || pEarth.gate}】作為日常生活落地的穩健基石。`
  const dailyPractice = `在日常中多留意「${sunK?.name || pSun.gate}」帶給你的喜悅感，同時藉由「${earthK?.name || pEarth.gate}」的踏實日常保持身心安穩。`

  return {
    crossTypeTitle,
    crossName,
    coreTheme,
    dailyPractice,
    sunPoint: {
      body: '太陽',
      gate: pSun.gate,
      line: pSun.line,
      gateName: sunK?.name || `第 ${pSun.gate} 號閘門`,
      lifePrompt: sunK?.coreImagery ? `【核心著力點】${sunK.coreImagery}` : '生命中最強大、照亮前路的核心天賦。',
    },
    earthPoint: {
      body: '地球',
      gate: pEarth.gate,
      line: pEarth.line,
      gateName: earthK?.name || `第 ${pEarth.gate} 號閘門`,
      lifePrompt: earthK?.coreImagery ? `【現實扎根處】${earthK.coreImagery}` : '讓靈感在生活實務中平穩落地的基石。',
    },
    moonPoint: {
      body: '月亮',
      gate: pMoon.gate,
      line: pMoon.line,
      gateName: moonK?.name || `第 ${pMoon.gate} 號閘門`,
      lifePrompt: moonK?.coreImagery ? `【內在安頓感】${moonK.coreImagery} 疲累時照顧好此面向，能讓心靈迅速回歸寧靜。` : '心靈最深處的情緒安頓與安全感泉源。',
    },
    northNodePoint: {
      body: '北交點',
      gate: pNNode.gate,
      line: pNNode.line,
      gateName: nNodeK?.name || `第 ${pNNode.gate} 號閘門`,
      lifePrompt: nNodeK?.coreImagery ? `【成長新視野】${nNodeK.coreImagery} 代表人生後半程值得放寬心胸去探索與歷練的成長方向。` : '生命視野逐漸開闊、值得勇於拓展的新境界。',
    },
    southNodePoint: {
      body: '南交點',
      gate: pSNode.gate,
      line: pSNode.line,
      gateName: sNodeK?.name || `第 ${pSNode.gate} 號閘門`,
      lifePrompt: sNodeK?.coreImagery ? `【熟悉舒適圈】${sNodeK.coreImagery} 這是你天生自帶、游刃有餘的熟悉本領，為你提供穩健底蘊。` : '天生熟悉擅長的習慣領域，為前行提供踏實支持。',
    },
  }
}
