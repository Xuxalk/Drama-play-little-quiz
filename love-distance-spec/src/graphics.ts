import type { Theme } from './data.ts'
import { TICKS_PER_METER, type Distance } from './distance.ts'

export const colors = { black: '#101217', gold: '#BD9B5D', blue: '#385D9D', white: '#F1F0E9', space: '#0B101D' }
const { black, gold, blue, white } = colors
const steel = '#303A4C'
const paleBlue = '#7295C8'
export const graphicWidth = 360
export const graphicHeight = 250

function svg(content: string, viewBox = '0 0 360 250') {
  const [, , width, height] = viewBox.split(' ')
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${viewBox}" fill="none" aria-hidden="true">${content}</svg>`
}

function cross(x: number, y: number, size = 4) {
  return `M${x - size} ${y}h${size * 2}M${x} ${y - size}v${size * 2}`
}

function frame() {
  const lines = [52, 106, 160, 214, 268, 322]
  return `
    <path d="M20 31V19h12M328 19h12v12M20 219v12h12M328 231h12v-12" stroke="${paleBlue}" opacity=".66"/>
    <path d="${lines.map(x => `M${x} 19v212`).join('')} M20 71H340M20 125H340M20 179H340"
      stroke="${steel}" stroke-width=".65" opacity=".65"/>
    <path d="${cross(180, 19, 3)} ${cross(180, 231, 3)}" stroke="${gold}" opacity=".55"/>
  `
}

function ruler(start: number, end: number, y: number, count = 28, color = gold) {
  const marks = Array.from({ length: count + 1 }, (_, i) => {
    const x = (start + (end - start) * i / count).toFixed(2)
    return `M${x} ${y}v${i % 4 === 0 ? 7 : 3}`
  }).join('')
  return `<path d="M${start} ${y}H${end} ${marks}" stroke="${color}" stroke-width=".8"/>`
}

function dot(x: number, y: number, color: string) {
  return `<circle cx="${x}" cy="${y}" r="11" stroke="${color}" stroke-width=".8" opacity=".8"/>
    <circle cx="${x}" cy="${y}" r="5" fill="${color}"/>`
}

function dimension(a: number, b: number, y: number) {
  return `<path d="M${a} ${y}H${b}" stroke="${gold}" stroke-dasharray="2 4"/>
    <path d="M${a} ${y - 6}v12 M${b} ${y - 6}v12" stroke="${gold}"/>`
}

export function coverGraphic() {
  return svg(`
    ${frame()}
    <path d="M20 125H340M180 19V231" stroke="${paleBlue}" stroke-width=".8" stroke-dasharray="2 5" opacity=".8"/>
    <circle cx="180" cy="125" r="101" stroke="${paleBlue}" stroke-dasharray="1 5" opacity=".75"/>
    <circle cx="180" cy="125" r="87" stroke="${steel}" stroke-width=".7"/>
    <circle cx="133" cy="125" r="71" fill="${gold}" fill-opacity=".94"/>
    <circle cx="227" cy="125" r="71" fill="${blue}" fill-opacity=".94"/>
    <path d="M180 72a71 71 0 0 1 0 106 71 71 0 0 1 0-106Z" fill="#888774" opacity=".85"/>
    <circle cx="133" cy="125" r="71" stroke="${gold}" stroke-width=".8"/>
    <circle cx="227" cy="125" r="71" stroke="${paleBlue}" stroke-width=".8"/>
    <path d="M62 125H298" stroke="${black}" opacity=".5" stroke-dasharray="2 4"/>
    <path d="${cross(133, 125, 7)} ${cross(227, 125, 7)}" stroke="${white}" opacity=".82"/>
    <path d="${cross(180, 125, 5)}" stroke="${white}" opacity=".55"/>
    ${ruler(26, 334, 223, 44)}
  `)
}

export function quizGraphic(progress: number) {
  const offset = 11 + progress * 14
  return svg(`
    <path d="M1 24H115M58 4v40" stroke="${blue}" stroke-opacity=".34" stroke-dasharray="2 3"/>
    <path d="M1 20v8M115 20v8" stroke="${blue}" stroke-opacity=".6"/>
    <circle cx="${58 - offset}" cy="24" r="13" fill="${gold}"/>
    <circle cx="${58 + offset}" cy="24" r="13" fill="${blue}" fill-opacity=".9"/>
  `, '0 0 116 48')
}

