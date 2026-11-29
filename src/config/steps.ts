import type { MeasureDirection } from '../lib/audio/rangeTracker'
import type { StepId } from '../lib/storage/records'

export interface StepDefinition {
  id: StepId
  title: string
  /** 地声・裏声・無理なく歌える音域のどれか(色分けに使う) */
  kind: 'chest' | 'falsetto' | 'comfort'
  /** 最低音を探す(lowest)か、最高音を探す(highest)か */
  direction: MeasureDirection
  optional: boolean
  summary: string
  /** 音の出し方・測定方法 */
  instructions: string[]
  /** 補足(注意点・コツ) */
  tips: string[]
}

/** 測定中は、安定時間(既定 0.5 秒)だけ同じ高さをキープすると記録される。 */
const KEEP_HINT = '記録したい高さで、約0.5秒そのまま声を伸ばして(キープして)ください。'

export const STEPS: readonly StepDefinition[] = [
  {
    id: 'lowest',
    title: '地声の最低音',
    kind: 'chest',
    direction: 'lowest',
    optional: false,
    summary: '地声ではっきり出せる、いちばん低い音',
    instructions: [
      '「あー」と、話すときのような自然な地声で、楽に声を出します。',
      '声の高さを、ゆっくり下げていきます(階段を降りるように、半音ずつでも、なめらかでも構いません)。',
      '声として響きが保てる、いちばん低い音まで下げてください。',
      KEEP_HINT,
    ],
    tips: [
      '息だけの声や、ガラガラした「うなり声(ボーカルフライ)」になる手前までで十分です。',
      '喉を押し下げたり、無理に絞り出したりしないでください。',
    ],
  },
  {
    id: 'chestHighest',
    title: '地声の最高音',
    kind: 'chest',
    direction: 'highest',
    optional: false,
    summary: '地声(裏声に切り替えず)で出せる、いちばん高い音',
    instructions: [
      '「あー」と、話し声の延長のような地声で発声します。',
      '裏声(ファルセット)に切り替えないまま、声の高さをゆっくり上げていきます。',
      '声がひっくり返る(裏声に変わる)直前の、苦しくない最高の音を探してください。',
      KEEP_HINT,
    ],
    tips: [
      '叫ぶような声や、喉を締めつけた声は避けてください。苦しくなる手前でやめて大丈夫です。',
      '地声と裏声の自動判別は行いません。このステップでは、地声のつもりで出した音を記録します。',
    ],
  },
  {
    id: 'falsettoHighest',
    title: '裏声の最高音',
    kind: 'falsetto',
    direction: 'highest',
    optional: false,
    summary: '裏声(ファルセット)で出せる、いちばん高い音',
    instructions: [
      '息が混ざるような、軽くやわらかい裏声(ファルセット)で「あー」または「ふー」と発声します。',
      '地声の最高音より高い音から始めて、裏声のまま、ゆっくり声の高さを上げていきます。',
      '細くならずに出せる、いちばん高い音まで上げてください。',
      KEEP_HINT,
    ],
    tips: [
      'ホイッスルボイスのような極端な高音ではなく、通常の裏声で測定してください。',
      '喉が痛い・つらいと感じたら、そこで中止してください。',
    ],
  },
  {
    id: 'comfortLow',
    title: '無理なく歌える最低音',
    kind: 'comfort',
    direction: 'lowest',
    optional: true,
    summary: '歌の中で、余裕を持って使える低い音(任意)',
    instructions: [
      'カラオケで曲を歌うつもりで、「あー」と普通の声量で声を出します。',
      '声の高さをゆっくり下げ、無理なくしっかり声が出せる、いちばん低い音で止めてください。',
      KEEP_HINT,
    ],
    tips: ['「出せる限界」ではなく、「歌の中で安心して使える」低さを目安にしてください。'],
  },
  {
    id: 'comfortHigh',
    title: '無理なく歌える最高音',
    kind: 'comfort',
    direction: 'highest',
    optional: true,
    summary: '歌の中で、余裕を持って使える高い音(任意)',
    instructions: [
      'カラオケで曲を歌うつもりで、「あー」と普通の声量で声を出します。',
      '声の高さをゆっくり上げ、無理なく、楽にのびのびと声が出せる、いちばん高い音で止めてください。',
      KEEP_HINT,
    ],
    tips: ['「出せる限界」ではなく、「サビで余裕を持って歌える」高さを目安にしてください。'],
  },
]

export function findStep(id: StepId): StepDefinition {
  const step = STEPS.find((candidate) => candidate.id === id)
  if (!step) throw new Error(`未知の測定ステップ: ${id}`)
  return step
}
