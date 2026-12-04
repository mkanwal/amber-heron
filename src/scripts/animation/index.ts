import { MathUtils, Vector3 } from 'three'
import type { PerspectiveCamera } from 'three'
import { createAnimation } from './scene'
import { globalPeak, ground, localPeak, resolution } from './landscape'

type Timeline = [number, number][]

type Hill = 'local' | 'global'

const fullSchedule: Timeline = [
  [0, 0],
  [3, 0],
  [3.25, 0.008],
  [4.75, 0.008],
  [6, 0.05],
  [10.5, 0.105],
  [20.5, 0.34],
  [25.5, 0.44],
  [31.5, 0.625],
  [35.5, 0.68],
  [71.5, 0.68],
  [77.5, 0.8],
  [86.5, 0.97],
  [89.5, 1],
  [94.5, 1.01],
  [99.5, 1.02],
  [104.5, 1.03],
  [110.5, 1.2]
]

const essayPause = 35

const shortSchedule: Timeline = fullSchedule
  .filter(([time]) => time !== 71.5)
  .map(([time, value]) => [time > 36 ? time - essayPause : time, value])

const smoothstep = (from: number, to: number, value: number) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)))

  return t * t * (3 - 2 * t)
}

const mix = (from: number, to: number, amount: number) => from + (to - from) * amount

interface Area {
  left: number
  right: number
  top: number
  bottom: number
}

const inside = (rect: Area, x: number, y: number, margin = 0) =>
  x >= rect.left - margin && x <= rect.right + margin && y >= rect.top - margin && y <= rect.bottom + margin

const show = (element: HTMLElement, amount: number) => {
  element.style.opacity = amount.toFixed(3)
  element.style.visibility = amount > 0.002 ? 'visible' : 'hidden'
}

const pick = <T extends Element = HTMLElement>(root: HTMLElement, name: string) => {
  const element = root.querySelector<T & Element>(`[data-animation-${name}]`)

  if (!element) {
    throw new Error(`Animation: missing [data-animation-${name}]`)
  }

  return element as unknown as T
}

