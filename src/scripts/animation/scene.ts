import {
  AddEquation,
  BufferAttribute,
  BufferGeometry,
  Color,
  ConstantColorFactor,
  CustomBlending,
  DynamicDrawUsage,
  LinearSRGBColorSpace,
  LineSegments,
  MathUtils,
  MaxEquation,
  Mesh,
  MinEquation,
  OneFactor,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  ReverseSubtractEquation,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  WebGLRenderer,
  ZeroFactor
} from 'three'
import type { Object3D } from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { createMallow, unfold } from './geometry'
import { createLandscape, extent, fly, globalPeak, ground, localPeak } from './landscape'
import { createAtlas, createNumbers } from './numbers'
import {
  backgroundFragment,
  backgroundVertex,
  colourFragment,
  glowFragment,
  landscapeFragment,
  landscapeVertex,
  lineFragment,
  lineVertex,
  numberFragment,
  numberVertex,
  pointVertex,
  sparkleFragment,
  sparkleVertex
} from './shaders'

export interface FrameState {
  progress: number
  delta: number
  camera: PerspectiveCamera
}

interface AnimationOptions {
  reducedMotion?: boolean
  before?: (progress: number) => void
  after?: (state: FrameState) => void
  land?: [number, number]
  push?: [number, number, number, number]
}

const fov = 35
const maximumPixelRatio = 1.75
const idleInterval = 1000 / 30 - 4
const minimumPixelRatio = 1
const pixelRatioStep = 0.25
const slowFrame = 24
const fastFrame = 18
const sampleSize = 45
const cloudPointSize = 32
const overview = {
  azimuth: 0.785,
  elevation: 0.22,
  distance: 5.6,
  x: 0,
  y: 0.62,
  z: 0,
  narrowDistance: 10,
  narrowY: 0.25,
  finalNarrowDistance: 11.5,
  finalNarrowY: -0.25
}

const flowerDistance = 5.8
const flowerLift = 0.27
const poolStrength = 0.12
const paper = new Color(0xfffbe7)
const charcoal = new Color(0x2d2c2c)

const smoothstep = (from: number, to: number, value: number) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)))

  return t * t * (3 - 2 * t)
}

const mix = (from: number, to: number, amount: number) => from + (to - from) * amount

const quiet = {
  transparent: true,
  depthWrite: false,
  depthTest: false
}

const subtractive = {
  ...quiet,
  blending: CustomBlending,
  blendEquation: ReverseSubtractEquation,
  blendSrc: ConstantColorFactor,
  blendDst: OneFactor,
  blendEquationAlpha: AddEquation,
  blendSrcAlpha: ZeroFactor,
  blendDstAlpha: OneFactor
}

const additive = {
  ...subtractive,
  blendEquation: AddEquation
}

