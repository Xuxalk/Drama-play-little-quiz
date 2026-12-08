<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'

defineProps<{ title: string }>()
const emit = defineEmits<{ close: [] }>()
const panel = ref<HTMLElement>()
const closeButton = ref<HTMLButtonElement>()
let oldOverflow = ''

onMounted(() => {
  oldOverflow = document.body.style.overflow
  document.body.style.overflow = 'hidden'
  closeButton.value?.focus()
})
onUnmounted(() => { document.body.style.overflow = oldOverflow })

function onKey(event: KeyboardEvent) {
  if (event.key === 'Escape') emit('close')
  if (event.key !== 'Tab') return
  const focusable = [...(panel.value?.querySelectorAll<HTMLElement>('button:not([disabled]), a[href]') ?? [])]
  const first = focusable[0]
  const last = focusable[focusable.length - 1]
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault()
    last?.focus()
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault()
    first?.focus()
  }
}
</script>

<template>
  <Teleport to="body">
    <div class="backdrop" @click.self="emit('close')">
      <section ref="panel" class="panel" role="dialog" aria-modal="true" :aria-label="title" @keydown="onKey">
        <header class="panel-heading">
          <h2>{{ title }}</h2>
          <button ref="closeButton" type="button" class="plain close" aria-label="关闭" @click="emit('close')">×</button>
        </header>
        <slot />
      </section>
    </div>
  </Teleport>
</template>
