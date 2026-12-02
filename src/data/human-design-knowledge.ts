import type { HumanDesignCenter, HumanDesignChart } from '../game/human-design-engine'

export type KnowledgeCategory = 'all' | 'channel' | 'gate' | 'center' | 'strategy_authority'

export interface ChannelKnowledge {
  kind: 'channel'
  id: string // e.g. "61-24"
  gates: [number, number]
  centers: [HumanDesignCenter, HumanDesignCenter]
  name: string
  keyEnergy: string
  dailyManifestation: string
  awarenessReminder: string
  isUserConnected?: boolean
}

export interface GateKnowledge {
  kind: 'gate'
  gate: number // 1..64
  name: string
  ichingName: string
  center: HumanDesignCenter
  channels: string[]
  coreImagery: string
  awarenessAdvice: string
  isUserActive?: boolean
  isUserHanging?: boolean
  userActivations?: Array<{ body: string; line: number; type: 'personality' | 'design' }>
}

export interface CenterKnowledge {
  kind: 'center'
  name: HumanDesignCenter
  englishName: string
  shape: string
  functionSummary: string
  definedTraits: string
  openTraits: string
  associatedGates: number[]
  isUserDefined?: boolean
  userActiveGates?: number[]
}

export interface StrategyAuthorityKnowledge {
  kind: 'strategy_authority'
  id: string
  type: 'type_strategy' | 'authority'
  title: string
  subtitle: string
  corePrinciple: string
  commonPitfalls: string
  decisionAdvice: string
  isUserMatch?: boolean
}

export type KnowledgeItem = ChannelKnowledge | GateKnowledge | CenterKnowledge | StrategyAuthorityKnowledge