export const mount = async (root: HTMLElement) => {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const canvas = pick<HTMLCanvasElement>(root, 'canvas')
  const logo = pick(root, 'logo')
  const mark = pick<SVGSVGElement>(logo, 'mark')
  const tagline = pick(root, 'tagline')
  const hint = pick(root, 'hint')
  const secondHint = pick(root, 'second-hint')
  const name = pick(root, 'name')
  const brand = pick(root, 'brand')
  const firstCaption = pick(root, 'first-caption')
  const secondCaption = pick(root, 'second-caption')
  const leftWord = pick(root, 'left-word')
  const rightWord = pick(root, 'right-word')
  const firstQuote = pick(root, 'first-quote')
  const secondQuote = pick(root, 'second-quote')
  const localPanel = pick(root, 'local-panel')
  const globalPanel = pick(root, 'global-panel')
  const localLabel = pick(root, 'local-label')
  const globalLabel = pick(root, 'global-label')
  const essay = pick(root, 'essay')
  const hasEssay = !essay.hidden
  const hasQuote = !firstQuote.hidden
  const hasCaptions = !firstCaption.hidden
  const playSchedule = hasEssay ? fullSchedule : shortSchedule
  const fade = pick(root, 'fade')
  const veil = pick(root, 'veil')
  const rail = pick(root, 'rail')
  const railButtons = [...rail.querySelectorAll<HTMLButtonElement>('button')]
  const play = pick<HTMLButtonElement>(root, 'play')
  const control = pick(root, 'control')

  let timeline: Timeline = [
    [0, 0],
    [300, 0.3],
    [440, 0.62],
    [820, 1],
    [1000, 1.2]
  ]

  let length = 1000
  let essayOffset = 0
  let essayFade = 1
  let markWidth = 520
  let pointerX = -1e4
  let pointerY = -1e4
  let tapX = -1e4
  let tapY = -1e4
  let tapTime = -1
  let lastTap = -1
  let downX = 0
  let downY = 0
  let nameOpen = false
  let bloomOpen = false
  let tappedHill: Hill | null = null
  let hoveredHill: Hill | null = null
  let namePresence = 0
  let localPresence = 0
  let globalPresence = 0
  let currentFigure = -1
  let playing = false
  let playTime = 0
  let lastPlayFrame = 0

  const trackHeight = () => root.offsetHeight
  const travel = () => Math.max(1, trackHeight() - window.innerHeight)
  const trackTop = () => root.getBoundingClientRect().top + window.scrollY

  const progressAt = (fraction: number) => {
    const position = fraction * length

    for (let index = 0; index < timeline.length - 1; index++) {
      const [fromPosition, fromValue] = timeline[index]
      const [toPosition, toValue] = timeline[index + 1]

      if (position <= toPosition) {
        return fromValue + ((toValue - fromValue) * (position - fromPosition)) / (toPosition - fromPosition)
      }
    }

    return 1
  }

  const fractionAt = (progress: number) => {
    for (let index = 0; index < timeline.length - 1; index++) {
      const [fromPosition, fromValue] = timeline[index]
      const [toPosition, toValue] = timeline[index + 1]

      if (progress <= toValue) {
        return (fromPosition + ((toPosition - fromPosition) * (progress - fromValue)) / (toValue - fromValue)) / length
      }
    }

    return 1
  }

  const scheduleAt = (time: number) => {
    for (let index = 0; index < playSchedule.length - 1; index++) {
      const [fromTime, fromValue] = playSchedule[index]
      const [toTime, toValue] = playSchedule[index + 1]

      if (time <= toTime) {
        return mix(fromValue, toValue, Math.max(0, (time - fromTime) / (toTime - fromTime)))
      }
    }

    return playSchedule[playSchedule.length - 1][1]
  }

  const reachesText = (time: number) =>
    playSchedule.some(([fromTime, fromValue], index) => {
      const next = playSchedule[index + 1]

      return (
        next &&
        time >= fromTime &&
        time < next[0] &&
        fromValue > 0 &&
        fromValue === next[1] &&
        timeline.some(([, value], position) => value === fromValue && timeline[position + 1]?.[1] === fromValue)
      )
    })

  const scrollFraction = () => Math.min(1, Math.max(0, -root.getBoundingClientRect().top / travel()))

  const layoutEssay = () => {
    const unit = window.innerHeight / 100
    const height = essay.offsetHeight / unit
    const approach = hasCaptions ? 170 : hasEssay ? 70 : 30
    const hold = hasEssay ? 100 + height : 0
    const rest = approach + hold + (hasCaptions ? 110 : 45)

    essay.style.top = `${(440 + approach + 100) * unit}px`
    timeline = [
      [0, 0],
      [300, 0.3],
      ...(hasCaptions
        ? ([
            [440, 0.6],
            [440 + approach / 2, 0.64]
          ] as Timeline)
        : ([[440, 0.625]] as Timeline)),
      [440 + approach, 0.68],
      ...(hasEssay ? ([[440 + approach + hold, 0.68]] as Timeline) : []),
      [440 + rest, 0.8],
      [640 + rest, 1],
      [740 + rest, 1.01],
      [840 + rest, 1.02],
      [940 + rest, 1.03],
      [1100 + rest, 1.2]
    ]
    length = 1100 + rest
    root.style.height = `${length + 100}vh`
  }

  const layoutTitle = () => {
    markWidth = Math.min(336, window.innerWidth * 0.48)
    mark.style.width = `${markWidth}px`
    tagline.style.width = `${markWidth}px`
    tagline.style.marginLeft = `${-markWidth / 2}px`

    const lines = window.innerWidth < 720 ? 3 : 2

    for (let size = 30; size > 12; size -= 0.25) {
      tagline.style.fontSize = `${size}px`

      if (tagline.offsetHeight <= Math.ceil(lines * size * 1.3) + 1) {
        break
      }
    }

    const range = document.createRange()

    range.selectNodeContents(tagline)

    const line = range.getClientRects()[0]

    if (line && line.width > 40) {
      markWidth = line.width
      mark.style.width = `${markWidth}px`
    }
  }

  const layoutPanels = () => {
    const panels = [secondQuote, localPanel, globalPanel]

    firstQuote.style.width = ''
    firstQuote.style.minHeight = ''

    for (const panel of panels) {
      panel.style.width = ''
      panel.style.minHeight = ''
    }

    const width = Math.min(window.innerWidth - 32, Math.max(...panels.map((panel) => panel.offsetWidth)))

    for (const panel of panels) {
      panel.style.width = `${width}px`
    }

    if (window.innerWidth <= 720) {
      return
    }

    const height = Math.max(...panels.map((panel) => panel.offsetHeight))

    for (const panel of panels) {
      panel.style.minHeight = `${height}px`
    }
  }

  const layout = () => {
    layoutTitle()
    layoutEssay()
    layoutPanels()
  }

  const animation = createAnimation(canvas, {
    reducedMotion,
    land: hasCaptions ? [0.7, 0.785] : undefined,
    before: () => {
      const rect = essay.getBoundingClientRect()

      essayOffset = !hasEssay
        ? 0
        : rect.top + rect.height / 2 > window.innerHeight / 2
          ? Math.min(window.innerHeight, Math.max(0, window.innerHeight - rect.top))
          : -Math.min(window.innerHeight, Math.max(0, rect.bottom))
      essayFade = 1 - smoothstep(0.04, 0.7, Math.abs(essayOffset) / window.innerHeight)

      const camera = animation?.camera

      if (camera) {
        if (essayOffset) {
          camera.setViewOffset(
            canvas.clientWidth,
            canvas.clientHeight,
            0,
            essayOffset,
            canvas.clientWidth,
            canvas.clientHeight
          )
        } else if (camera.view?.enabled) {
          camera.clearViewOffset()
        }
      }

      fade.style.opacity = essayFade < 1 ? (1 - essayFade).toFixed(3) : '0'

      const veilHeight = 26 + ((markWidth * 55) / 246) * ((window.innerWidth < 720 ? 84 : 112) / markWidth) + 72

      veil.style.height = `${veilHeight.toFixed(0)}px`
      veil.style.opacity = hasEssay
        ? (
            Math.min(1, Math.max(0, (veilHeight - rect.top) / veilHeight)) *
            Math.min(1, Math.max(0, rect.bottom / veilHeight))
          ).toFixed(3)
        : '0'
    },
    after: ({ progress, delta, camera }) => {
      updateTheme(progress)
      updatePlay()
      updateTitle(progress)
      updateOverlays(progress, delta, camera)
      updateRail(progress)
      updateLabels(progress, camera)
    }
  })

  const { geometry, landscape } = animation
  const projected = new Vector3()
  const toScreen = (camera: PerspectiveCamera, x: number, y: number, z: number) => {
    projected.set(x, y, z).project(camera)

    return [((projected.x + 1) / 2) * window.innerWidth, ((1 - projected.y) / 2) * window.innerHeight]
  }

  const hillCells: Record<Hill, number[]> = {
    local: [],
    global: []
  }

  for (let row = 0; row < resolution; row += 2) {
    for (let column = 0; column < resolution; column += 2) {
      const cell = row * resolution + column
      const x = landscape.positions[3 * cell]
      const z = landscape.positions[3 * cell + 2]
      const local =
        localPeak.height * Math.exp(-((x - localPeak.x) ** 2 + (z - localPeak.z) ** 2) / (2 * localPeak.spread ** 2))
      const global =
        globalPeak.height *
        Math.exp(-((x - globalPeak.x) ** 2 + (z - globalPeak.z) ** 2) / (2 * globalPeak.spread ** 2))

      if (local > 0.2 && local > global) {
        hillCells.local.push(cell)
      } else if (global > 0.25 && global > local) {
        hillCells.global.push(cell)
      }
    }
  }

  const hillAt = (camera: PerspectiveCamera, x: number, y: number) => {
    let nearest = Infinity
    let found: Hill | null = null

    for (const hill of ['local', 'global'] as Hill[]) {
      for (const cell of hillCells[hill]) {
        const [screenX, screenY] = toScreen(
          camera,
          landscape.positions[3 * cell],
          landscape.positions[3 * cell + 1],
          landscape.positions[3 * cell + 2]
        )

        if ((screenX - x) ** 2 + (screenY - y) ** 2 < 26 * 26 && projected.z < nearest) {
          nearest = projected.z
          found = hill
        }
      }
    }

    return found
  }

  let themeKey = ''

  const blend = (pairs: [number, number][], amount: number) =>
    pairs.map(([from, to]) => Math.round(from + (to - from) * amount)).join(', ')

  const darknessAt = (progress: number) =>
    Math.max(
      1 - smoothstep(0.018, 0.048, progress),
      smoothstep(0.8, 0.87, progress) * (1 - smoothstep(1.06, 1.17, progress))
    )

  const headerStateAt = (progress: number) => (progress < 0.033 ? 'hidden' : 'visible')

  const inkAt = (darkness: number) => Math.min(1, Math.max(0, (darkness - 0.3) / 0.4))

  const updateTheme = (progress: number) => {
    const darkness = darknessAt(progress)
    const text = inkAt(darkness)
    const scrim = blend(
      [
        [255, 45],
        [248, 44],
        [231, 44]
      ],
      darkness
    )
    const box = blend(
      [
        [255, 66],
        [255, 65],
        [255, 65]
      ],
      darkness
    )
    const foreground = blend(
      [
        [45, 255],
        [44, 248],
        [44, 231]
      ],
      text
    )
    const key = `${scrim}|${box}|${foreground}`

    if (key === themeKey) {
      return
    }

    themeKey = key
    root.style.setProperty('--scrim', scrim)
    root.style.setProperty('--box', box)
    root.style.setProperty('--fg', foreground)
    root.style.setProperty('--accent', text > 0.5 ? '#FBDADF' : '#D0365F')
    root.style.setProperty('--accent-hover', text > 0.5 ? '#F28BAA' : '#D0365F')
    root.style.setProperty('--border', text > 0.5 ? '#FFFBE7' : '#2D2C2C')
  }

  const updatePlay = () => {
    if (!playing) {
      return
    }

    const now = performance.now()

    playTime += Math.min(0.25, (now - lastPlayFrame) / 1000)
    lastPlayFrame = now
    window.scrollTo({
      top: trackTop() + fractionAt(scheduleAt(playTime)) * travel(),
      behavior: 'instant'
    })

    if (reachesText(playTime) || playTime >= playSchedule[playSchedule.length - 1][0]) {
      setPlaying(false)
    }
  }

  const setPlaying = (value: boolean) => {
    playing = value
    play.textContent = value ? play.dataset.pause || 'Pause' : play.dataset.play || 'Play'

    if (!value) {
      return
    }

    lastPlayFrame = performance.now()

    const progress = progressAt(scrollFraction())

    if (progress > 0.96) {
      window.scrollTo({
        top: trackTop(),
        behavior: 'instant'
      })
      playTime = 0

      return
    }

    let best = 0
    let distance = 9

    for (let time = 0; time < playSchedule[playSchedule.length - 1][0]; time += 0.05) {
      const offset = Math.abs(scheduleAt(time) - progress)

      if (offset <= distance) {
        distance = offset
        best = time
      }
    }

    playTime = best
  }

  const interrupt = () => {
    if (playing) {
      setPlaying(false)
    }
  }

  const logoFadeAt = (progress: number) => smoothstep(0.008, 0.032, progress)

  const updateTitle = (progress: number) => {
    const markHeight = (markWidth * 55) / 246
    const gap = 30
    const taglineHeight = tagline.offsetHeight || 30
    const start = window.innerHeight / 2 - (gap + taglineHeight) / 2 - 10
    const visible = 1 - smoothstep(0.006, 0.03, progress)
    const logoVisible = 1 - logoFadeAt(progress)

    logo.style.transform = `translate(-50%, -50%) translate(0, ${(start - 14 * (1 - logoVisible)).toFixed(1)}px)`
    logo.style.opacity = logoVisible.toFixed(3)
    logo.style.visibility = logoVisible > 0 ? 'visible' : 'hidden'
    tagline.style.opacity = visible.toFixed(3)
    tagline.style.transform = `translateY(${(start + markHeight / 2 + gap - 14 * (1 - visible)).toFixed(1)}px)`
    hint.style.opacity = (1 - smoothstep(0.002, 0.012, progress)).toFixed(3)
  }

  const updateOverlays = (progress: number, delta: number, camera: PerspectiveCamera) => {
    const tapped = tapTime !== lastTap

    lastTap = tapTime

    let nameHover = false

    if (logoFadeAt(progress) < 0.02) {
      const box = mark.getBoundingClientRect()
      const area = {
        left: box.left - 8,
        right: box.right + 8,
        top: box.top - 8,
        bottom: box.bottom + 8
      }

      nameHover = inside(area, pointerX, pointerY)

      if (tapped) {
        nameOpen = inside(area, tapX, tapY) ? !nameOpen : false
      }

      nameHover = nameHover || nameOpen

      const taglineBox = tagline.getBoundingClientRect()

      name.style.transform = `translate(${(window.innerWidth / 2 - name.offsetWidth / 2).toFixed(1)}px, ${(taglineBox.bottom + 22).toFixed(1)}px)`
    } else {
      nameOpen = false
    }

    namePresence += ((nameHover ? 1 : 0) - namePresence) * Math.min(1, delta * 9)
    show(name, namePresence)
    logo.classList.toggle('is-highlighted', nameHover)

    const bloom = smoothstep(0.27, 0.31, progress) * (1 - smoothstep(0.42, 0.455, progress))

    show(brand, bloom)

    if (bloom > 0.01) {
      const { bounds, pools, middleFlower } = geometry
      let left = 1e9
      let top = 1e9
      let right = -1e9
      let bottom = -1e9

      for (let corner = 0; corner < 8; corner++) {
        const [x, y] = toScreen(
          camera,
          corner & 1 ? bounds.max.x : bounds.min.x,
          corner & 2 ? bounds.max.y : bounds.min.y,
          corner & 4 ? bounds.max.z : bounds.min.z
        )

        left = Math.min(left, x)
        right = Math.max(right, x)
        top = Math.min(top, y)
        bottom = Math.max(bottom, y)
      }

      const insetX = (right - left) * 0.12
      const insetY = (bottom - top) * 0.04
      const area = {
        left: left + insetX,
        right: right - insetX,
        top: top + insetY,
        bottom: bottom - insetY
      }

      if (tapped) {
        bloomOpen = inside(area, tapX, tapY) ? !bloomOpen : false
      }

      const big = pools[0].center
      const [bigX, bigY] = toScreen(camera, big.x, big.y, big.z)
      const [middleX, middleY] = toScreen(camera, middleFlower.x, middleFlower.y, middleFlower.z)
      const tangent = Math.tan(MathUtils.degToRad(camera.fov) / 2)
      const bigRadius = ((pools[0].radius / camera.position.distanceTo(big) / tangent) * window.innerHeight) / 2
      const middleRadius = ((0.32 / camera.position.distanceTo(middleFlower) / tangent) * window.innerHeight) / 2
      const rightX = Math.min(bigX + bigRadius * 1.05 + 18, window.innerWidth - rightWord.offsetWidth - 12)
      const leftX = Math.max(12, middleX - middleRadius * 0.6 - leftWord.offsetWidth - 26)

      rightWord.style.transform = `translate(${rightX.toFixed(1)}px, ${(bigY - 28).toFixed(1)}px)`
      leftWord.style.transform = `translate(${leftX.toFixed(1)}px, ${Math.max(70, middleY - middleRadius * 1.9 - leftWord.offsetHeight).toFixed(1)}px)`
    } else {
      bloomOpen = false
    }

    show(leftWord, bloom)
    show(rightWord, bloom)

    const shift = essayOffset ? `translateX(-50%) translateY(${(-essayOffset).toFixed(1)}px)` : ''
    const quote = hasQuote
      ? essayFade *
        smoothstep(0.6, 0.63, progress) *
        (!hasEssay || essay.getBoundingClientRect().top > firstQuote.getBoundingClientRect().top ? 1 : 0) *
        (hasEssay ? 1 : 1 - smoothstep(0.7, 0.78, progress))
      : 0

    const raise = essayOffset ? `translateY(${(-essayOffset).toFixed(1)}px)` : ''
    const captionsOut =
      essayFade * (hasEssay ? (essay.getBoundingClientRect().top > 0 ? 1 : 0) : 1 - smoothstep(0.68, 0.698, progress))

    firstCaption.style.transform = raise
    secondCaption.style.transform = raise
    show(firstCaption, smoothstep(0.6, 0.608, progress) * (1 - smoothstep(0.63, 0.64, progress)) * captionsOut)
    show(secondCaption, smoothstep(0.642, 0.652, progress) * captionsOut)
    firstQuote.style.transform = shift
    secondHint.style.transform = shift
    show(firstQuote, quote)
    show(secondHint, quote)

    const summit = smoothstep(0.95, 0.985, progress) * (1 - smoothstep(1.032, 1.045, progress))
    const localBox = localPanel.getBoundingClientRect()
    const railBox = rail.getBoundingClientRect()
    const lift =
      rail.offsetWidth && localBox.right > railBox.left - 16
        ? Math.max(0, window.innerHeight / 2 - (localBox.top - railBox.height / 2 - 28))
        : 0

    rail.style.transform = `translateY(calc(-50% - ${(lift * smoothstep(0.93, 0.97, progress) * (1 - smoothstep(1.04, 1.07, progress))).toFixed(1)}px))`

    const scheduled: Hill | null =
      progress >= 1.01 && progress < 1.02 ? 'local' : progress >= 1.02 && progress < 1.031 ? 'global' : null
    let hill: Hill | null = null
    let pointed: Hill | null = null

    if (summit > 0.01) {
      const openPanel = localPresence > 0.5 ? localPanel : globalPresence > 0.5 ? globalPanel : null

      if (openPanel && inside(openPanel.getBoundingClientRect(), pointerX, pointerY)) {
        hill = hoveredHill
      } else {
        hill = pointerX > -1e3 ? hillAt(camera, pointerX, pointerY) : null

        if (!hill && inside(localLabel.getBoundingClientRect(), pointerX, pointerY, 6)) {
          hill = 'local'
        }

        if (!hill && inside(globalLabel.getBoundingClientRect(), pointerX, pointerY, 6)) {
          hill = 'global'
        }
      }

      if (tapped) {
        const touched = hillAt(camera, tapX, tapY)

        tappedHill = touched && touched !== tappedHill ? touched : null
      }

      pointed = hill
      hill = hill || tappedHill || scheduled
    } else {
      tappedHill = null
    }

    hoveredHill = hill
    localPresence += ((hill === 'local' ? 1 : 0) - localPresence) * Math.min(1, delta * 8)
    globalPresence += ((hill === 'global' ? 1 : 0) - globalPresence) * Math.min(1, delta * 8)
    show(secondQuote, summit * (1 - Math.max(localPresence, globalPresence)))
    show(localPanel, summit * localPresence)
    show(globalPanel, summit * globalPresence)

    const live = summit > 0.5

    localLabel.classList.toggle('is-live', live)
    globalLabel.classList.toggle('is-live', live)
    localLabel.classList.toggle('is-open', live && hill === 'local')
    globalLabel.classList.toggle('is-open', live && hill === 'global')
    canvas.style.cursor = (live && pointed) || (nameHover && !nameOpen) ? 'pointer' : ''
  }

  const updateRail = (progress: number) => {
    const figure = progress < 0.5 ? 0 : progress < 0.8 ? 1 : 2

    if (figure !== currentFigure) {
      currentFigure = figure
      railButtons.forEach((button, index) => button.setAttribute('aria-current', String(index === figure)))
    }

    const ending = 1 - smoothstep(1.04, 1.1, progress)

    const railPresence = smoothstep(0.03, 0.055, progress) * ending

    rail.style.setProperty('--presence', railPresence.toFixed(3))
    rail.classList.toggle('is-hidden', railPresence <= 0.002)
    show(control, ending)
  }

  const peakLocal = new Vector3(localPeak.x, ground + localPeak.height + 0.04, localPeak.z)
  const peakGlobal = new Vector3(globalPeak.x, ground + globalPeak.height + 0.04, globalPeak.z)

  const placeLabel = (label: HTMLElement, point: Vector3, camera: PerspectiveCamera, amount: number) => {
    const [x, y] = toScreen(camera, point.x, point.y, point.z)

    label.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`
    label.style.opacity = (amount * essayFade).toFixed(3)

    return y
  }

  let summitRoom = ''

  const fitSummit = (peak: number) => {
    const room =
      window.innerWidth > 720
        ? ''
        : `${Math.round(Math.max(160, localPanel.offsetTop + localPanel.offsetHeight - peak - 16))}px`

    if (room !== summitRoom) {
      summitRoom = room
      root.style.setProperty('--summit-room', room)
    }
  }

  const updateLabels = (progress: number, camera: PerspectiveCamera) => {
    const amount =
      (hasCaptions ? smoothstep(0.765, 0.8, progress) : smoothstep(0.6, 0.64, progress)) *
      (1 - smoothstep(1.033, 1.08, progress))

    const globalY = placeLabel(globalLabel, peakGlobal, camera, amount)
    const localY = placeLabel(localLabel, peakLocal, camera, amount)

    fitSummit(Math.max(globalY, localY))
  }

  const onPointerMove = (event: PointerEvent) => {
    if (event.pointerType === 'mouse') {
      pointerX = event.clientX
      pointerY = event.clientY
    }
  }

  const onPointerLeave = () => {
    pointerX = -1e4
    pointerY = -1e4
  }

  const onPointerDown = (event: PointerEvent) => {
    downX = event.clientX
    downY = event.clientY
  }

  const onPointerUp = (event: PointerEvent) => {
    if (
      event.target === canvas &&
      event.pointerType !== 'mouse' &&
      Math.hypot(event.clientX - downX, event.clientY - downY) < 10
    ) {
      tapX = event.clientX
      tapY = event.clientY
      tapTime = performance.now()
    }
  }

  const onKeyDown = (event: KeyboardEvent) => {
    if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', ' ', 'Home', 'End'].includes(event.key)) {
      interrupt()
    }
  }

  const visible = {
    value: false
  }

  const ready = {
    value: false
  }

  const leadsPage = root.matches('main > :first-child')

  const measure = () => {
    const progress = progressAt(scrollFraction())

    if (leadsPage) {
      const darkness = darknessAt(progress)

      document.documentElement.dataset.headerTheme = headerStateAt(progress)
      document.documentElement.style.setProperty('--header-dark', darkness.toFixed(3))
      document.documentElement.style.setProperty('--header-ink', inkAt(darkness).toFixed(3))
    }
    animation.setProgress(progress)
    animation.invalidate()
  }

  const update = () => {
    measure()

    if (ready.value && visible.value && !document.hidden) {
      animation.start()
    } else {
      animation.stop()
    }
  }

  const settled = {
    value: false
  }

  const settle = () => {
    settled.value = true
  }

  const restoreTarget = () => {
    const id = decodeURIComponent(window.location.hash.slice(1))
    const target = id === '' ? null : document.getElementById(id)

    if (settled.value || !target || root.contains(target)) {
      return
    }

    if (root.compareDocumentPosition(target) & Node.DOCUMENT_POSITION_FOLLOWING) {
      target.scrollIntoView({
        behavior: 'instant'
      })
    }
  }

  window.addEventListener('wheel', settle, {
    passive: true,
    once: true
  })
  window.addEventListener('touchstart', settle, {
    passive: true,
    once: true
  })
  window.addEventListener('keydown', settle, {
    once: true
  })
  window.addEventListener('pointermove', onPointerMove)
  document.documentElement.addEventListener('pointerleave', onPointerLeave)
  canvas.addEventListener('pointerdown', onPointerDown)
  window.addEventListener('pointerup', onPointerUp)
  window.addEventListener('wheel', interrupt, {
    passive: true
  })
  window.addEventListener('touchstart', interrupt, {
    passive: true
  })
  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('scroll', measure, {
    passive: true
  })
  window.addEventListener('resize', () => {
    layout()
    measure()
  })
  document.addEventListener('visibilitychange', update)
  document.fonts?.ready.then(() => {
    layout()
    restoreTarget()
    measure()
  })

  play.addEventListener('click', () => setPlaying(!playing))

  railButtons.forEach((button) => {
    button.addEventListener('click', () => {
      interrupt()
      window.scrollTo({
        top: trackTop() + fractionAt(Number(button.dataset.progress)) * travel(),
        behavior: reducedMotion ? 'instant' : 'smooth'
      })
    })
  })

  new IntersectionObserver((entries) => {
    visible.value = entries.some((entry) => entry.isIntersecting)
    update()
  }).observe(root)

  new ResizeObserver(() => animation.resize()).observe(canvas)

  layout()
  restoreTarget()
  measure()
  animation.jumpTo(progressAt(scrollFraction()))

  await animation.compile()
  ready.value = true
  root.classList.add('is-ready')
  update()
}
