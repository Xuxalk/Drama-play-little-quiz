import showData from './show.json' with { type: 'json' }

export function httpsUrl(value: string) {
  try {
    const url = new URL(value.trim())
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : ''
  } catch {
    return ''
  }
}

export function readShow(config: typeof showData) {
  const time = config.performanceTime.trim()
  const venue = config.venue.trim()
  const organizer = config.organizer.trim()
  const introduction = config.introduction.trim()
  const introductionUrl = httpsUrl(config.introductionUrl)
  const path = config.logo.trim()
  // Logos are bundled beside the app so Canvas stays exportable without cross-origin requests.
  const logo = /^(?:[\w-]+\/)*[\w.-]+\.(?:png|jpe?g|webp|svg)$/i.test(path) ? './' + path : ''
  const quizUrl = httpsUrl(config.quizUrl)
  const info = [time && `演出时间　${time}`, venue && `演出地点　${venue}`, organizer && `主办方　${organizer}`].filter(Boolean)
  return { introduction, introductionUrl, logo, info, quizUrl, hasDetails: Boolean(introduction || introductionUrl || info.length || logo) }
}

export const show = readShow(showData)