/** 36 條人類圖通道完整知識庫 */
export const HD_CHANNELS_KNOWLEDGE: ChannelKnowledge[] = [
  {
    kind: 'channel',
    id: '64-47',
    gates: [64, 47],
    centers: ['頭頂', '邏輯'],
    name: '抽象思維通道',
    keyEnergy: '從過往回憶、意象與經歷中提煉智慧與靈感。',
    dailyManifestation: '腦海常自動浮現過去事件的畫面或回憶片段，善於說故事並反思生命軌跡。',
    awarenessReminder: '不要急著為每一個腦海閃念尋找具體現實解答，等待靈感自然沉澱成智慧。',
  },
  {
    kind: 'channel',
    id: '61-24',
    gates: [61, 24],
    centers: ['頭頂', '邏輯'],
    name: '覺察與思考通道',
    keyEnergy: '探索生命本質、宇宙奧秘與未知真理的深度洞察力。',
    dailyManifestation: '對形而上哲學、心靈或神秘事物充滿好奇，常在一瞬間豁然開朗（Aha! Moment）。',
    awarenessReminder: '享受思考與探索的純粹樂趣，不必執著於向他人證明所有的不可知之謎。',
  },
  {
    kind: 'channel',
    id: '63-4',
    gates: [63, 4],
    centers: ['頭頂', '邏輯'],
    name: '邏輯懷疑通道',
    keyEnergy: '透過客觀懷疑、提問與假說推導，尋找經得起檢驗的真相。',
    dailyManifestation: '習慣先持懷疑態度審視資訊，熱衷於除錯、解決問題與推敲邏輯因果。',
    awarenessReminder: '懷疑應用於科學或工作流程，切勿把懷疑無止境轉向自己或親密伴侶。',
  },
  {
    kind: 'channel',
    id: '43-23',
    gates: [43, 23],
    centers: ['邏輯', '喉嚨'],
    name: '架構獨見通道',
    keyEnergy: '將深奧抽象的內在洞見，轉化為突破常規的清晰架構與語言。',
    dailyManifestation: '常脫口而出獨特觀點；若說得太快易被認為固執或天才，說得恰當則令人驚艷。',
    awarenessReminder: '學會等待聽眾準備好或受邀時再表達，讓你的獨特視角被真正聽懂。',
  },
  {
    kind: 'channel',
    id: '11-56',
    gates: [11, 56],
    centers: ['邏輯', '喉嚨'],
    name: '好奇探索通道',
    keyEnergy: '充滿無限奇思妙想、漫遊見聞與感染人心的說故事天賦。',
    dailyManifestation: '擅長透過生動經歷或故事啟發他人，熱愛旅行、新點子與多元文化。',
    awarenessReminder: '你的想法是用來啟發世界，不等於每個念頭都必須由你親手去落實。',
  },
  {
    kind: 'channel',
    id: '17-62',
    gates: [17, 62],
    centers: ['邏輯', '喉嚨'],
    name: '組織架構通道',
    keyEnergy: '以前瞻視角綜觀大局，並以精準細節建立條理分明的系統。',
    dailyManifestation: '善於制定計畫、命名分類、列出行動步驟與向團隊闡述邏輯方案。',
    awarenessReminder: '觀點只是看世界的其中一種視角，保持彈性，避免陷入過度非黑即白的堅持。',
  },
  {
    kind: 'channel',
    id: '16-48',
    gates: [16, 48],
    centers: ['喉嚨', '脾臟'],
    name: '波長與才華通道',
    keyEnergy: '將深層直覺智慧與精湛技藝，以熱情與長年練習完美展現。',
    dailyManifestation: '渴望在專業領域精益求精；熟能生巧後能展現大師級的流暢演出與實務才華。',
    awarenessReminder: '相信自己已具備深厚底蘊，不要因為害怕不夠完美而遲遲不敢站上舞台。',
  },
  {
    kind: 'channel',
    id: '20-57',
    gates: [20, 57],
    centers: ['喉嚨', '脾臟'],
    name: '直覺即時顯化通道',
    keyEnergy: '敏銳洞察當下環境生存訊號，並在剎那間即時直覺發聲與行動。',
    dailyManifestation: '有超凡的生存第六感與聽覺辨識力，往往在危急或轉折時刻直覺做對判斷。',
    awarenessReminder: '直覺只在當下輕聲提醒一次；若事後用大腦過度分析，容易錯失直覺良機。',
  },
  {
    kind: 'channel',
    id: '20-10',
    gates: [20, 10],
    centers: ['喉嚨', 'G 中心'],
    name: '覺醒自我通道',
    keyEnergy: '在當下活出純粹真實自我，以身作則展現自愛與自我接納。',
    dailyManifestation: '不做作、不偽裝，專注於當下的自我安頓；你的坦然生活能無形賦權身邊的人。',
    awarenessReminder: '無須向他人證明自己的生活方式，只要堅定地做自己，就是給世界最好的禮物。',
  },
  {
    kind: 'channel',
    id: '20-34',
    gates: [20, 34],
    centers: ['喉嚨', '薦骨'],
    name: '魅力魅惑通道',
    keyEnergy: '當專注投入回應之事時，散發出勢不可擋的強大動能與忙碌光彩。',
    dailyManifestation: '行動極為迅速，一旦投入便進入超高效率專注狀態，不喜歡被外人無謂打斷。',
    awarenessReminder: '確認動能來自薦骨的真實回應，避免為了「讓自己看起來很忙」而盲目瞎忙。',
  },
  {
    kind: 'channel',
    id: '12-22',
    gates: [12, 22],
    centers: ['喉嚨', '情緒'],
    name: '開放與魅力通道',
    keyEnergy: '帶著深刻的情感共鳴與迷人優雅，在對的氛圍下打動人心。',
    dailyManifestation: '心情好時風采迷人、善於社交；心情不對時則極端渴望獨處，生人勿近。',
    awarenessReminder: '尊重自己內在的情緒氣候，情緒不在狀態時切勿勉強社交，給自己安靜時空。',
  },
  {
    kind: 'channel',
    id: '35-36',
    gates: [35, 36],
    centers: ['喉嚨', '情緒'],
    name: '短暫變革與體驗通道',
    keyEnergy: '熱衷嘗試未曾有過的冒險，在人生的萬千歷練中提煉成熟智慧。',
    dailyManifestation: '討厭一成不變的生活，對未知的感官、情感或冒險經歷充滿體驗渴望。',
    awarenessReminder: '每一次體驗本身就是目的與收穫，放下「一定要換得什麼結果」的功利執著。',
  },
  {
    kind: 'channel',
    id: '21-45',
    gates: [21, 45],
    centers: ['意志力', '喉嚨'],
    name: '金錢與資源統籌通道',
    keyEnergy: '主宰物質資源分配、維護部族財富自主並引領群體富足。',
    dailyManifestation: '具有天生老闆、領主或財務主管特質，注重預算掌控、資源配置與實體成果。',
    awarenessReminder: '學會適度信任團隊並適時授權，避免事必躬親而陷入過度的掌控壓力。',
  },
  {
    kind: 'channel',
    id: '7-31',
    gates: [7, 31],
    centers: ['G 中心', '喉嚨'],
    name: '創始先鋒領導通道',
    keyEnergy: '順應民意與眾人推舉，以民主與遠見引領群體走向全新未來。',
    dailyManifestation: '天然的領導者與團隊發言人，善於傾聽群體聲音並凝聚共識轉化為方向。',
    awarenessReminder: '領導力來自群體的真誠邀請與信任，切忌專橫獨斷或強行要求他人追隨。',
  },
  {
    kind: 'channel',
    id: '1-8',
    gates: [1, 8],
    centers: ['G 中心', '喉嚨'],
    name: '靈感原創展現通道',
    keyEnergy: '以純粹的原創藝術與獨特風格，勇敢展現自我並啟發世人。',
    dailyManifestation: '拒絕盲從潮流，穿著、思考或作品自成一格，熱愛以身作則展現美與創意。',
    awarenessReminder: '堅持走自己的非凡路徑，你的價值在於你的獨一無二，無須迎合大眾標準。',
  },
  {
    kind: 'channel',
    id: '13-33',
    gates: [13, 33],
    centers: ['G 中心', '喉嚨'],
    name: '見證與回顧通道',
    keyEnergy: '傾聽萬物與世人經歷，在安靜閉關中把生命歷史沉澱為不朽智慧。',
    dailyManifestation: '常成為身邊親友傾吐心事或秘密的對象；歷經世事後善於總結經驗並撰寫記錄。',
    awarenessReminder: '在傾聽他人故事時保持界線，並給予自己足夠的獨處時間消化與淨化身心。',
  },
  {
    kind: 'channel',
    id: '25-51',
    gates: [25, 51],
    centers: ['G 中心', '意志力'],
    name: '天真跳躍突圍通道',
    keyEnergy: '經歷突發震撼與挑戰後激發靈魂覺醒，勇於開創前人未至的新天地。',
    dailyManifestation: '敢於嘗試看似不可能的挑戰，性格中有股無所畏懼的赤子勇氣與競爭突圍力。',
    awarenessReminder: '將競爭心昇華為戰勝自我，以無條件的慈悲之愛包容一切境遇與夥伴。',
  },
  {
    kind: 'channel',
    id: '2-14',
    gates: [2, 14],
    centers: ['G 中心', '薦骨'],
    name: '脈動與指引通道',
    keyEnergy: '結合生命方向指南針與充沛工作動能，創造巨大財富與資源推動力。',
    dailyManifestation: '像強大的金鑰引擎，當投入熱愛之事時，能驅動整個團隊走向豐盛繁榮。',
    awarenessReminder: '把寶貴的動能保留給真正點燃你熱情的事業，切勿為了金錢出賣心魂。',
  },
  {
    kind: 'channel',
    id: '5-15',
    gates: [5, 15],
    centers: ['G 中心', '薦骨'],
    name: '自然韻律通道',
    keyEnergy: '融入大自然生生不息的廣闊韻律，具備極端包容與調和多元的魔力。',
    dailyManifestation: '自帶穩定的生理時鐘與生活規律，同時能包容形形色色的人際節奏與文化差異。',
    awarenessReminder: '順應四季流轉與身體自發節奏，放慢步調，不要讓外界的倉促打亂內在從容。',
  },
  {
    kind: 'channel',
    id: '29-46',
    gates: [29, 46],
    centers: ['薦骨', 'G 中心'],
    name: '發現與臣服通道',
    keyEnergy: '全心全意投入身體真實體驗，在對的時空臣服於生命的奇妙安排。',
    dailyManifestation: '一旦認定便不計代價全情投入；熱愛肢體運動、舞蹈或具體身體實踐體驗。',
    awarenessReminder: '謹慎說「好」，在給出承諾前務必確認身體薦骨發出的是興奮還是勉強。',
  },
  {
    kind: 'channel',
    id: '27-50',
    gates: [27, 50],
    centers: ['薦骨', '脾臟'],
    name: '保存與守護通道',
    keyEnergy: '無私呵護弱小、傳承部族價值與維持團體可持續健康發展。',
    dailyManifestation: '天生具有照顧者與保護者本能，關注飲食健康、倫理規範與家庭社群福祉。',
    awarenessReminder: '「先照顧好自己，才能照顧好別人」，設立健康邊界，拒絕無止盡的過度消耗。',
  },
  {
    kind: 'channel',
    id: '34-57',
    gates: [34, 57],
    centers: ['薦骨', '脾臟'],
    name: '力量與直覺通道',
    keyEnergy: '將身體強大生命動能與瞬間即時直覺合而為一，維持生存無懈可擊。',
    dailyManifestation: '反應極為敏銳神速，直覺感知力深植於肌肉記憶，能敏銳躲避危險與陷阱。',
    awarenessReminder: '信任你的第一直覺反應，不要用大腦思考去反駁身體已感受到的安全警訊。',
  },
  {
    kind: 'channel',
    id: '10-57',
    gates: [10, 57],
    centers: ['G 中心', '脾臟'],
    name: '完美形態通道',
    keyEnergy: '憑藉精準的直覺本能，在任何環境中雕琢出最優雅安全的生存形態。',
    dailyManifestation: '對美感、空間品味與生存舒適度有極高要求，懂得如何讓自己過得精緻優雅。',
    awarenessReminder: '放下對外在未知的焦慮與恐懼，你天生擁有讓自己活得安然自得的直覺智慧。',
  },
  {
    kind: 'channel',
    id: '26-44',
    gates: [26, 44],
    centers: ['意志力', '脾臟'],
    name: '投降與互利通道',
    keyEnergy: '敏銳嗅出趨勢與人際潛力，以最省力的方式達成雙贏共好的行銷結盟。',
    dailyManifestation: '具有出色的商業嗅覺與說服談判天賦，善於傳遞價值並串聯對的資源合作。',
    awarenessReminder: '以誠信與真誠為根基，將強大的推廣說服力用於真正造福他人的美好事物上。',
  },
  {
    kind: 'channel',
    id: '32-54',
    gates: [32, 54],
    centers: ['脾臟', '根部'],
    name: '轉化昇華通道',
    keyEnergy: '懷抱不凡雄心與上進動力，腳踏實地累積實力並獲得社會貴人提攜。',
    dailyManifestation: '工作勤奮執著，具備敏銳的商業價值評估眼光，渴望攀登更高峰的事業境界。',
    awarenessReminder: '名利是水到渠成的結果，保持身心健康與真摯情誼，避免因野心而過勞損壞脾胃。',
  },
  {
    kind: 'channel',
    id: '28-38',
    gates: [28, 38],
    centers: ['脾臟', '根部'],
    name: '困頓與奮戰通道',
    keyEnergy: '勇於直面生存恐懼，終其一生執著於探尋生命真正值得為之奮戰的意義。',
    dailyManifestation: '遇強則強、性格堅韌，不屑於平庸安逸，喜歡接受挑戰以證明自我生存價值。',
    awarenessReminder: '不要為了抗爭而抗爭，把力氣保留給真正能點亮你靈魂、值得付出的志業。',
  },
  {
    kind: 'channel',
    id: '18-58',
    gates: [18, 58],
    centers: ['脾臟', '根部'],
    name: '批評與改善通道',
    keyEnergy: '一眼看穿流程盲點與結構瑕疵，熱忱追求讓萬物更加完美卓越。',
    dailyManifestation: '天然的除錯大師、品管專家或改革者；對不夠好的事物總是忍不住提出改善意見。',
    awarenessReminder: '把改善挑剔的才華運用於工作專業與公共領域，面對親密家人多給予肯定與欣賞。',
  },
  {
    kind: 'channel',
    id: '59-6',
    gates: [59, 6],
    centers: ['薦骨', '情緒'],
    name: '繁衍與親密通道',
    keyEnergy: '打破人際防備冰山，在情感交流與能量共振中創造深度連結與繁衍。',
    dailyManifestation: '具備極強的親和力與吸引力，能迅速拉近人與人之間的距離，建立親密信任。',
    awarenessReminder: '尊重彼此的情緒週期與界線，在情緒清澈平靜時再建立或確認重大深度關係。',
  },
  {
    kind: 'channel',
    id: '3-60',
    gates: [3, 60],
    centers: ['薦骨', '根部'],
    name: '突變重組通道',
    keyEnergy: '在既有舊體系的限制與脈衝中，醞釀出震撼性的全新生命範式突變。',
    dailyManifestation: '時常經歷不可預測的能量脈衝；看似停滯卡關的時刻，往往正在醞釀革命性創新。',
    awarenessReminder: '接納突變前的沉寂與限制，不要在沒動靜時焦躁硬衝，耐性是孕育奇蹟的溫床。',
  },
  {
    kind: 'channel',
    id: '9-52',
    gates: [9, 52],
    centers: ['薦骨', '根部'],
    name: '專注與靜定通道',
    keyEnergy: '像高山般安坐靜定，將全部心神聚焦於細微之處以完成浩大工程。',
    dailyManifestation: '具備驚人的久坐專注力，能長時間耐住枯燥，細密鑽研複雜龐大的專題細節。',
    awarenessReminder: '確認專注的方向是否值得；久坐後記得起身舒展筋骨，平衡身心能量。',
  },
  {
    kind: 'channel',
    id: '42-53',
    gates: [42, 53],
    centers: ['薦骨', '根部'],
    name: '成熟與循環通道',
    keyEnergy: '歷經事物起始、發展、高潮至圓滿落幕的完整生命週期與成熟循環。',
    dailyManifestation: '適合參與長週期專案；重視事物是否有始有終，能帶領團隊走完完整歷程。',
    awarenessReminder: '謹慎開啟新專案，一旦啟動便會走完循環；確認薦骨真正回應再投入開展。',
  },
  {
    kind: 'channel',
    id: '37-40',
    gates: [37, 40],
    centers: ['情緒', '意志力'],
    name: '社群與凝聚通道',
    keyEnergy: '以清晰誠信的盟約與溫暖情感，為家庭社群無私奉獻並共享豐盛。',
    dailyManifestation: '重視承諾、家庭聚會與團隊情感；在外打拼奉獻後，需要安靜的個人空間充電。',
    awarenessReminder: '付出需建立在公平互惠與明確約定之上，避免單方面犧牲而積累內在委屈怨懟。',
  },
  {
    kind: 'channel',
    id: '30-41',
    gates: [30, 41],
    centers: ['情緒', '根部'],
    name: '夢想與渴望通道',
    keyEnergy: '在生命深處點燃全新渴望與情感願景，激勵世人勇於做夢並追求心靈昇華。',
    dailyManifestation: '心底總充滿對浪漫、理想與未知體驗的憧憬；情緒浪潮來時渴望澎湃燃燒。',
    awarenessReminder: '抱持「純粹渴望但不執著結果」的心態，接納現實與夢想間的落差，享受心靈憧憬。',
  },
  {
    kind: 'channel',
    id: '39-55',
    gates: [39, 55],
    centers: ['根部', '情緒'],
    name: '情緒起伏與豐盛通道',
    keyEnergy: '透過深刻的情感憂鬱與昇華，點燃靈魂對自由、真理與藝術的極致追求。',
    dailyManifestation: '情緒起伏深沉多變；在低潮時常創作出震撼心靈的藝術、音樂或文字作品。',
    awarenessReminder: '接納情緒的高低潮為自然節律，不在情緒波谷時妄下結論，沉澱即是豐盛養分。',
  },
  {
    kind: 'channel',
    id: '19-49',
    gates: [19, 49],
    centers: ['根部', '情緒'],
    name: '綜攝與親和通道',
    keyEnergy: '敏銳感知群體對空間、食物與情感關懷的需求，堅持原則以維護平等。',
    dailyManifestation: '對人際觸碰、寵物交流與社群互動極度敏感；重視彼此是否相互尊重與忠誠。',
    awarenessReminder: '在滿足他人需求之前，先確認自己的基本身心需求是否已獲得安頓與呵護。',
  },
  {
    kind: 'channel',
    id: '34-10',
    gates: [34, 10],
    centers: ['薦骨', 'G 中心'],
    name: '探索與開拓通道',
    keyEnergy: '追隨內在薦骨純粹生命力量，獨立自主地活出最忠於自己的原創信念。',
    dailyManifestation: '不依賴他人認同，以無比堅定的個人步伐探索世界，行事風格極度獨立有主見。',
    awarenessReminder: '做自己並非故意孤僻或對抗，在保持獨立自尊的同時，保持對周遭的溫和善意。',
  },
]