export function measuringGraphic(gap: number, sweep: number, detail: number) {
  const a = 180 - gap / 2
  const b = 180 + gap / 2
  return svg(`
    ${frame()}
    <circle cx="180" cy="125" r="91" stroke="${paleBlue}" stroke-dasharray="1.5 5" opacity=".5"/>
    <path d="M20 125H340M180 33V217" stroke="${paleBlue}" stroke-dasharray="2 5" opacity=".65"/>
    <circle cx="${a}" cy="125" r="49" fill="${gold}" fill-opacity=".81" stroke="${gold}"/>
    <circle cx="${b}" cy="125" r="49" fill="${blue}" fill-opacity=".89" stroke="${paleBlue}"/>
    <path d="${cross(a, 125, 6)} ${cross(b, 125, 6)}" stroke="${white}" opacity=".8"/>
    <path d="M${a} 180v24M${b} 180v24" stroke="${gold}" stroke-opacity=".52" stroke-dasharray="2 3"/>
    ${ruler(28, 332, 196, detail)}
    <path d="M${sweep} 36v150m-5-151h10" stroke="${gold}" opacity=".6"/>
  `)
}

function circles(theme: 'negative' | 'contact' | 'reach', scale: number) {
  const radius = theme === 'reach' ? 52 : 63
  const gap = theme === 'negative' ? 76 - 26 * scale : theme === 'contact' ? 126 + 9 * scale : 132 + 55 * scale
  const a = 180 - gap / 2
  const b = 180 + gap / 2
  return `
    <path d="M22 113H338" stroke="${paleBlue}" stroke-dasharray="2 5" opacity=".7"/>
    <circle cx="${a}" cy="113" r="${radius + 10}" stroke="${gold}" opacity=".49" stroke-dasharray="1 4"/>
    <circle cx="${b}" cy="113" r="${radius + 10}" stroke="${paleBlue}" opacity=".65" stroke-dasharray="1 4"/>
    <circle cx="${a}" cy="113" r="${radius}" fill="${gold}" fill-opacity=".87" stroke="${gold}"/>
    <circle cx="${b}" cy="113" r="${radius}" fill="${blue}" fill-opacity=".86" stroke="${paleBlue}"/>
    <path d="${cross(a, 113, 6)} ${cross(b, 113, 6)}" stroke="${white}" opacity=".81"/>
    <path d="M${a} ${113 + radius}V201 M${b} ${113 + radius}V201" stroke="${gold}" stroke-dasharray="2 4" opacity=".66"/>
    ${dimension(a, b, 201)}
  `
}

function home() {
  return `
    <path d="M60 46H300V194H60Z M65 51H295V189H65Z" stroke="${paleBlue}"/>
    <path d="M160 51V97M160 128v61M65 128h60M195 128h100M226 128v61"
      stroke="${paleBlue}" stroke-width="1.6"/>
    <path d="M160 128h32a32 32 0 0 0-32-32 M195 128v-29a29 29 0 0 0-29 29M125 128v-29a29 29 0 0 0-29 29"
      stroke="${paleBlue}" stroke-width=".65" opacity=".75"/>
    <path d="M83 63h47v22H83zM79 62v27m56-27v27M246 146h32v27h-32zM247 153h30
      M255 64v33h23V64zM209 65h19v13h-19zM81 171h53v9H81zM192 149v23h15v-23z"
      stroke="${paleBlue}" stroke-opacity=".45"/>
    <path d="M89 46h43m-43 5h43m111-5h33m-33 5h33m24 95v29m-5-29v29"
      stroke="${black}" stroke-width="2"/>
    <path d="M89 48.5h43m111 0h33m21 97v29" stroke="${paleBlue}" opacity=".74"/>
    <path d="M110 105L249 107" stroke="${gold}" stroke-dasharray="2 5" opacity=".7"/>
    ${dot(110, 105, gold)} ${dot(249, 107, paleBlue)}
    ${dimension(60, 300, 206)}
  `
}

function neighborhood() {
  return `
    <path d="M29 154 141 36 179 35 332 137 330 180 288 210 242 215 176 179 122 214 57 182Z"
      fill="#151D2C" stroke="${steel}"/>
    <g stroke="${paleBlue}" stroke-width=".9" opacity=".72">
      <path d="m42 135 117 74m-96-97 141 91M85 89l159 106M106 67l175 114M131 44l197 126
        M60 174l131-135m-93 159L225 64M138 210 256 84m-73 101 104-82m-77 96 108-75m-70 88 76-68"/>
      <path d="M28 152 150 37M244 215 329 156" stroke-width="2"/>
    </g>
    <path d="m86 143 19-23 34 22 31-30 52 34 24-26 30 20" stroke="${gold}" stroke-width="1.6" stroke-dasharray="3 4"/>
    ${dot(86, 143, gold)}${dot(276, 140, paleBlue)}
  `
}

