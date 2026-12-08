import { graphicHeight, graphicWidth, backgroundFor, colors, resultGraphic } from './graphics.ts'
import type { Distance } from './distance.ts'
import type { show as showSettings } from './show.ts'

const WIDTH = 1080
const HEIGHT = 1920
const LEFT = 96
const display = '"Source Han Sans SC", "Source Han Sans CN", "Noto Sans SC Embedded", "PingFang SC", "Microsoft YaHei", sans-serif'
const sans = '-apple-system, "PingFang SC", "Noto Sans CJK SC", "Microsoft YaHei", sans-serif'
const numeric = '"Baskerville", "Georgia", "Times New Roman", serif'

function imageFrom(source: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('Image could not be loaded.'))
    image.src = source
  })
}

function wrapText(ctx: Pick<CanvasRenderingContext2D, 'measureText'>, value: string, limit: number) {
  const lines: string[] = []
  let line = ''
  for (const char of value) {
    if (line && ctx.measureText(line + char).width > limit) {
      if (/^[，。！？、；：）】》」]$/.test(char)) {
        const glyphs = Array.from(line)
        const previous = glyphs.pop()
        lines.push(glyphs.join(''))
        line = previous + char
        continue
      }
      lines.push(line)
      line = ''
    }
    line += char
  }
  if (line) lines.push(line)
  return lines
}

export async function createPoster(result: Distance, show: typeof showSettings): Promise<string> {
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH
  canvas.height = HEIGHT
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas rendering is unavailable.')

  const pngArt = await imageFrom('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(resultGraphic(result)))
  if (document.fonts) {
    const fontText = [result.band.description, ...show.info].join(' ')
    await Promise.allSettled([
      document.fonts.load(`500 76px ${display}`, '爱的标准距离'),
      document.fonts.load(`400 54px ${display}`, fontText),
    ])
  }
  ctx.fillStyle = backgroundFor(result.band.theme)
  ctx.fillRect(0, 0, WIDTH, HEIGHT)

  ctx.strokeStyle = '#434857'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(LEFT, 118)
  ctx.lineTo(WIDTH - LEFT, 118)
  ctx.moveTo(LEFT, 1802)
  ctx.lineTo(WIDTH - LEFT, 1802)
  ctx.stroke()

  ctx.fillStyle = colors.white
  ctx.font = `500 76px ${display}`
  ctx.fillText('爱的标准距离', LEFT, 236)
  ctx.fillStyle = colors.gold
  ctx.font = `500 22px ${sans}`
  ctx.fillText('THE DISTANCE OF LOVE', LEFT + 3, 284)

  const hasFooter = Boolean(show.quizUrl || show.info.length)
  const artWidth = 964
  ctx.drawImage(pngArt, (WIDTH - artWidth) / 2, hasFooter ? 375 : 400, artWidth, artWidth * graphicHeight / graphicWidth)

  ctx.fillStyle = colors.gold
  let fontSize = 170
  const unitWidth = 89
  ctx.font = `400 ${fontSize}px ${numeric}`
  while (ctx.measureText(result.number).width > WIDTH - LEFT * 2 - unitWidth - 20) {
    fontSize -= 4
    ctx.font = `400 ${fontSize}px ${numeric}`
  }
  const numberWidth = ctx.measureText(result.number).width
  const distanceBaseline = hasFooter ? 1205 : 1250
  ctx.fillText(result.number, LEFT, distanceBaseline)
  ctx.font = `400 54px ${numeric}`
  ctx.fillText(result.unit, LEFT + numberWidth + 20, distanceBaseline)

  ctx.font = `400 54px ${display}`
  ctx.fillStyle = colors.white
  wrapText(ctx, result.band.description, 835).forEach((line, i) => {
    ctx.fillText(line, LEFT, distanceBaseline + 125 + i * 82)
  })

  if (show.logo) {
    const logo = await imageFrom(show.logo).catch(() => null)
    if (logo) {
      const ratio = Math.min(150 / logo.width, 70 / logo.height)
      ctx.drawImage(logo, WIDTH - LEFT - logo.width * ratio, 156, logo.width * ratio, logo.height * ratio)
    }
  }

  if (show.quizUrl) {
    const { toCanvas } = await import('qrcode')
    const qr = document.createElement('canvas')
    await toCanvas(qr, show.quizUrl, {
      width: 204,
      margin: 4,
      errorCorrectionLevel: 'M',
      color: { dark: colors.black, light: colors.white },
    })
    ctx.drawImage(qr, WIDTH - LEFT - qr.width, 1540)
  }

  ctx.fillStyle = '#b0b4bf'
  ctx.font = `400 30px ${display}`
  const infoWidth = show.quizUrl ? 630 : WIDTH - LEFT * 2
  const infoLines = show.info.flatMap(line => wrapText(ctx, line, infoWidth))
  // Fit configured details in the footer without colliding with the description or QR code.
  if (infoLines.length > 6) {
    const size = Math.max(12, Math.floor(30 * 6 / infoLines.length))
    ctx.font = `400 ${size}px ${display}`
  }
  const fitted = show.info.flatMap(line => wrapText(ctx, line, infoWidth))
  const step = Math.min(36, 216 / Math.max(1, fitted.length))
  const start = 1736 - step * (fitted.length - 1)
  fitted.forEach((line, i) => ctx.fillText(line, LEFT, start + i * step))

  return canvas.toDataURL('image/png')
}