/** 64 閘門完整知識庫 */
const RAW_GATES = [
  { gate: 1, name: '自我表達／創意之門', ichingName: '乾為天', center: 'G 中心' as const, channels: ['1-8'], coreImagery: '萬物始生、源源不絕的純粹創造力與靈感火花。', awarenessAdvice: '專注投入於原創性創作，放下是否迎合世俗的焦慮，享受純粹表達。' },
  { gate: 2, name: '方向之門／接受之道', ichingName: '坤為地', center: 'G 中心' as const, channels: ['2-14'], coreImagery: '接收大地之母的滋養，內在生命指南針與順應之道。', awarenessAdvice: '相信自己天生具有對方向的敏銳嗅覺，不急於掌控結果，允許生命引導自己前行。' },
  { gate: 3, name: '秩序與重組之門', ichingName: '水雷屯', center: '薦骨' as const, channels: ['3-60'], coreImagery: '於混亂與新生萌芽中建立全新秩序與突破架構。', awarenessAdvice: '面對萬事起頭難的混亂不慌亂，靜候萌芽契機自然成形。' },
  { gate: 4, name: '尋求答案之門', ichingName: '山水蒙', center: '邏輯' as const, channels: ['63-4'], coreImagery: '針對懷疑提出具體概念、解答與假說以安撫心智。', awarenessAdvice: '明確知道大腦想出的答案只是假說，需要時間與實踐驗證，不強加於自身重大決定。' },
  { gate: 5, name: '規律節奏之門', ichingName: '水天需', center: '薦骨' as const, channels: ['5-15'], coreImagery: '順應自然節奏、生理時鐘與生命韻律的蓄積力量。', awarenessAdvice: '尊重自己的固定生活習慣與作息節奏，在穩定節奏中蓄積身心能量。' },
  { gate: 6, name: '衝突與界線之門', ichingName: '天水訟', center: '情緒' as const, channels: ['59-6'], coreImagery: '決定是否開放他人進入親密空間的情感界線與摩擦篩選。', awarenessAdvice: '尊重內在情緒波，在情緒平靜時再開啟深入溝通或親密連結。' },
  { gate: 7, name: '領導指引之門', ichingName: '地水師', center: 'G 中心' as const, channels: ['7-31'], coreImagery: '默默指引方向的民主幕後領導與策略規劃。', awarenessAdvice: '順應被眾人擁戴而非強勢爭權，以智慧引導團隊邁向光明前景。' },
  { gate: 8, name: '貢獻展現之門', ichingName: '水地比', center: '喉嚨' as const, channels: ['1-8'], coreImagery: '透過自身獨特性以身作則，啟發他人共同展現自我。', awarenessAdvice: '不隨波逐流，勇敢展現最真實的創造力，成為群體中的示範標竿。' },
  { gate: 9, name: '專注聚焦之門', ichingName: '風天小畜', center: '薦骨' as const, channels: ['9-52'], coreImagery: '專注於細節與微小進展的持續能量，積累成巨大成果。', awarenessAdvice: '將強大的專注力保留給真正值得投入的目標，避免在瑣事中耗損心力。' },
  { gate: 10, name: '自身之愛之門', ichingName: '天澤履', center: 'G 中心' as const, channels: ['10-20', '10-34', '10-57'], coreImagery: '探索自我價值、行為準則與活出本質的生命實踐。', awarenessAdvice: '無條件接納並熱愛最真實的自己，在任何情境中保持自我風骨與尊嚴。' },
  { gate: 11, name: '理念靈感之門', ichingName: '地天泰', center: '邏輯' as const, channels: ['11-56'], coreImagery: '腦海中充滿源源不絕的哲學理念、圖像與故事概念。', awarenessAdvice: '享受靈感的流動，明白想法旨在分享與啟發，而非每個想法都必須由自己親手執行。' },
  { gate: 12, name: '謹慎節制之門', ichingName: '天地否', center: '喉嚨' as const, channels: ['12-22'], coreImagery: '感受氛圍對的時機才開啟社交表達的獨特聲音與風度。', awarenessAdvice: '當心情不對或氛圍不佳時允許自己安靜獨處，等待對的心境再發聲。' },
  { gate: 13, name: '傾聽聆聽之門', ichingName: '天火同人', center: 'G 中心' as const, channels: ['13-33'], coreImagery: '像宇宙樹般沉靜接納他人秘密與過往故事的同理聆聽者。', awarenessAdvice: '保持溫暖傾聽的同時設立健康心理界線，不讓他人過往的沉重包袱壓垮自己。' },
  { gate: 14, name: '豐盛動能之門', ichingName: '火天大有', center: '薦骨' as const, channels: ['2-14'], coreImagery: '透過熱愛的工作創造巨大物質財富與資源推動力。', awarenessAdvice: '唯有把生命能量投注於真正熱愛的事情時，才能吸引源源不絕的豐盛繁榮。' },
  { gate: 15, name: '極端包容之門', ichingName: '地山謙', center: 'G 中心' as const, channels: ['5-15'], coreImagery: '能適應極端節奏、熱愛多元文化與人類廣泛經驗的博愛胸懷。', awarenessAdvice: '接納自己與他人多變的作息與生活節奏，在浩瀚差異中看見生命美感。' },
  { gate: 16, name: '技藝熱忱之門', ichingName: '雷地豫', center: '喉嚨' as const, channels: ['16-48'], coreImagery: '透過不斷練習掌握精湛技藝，並以熱情感染群體。', awarenessAdvice: '享受熟能生巧的淬鍊過程，在專業領域精益求精，勇敢展現實力。' },
  { gate: 17, name: '觀點見解之門', ichingName: '澤雷隨', center: '邏輯' as const, channels: ['17-62'], coreImagery: '具備前瞻眼光，構建系統化見解與邏輯架構。', awarenessAdvice: '明白觀點只是視角之一，等待受邀或適當場合再分享，不強求他人認同。' },
  { gate: 18, name: '修正改善之門', ichingName: '山風蠱', center: '脾臟' as const, channels: ['18-58'], coreImagery: '一眼看出架構瑕疵、制度盲點與需要修復之處的天賦。', awarenessAdvice: '把挑剔改善能力用於工作流程或作品，對待身邊親友則多給予溫暖包容。' },
  { gate: 19, name: '敏銳需求之門', ichingName: '地澤臨', center: '根部' as const, channels: ['19-49'], coreImagery: '敏銳感知群體對空間、食物、安全與歸屬的基礎需求。', awarenessAdvice: '先照顧好自己的生存需求與安全感，再去回應周遭親友的需要。' },
  { gate: 20, name: '當下覺察之門', ichingName: '風地觀', center: '喉嚨' as const, channels: ['20-10', '20-34', '20-57'], coreImagery: '安住於當下此時此刻的純粹覺知與即時發聲。', awarenessAdvice: '放下過去懊悔與未來焦慮，在呼吸與當下中體驗生命的純然存在。' },
  { gate: 21, name: '掌控調配之門', ichingName: '火雷噬嗑', center: '意志力' as const, channels: ['21-45'], coreImagery: '掌控物資分派、守護資源分配與經濟掌控力。', awarenessAdvice: '適合擔任資源管理者，但需避免過度微觀管理而給身邊人帶來控制感。' },
  { gate: 22, name: '開放優雅之門', ichingName: '山火賁', center: '情緒' as const, channels: ['12-22'], coreImagery: '帶著情緒深度與迷人魅力，優雅傾聽社交世界的聲音。', awarenessAdvice: '心情愉悅時散發動人光芒，心情低落時切勿勉強社交。' },
  { gate: 23, name: '轉化提煉之門', ichingName: '山地剝', center: '喉嚨' as const, channels: ['43-23'], coreImagery: '能將複雜深奧的內在洞見提煉為淺顯易懂的語言。', awarenessAdvice: '等待對的時機與聽眾準備好再發言，讓前瞻智慧精準落地。' },
  { gate: 24, name: '沉澱合理化之門', ichingName: '地雷復', center: '邏輯' as const, channels: ['61-24'], coreImagery: '在安靜閉關中讓大腦思維沉澱，螺旋式探索靈感實相。', awarenessAdvice: '不急於當下想通所有事情，給心智足夠的空白安靜時間。' },
  { gate: 25, name: '天真純愛之門', ichingName: '天雷無妄', center: 'G 中心' as const, channels: ['25-51'], coreImagery: '歷經生命創傷後仍保有對世間萬物的無條件之愛與赤子之心。', awarenessAdvice: '視每一次生命波折為靈魂淬鍊，讓愛與慈悲自然流淌。' },
  { gate: 26, name: '傳遞轉化之門', ichingName: '山天大畜', center: '意志力' as const, channels: ['26-44'], coreImagery: '善於包裝行銷、溝通理念並以最少力氣達成最大效益。', awarenessAdvice: '堅守誠信原則，用卓越的溝通魅力推廣真正有價值的美好事物。' },
  { gate: 27, name: '照顧滋養之門', ichingName: '山雷頤', center: '薦骨' as const, channels: ['27-50'], coreImagery: '像母親般無私照顧、守護與滋養生命成長的能量。', awarenessAdvice: '謹記先滋養飽滿自己，才能真正照顧好他人，避免無底線犧牲。' },
  { gate: 28, name: '奮鬥意義之門', ichingName: '澤風大過', center: '脾臟' as const, channels: ['28-38'], coreImagery: '勇於挑戰未知的恐懼，執著於探尋生命真正的生存價值與意義。', awarenessAdvice: '慎選值得為之奮戰的目標，放下無謂的徒勞對抗。' },
  { gate: 29, name: '承諾投入之門', ichingName: '坎為水', center: '薦骨' as const, channels: ['29-46'], coreImagery: '一旦身體答應便全力以赴、勇往直前的投入熱忱。', awarenessAdvice: '謹慎承諾，只對真正引發身體共鳴的事情說「好」。' },
  { gate: 30, name: '渴望命運之門', ichingName: '離為火', center: '情緒' as const, channels: ['30-41'], coreImagery: '滿懷對生命情感體驗的深切渴望，在命運浪潮中燃燒熱忱。', awarenessAdvice: '接納人生無常與期待落差，把渴望昇華為藝術或精神追求。' },
  { gate: 31, name: '領袖民望之門', ichingName: '澤山咸', center: '喉嚨' as const, channels: ['7-31'], coreImagery: '受到群體信任與推舉的公眾代言人與魅力領袖。', awarenessAdvice: '順從眾人邀請發聲，以民主開放胸襟凝聚共識。' },
  { gate: 32, name: '延續傳承之門', ichingName: '雷風恆', center: '脾臟' as const, channels: ['32-54'], coreImagery: '敏銳辨識傳統與革新價值，維護基業長青與可持續發展。', awarenessAdvice: '相信自己辨識潛力人才與商業價值的直覺眼光。' },
  { gate: 33, name: '隱退反思之門', ichingName: '天山遁', center: '喉嚨' as const, channels: ['13-33'], coreImagery: '在喧囂歷程後退居幕後，梳理記憶、沈澱智慧與撰寫回憶錄。', awarenessAdvice: '安排規律的獨處時光，把生活經驗轉化為深刻的人生智慧。' },
  { gate: 34, name: '原生力量之門', ichingName: '雷天大壯', center: '薦骨' as const, channels: ['34-10', '34-20', '34-57'], coreImagery: '獨立而純粹的強大生命力與身體行動能量。', awarenessAdvice: '唯有在順應自身策略與回應時運用力量，避免盲目逞強。' },
  { gate: 35, name: '體驗歷練之門', ichingName: '火地晉', center: '喉嚨' as const, channels: ['35-36'], coreImagery: '渴望嘗試新鮮事物、在萬千經歷中拓寬視野的多面冒險家。', awarenessAdvice: '享受體驗過程本身，不在尚未嘗試前就預設立場。' },
  { gate: 36, name: '危機應變之門', ichingName: '地火明夷', center: '情緒' as const, channels: ['35-36'], coreImagery: '在情感風暴與未知危機中摸索出成熟應對智慧的同理心。', awarenessAdvice: '接納情緒的動盪起伏，在生命的低谷淬鍊出深邃的同理溫柔。' },
  { gate: 37, name: '家族友誼之門', ichingName: '風火家人', center: '情緒' as const, channels: ['37-40'], coreImagery: '凝聚社群夥伴、維繫家庭溫情與建立互信盟約的心靈黏著劑。', awarenessAdvice: '透過真誠的擁抱與清晰約定維護關係，避免情緒勒索。' },
  { gate: 38, name: '勇者戰士之門', ichingName: '火澤睽', center: '根部' as const, channels: ['28-38'], coreImagery: '為了堅守個人真理與崇高理想而無畏奮戰的獨立靈魂。', awarenessAdvice: '將對抗的力氣投入在正義與價值追尋上，而非日常無意義爭執。' },
  { gate: 39, name: '挑釁挑動之門', ichingName: '水山蹇', center: '根部' as const, channels: ['39-55'], coreImagery: '透過言語或行動激發他人內在真實情緒與生命熱情的天賦。', awarenessAdvice: '覺察自己的挑動能量，把它轉化為破除僵局、打破麻木的活力引信。' },
  { gate: 40, name: '獨處奉獻之門', ichingName: '雷水解', center: '意志力' as const, channels: ['37-40'], coreImagery: '在為社群或家人全力付出後，需要徹底退回個人城堡修生養息。', awarenessAdvice: '敢於設立休息界線，給自己完整的個人空間充電。' },
  { gate: 41, name: '想像願景之門', ichingName: '山澤損', center: '根部' as const, channels: ['30-41'], coreImagery: '人類圖輪盤起點，點燃全新夢想、渴望與情感願景的原初火花。', awarenessAdvice: '珍惜純真的想像力，等待現實中的對的因緣讓夢想開花結果。' },
  { gate: 42, name: '完成結尾之門', ichingName: '風雷益', center: '薦骨' as const, channels: ['42-53'], coreImagery: '善於讓事物圓滿收尾、跨越生命循環週期與結出果實。', awarenessAdvice: '凡事有始有終，確認薦骨真正有動能再開展新循環。' },
  { gate: 43, name: '突破洞見之門', ichingName: '澤天夬', center: '邏輯' as const, channels: ['43-23'], coreImagery: '自帶不合常規卻往往一針見血的前瞻性「啊哈！」獨立洞見。', awarenessAdvice: '等待他人準備好聆聽再分享，避免被當成固執或難以理解。' },
  { gate: 44, name: '警覺辨識之門', ichingName: '天風姤', center: '脾臟' as const, channels: ['26-44'], coreImagery: '擁有超常嗅覺，一眼看清歷史模式、警覺風險並識別人際潛力。', awarenessAdvice: '相信自己對人際氣味與合作契機的第一直覺。' },
  { gate: 45, name: '領主君臨之門', ichingName: '澤地萃', center: '喉嚨' as const, channels: ['21-45'], coreImagery: '具備聚集群體、守護部落領地並共享豐盛成果的大家長風範。', awarenessAdvice: '照顧好追隨者的福祉，以寬容智慧領導群體。' },
  { gate: 46, name: '臣服體驗之門', ichingName: '地風升', center: 'G 中心' as const, channels: ['29-46'], coreImagery: '全心全意熱愛這副身體肉身，在對的時機出現在對的地方的幸運兒。', awarenessAdvice: '善待身體、沉浸於身體運動感官體驗，享受生命旅程。' },
  { gate: 47, name: '領悟豁然之門', ichingName: '澤水困', center: '邏輯' as const, channels: ['64-47'], coreImagery: '在苦思冥想與繁雜記憶堆疊後，迎來柳暗花明的茅塞頓開。', awarenessAdvice: '不跟大腦死磕糾纏，放鬆心情往往能迎來靈光一閃。' },
  { gate: 48, name: '深度智慧之門', ichingName: '水風井', center: '脾臟' as const, channels: ['16-48'], coreImagery: '內在深不見底的古老智慧之井，蘊藏化解難題的深層解決方案。', awarenessAdvice: '放下「我準備得還不夠充分」的恐懼，深厚底蘊早已在體內。' },
  { gate: 49, name: '原則革命之門', ichingName: '澤火革', center: '情緒' as const, channels: ['19-49'], coreImagery: '為了更高道德原則、社會公義與純潔關係而敢於掀起革新。', awarenessAdvice: '依循情緒清澈度推動改變，避免在盛怒下做出破壞性決策。' },
  { gate: 50, name: '價值守護之門', ichingName: '火風鼎', center: '脾臟' as const, channels: ['27-50'], coreImagery: '守護部落文化傳承、倫理規範與世代安康的智慧長老。', awarenessAdvice: '審視傳統規矩是否符合當代人性需求，智慧融合守成與演進。' },
  { gate: 51, name: '驚蟄覺醒之門', ichingName: '震為雷', center: '意志力' as const, channels: ['25-51'], coreImagery: '歷經突發震撼衝擊而激發超凡勇氣，喚醒靈魂深層覺醒的勇士。', awarenessAdvice: '把生命中的意外震撼視為躍升契機，引領他人跨越恐懼。' },
  { gate: 52, name: '靜止錨定之門', ichingName: '艮為山', center: '根部' as const, channels: ['9-52'], coreImagery: '具備如山嶽般巍峨不動的靜心定力，能在紛擾中安坐聚焦。', awarenessAdvice: '透過冥想、深呼吸或安靜片刻，讓躁動的腎上腺素沉澱為深沉專注。' },
  { gate: 53, name: '開啟啟動之門', ichingName: '風山漸', center: '根部' as const, channels: ['42-53'], coreImagery: '總是躍躍欲試開啟新專案、新旅程與嶄新篇章的開拓動能。', awarenessAdvice: '確認身邊有能夠協助收尾結案的夥伴再啟動新局。' },
  { gate: 54, name: '雄心野心之門', ichingName: '雷澤歸妹', center: '根部' as const, channels: ['32-54'], coreImagery: '懷抱強烈向上奮進、實現階層躍遷與成就卓越的渴望。', awarenessAdvice: '保持踏實真摯，結合高貴志向與專業技能，贏得貴人賞識。' },
  { gate: 55, name: '豐盛心境之門', ichingName: '雷火豐', center: '情緒' as const, channels: ['39-55'], coreImagery: '深刻體會情緒本質是如詩如歌的靈性波浪，心境自由即是最高豐盛。', awarenessAdvice: '不強求自己隨時保持開心，接納憂鬱亦是靈魂創作的養分。' },
  { gate: 56, name: '探索說書之門', ichingName: '火山旅', center: '喉嚨' as const, channels: ['11-56'], coreImagery: '善於遊歷四方、蒐集奇聞軼事並用生動語言打動人心的說書人。', awarenessAdvice: '分享故事啟發他人，而非拿自己的觀念去教訓他人。' },
  { gate: 57, name: '直覺清晰之門', ichingName: '巽為風', center: '脾臟' as const, channels: ['10-57', '20-57', '34-57'], coreImagery: '擁有如微風拂過般靈敏的聽覺直覺，能預知危險並洞察未來。', awarenessAdvice: '傾聽內心細微的「第一聲音」，在寧靜中捕捉直覺智慧。' },
  { gate: 58, name: '喜悅活力之門', ichingName: '兌為澤', center: '根部' as const, channels: ['18-58'], coreImagery: '對生命的無盡熱愛與改善世界讓一切更美好的歡慶泉源。', awarenessAdvice: '將挑剔改善的熱忱用在熱愛的事物上，享受生活中的每一抹歡笑。' },
  { gate: 59, name: '親密生殖之門', ichingName: '風水渙', center: '薦骨' as const, channels: ['59-6'], coreImagery: '輕易化解人際隔閡與防備心，建立深度親密信任的強烈能量。', awarenessAdvice: '運用在需要破冰或建立信任的合作場域，尊重彼此身心邊界。' },
  { gate: 60, name: '接納限制之門', ichingName: '水澤節', center: '根部' as const, channels: ['3-60'], coreImagery: '深刻接納現實世界的局限與邊界，並在既有限制中激發神奇突變。', awarenessAdvice: '不盲目抗拒環境限制，將限制化為孕育突破性創新的肥沃土壤。' },
  { gate: 61, name: '內在真理之門', ichingName: '風澤中孚', center: '頭頂' as const, channels: ['61-24'], coreImagery: '對宇宙大千、生命真理與未解之謎充滿無窮探索渴望的哲人。', awarenessAdvice: '享受探索未知奧秘的過程，學會與無法言說的神秘和諧共處。' },
  { gate: 62, name: '細節闡述之門', ichingName: '雷山小過', center: '喉嚨' as const, channels: ['17-62'], coreImagery: '善於將抽象概念命名、分類並用精準縝密的事實細節清楚表達。', awarenessAdvice: '在需要制定標準規範或報告分析時展現實力，日常相處多留些隨意浪漫。' },
  { gate: 63, name: '邏輯質疑之門', ichingName: '水火既濟', center: '頭頂' as const, channels: ['63-4'], coreImagery: '對任何現存結論抱持健康懷疑，推動科學驗證與邏輯求真的大腦。', awarenessAdvice: '懷疑是為了找出更佳解法，切勿把懷疑轉向苛責自己或質疑親密關係。' },
  { gate: 64, name: '意象反思之門', ichingName: '火水未濟', center: '頭頂' as const, channels: ['64-47'], coreImagery: '腦海中如放映幻燈片般不斷浮現過去記憶畫面與豐富意象的思考者。', awarenessAdvice: '放下企圖一次解開所有人生謎題的執著，允許回憶沉澱提煉為智慧。' },
]