export const createAnimation = (
  canvas: HTMLCanvasElement,
  { reducedMotion = false, before, after, land, push }: AnimationOptions = {}
) => {
  const geometry = createMallow()
  const landscape = createLandscape(geometry)
  const renderer = new WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance'
  })

  renderer.outputColorSpace = LinearSRGBColorSpace
  renderer.setClearColor(charcoal, 1)

  const scene = new Scene()
  const camera = new PerspectiveCamera(fov, 1, 0.05, 100)

  const unfolded = new Float32Array(geometry.rest)
  const target = new Float32Array(geometry.rest)
  const current = new Float32Array(geometry.rest)

  unfold(geometry, 0, unfolded)

  const numbers = createNumbers(geometry, landscape)

  const shared = {
    uTime: {
      value: 0
    },
    uGrow: {
      value: 0
    },
    uBloom: {
      value: 0
    },
    uAdv: {
      value: 0
    },
    uLight: {
      value: 1
    },
    uFall: {
      value: 0
    }
  }

  const lineGain = {
    value: 1
  }

  const segments = geometry.edges.length / 2
  const lineStarts = new Float32Array(segments * 6)
  const lineEnds = new Float32Array(segments * 6)
  const lineGrows = new Float32Array(segments * 2)
  const lineSpans = new Float32Array(segments * 2)
  const lineSeeds = new Float32Array(segments * 2)
  const linePulses = new Float32Array(segments * 2)
  const lineParts = new Float32Array(segments * 2)

  for (let segment = 0; segment < segments; segment++) {
    const from = geometry.edges[2 * segment]
    const to = geometry.edges[2 * segment + 1]
    const grow = Math.max(geometry.grows[from], geometry.grows[to])

    lineGrows[2 * segment] = grow
    lineGrows[2 * segment + 1] = grow
    lineSpans[2 * segment] = geometry.spans[from]
    lineSpans[2 * segment + 1] = geometry.spans[to]
    lineParts[2 * segment] = geometry.parts[from]
    lineParts[2 * segment + 1] = geometry.parts[to]
    lineSeeds[2 * segment] = geometry.seeds[from]
    lineSeeds[2 * segment + 1] = geometry.seeds[to]
    linePulses[2 * segment] = geometry.pulses[from]
    linePulses[2 * segment + 1] = geometry.pulses[to]
  }

  const numberPositions = new Float32Array(numbers.count * 3)

  const writeLines = () => {
    for (let segment = 0; segment < segments; segment++) {
      const from = 3 * geometry.edges[2 * segment]
      const to = 3 * geometry.edges[2 * segment + 1]
      const offset = 6 * segment

      for (let axis = 0; axis < 3; axis++) {
        lineStarts[offset + axis] = current[from + axis]
        lineStarts[offset + 3 + axis] = current[to + axis]
        lineEnds[offset + axis] = current[to + axis]
        lineEnds[offset + 3 + axis] = current[from + axis]
      }
    }

    for (let index = 0; index < numbers.count; index++) {
      const anchor = 3 * numbers.anchors[index]

      numberPositions[3 * index] = current[anchor]
      numberPositions[3 * index + 1] = current[anchor + 1]
      numberPositions[3 * index + 2] = current[anchor + 2]
    }
  }

  const lineGeometry = new BufferGeometry()
  const linePositions = new BufferAttribute(lineStarts, 3)
  const lineOthers = new BufferAttribute(lineEnds, 3)

  linePositions.setUsage(DynamicDrawUsage)
  lineOthers.setUsage(DynamicDrawUsage)
  lineGeometry.setAttribute('position', linePositions)
  lineGeometry.setAttribute('aOther', lineOthers)
  lineGeometry.setAttribute('aGrow', new BufferAttribute(lineGrows, 1))
  lineGeometry.setAttribute('aU', new BufferAttribute(lineSpans, 1))
  lineGeometry.setAttribute('aSeed', new BufferAttribute(lineSeeds, 1))
  lineGeometry.setAttribute('aPt', new BufferAttribute(linePulses, 1))
  lineGeometry.setAttribute('aPart', new BufferAttribute(lineParts, 1))

  const pointGeometry = new BufferGeometry()
  const pointPositions = new BufferAttribute(current, 3)

  pointPositions.setUsage(DynamicDrawUsage)
  pointGeometry.setAttribute('position', pointPositions)
  pointGeometry.setAttribute('aU', new BufferAttribute(geometry.spans, 1))
  pointGeometry.setAttribute('aPart', new BufferAttribute(geometry.parts, 1))
  pointGeometry.setAttribute('aSeed', new BufferAttribute(geometry.seeds, 1))
  pointGeometry.setAttribute('aGrow', new BufferAttribute(geometry.grows, 1))
  pointGeometry.setAttribute('aHill', new BufferAttribute(geometry.hills, 1))

  const numberGeometry = new BufferGeometry()
  const numberAttribute = new BufferAttribute(numberPositions, 3)

  numberAttribute.setUsage(DynamicDrawUsage)
  numberGeometry.setAttribute('position', numberAttribute)
  numberGeometry.setAttribute('aStart', new BufferAttribute(numbers.starts, 3))
  numberGeometry.setAttribute('aChar', new BufferAttribute(numbers.characters, 1))
  numberGeometry.setAttribute('aSeed', new BufferAttribute(numbers.seeds, 1))
  numberGeometry.setAttribute('aDelay', new BufferAttribute(numbers.delays, 1))
  numberGeometry.setAttribute('aTip', new BufferAttribute(numbers.tips, 1))
  numberGeometry.setAttribute('aSize', new BufferAttribute(numbers.sizes, 1))
  numberGeometry.setAttribute('aND', new BufferAttribute(numbers.landings, 1))
  numberGeometry.setAttribute('aHill', new BufferAttribute(numbers.hills, 1))
  numberGeometry.setAttribute('aKeep', new BufferAttribute(numbers.keeps, 1))

  const landscapeGeometry = new BufferGeometry()

  landscapeGeometry.setAttribute('position', new BufferAttribute(landscape.positions, 3))
  landscapeGeometry.setAttribute('aDelay', new BufferAttribute(landscape.delays, 1))
  landscapeGeometry.setAttribute('aH', new BufferAttribute(landscape.heights, 1))
  landscapeGeometry.setIndex(landscape.lines)

  const peaks = {
    uG: {
      value: new Vector2(globalPeak.x, globalPeak.z)
    },
    uL: {
      value: new Vector2(localPeak.x, localPeak.z)
    }
  }

  const lineMaterial = (sketch: number) =>
    new ShaderMaterial({
      uniforms: {
        ...shared,
        uLenMax: {
          value: 0.34
        },
        uGain: lineGain,
        uSk: {
          value: sketch
        },
        uDense: {
          value: 0.6
        }
      },
      vertexShader: lineVertex,
      fragmentShader: lineFragment,
      ...subtractive
    })

  const pointUniforms = {
    ...shared,
    ...peaks,
    uPx: {
      value: 800
    },
    uAmt: {
      value: 0
    },
    uTint: {
      value: 0
    },
    uCloud: {
      value: 0
    },
    uPopK: {
      value: 0.72
    },
    uHatch: {
      value: 4.5
    },
    uCap: {
      value: 112
    }
  }

  const colourUniforms = {
    ...pointUniforms,
    uLight: {
      value: 1
    },
    uW: {
      value: 1
    }
  }

  const numberUniforms = {
    ...shared,
    uAtlas: {
      value: createAtlas()
    },
    uPx: {
      value: 800
    },
    uIn: {
      value: 0
    },
    uCloudN: {
      value: 0
    },
    uFly: {
      value: 0
    },
    uGraphN: {
      value: 0
    },
    uPlantN: {
      value: 0
    },
    uStage: {
      value: 0
    }
  }

  const landscapeUniforms = {
    ...peaks,
    uTime: shared.uTime,
    uLight: shared.uLight,
    uFall: shared.uFall,
    uLand: {
      value: 0
    },
    uExt: {
      value: extent
    }
  }

  const sparkleUniforms = {
    uTime: shared.uTime,
    uLight: shared.uLight,
    uFall: shared.uFall,
    uA: {
      value: 0
    },
    uPx: {
      value: 1.6
    }
  }

  const backgroundUniforms = {
    uTime: shared.uTime,
    uRes: {
      value: new Vector2(1, 1)
    },
    uK: {
      value: 1
    },
    uAmt: {
      value: 0
    },
    uA: {
      value: new Vector3()
    },
    uB: {
      value: new Vector3()
    }
  }

  const prepare = <T extends Object3D>(object: T, order: number) => {
    object.frustumCulled = false
    object.renderOrder = order

    return object
  }

  const background = prepare(
    new Mesh(
      new PlaneGeometry(2, 2),
      new ShaderMaterial({
        uniforms: backgroundUniforms,
        vertexShader: backgroundVertex,
        fragmentShader: backgroundFragment,
        depthWrite: false,
        depthTest: false
      })
    ),
    -1
  )

  const colour = prepare(
    new Points(
      pointGeometry,
      new ShaderMaterial({
        uniforms: colourUniforms,
        vertexShader: pointVertex,
        fragmentShader: colourFragment,
        ...quiet,
        blending: CustomBlending,
        blendEquation: MinEquation,
        blendEquationAlpha: MaxEquation
      })
    ),
    0
  )

  const layers = [
    prepare(new LineSegments(lineGeometry, lineMaterial(0)), 2),
    prepare(new LineSegments(lineGeometry, lineMaterial(1)), 2),
    prepare(
      new Points(
        pointGeometry,
        new ShaderMaterial({
          uniforms: pointUniforms,
          vertexShader: pointVertex,
          fragmentShader: glowFragment,
          ...subtractive
        })
      ),
      1
    ),
    prepare(
      new Points(
        pointGeometry,
        new ShaderMaterial({
          uniforms: sparkleUniforms,
          vertexShader: sparkleVertex,
          fragmentShader: sparkleFragment,
          ...subtractive
        })
      ),
      2
    ),
    prepare(
      new Points(
        numberGeometry,
        new ShaderMaterial({
          uniforms: numberUniforms,
          vertexShader: numberVertex,
          fragmentShader: numberFragment,
          ...subtractive
        })
      ),
      3
    ),
    prepare(
      new LineSegments(
        landscapeGeometry,
        new ShaderMaterial({
          uniforms: landscapeUniforms,
          vertexShader: landscapeVertex,
          fragmentShader: landscapeFragment,
          ...subtractive
        })
      ),
      2
    )
  ]

  scene.add(background, colour)

  const pairs = layers.map((light) => {
    const material = light.material as ShaderMaterial
    const dark = light.clone()

    dark.material = new ShaderMaterial({
      uniforms: {
        ...material.uniforms,
        uLight: {
          value: 0
        }
      },
      vertexShader: material.vertexShader,
      fragmentShader: material.fragmentShader,
      ...additive
    })

    prepare(dark, light.renderOrder)
    scene.add(light, dark)

    return {
      light,
      dark
    }
  })

  const composer = new EffectComposer(renderer)
  const bloom = new UnrealBloomPass(new Vector2(256, 256), 0.42, 0.55, 0.22)

  composer.addPass(new RenderPass(scene, camera))
  composer.addPass(bloom)

  const clearColor = new Color()

  const setDarkness = (darkness: number) => {
    for (const { light, dark } of pairs) {
      const lightMaterial = light.material as ShaderMaterial
      const darkMaterial = dark.material as ShaderMaterial

      lightMaterial.blendColor.setScalar(1 - darkness)
      darkMaterial.blendColor.setScalar(darkness)
      light.visible = darkness < 0.999
      dark.visible = darkness > 0.001
    }

    backgroundUniforms.uK.value = darkness
    colourUniforms.uW.value = 1 - darkness
    colour.visible = darkness < 0.999
    renderer.setClearColor(clearColor.copy(paper).lerp(charcoal, darkness), 1)
    bloom.strength = 0.42 * darkness * darkness
    bloom.threshold = 1 + (0.22 - 1) * darkness
    bloom.enabled = darkness > 0.001
  }

  const projected = new Vector3()
  const scale = 1 / Math.tan(MathUtils.degToRad(fov) / 2)

  const project = (point: Vector3, radius: number, output: Vector3) => {
    projected.copy(point).project(camera)
    output.set(
      projected.x * camera.aspect * 0.5,
      projected.y * 0.5,
      ((radius * scale) / camera.position.distanceTo(point)) * 0.5
    )
  }

  const [bigPool, lowPool] = geometry.pools
  const flowerTarget = new Vector3()
  const overviewTarget = new Vector3()
  const lookAt = new Vector3()

  let goal = 0
  let progress = 0
  let jump = true
  let time = 0
  let lastFrame = 0
  let lastGrow = -1
  let lastAdvance = -1
  let settle = 0
  let request = 0
  let dirty = false
  let quality = 0
  let samples: number[] = []
  let busy = false
  let calm = 0
  let pointerX = 0
  let pointerY = 0
  let parallaxX = 0
  let parallaxY = 0
  let spin = 0
  let tilt = 0
  let shownSpin = 0
  let shownTilt = 0
  let drag: {
    id: number
    x: number
    y: number
    spin: number
    tilt: number
  } | null = null

  const onPointerMove = (event: PointerEvent) => {
    pointerX = (event.clientX / window.innerWidth) * 2 - 1
    pointerY = (event.clientY / window.innerHeight) * 2 - 1

    if (drag && event.pointerId === drag.id) {
      spin = drag.spin - ((event.clientX - drag.x) / window.innerWidth) * Math.PI * 2

      if (event.pointerType === 'mouse') {
        tilt = Math.max(-0.35, Math.min(0.9, drag.tilt + ((event.clientY - drag.y) / window.innerHeight) * 1.6))
      }
    }
  }

  const onPointerDown = (event: PointerEvent) => {
    if (event.button !== 0) {
      return
    }

    drag = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      spin,
      tilt
    }

    canvas.classList.add('is-dragging')
  }

  const onPointerUp = (event: PointerEvent) => {
    if (drag && event.pointerId === drag.id) {
      drag = null
      canvas.classList.remove('is-dragging')
    }
  }

  const onDoubleClick = () => {
    spin = Math.round(spin / (Math.PI * 2)) * Math.PI * 2
    tilt = 0
  }

  window.addEventListener('pointermove', onPointerMove)
  window.addEventListener('pointerup', onPointerUp)
  window.addEventListener('pointercancel', onPointerUp)
  canvas.addEventListener('pointerdown', onPointerDown)
  canvas.addEventListener('dblclick', onDoubleClick)

  const resize = () => {
    const width = canvas.clientWidth
    const height = canvas.clientHeight

    if (!width || !height) {
      return
    }

    const best = Math.min(window.devicePixelRatio || 1, maximumPixelRatio)
    const pixelRatio = Math.max(Math.min(best, minimumPixelRatio), best - quality * pixelRatioStep)

    renderer.setPixelRatio(pixelRatio)
    renderer.setSize(width, height, false)
    composer.setPixelRatio(pixelRatio)
    composer.setSize(width, height)
    bloom.setSize(Math.round((width * pixelRatio) / 2), Math.round((height * pixelRatio) / 2))
    camera.aspect = width / height
    camera.updateProjectionMatrix()

    const pixels = (height * pixelRatio) / (2 * Math.tan(MathUtils.degToRad(fov) / 2))

    pointUniforms.uPx.value = pixels
    numberUniforms.uPx.value = pixels
    pointUniforms.uHatch.value = 4.5 * pixelRatio
    pointUniforms.uCap.value = cloudPointSize * pixelRatio
    sparkleUniforms.uPx.value = 1.6 * pixelRatio
    backgroundUniforms.uRes.value.set(width * pixelRatio, height * pixelRatio)
  }

  const adjustQuality = () => {
    const average = samples.reduce((sum, sample) => sum + sample, 0) / samples.length
    const best = Math.min(window.devicePixelRatio || 1, maximumPixelRatio)
    const lowest = Math.max(0, Math.ceil((best - minimumPixelRatio) / pixelRatioStep))

    samples = []

    if (average > slowFrame && quality < lowest) {
      quality++
      calm = 0
      resize()

      return
    }

    calm = average < fastFrame ? calm + 1 : 0

    if (calm >= 4 && quality > 0) {
      quality--
      calm = 0
      resize()
    }
  }

  const render = (now: number) => {
    const idle = Math.abs(goal - progress) < 1e-3 && settle === 0 && !drag && !dirty

    if (idle && now - lastFrame < idleInterval) {
      request = requestAnimationFrame(render)

      return
    }

    const elapsed = (now - lastFrame) / 1000
    const delta = Math.min(0.05, elapsed)

    if (busy && !idle) {
      samples.push(elapsed * 1000)

      if (samples.length >= sampleSize) {
        adjustQuality()
      }
    }

    busy = !idle

    lastFrame = now
    time += reducedMotion ? 0 : delta
    progress = jump ? goal : progress + (goal - progress) * Math.min(1, delta * 4.5)
    before?.(progress)

    const grow = smoothstep(0.09, 0.28, progress)
    const bloomAmount = smoothstep(0.22, 0.33, progress)
    const tint = smoothstep(0.34, 0.45, progress)
    const advance = 0.5 * smoothstep(0.45, 0.6, progress) + 0.5 * smoothstep(0.8, 0.95, progress)
    const cloud = smoothstep(0, 0.2, advance) * (1 - smoothstep(0.75, 1, advance))
    const darkness = Math.max(
      1 - smoothstep(0.018, 0.048, progress),
      smoothstep(0.8, 0.87, progress) * (1 - smoothstep(1.06, 1.17, progress))
    )

    shared.uTime.value = time
    shared.uGrow.value = grow
    shared.uBloom.value = bloomAmount
    shared.uAdv.value = advance

    if (Math.abs(grow - lastGrow) > 1e-5) {
      unfold(geometry, grow, unfolded)
      lastGrow = grow
      lastAdvance = -1
    }

    if (Math.abs(advance - lastAdvance) > 1e-5) {
      fly(geometry, landscape, advance, unfolded, target)
      lastAdvance = advance
      settle = 40
    }

    if (settle > 0) {
      const ease = jump ? 1 : 0.3
      let change = 0

      for (let index = 0; index < target.length; index++) {
        const difference = target[index] - current[index]

        current[index] += difference * ease
        change = Math.max(change, Math.abs(difference))
      }

      writeLines()
      linePositions.needsUpdate = true
      lineOthers.needsUpdate = true
      pointPositions.needsUpdate = true
      numberAttribute.needsUpdate = true
      settle = change < 1e-4 ? settle - 1 : 40
    }

    jump = false

    const wide = camera.aspect > 1.1

    parallaxX += (pointerX - parallaxX) * delta * 2
    parallaxY += (pointerY - parallaxY) * delta * 2
    shownSpin += (spin - shownSpin) * Math.min(1, delta * 8)
    shownTilt += (tilt - shownTilt) * Math.min(1, delta * 8)

    const travel = smoothstep(0.45, 0.62, progress)
    const settled = smoothstep(0.8, 0.93, progress)
    const flowerAzimuth = 0.3 + 0.08 * Math.sin(time * 0.11) + parallaxX * 0.12
    const flowerElevation = 0.12 - parallaxY * 0.1
    const flowerRange = wide ? flowerDistance : flowerDistance * 1.7
    const overviewAzimuth = mix(
      overview.azimuth + 0.04 * Math.sin(time * 0.07) + parallaxX * 0.05,
      0.785 + 0.05 * Math.sin(time * 0.07),
      settled
    )
    const overviewElevation = mix(overview.elevation, 0.22, settled)
    const overviewRange = mix(
      wide ? overview.distance : overview.narrowDistance,
      wide ? overview.distance : overview.finalNarrowDistance,
      settled
    )

    flowerTarget.set(0, (wide ? 0.05 : 0.1) + flowerLift, 0)
    overviewTarget.set(
      mix(wide ? overview.x : -0.1, 0, settled),
      mix(
        ground + (wide ? overview.y : overview.narrowY),
        ground + (wide ? overview.y : overview.finalNarrowY),
        settled
      ),
      mix(wide ? overview.z : 0, 0, settled)
    )

    const azimuth = mix(flowerAzimuth, overviewAzimuth, travel) + shownSpin
    const elevation = Math.max(-0.25, Math.min(1.25, mix(flowerElevation, overviewElevation, travel) + shownTilt))
    const closer = push ? smoothstep(push[0], push[1], progress) * (1 - smoothstep(push[2], push[3], progress)) : 0
    const range = mix(flowerRange, overviewRange, travel) * (1 - 0.24 * closer)

    lookAt.lerpVectors(flowerTarget, overviewTarget, travel)
    camera.position.set(
      lookAt.x + range * Math.sin(azimuth) * Math.cos(elevation),
      lookAt.y + range * Math.sin(elevation),
      lookAt.z + range * Math.cos(azimuth) * Math.cos(elevation)
    )
    camera.lookAt(lookAt)
    camera.updateMatrixWorld()

    project(bigPool.center, bigPool.radius, backgroundUniforms.uA.value)
    project(lowPool.center, lowPool.radius, backgroundUniforms.uB.value)
    backgroundUniforms.uAmt.value =
      poolStrength * tint * (0.92 + 0.08 * Math.sin(time * 0.5)) * (1 - smoothstep(0.46, 0.56, progress))
    pointUniforms.uAmt.value = 0.022 * (0.45 * grow + 0.55 * bloomAmount) * mix(1, 1.25, advance)
    pointUniforms.uTint.value = tint
    pointUniforms.uCloud.value = cloud
    lineGain.value = 1 - smoothstep(0, 0.15, advance)
    sparkleUniforms.uA.value = advance * 0.6
    landscapeUniforms.uLand.value = land
      ? smoothstep(land[0], land[1], progress)
      : Math.max(advance, smoothstep(0.5, 0.64, progress))
    numberUniforms.uIn.value = smoothstep(0.048, 0.06, progress) * (1 - smoothstep(0.22, 0.28, progress))
    numberUniforms.uStage.value = smoothstep(0.055, 0.105, progress)
    numberUniforms.uFly.value = smoothstep(0.1, 0.19, progress)
    numberUniforms.uGraphN.value = smoothstep(0.88, 0.96, progress)
    numberUniforms.uPlantN.value = smoothstep(0.18, 0.25, progress) * (1 - smoothstep(0.46, 0.52, progress))
    numberUniforms.uCloudN.value = cloud * (1 - smoothstep(0.8, 0.9, progress))
    shared.uFall.value = smoothstep(1.036, 1.17, progress)

    setDarkness(darkness)
    bloom.strength *= 1 - 0.35 * cloud
    after?.({
      progress,
      delta,
      camera
    })
    composer.render()
    dirty = false
    request = requestAnimationFrame(render)
  }

  resize()
  setDarkness(1)

  return {
    camera,
    geometry,
    landscape,

    setProgress(value: number) {
      goal = value
    },

    invalidate() {
      dirty = true
    },

    jumpTo(value: number) {
      goal = value
      jump = true
    },

    compile() {
      return renderer.compileAsync(scene, camera)
    },

    start() {
      if (request) {
        return
      }

      busy = false

      lastFrame = performance.now()
      request = requestAnimationFrame(render)
    },

    stop() {
      cancelAnimationFrame(request)
      request = 0
    },

    resize,

    dispose() {
      cancelAnimationFrame(request)
      request = 0
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUp)
      window.removeEventListener('pointercancel', onPointerUp)
      canvas.removeEventListener('pointerdown', onPointerDown)
      canvas.removeEventListener('dblclick', onDoubleClick)
      composer.dispose()
      renderer.dispose()
    }
  }
}
