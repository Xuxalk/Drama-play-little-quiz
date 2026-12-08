<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { questions } from './data.ts'
import { calculateDistance } from './distance.ts'
import { backgroundFor, colors, coverGraphic, quizGraphic, resultGraphic } from './graphics.ts'
import { goBack, goForward, loadSession, newSession, orderedOptions, persistSession, recordChoice, type Session } from './session.ts'
import { show } from './show.ts'
import MeasureView from './components/MeasureView.vue'
import OverlayPanel from './components/OverlayPanel.vue'

const accessStorage = () => window.localStorage
const session = ref<Session | null>(loadSession(accessStorage))
const phase = computed(() => session.value?.stage ?? 'cover')
const index = computed(() => session.value?.index ?? 0)
const question = computed(() => questions[index.value])
const options = computed(() => orderedOptions(question.value, session.value?.seed ?? 0))
const selected = computed(() => session.value?.answers[question.value.id])
const lastQuestion = computed(() => index.value === questions.length - 1)
const progress = computed(() => (index.value + 1) / questions.length)
const number = computed(() => String(index.value + 1).padStart(2, '0'))
const distance = computed(() => {
  const value = session.value
  return value && (value.stage === 'result' || value.stage === 'measuring') ? calculateDistance(value.answers) : null
})
const cover = coverGraphic()
const resultArt = computed(() => distance.value ? resultGraphic(distance.value) : '')
const surface = computed(() => phase.value === 'intro' || phase.value === 'quiz' ? colors.white
  : phase.value === 'result' && distance.value ? backgroundFor(distance.value.band.theme) : colors.black)
const dialog = ref<'poster' | 'show' | null>(null)
const poster = ref('')
const posterState = ref<'idle' | 'working' | 'failed'>('idle')
const inWeChat = /micromessenger/i.test(navigator.userAgent)
let dialogTrigger: HTMLElement | null = null
let advanceTimer: ReturnType<typeof setTimeout> | undefined
let unlockTimer: ReturnType<typeof setTimeout> | undefined
let posterRequest = 0
const pending = ref(false)
const entering = ref(false)

function commit(value: Session | null) {
  session.value = value
  persistSession(accessStorage, value)
}

function cancelAdvance() {
  clearTimeout(advanceTimer)
  clearTimeout(unlockTimer)
  pending.value = false
  entering.value = false
}

function start() {
  if (phase.value === 'cover') commit(newSession())
}

function beginQuestions() {
  if (session.value?.stage === 'intro') commit({ ...session.value, stage: 'quiz' })
}

function nextQuestion(current: number) {
  if (entering.value || pending.value || !session.value) return
  const next = goForward(session.value, current)
  if (next === session.value) return
  // Ignore repeated taps where the next question's options appear under the same finger.
  entering.value = true
  unlockTimer = setTimeout(() => { entering.value = false }, 135)
  commit(next)
}

function choose(id: string, current: number) {
  if (pending.value || entering.value || !session.value) return
  const answered = recordChoice(session.value, current, id)
  if (answered === session.value) return
  commit(answered)
  if (lastQuestion.value) return
  pending.value = true
  advanceTimer = setTimeout(() => {
    pending.value = false
    nextQuestion(current)
  }, 235)
}

function previous() {
  if (!session.value) return
  cancelAdvance()
  commit(goBack(session.value))
}

function measure() {
  const value = session.value
  if (value?.stage === 'quiz' && lastQuestion.value && calculateDistance(value.answers)) {
    cancelAdvance()
    commit({ ...value, stage: 'measuring' })
  }
}

function reveal() {
  if (session.value?.stage === 'measuring') commit({ ...session.value, stage: 'result' })
}

function restart() {
  cancelAdvance()
  posterRequest++
  poster.value = ''
  posterState.value = 'idle'
  commit(null)
}

function openDialog(name: 'poster' | 'show', event: MouseEvent) {
  dialogTrigger = event.currentTarget as HTMLElement
  dialog.value = name
  if (name === 'poster' && !poster.value) void loadPoster()
}

function closeDialog() {
  dialog.value = null
  void nextTick(() => dialogTrigger?.focus({ preventScroll: true }))
}

async function loadPoster() {
  const value = distance.value
  if (!value || posterState.value === 'working') return
  const request = ++posterRequest
  posterState.value = 'working'
  try {
    const { createPoster } = await import('./poster.ts')
    const url = await createPoster(value, show)
    if (request === posterRequest) {
      poster.value = url
      posterState.value = 'idle'
    }
  } catch {
    if (request === posterRequest) posterState.value = 'failed'
  }
}

watch(surface, color => {
  document.body.style.backgroundColor = color
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color)
}, { immediate: true })

watch([phase, index], async () => {
  await nextTick()
  window.scrollTo(0, 0)
  document.querySelector<HTMLElement>('[data-focus]')?.focus({ preventScroll: true })
})
onBeforeUnmount(cancelAdvance)
</script>