export const HD_GATES_KNOWLEDGE: GateKnowledge[] = RAW_GATES.map(g => ({ kind: 'gate', ...g }))

/** 九大能量中心完整知識庫 */
export const HD_CENTERS_KNOWLEDGE: CenterKnowledge[] = [
  {
    kind: 'center',
    name: '頭頂',
    englishName: 'Head Center',
    shape: '正三角形（頂端朝上）',
    functionSummary: '靈感與思想壓力，驅動人類探索未知、生命意義與終極真理。',
    definedTraits: '思維靈感穩定湧現，擁有固定的思考啟發模式與靈感接收天線。',
    openTraits: '吸收並放大外界疑問與思維壓力，具備辨識哪些問題真正值得深思的智慧；學會放下「必須替所有問題找到解答」的焦慮。',
    associatedGates: [64, 61, 63],
  },
  {
    kind: 'center',
    name: '邏輯',
    englishName: 'Ajna Center',
    shape: '倒三角形（頂端朝下）',
    functionSummary: '資訊處理、心智概念化、邏輯分析與觀點架構。',
    definedTraits: '思考運作模式固定，具備穩定的信念體系、邏輯分析力與主見。',
    openTraits: '心智極具包容彈性，能從多元視角理解事物；學會享受思考過程，無須向外界執著證明自己「永遠確定與正確」。',
    associatedGates: [47, 24, 4, 11, 17, 43],
  },
  {
    kind: 'center',
    name: '喉嚨',
    englishName: 'Throat Center',
    shape: '正方形',
    functionSummary: '能量顯化、表達交流、溝通與將各中心能量轉化為具體行動。',
    definedTraits: '擁有穩定的說話聲音、表達節奏與顯化風格。',
    openTraits: '言語風格多變能適應不同受眾；學會靜待對的時機發言，避免為了吸引注意或填補尷尬而過度滔滔不絕。',
    associatedGates: [62, 23, 56, 35, 12, 45, 33, 8, 31, 20, 16],
  },
  {
    kind: 'center',
    name: 'G 中心',
    englishName: 'G / Identity Center',
    shape: '菱形',
    functionSummary: '自我認同、生命方向、靈魂定位與無條件之愛的源頭。',
    definedTraits: '對自身本質、核心價值與生命前進方向有穩定的內在定錨感。',
    openTraits: '具備變色龍般的適應力，透過多元環境與夥伴體驗多樣人生路徑；只要身處對的空間，就會遇到對的人與對的際遇。',
    associatedGates: [1, 7, 13, 25, 46, 2, 15, 10],
  },
  {
    kind: 'center',
    name: '意志力',
    englishName: 'Heart / Ego Center',
    shape: '小型三角形',
    functionSummary: '意志力、自我價值、守護承諾、物質支配與部族經濟。',
    definedTraits: '具備強大的意志韌性與履行承諾的爆發力；需注意勞逸結合，避免過度逞強。',
    openTraits: '生來不需要向世界證明自己的價值；避免輕易給予承諾或因未達預期而陷入自我懷疑與價值貶損。',
    associatedGates: [21, 51, 26, 40],
  },
  {
    kind: 'center',
    name: '情緒',
    englishName: 'Solar Plexus Center',
    shape: '右側大三角形（指向內部）',
    functionSummary: '情緒波動、情感浪潮、熱情動力與靈性覺察。',
    definedTraits: '自帶內在情緒浪潮（高潮與低谷循環），不在當下或情緒高昂/低落時衝動做重大決定，等待情緒清澈。',
    openTraits: '如情緒放大鏡般深刻感知他人喜怒哀樂，具備超凡同理心；需學會區分「這是別人的情緒還是我的情緒」，設立情緒界線。',
    associatedGates: [36, 22, 37, 6, 49, 55, 30],
  },
  {
    kind: 'center',
    name: '薦骨',
    englishName: 'Sacral Center',
    shape: '中下方大正方形',
    functionSummary: '生命力、工作動能、持續耐力、繁殖與生命本質力量。',
    definedTraits: '（生產者／顯示生產者）活生生的能量發電機，遵循薦骨發聲（嗯哼／嗯嗯）回應投入熱愛的事，睡前消耗完動能即獲甜美安眠。',
    openTraits: '（投射者／顯示者／反映者）無可持續自產動能，適合做嚮導、決策者或觀察者；需學會在疲憊之前主動休息，避免過勞。',
    associatedGates: [34, 5, 14, 29, 59, 9, 3, 42, 27],
  },
  {
    kind: 'center',
    name: '脾臟',
    englishName: 'Spleen Center',
    shape: '左側大三角形（指向內部）',
    functionSummary: '生存本能、即時直覺、健康免疫系統、安全感與時間感知。',
    definedTraits: '當下的即時直覺如微風掠過（只提醒一次），對危險與健康狀態有極高的警覺敏銳度。',
    openTraits: '能直觀感應環境與他人的身心健康及恐懼；需注意切勿因為害怕未知或缺乏安全感而抓緊不再適合的人事物。',
    associatedGates: [48, 57, 44, 50, 32, 28, 18],
  },
  {
    kind: 'center',
    name: '根部',
    englishName: 'Root Center',
    shape: '最底部正方形',
    functionSummary: '生存壓力、腎上腺素驅動、行動推動力與演化壓力。',
    definedTraits: '能承受高壓並將外界壓力轉化為有條不紊的前進動能。',
    openTraits: '容易把外在的壓力環境直接吸收為急迫感；需時刻自我覺察「這件事真的必須現在立刻做完嗎？」，學會與壓力平靜共處。',
    associatedGates: [58, 38, 54, 53, 60, 52, 19, 39, 41],
  },
]

