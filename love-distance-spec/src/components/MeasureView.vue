<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { formatDistance, TICKS_PER_METER, type Distance } from '../distance.ts'
import { measuringGraphic } from '../graphics.ts'

const props = defineProps<{ distance: Distance }>()
const emit = defineEmits<{ done: [] }>()
const elapsed = ref(0)
const duration = 2460
let frame = 0

const fraction = computed(() => Math.min(elapsed.value / 2040, 1))
const settling = computed(() => fraction.value === 1)
const magnitude = computed(() => Math.abs(props.distance.ticks))
const calibration = computed(() => elapsed.value < 340 || (props.distance.ticks < 0 && elapsed.value >= 1540 && !settling.value))
const readout = computed(() => {
  if (settling.value) return props.distance
  if (elapsed.value < 340) return { number: '—', unit: '' }
  const t = (elapsed.value - 340) / 1700
  const ticks = Math.round(Math.expm1(Math.log1p(magnitude.value) * t))
  return formatDistance(ticks)
})
const artwork = computed(() => {
  const t = fraction.value
  const eased = t * t * (3 - 2 * t)
  const target = props.distance.ticks < 0 ? 53 : 98 + 107 * Math.log10(1 + magnitude.value / TICKS_PER_METER) / 11
  const gap = 76 + (target - 76) * eased + 17 * Math.sin(Math.PI * t)
  const sweep = 36 + 288 * t
  return measuringGraphic(gap, sweep, readout.value.unit === 'km' ? 16 : readout.value.unit === 'm' ? 24 : 36)
})

const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
function finish() {
  cancelAnimationFrame(frame)
  emit('done')
}
function onMotionChange(event: MediaQueryListEvent) {
  if (event.matches) finish()
}
onMounted(() => {
  if (motion.matches) {
    finish()
    return
  }
  motion.addEventListener?.('change', onMotionChange)
  const start = performance.now()
  function render(now: number) {
    elapsed.value = Math.min(now - start, duration)
    if (elapsed.value >= duration) finish()
    else frame = requestAnimationFrame(render)
  }
  frame = requestAnimationFrame(render)
})
onUnmounted(() => {
  cancelAnimationFrame(frame)
  motion.removeEventListener?.('change', onMotionChange)
})
</script>

<template>
  <section class="shell measure">
    <header class="masthead"><span>爱的标准距离</span></header>
    <div class="measure-core">
      <h1 tabindex="-1" data-focus class="measure-status" aria-live="polite">{{ settling ? '测量完成' : calibration ? '正在校准' : '正在测量' }}</h1>
      <div class="graphic measure-art" aria-hidden="true" v-html="artwork"></div>
      <div class="distance-number measure-number" :class="{ 'long-number': readout.number.length >= 8 }" aria-hidden="true">
        <span>{{ readout.number }}</span><span v-if="readout.unit" class="unit">{{ readout.unit }}</span>
      </div>
      <div class="measure-progress" aria-hidden="true"><i :style="{ transform: 'scaleX(' + elapsed / duration + ')' }"></i></div>
    </div>
    <footer><button class="plain subtle" type="button" @click="finish">跳过动画 <span aria-hidden="true">→</span></button></footer>
  </section>
</template>