function far() {
  const contours = Array.from({ length: 9 }, (_, i) => {
    const x = i * 6
    const y = i * 9
    return `<path d="M${26 + x} ${161 + i * 5}C${42 + x} ${92 - y} ${69 + x} ${65 - i * 4} ${108 + x} ${68 - i * 4}
      S${169 + x} ${125 - i * 4} ${202 + x} ${107 - i * 6} ${248 + x} ${39 + y} ${303 + x / 2} ${55 + y}"/>`
  }).join('')
  return `
    <g stroke="${paleBlue}" stroke-width=".82" opacity=".57">${contours}</g>
    <path d="M73 154Q159 19 294 121" stroke="${gold}" stroke-width="1.35"/>
    <path d="M73 154 294 121" stroke="${gold}" stroke-dasharray="2 6" opacity=".6"/>
    ${dot(73, 154, gold)}${dot(294, 121, paleBlue)}
    <path d="${cross(169, 87, 4)}" stroke="${gold}" opacity=".7"/>
  `
}

function stars() {
  const points = [[42, 58], [72, 172], [101, 41], [123, 191], [174, 67], [193, 200], [201, 48], [239, 178], [272, 48], [311, 164], [325, 72], [48, 194]]
  return points.map(([x, y], i) => i % 4 === 0
    ? `<path d="${cross(x, y, 2.5)}" stroke="${i % 3 ? paleBlue : white}" opacity=".75"/>`
    : `<circle cx="${x}" cy="${y}" r="${i % 3 * .3 + .6}" fill="${white}" opacity=".64"/>`).join('')
}

function earth() {
  return `
    ${stars()}
    <ellipse cx="170" cy="124" rx="130" ry="48" transform="rotate(-21 170 124)"
      stroke="${gold}" stroke-dasharray="3 5" opacity=".8"/>
    <circle cx="139" cy="126" r="62" fill="${blue}" stroke="${paleBlue}"/>
    <g stroke="${paleBlue}" opacity=".69" stroke-width=".8">
      <ellipse cx="139" cy="126" rx="36" ry="62"/>
      <ellipse cx="139" cy="126" rx="11" ry="62"/>
      <ellipse cx="139" cy="126" rx="62" ry="25"/>
      <path d="M91 88q48 42 96 0M91 164q48-42 96 0M77 126h124"/>
    </g>
    <path d="M88 164q50 13 113-19" stroke="${gold}" stroke-dasharray="2 5" opacity=".78"/>
    <circle cx="280" cy="82" r="17" fill="${white}"/>
    <circle cx="280" cy="82" r="24" stroke="${white}" stroke-dasharray="1 4" opacity=".45"/>
    <path d="${cross(139, 126, 5)}" stroke="${white}" opacity=".62"/>
  `
}

function space() {
  return `
    ${stars()}
    <path d="M112 152 258 88" stroke="${gold}" stroke-dasharray="2 5" opacity=".67"/>
    <ellipse cx="112" cy="152" rx="81" ry="31" transform="rotate(-27 112 152)" stroke="${gold}" stroke-opacity=".75"/>
    <ellipse cx="112" cy="152" rx="62" ry="21" transform="rotate(-27 112 152)" stroke="${gold}" stroke-opacity=".42"/>
    <ellipse cx="258" cy="88" rx="73" ry="26" transform="rotate(23 258 88)" stroke="${paleBlue}"/>
    <ellipse cx="258" cy="88" rx="58" ry="18" transform="rotate(23 258 88)" stroke="${paleBlue}" stroke-dasharray="2 4" opacity=".68"/>
    <circle cx="112" cy="152" r="38" fill="${gold}"/>
    <circle cx="258" cy="88" r="29" fill="${blue}" stroke="${paleBlue}"/>
    <path d="M80 168q28 13 65-34M234 72q15 28 52 27" stroke="${white}" opacity=".46" stroke-width=".9"/>
    <circle cx="181" cy="111" r="3" fill="${gold}"/>
    <circle cx="319" cy="121" r="3" fill="${paleBlue}"/>
  `
}

export function backgroundFor(theme: Theme) {
  return theme === 'space' || theme === 'earth' ? colors.space : colors.black
}

export function resultGraphic(result: Distance) {
  const { theme } = result.band
  const meters = Math.abs(result.ticks / TICKS_PER_METER)
  const drawings = {
    negative: () => circles('negative', meters / .15),
    contact: () => circles('contact', meters / .1),
    reach: () => circles('reach', meters / 1.1),
    home,
    neighborhood,
    far,
    earth,
    space,
  }
  return svg(frame() + drawings[theme]() + ruler(38, 322, 223, 36))
}