/** 人生策略與內在權威完整知識庫 */
export const HD_STRATEGY_AUTHORITY_KNOWLEDGE: StrategyAuthorityKnowledge[] = [
  {
    kind: 'strategy_authority',
    id: 'type-generator',
    type: 'type_strategy',
    title: '生產者（Generator）',
    subtitle: '人生策略：等待回應（Wait to Respond）',
    corePrinciple: '生命力充沛的實踐者，透過等待生活中的人事物出現在眼前，依循身體薦骨聲音回應再投入。',
    commonPitfalls: '大腦主動盲目發起事情，容易遭遇挫折（Frustration）阻礙與能量消耗。',
    decisionAdvice: '透過是非問句問自己，聆聽腹部深處的薦骨本能反應（嗯哼！好／嗯...不要），熱愛的事才全心投入。',
  },
  {
    kind: 'strategy_authority',
    id: 'type-mg',
    type: 'type_strategy',
    title: '顯示生產者（Manifesting Generator）',
    subtitle: '人生策略：等待回應並在行動前告知（Respond & Inform）',
    corePrinciple: '多工高效率的突圍者，兼具薦骨充沛能量與快速切換能力，善於快速嘗試並修正軌跡。',
    commonPitfalls: '起步太快跳過步驟，或未告知相關夥伴惹來阻礙與怒氣（Anger）。',
    decisionAdvice: '先有薦骨回應確定要做，動身前主動告知身邊利害關係人消除阻力；若發現不適合勇於修正方向。',
  },
  {
    kind: 'strategy_authority',
    id: 'type-manifestor',
    type: 'type_strategy',
    title: '顯示者（Manifestor）',
    subtitle: '人生策略：行動前告知（Inform before Acting）',
    corePrinciple: '具有純粹發起力與影響力的開拓者，能自發點燃火種、開創全新局面。',
    commonPitfalls: '討厭被控制或過度獨立，不願事先告知而引來周遭的疑慮阻擋，引發內在憤怒（Anger）。',
    decisionAdvice: '在採取行動前，主動向將受影響的人說明你的意圖與計畫，消除他人不安，換來自由與平靜（Peace）。',
  },
  {
    kind: 'strategy_authority',
    id: 'type-projector',
    type: 'type_strategy',
    title: '投射者（Projector）',
    subtitle: '人生策略：等待被邀請（Wait for the Invitation）',
    corePrinciple: '天生的能量嚮導與協調者，擅長看透系統盲點、引導團隊與有效配置他人能量。',
    commonPitfalls: '未受邀請就主動介入或給予指點，遭忽視或排斥後累積深層苦澀（Bitterness）。',
    decisionAdvice: '深耕並精進自己的專長與視野，當你的才華被他人真誠認可並發出正式邀請時，再大方展現引導智慧。',
  },
  {
    kind: 'strategy_authority',
    id: 'type-reflector',
    type: 'type_strategy',
    title: '反映者（Reflector）',
    subtitle: '人生策略：等待月亮週期 28 天（Wait a Lunar Cycle）',
    corePrinciple: '宇宙稀有鏡子（約佔 1%），九中心全開放，敏銳反映環境與社群的健康與真實狀態。',
    commonPitfalls: '在不合適的環境中被迫快速做決定，累積失望（Disappointment）與身心負擔。',
    decisionAdvice: '重大決定給予自己完整的 28 天月相循環，在不同日子與信任朋友對話傾聽自己，在環境中感受驚喜（Surprise）。',
  },
  {
    kind: 'strategy_authority',
    id: 'auth-emotional',
    type: 'authority',
    title: '情緒權威（Emotional Authority）',
    subtitle: '太陽神經叢中心定義・約佔全球 50%',
    corePrinciple: '「當下沒有絕對真理，真相隨時間浮現」。情緒自帶波動週期，必須等待情緒浪潮平復。',
    commonPitfalls: '在情緒高亢（High）時過度樂觀盲目答應，或在低谷（Low）時沮喪放棄。',
    decisionAdvice: '重大決定請讓自己「睡過一覺」，等待情緒浪潮退去、視野重回清澈平靜時再作答覆。',
  },
  {
    kind: 'strategy_authority',
    id: 'auth-sacral',
    type: 'authority',
    title: '薦骨權威（Sacral Authority）',
    subtitle: '薦骨中心定義且情緒中心開放',
    corePrinciple: '身體在當下的真實生理動能回應，非大腦的理性得失盤算。',
    commonPitfalls: '用大腦分析「應該做什麼」去壓抑身體感到無力或排斥的信號。',
    decisionAdvice: '請朋友用具體是非題詢問你，感受腹部當下跳出的聲音（Uh-huh！/ Un-un...）或身體前傾／後退的真實反應。',
  },
  {
    kind: 'strategy_authority',
    id: 'auth-splenic',
    type: 'authority',
    title: '脾臟權威（Splenic Authority）',
    subtitle: '脾臟中心定義且情緒與薦骨中心皆開放',
    corePrinciple: '當下瞬間的直覺、嗅覺與身體生存第六感。',
    commonPitfalls: '直覺只提醒一次且極為微弱，事後用大腦懷疑或理性分析而錯過自保良機。',
    decisionAdvice: '相信當下的第一瞬間感受（突然感到安心、起雞皮疙瘩或一陣怪異不適），不需要理由立刻遵從直覺。',
  },
  {
    kind: 'strategy_authority',
    id: 'auth-heart',
    type: 'authority',
    title: '意志力／心臟權威（Ego / Heart Authority）',
    subtitle: '意志力中心定義且情緒、薦骨、脾臟皆開放',
    corePrinciple: '發自內心的真摯心願與個人承諾，關注「這是我真心渴望的嗎？對我是否有好處？」。',
    commonPitfalls: '為了證明自我能力或討好群體而做出違背本心的勉強承諾。',
    decisionAdvice: '問自己「這是不是我打從心底想要投入與承諾的？我有心力去完成嗎？」，聽從心之所向。',
  },
  {
    kind: 'strategy_authority',
    id: 'auth-self',
    type: 'authority',
    title: '自我投射權威（Self-Projected Authority）',
    subtitle: 'G 中心定義且意志力、情緒、薦骨、脾臟皆開放',
    corePrinciple: '透過在未經過濾的對話中，親耳聽見自己發自內心說出的真實聲音。',
    commonPitfalls: '困在自己的腦袋裡反覆自問自答，陷入思維死胡同。',
    decisionAdvice: '找尋一位完全信任、不給予評判的傾聽者，單純向對方傾吐心聲，注意聽自己說話時哪一句話最讓你感到靈魂踏實。',
  },
  {
    kind: 'strategy_authority',
    id: 'auth-environmental',
    type: 'authority',
    title: '環境／無內在權威（Environmental / Mental Authority）',
    subtitle: '頭頂/邏輯/喉嚨定義，軀幹各中心皆開放之投射者',
    corePrinciple: '沒有體內固定的內在權威，環境即是你的共鳴板。在對的空間中才能感受到對的決定。',
    commonPitfalls: '誤以為大腦分析是決策依歸，把自己困在思考中。',
    decisionAdvice: '轉換至不同物理環境中（如自然公園、寧靜咖啡館），與不同的人交談，觀察身體在不同空間中的舒適度。',
  },
  {
    kind: 'strategy_authority',
    id: 'auth-lunar',
    type: 'authority',
    title: '月亮權威（Lunar Authority）',
    subtitle: '九大能量中心全開放之反映者專屬',
    corePrinciple: '依循月球 28 天行經 64 閘門的完整週期，沉澱出全盤客觀的深邃智慧。',
    commonPitfalls: '被社會節奏推促在數小時或數天內倉促表態下結論。',
    decisionAdvice: '給予自己足夠的時間經歷完整月亮週期，在不同的星象門戶中與身邊朋友溝通，觀察 28 天後的內在穩定共識。',
  },
]