<template>
  <main class="stage" :class="{ light: phase === 'intro' || phase === 'quiz' }" :style="{ '--surface': surface }" :inert="dialog ? true : undefined" :aria-hidden="dialog ? 'true' : undefined">
    <section v-if="phase === 'cover'" class="shell cover">
      <header class="masthead">
        <span class="brand-mark" aria-hidden="true"></span>
        <span>同名校园短剧 · 互动测试</span>
      </header>
      <div class="cover-title">
        <h1 tabindex="-1" data-focus aria-label="爱的标准距离"><span>爱的</span><span>标准距离</span></h1>
        <p lang="en">THE DISTANCE OF LOVE</p>
      </div>
      <div class="graphic cover-art" aria-hidden="true" v-html="cover"></div>
      <div class="cover-bottom">
        <p class="cover-prompt">如果爱有一个标准距离，<br>你们应该相隔多远？</p>
        <button class="action action-gold" type="button" @click="start">开始测量 <span aria-hidden="true">→</span></button>
        <button v-if="show.hasDetails" class="plain subtle" type="button" @click="openDialog('show', $event)">了解短剧 <span aria-hidden="true">↗</span></button>
      </div>
    </section>

    <section v-else-if="phase === 'intro'" class="shell intro">
      <header class="masthead"><span class="brand-mark" aria-hidden="true"></span><span>爱的标准距离</span></header>
      <div class="intro-content">
        <div class="graphic intro-art" aria-hidden="true" v-html="quizGraphic(.35)"></div>
        <h1 tabindex="-1" data-focus>在心里想象一个人，<br>不必告诉我们是谁。</h1>
        <p>你也可以把一个想象中的爱人放在心里。这个趣味测试没有科学测量意义。</p>
      </div>
      <div class="intro-actions">
        <button class="action action-blue" type="button" @click="beginQuestions">{{ Object.keys(session?.answers ?? {}).length ? '继续答题' : '进入答题' }} <span aria-hidden="true">→</span></button>
        <button class="plain" type="button" @click="restart"><span aria-hidden="true">←</span> 返回封面</button>
      </div>
    </section>

    <section v-else-if="phase === 'quiz'" class="shell quiz">
      <header class="quiz-header">
        <span>爱的标准距离</span>
        <span class="question-count" :aria-label="'第 ' + (index + 1) + ' 题，共 ' + questions.length + ' 题'">
          <strong>{{ number }}</strong><span aria-hidden="true"> / {{ questions.length }}</span>
        </span>
      </header>
      <div class="quiz-progress" aria-hidden="true"><i :style="{ transform: 'scaleX(' + progress + ')' }"></i></div>
      <div :key="question.id" class="question">
        <h1 id="question-title" tabindex="-1" data-focus>{{ question.prompt }}</h1>
        <div class="options" role="group" aria-labelledby="question-title">
          <button v-for="(option, order) in options" :key="option.id" type="button" class="option"
            :aria-pressed="selected === option.id" :aria-disabled="pending || entering ? 'true' : undefined"
            @click="choose(option.id, index)">
            <span class="option-letter" aria-hidden="true">{{ 'ABCDE'[order] }}</span>
            <span>{{ option.text }}</span>
            <span class="option-indicator" aria-hidden="true"></span>
          </button>
        </div>
      </div>
      <footer class="quiz-actions">
        <button type="button" class="plain back" @click="previous"><span aria-hidden="true">←</span> {{ index === 0 ? '返回引导' : '上一题' }}</button>
        <button v-if="lastQuestion" type="button" class="action action-blue action-small" :disabled="!selected" @click="measure">
          开始测量 <span aria-hidden="true">→</span>
        </button>
        <button v-else-if="selected && !pending" type="button" class="plain next"
          :aria-disabled="entering ? 'true' : undefined" @click="nextQuestion(index)">下一题 <span aria-hidden="true">→</span></button>
      </footer>
    </section>

    <MeasureView v-else-if="phase === 'measuring' && distance" :distance="distance" @done="reveal" />

    <section v-else-if="phase === 'result' && distance" class="shell result">
      <header class="masthead"><span class="brand-mark" aria-hidden="true"></span><span>爱的标准距离</span></header>
      <div class="result-content">
        <p class="result-caption">测量结果</p>
        <h1 class="distance-number" :class="{ 'long-number': distance.number.length >= 8 }" tabindex="-1" data-focus>
          <span>{{ distance.number }}</span><span class="unit">{{ distance.unit }}</span>
        </h1>
        <div class="graphic result-art" aria-hidden="true" v-html="resultArt"></div>
        <p class="description">{{ distance.band.description }}</p>
      </div>
      <footer class="result-actions">
        <button class="action action-gold outline" type="button" @click="openDialog('poster', $event)">保存结果海报 <span aria-hidden="true">↓</span></button>
        <div class="result-links">
          <button class="plain subtle" type="button" @click="restart">重新测量</button>
          <button v-if="show.hasDetails" class="plain subtle" type="button" @click="openDialog('show', $event)">了解短剧 <span aria-hidden="true">↗</span></button>
        </div>
      </footer>
    </section>
  </main>

  <OverlayPanel v-if="dialog === 'poster'" title="结果海报" @close="closeDialog">
    <template v-if="poster">
      <img class="poster-image" :src="poster" :alt="'爱的标准距离 · ' + distance?.text">
      <p class="save-hint">长按图片保存</p>
      <a v-if="!inWeChat" class="action action-gold download" :href="poster" download="爱的标准距离.png">下载 PNG <span aria-hidden="true">↓</span></a>
    </template>
    <p v-else-if="posterState === 'working'" class="panel-status" role="status">正在生成海报…</p>
    <div v-else class="panel-status">
      <p role="status">海报生成失败。</p>
      <button class="action action-gold" type="button" @click="loadPoster">重新生成 <span aria-hidden="true">→</span></button>
    </div>
  </OverlayPanel>

  <OverlayPanel v-else-if="dialog === 'show'" title="关于短剧" @close="closeDialog">
    <div class="show-details">
      <img v-if="show.logo" class="show-logo" :src="show.logo" alt="主办方标识">
      <h3>爱的标准距离</h3>
      <p v-if="show.introduction" class="show-introduction">{{ show.introduction }}</p>
      <p v-for="line in show.info" :key="line">{{ line }}</p>
      <a v-if="show.introductionUrl" class="action action-gold outline" :href="show.introductionUrl" rel="noopener noreferrer">阅读短剧介绍 <span aria-hidden="true">↗</span></a>
    </div>
  </OverlayPanel>
</template>