/**
 * 依關鍵字、分類與使用者排盤結果進行查詢與狀態匹配
 */
export function searchHumanDesignKnowledge(options: {
  query?: string
  category?: KnowledgeCategory
  chart?: HumanDesignChart | null
  onlyPersonal?: boolean
}): KnowledgeItem[] {
  const { query = '', category = 'all', chart = null, onlyPersonal = false } = options
  const q = query.trim().toLowerCase()

  // 1. 處理通道列表
  let channels: ChannelKnowledge[] = HD_CHANNELS_KNOWLEDGE.map(ch => {
    const isUserConnected = !!chart?.channels.some(
      c => (c.gates[0] === ch.gates[0] && c.gates[1] === ch.gates[1]) || (c.gates[0] === ch.gates[1] && c.gates[1] === ch.gates[0])
    )
    return { ...ch, isUserConnected }
  })

  // 2. 處理閘門列表
  let gates: GateKnowledge[] = HD_GATES_KNOWLEDGE.map(g => {
    const isUserActive = !!chart?.gates.includes(g.gate)
    const isUserHanging = isUserActive && !chart?.channels.some(c => c.gates.includes(g.gate))
    const userActivations: GateKnowledge['userActivations'] = []
    if (chart) {
      for (const p of chart.personality) {
        if (p.gate === g.gate) userActivations.push({ body: p.body, line: p.line, type: 'personality' })
      }
      for (const d of chart.design) {
        if (d.gate === g.gate) userActivations.push({ body: d.body, line: d.line, type: 'design' })
      }
    }
    return { ...g, isUserActive, isUserHanging, userActivations }
  })

  // 3. 處理能量中心列表
  let centers: CenterKnowledge[] = HD_CENTERS_KNOWLEDGE.map(c => {
    const isUserDefined = !!chart?.centers.find(item => item.name === c.name)?.defined
    const userActiveGates = chart?.gates.filter(g => c.associatedGates.includes(g)) || []
    return { ...c, isUserDefined, userActiveGates }
  })

  // 4. 處理策略與權威列表
  let saList: StrategyAuthorityKnowledge[] = HD_STRATEGY_AUTHORITY_KNOWLEDGE.map(sa => {
    let isUserMatch = false
    if (chart) {
      if (sa.type === 'type_strategy' && (chart.type.includes(sa.title.slice(0, 3)) || sa.title.includes(chart.type))) {
        isUserMatch = true
      }
      if (sa.type === 'authority' && (chart.authority.includes(sa.title.slice(0, 2)) || sa.title.includes(chart.authority.slice(0, 2)))) {
        isUserMatch = true
      }
    }
    return { ...sa, isUserMatch }
  })

  // 若使用者勾選「只看我的個人排盤」
  if (onlyPersonal && chart) {
    channels = channels.filter(ch => ch.isUserConnected)
    gates = gates.filter(g => g.isUserActive)
    centers = centers.filter(c => c.isUserDefined)
    saList = saList.filter(sa => sa.isUserMatch)
  }

  // 彙整所有分類
  let allItems: KnowledgeItem[] = []
  if (category === 'all' || category === 'channel') allItems.push(...channels)
  if (category === 'all' || category === 'gate') allItems.push(...gates)
  if (category === 'all' || category === 'center') allItems.push(...centers)
  if (category === 'all' || category === 'strategy_authority') allItems.push(...saList)

  // 若無關鍵字則直接回傳
  if (!q) return allItems

  // 關鍵字搜尋比對
  return allItems.filter(item => {
    if (item.kind === 'channel') {
      const qNorm = q.replace(/\s+/g, '').replace('/', '-')
      const matchId = item.id === qNorm || item.id === `${item.gates[1]}-${item.gates[0]}`
      const matchGates = q.includes(String(item.gates[0])) && q.includes(String(item.gates[1]))
      const matchText =
        item.name.toLowerCase().includes(q) ||
        item.keyEnergy.toLowerCase().includes(q) ||
        item.dailyManifestation.toLowerCase().includes(q) ||
        item.awarenessReminder.toLowerCase().includes(q) ||
        item.centers[0].toLowerCase().includes(q) ||
        item.centers[1].toLowerCase().includes(q)
      return matchId || matchGates || matchText
    }
    if (item.kind === 'gate') {
      const matchNumber = q === String(item.gate) || q === `閘門${item.gate}` || q === `閘門 ${item.gate}` || q === `gate ${item.gate}` || q === `gate${item.gate}`
      const matchText =
        item.name.toLowerCase().includes(q) ||
        item.ichingName.toLowerCase().includes(q) ||
        item.center.toLowerCase().includes(q) ||
        item.coreImagery.toLowerCase().includes(q) ||
        item.awarenessAdvice.toLowerCase().includes(q)
      return matchNumber || matchText
    }
    if (item.kind === 'center') {
      const matchName = item.name.toLowerCase().includes(q) || item.englishName.toLowerCase().includes(q)
      const matchText = item.functionSummary.toLowerCase().includes(q) || item.definedTraits.toLowerCase().includes(q) || item.openTraits.toLowerCase().includes(q)
      return matchName || matchText
    }
    if (item.kind === 'strategy_authority') {
      const matchTitle = item.title.toLowerCase().includes(q) || item.subtitle.toLowerCase().includes(q)
      const matchText = item.corePrinciple.toLowerCase().includes(q) || item.commonPitfalls.toLowerCase().includes(q) || item.decisionAdvice.toLowerCase().includes(q)
      return matchTitle || matchText
    }
    return false
  })
}
