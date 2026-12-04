import { Box3, CatmullRomCurve3, Vector3 } from 'three'

interface Frame {
  axis: Vector3
  first: Vector3
  second: Vector3
}

interface PatchOptions {
  center: Vector3
  frame: Frame
  angle: number
  base: number
  length: number
  width: number
  start: number
  curl: number
  cup: number
  rows: number
  columns: number
  widthAt: (t: number) => number
  growFrom: number
  growTo: number
  twist?: number
  diagonal?: number
  tear?: number
  cross?: number
}

export interface Pool {
  center: Vector3
  radius: number
}

export interface MallowGeometry {
  count: number
  random: () => number
  hills: Float32Array
  rest: Float32Array
  grows: Float32Array
  spans: Float32Array
  seeds: Float32Array
  pulses: Float32Array
  parts: Float32Array
  pivots: Float32Array
  axes: Float32Array
  amounts: Float32Array
  stages: Float32Array
  edges: Uint32Array
  pools: Pool[]
  middleFlower: Vector3
  bounds: Box3
}

const vector = (x: number, y: number, z: number) => new Vector3(x, y, z)

const curve = (points: Vector3[]) => new CatmullRomCurve3(points)

const frameOf = (direction: Vector3): Frame => {
  const axis = direction.clone().normalize()
  const up = Math.abs(axis.y) < 0.9 ? vector(0, 1, 0) : vector(1, 0, 0)
  const first = new Vector3().crossVectors(axis, up).normalize()
  const second = new Vector3().crossVectors(axis, first).normalize()

  return {
    axis,
    first,
    second
  }
}

const angleOf = (frame: Frame) => Math.atan2(frame.second.y, frame.first.y)

const around = (frame: Frame, angle: number) =>
  frame.first
    .clone()
    .multiplyScalar(Math.cos(angle))
    .add(frame.second.clone().multiplyScalar(Math.sin(angle)))

const smoothstep = (from: number, to: number, value: number) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)))

  return t * t * (3 - 2 * t)
}

export const createMallow = (): MallowGeometry => {
  let state = 1337

  const random = () => {
    state = (state * 16807) % 2147483647

    return (state - 1) / 2147483646
  }

  const between = (min: number, max: number) => min + (max - min) * random()

  const positions: number[] = []
  const grows: number[] = []
  const spans: number[] = []
  const seeds: number[] = []
  const pulses: number[] = []
  const parts: number[] = []
  const pivots: number[] = []
  const axes: number[] = []
  const amounts: number[] = []
  const stages: number[] = []
  const edges: number[] = []

  const hinge = {
    pivot: new Vector3(),
    axis: new Vector3(),
    amount: 0,
    stage: 0
  }

  let part = 0
  let count = 0

  const addPoint = (point: Vector3, grow: number, span: number, pulse: number) => {
    positions.push(point.x, point.y, point.z)
    grows.push(grow)
    spans.push(span)
    seeds.push(random())
    pulses.push(pulse)
    parts.push(part)

    if (hinge.amount > 0) {
      pivots.push(hinge.pivot.x, hinge.pivot.y, hinge.pivot.z)
      axes.push(hinge.axis.x, hinge.axis.y, hinge.axis.z)
      amounts.push(hinge.amount)
      stages.push(hinge.stage)
    } else {
      pivots.push(0, 0, 0)
      axes.push(0, 1, 0)
      amounts.push(0)
      stages.push(0)
    }

    return count++
  }

  const addPatch = ({
    center,
    frame,
    angle,
    base,
    length,
    width,
    start,
    curl,
    cup,
    rows,
    columns,
    widthAt,
    growFrom,
    growTo,
    twist = 0,
    diagonal = 0,
    tear = 0,
    cross = 1
  }: PatchOptions) => {
    const direction = around(frame, angle)
    const side = new Vector3().crossVectors(frame.axis, direction).normalize()
    const pulse = random()
    const spine: Vector3[] = []
    const bends: number[] = []
    const cursor = center.clone().add(direction.clone().multiplyScalar(base))

    for (let row = 0; row < rows; row++) {
      const t = row / (rows - 1)
      const bend = start + curl * t * t

      spine.push(cursor.clone())
      bends.push(bend)

      cursor.add(
        direction
          .clone()
          .multiplyScalar(Math.cos(bend))
          .add(frame.axis.clone().multiplyScalar(Math.sin(bend)))
          .multiplyScalar(length / (rows - 1))
      )
    }

    const points: number[] = []

    for (let row = 0; row < rows; row++) {
      const t = row / (rows - 1)
      const half = widthAt(t) * width
      const tangent = direction
        .clone()
        .multiplyScalar(Math.cos(bends[row]))
        .add(frame.axis.clone().multiplyScalar(Math.sin(bends[row])))
      const normal = new Vector3().crossVectors(side, tangent).normalize()
      const turn = twist * t

      for (let column = 0; column < columns; column++) {
        const x = (column / (columns - 1)) * 2 - 1
        const point = spine[row]
          .clone()
          .add(side.clone().multiplyScalar(x * half * Math.cos(turn)))
          .add(normal.clone().multiplyScalar(x * half * Math.sin(turn) + x * x * half * cup))

        points.push(addPoint(point, growFrom + (growTo - growFrom) * t, t, pulse))
      }
    }

    const at = (row: number, column: number) => points[row * columns + column]

    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        if (row / (rows - 1) > 0.82 && random() < tear) {
          continue
        }

        const edge = column === 0 || column === columns - 1

        if (column < columns - 1 && (row % cross === 0 || row === rows - 1)) {
          edges.push(at(row, column), at(row, column + 1))
        }

        if (row < rows - 1) {
          edges.push(at(row, column), at(row + 1, column))
        }

        if (!edge && row < rows - 1 && column < columns - 1 && random() < diagonal) {
          if ((row + column) % 2) {
            edges.push(at(row, column), at(row + 1, column + 1))
          } else {
            edges.push(at(row, column + 1), at(row + 1, column))
          }
        }
      }
    }
  }

  const addRing = (center: Vector3, frame: Frame, radius: number, steps: number, lift: number, grow: number) => {
    const first = count
    let previous = -1

    for (let step = 0; step < steps; step++) {
      const angle = (step / steps) * Math.PI * 2
      const point = center
        .clone()
        .add(frame.first.clone().multiplyScalar(Math.cos(angle) * radius))
        .add(frame.second.clone().multiplyScalar(Math.sin(angle) * radius))
        .add(frame.axis.clone().multiplyScalar(lift))
      const index = addPoint(point, grow, 0.5, random())

      if (previous >= 0) {
        edges.push(previous, index)
      }

      previous = index
    }

    edges.push(previous, first)
  }

  const addDisc = (center: Vector3, frame: Frame, radius: number, grow: number, rings: number, segments: number) => {
    const points: number[] = []
    const middle = addPoint(center, grow, 0, 0)

    for (let ring = 1; ring <= rings; ring++) {
      const distance = (ring / rings) * radius

      for (let segment = 0; segment < segments; segment++) {
        const angle = (segment / segments) * Math.PI * 2 + ring * 0.09
        const dome = 0.05 * (1 - (distance / radius) ** 2)
        const point = center
          .clone()
          .add(frame.first.clone().multiplyScalar(Math.cos(angle) * distance))
          .add(frame.second.clone().multiplyScalar(Math.sin(angle) * distance))
          .add(frame.axis.clone().multiplyScalar(dome))

        points.push(addPoint(point, grow + (0.04 * ring) / rings, 0.1, random()))
      }
    }

    const at = (ring: number, segment: number) => points[(ring - 1) * segments + ((segment + segments) % segments)]

    for (let ring = 1; ring <= rings; ring++) {
      for (let segment = 0; segment < segments; segment++) {
        edges.push(at(ring, segment), at(ring, segment + 1))

        if (ring < rings) {
          edges.push(at(ring, segment), at(ring + 1, segment))
        }

        if (ring === 1) {
          edges.push(middle, at(1, segment))
        }
      }
    }
  }

  const addTube = (
    path: CatmullRomCurve3,
    radiusFrom: number,
    radiusTo: number,
    sides: number,
    steps: number,
    growFrom: number,
    growTo: number
  ) => {
    const points = path.getSpacedPoints(steps)
    const frames = path.computeFrenetFrames(steps, false)
    const indices: number[] = []

    for (let step = 0; step <= steps; step++) {
      const t = step / steps
      const radius = radiusFrom + (radiusTo - radiusFrom) * t

      for (let side = 0; side < sides; side++) {
        const angle = (side / sides) * Math.PI * 2
        const point = points[step]
          .clone()
          .add(frames.normals[step].clone().multiplyScalar(Math.cos(angle) * radius))
          .add(frames.binormals[step].clone().multiplyScalar(Math.sin(angle) * radius))

        indices.push(addPoint(point, growFrom + (growTo - growFrom) * t, t * 0.3, 0.37))
      }
    }

    const at = (step: number, side: number) => indices[step * sides + ((side + sides) % sides)]

    for (let step = 0; step <= steps; step++) {
      for (let side = 0; side < sides; side++) {
        if (step % 3 === 0) {
          edges.push(at(step, side), at(step, side + 1))
        }

        if (step < steps) {
          edges.push(at(step, side), at(step + 1, side))
        }
      }
    }
  }

  const addCurve = (path: CatmullRomCurve3, steps: number, growFrom: number, growTo: number) => {
    let previous = -1

    path.getSpacedPoints(steps).forEach((point, step) => {
      const index = addPoint(point, growFrom + ((growTo - growFrom) * step) / steps, step / steps, 0.5)

      if (previous >= 0) {
        edges.push(previous, index)
      }

      previous = index
    })
  }

  const stem = curve([
    vector(0, -1.3, 0),
    vector(0.03, -0.62, 0.01),
    vector(-0.02, 0.1, 0),
    vector(0.02, 0.8, 0.01),
    vector(0, 1.38, 0)
  ])

  const stemAt = (height: number) => {
    let best = 0
    let distance = 9

    for (let t = 0; t <= 1; t += 0.005) {
      const offset = Math.abs(stem.getPointAt(t).y - height)

      if (offset < distance) {
        distance = offset
        best = t
      }
    }

    return best
  }

  const sepalWidth = (t: number) => Math.max(0.03, 1 - Math.pow(t, 1.2)) * Math.min(1, 0.4 + t * 3)

  const addStalk = (t: number, end: Vector3, lift: number, grow: number, radius = 0.012) => {
    part = 0

    const start = stem.getPointAt(t)
    const middle = start
      .clone()
      .lerp(end, 0.5)
      .add(vector(0, lift, 0))

    addTube(curve([start, middle, end]), radius, radius * 0.85, 4, 14, grow, grow + 0.06)
  }

  const addPetal = (
    center: Vector3,
    frame: Frame,
    angle: number,
    length: number,
    spread: number,
    lift: number,
    curl: number,
    growFrom: number,
    growTo: number,
    ruffle: number
  ) => {
    const direction = around(frame, angle)
    const side = new Vector3().crossVectors(frame.axis, direction).normalize()
    const rows = 11
    const columns = 11
    const pulse = random()
    const phase = random() * 6
    const points: number[] = []

    for (let row = 0; row < rows; row++) {
      const t = row / (rows - 1)

      for (let column = 0; column < columns; column++) {
        const x = (column / (columns - 1)) * 2 - 1
        const turn = x * spread * 0.5 * (0.3 + 0.7 * Math.min(1, t * 1.5))
        const reach =
          length * (0.06 + 0.94 * t) * (1 - 0.1 * x * x) * (1 - 0.04 * Math.exp(-x * x * 12) * smoothstep(0.75, 1, t))
        const rise = lift + curl * t
        const outward = direction
          .clone()
          .multiplyScalar(Math.cos(turn))
          .add(side.clone().multiplyScalar(Math.sin(turn)))
        const point = center
          .clone()
          .add(outward.multiplyScalar(reach * Math.cos(rise)))
          .add(
            frame.axis
              .clone()
              .multiplyScalar(reach * Math.sin(rise) + ruffle * length * t * t * Math.sin(x * 9 + phase))
          )

        points.push(addPoint(point, growFrom + (growTo - growFrom) * t, t, pulse))
      }
    }

    const at = (row: number, column: number) => points[row * columns + column]

    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const passes = column === 0 || column === columns - 1 ? 2 : 1

        for (let pass = 0; pass < passes; pass++) {
          if (row < rows - 1) {
            edges.push(at(row, column), at(row + 1, column))
          }
        }

        if (row === rows - 1 && column < columns - 1) {
          edges.push(at(row, column), at(row, column + 1), at(row, column), at(row, column + 1))
        }
      }
    }
  }

  const addCalyx = (center: Vector3, frame: Frame, size: number, grow: number, closed: boolean) => {
    part = 2

    const angle = angleOf(frame)

    for (let sepal = 0; sepal < 5; sepal++) {
      addPatch({
        center,
        frame,
        angle: angle + 0.3 + sepal * 1.2566,
        base: 0.01,
        length: size * 0.55,
        width: size * 0.16,
        start: closed ? -0.55 : 1.15,
        curl: closed ? 0.2 : 0.55,
        cup: 0.4,
        rows: closed ? 8 : 7,
        columns: closed ? 5 : 4,
        widthAt: sepalWidth,
        growFrom: grow,
        growTo: grow + 0.08,
        cross: 3
      })
    }

    const bracts = closed ? 8 : 5

    for (let bract = 0; bract < bracts; bract++) {
      const outward = around(frame, angle + bract * (6.283 / bracts) + 0.1)
      const start = center.clone().sub(frame.axis.clone().multiplyScalar((0.02 * size) / 0.1))
      const end = start
        .clone()
        .add(outward.clone().multiplyScalar(size * 0.42))
        .add(frame.axis.clone().multiplyScalar(closed ? -size * 0.15 : size * 0.25))
      const middle = start
        .clone()
        .lerp(end, 0.5)
        .add(frame.axis.clone().multiplyScalar(closed ? -0.01 : 0.02))

      addCurve(curve([start, middle, end]), 5, grow, grow + 0.08)
    }
  }

  const addFlower = (center: Vector3, direction: Vector3, size: number, grow: number, open: number) => {
    const frame = frameOf(direction)

    addCalyx(center.clone().sub(frame.axis.clone().multiplyScalar(0.02)), frame, size * 0.55, grow - 0.04, true)

    part = 1

    const angle = angleOf(frame)

    Object.assign(hinge, {
      pivot: center.clone(),
      axis: frame.axis.clone(),
      amount: 0.85,
      stage: grow
    })

    for (let petal = 0; petal < 5; petal++) {
      addPetal(
        center,
        frame,
        angle + 0.5 + petal * 1.2566,
        size * (petal % 2 ? 0.96 : 1.03),
        1.22,
        0.45 + open + 0.08 * (petal % 2),
        -0.25 - 0.4 * open,
        grow,
        grow + 0.3,
        0
      )
    }

    part = 4

    const tip = center.clone().add(frame.axis.clone().multiplyScalar(0.1 * size))

    addCurve(curve([center.clone(), center.clone().lerp(tip, 0.5), tip]), 4, grow + 0.18, grow + 0.3)

    for (let stamen = 0; stamen < 14; stamen++) {
      const outward = vector(between(-1, 1), between(-1, 1), between(-1, 1))
        .normalize()
        .add(frame.axis.clone().multiplyScalar(0.8))
        .normalize()
      const start = tip.clone().add(outward.clone().multiplyScalar(0.01))
      const end = tip.clone().add(outward.clone().multiplyScalar(size * between(0.06, 0.13)))
      const from = addPoint(start, grow + 0.3, 0.6, 0.5)
      const to = addPoint(end, grow + 0.32, 0.9, 0.5)

      edges.push(from, to)
    }

    hinge.amount = 0
  }

  const addBud = (center: Vector3, direction: Vector3, size: number, grow: number, open: boolean) => {
    const frame = frameOf(direction)

    if (open) {
      part = 8

      const angle = angleOf(frame)

      for (let petal = 0; petal < 5; petal++) {
        addPatch({
          center,
          frame,
          angle: angle + petal * 1.2566 + 0.6,
          base: 0.005,
          length: size * 1.6,
          width: size * 0.5,
          start: 1.3,
          curl: 0.5,
          cup: 0.7,
          rows: 8,
          columns: 4,
          widthAt: (t) => Math.max(0.05, Math.sin(Math.PI * Math.pow(t, 0.7))),
          growFrom: grow + 0.04,
          growTo: grow + 0.2,
          cross: 3
        })
      }
    }

    addCalyx(center, frame, size * 1.5, grow, false)
  }

  const addLeaf = (
    height: number,
    facing: Vector3,
    size: number,
    tilt: number,
    droop: number,
    pulse: number,
    grow: number,
    plain: boolean
  ) => {
    const t = stemAt(height)
    const joint = stem.getPointAt(t)
    const tangent = stem.getTangentAt(t)

    Object.assign(hinge, {
      pivot: joint.clone(),
      axis: tangent.clone(),
      amount: 0.5,
      stage: grow
    })

    const along = vector(Math.sign(facing.x) || 1, 0, 0)
      .multiplyScalar(Math.cos(tilt))
      .add(vector(0, Math.sin(tilt), 0))
      .add(vector(0, 0, facing.z * 0.5))
      .normalize()
    const across = vector(-along.y, along.x, 0)
      .normalize()
      .add(vector(0, 0, -facing.z * 0.4 * Math.sign(along.x)))
      .normalize()
    const normal = new Vector3().crossVectors(along, across).normalize()

    part = 0

    const base = joint
      .clone()
      .add(along.clone().multiplyScalar(0.12 * size))
      .add(vector(0, -0.02, 0))

    addCurve(
      curve([
        joint,
        joint
          .clone()
          .lerp(base, 0.5)
          .add(vector(0, 0.015, 0)),
        base
      ]),
      5,
      grow,
      grow + 0.04
    )

    part = plain ? 6 : 3

    const spread = 1.55

    const radiusAt = (position: number) => {
      const angle = Math.abs(position) * spread
      let radius =
        size * (0.14 + 0.86 * Math.pow(Math.max(0, Math.cos(angle)), 2) + 0.16 * Math.exp(-Math.pow(angle / 0.12, 2)))

      radius *=
        1 + 0.12 * Math.exp(-Math.pow((angle - 0.78) / 0.16, 2)) - 0.06 * Math.exp(-Math.pow((angle - 0.55) / 0.1, 2))

      return radius
    }

    const pointAt = (position: number, radius: number) => {
      const angle = position * spread
      const forward = (radius * Math.cos(angle)) / size
      const sideways = (radius * Math.sin(angle)) / size

      return base
        .clone()
        .add(along.clone().multiplyScalar(Math.cos(angle) * radius))
        .add(across.clone().multiplyScalar(Math.sin(angle) * radius))
        .add(normal.clone().multiplyScalar(-0.22 * size * sideways * sideways))
        .add(vector(0, -droop * size * forward * forward, 0))
    }

    const steps = 150
    let previous = -1
    let first = -1

    for (let step = 0; step <= steps; step++) {
      const position = -1 + (2 * step) / steps
      const point = pointAt(position, radiusAt(position))
      const index = addPoint(point, grow + 0.06 + 0.2 * (1 - Math.abs(position)), 1, pulse)

      if (previous >= 0) {
        edges.push(previous, index, previous, index)
      } else {
        first = index
      }

      previous = index
    }

    const middle = addPoint(base, grow, 0, pulse)

    edges.push(middle, first)
    edges.push(previous, middle)

    const veins = [-0.8, -0.48, -0.22, 0, 0.22, 0.48, 0.8]

    const addVein = (position: number, from: number, to: number, count: number, minor: boolean) => {
      part = plain ? 6 : minor ? 5 : 3

      let last = -1

      for (let step = 0; step <= count; step++) {
        const t = step / count
        const radius = radiusAt(position) * (from + (to - from) * t)
        const index = addPoint(pointAt(position, radius), grow + 0.06 + 0.2 * t, radius / radiusAt(position), pulse)

        if (last >= 0) {
          edges.push(last, index)

          if (position === 0 && !minor) {
            edges.push(last, index)
          }
        }

        last = index
      }
    }

    veins.forEach((position) => addVein(position, 0, 0.96, 12, false))

    if (!plain) {
      for (let vein = 0; vein < veins.length - 1; vein++) {
        for (let step = 1; step <= 4; step++) {
          const position = veins[vein] + ((veins[vein + 1] - veins[vein]) * step) / 5

          addVein(position, 0.14 + 0.06 * Math.abs(step - 2.5), 0.9, 9, true)
        }
      }
    }
  }

  const addSeedHead = (center: Vector3, direction: Vector3, size: number, grow: number) => {
    const frame = frameOf(direction)

    part = 7

    addDisc(center, frame, size, grow, 3, 16)
    addRing(center.clone().add(frame.axis.clone().multiplyScalar(0.01)), frame, size * 1.02, 32, 0, grow + 0.04)

    for (let bract = 0; bract < 6; bract++) {
      addPatch({
        center,
        frame,
        angle: bract * 1.047,
        base: size * 0.9,
        length: size * 0.9,
        width: size * 0.18,
        start: -0.2,
        curl: -0.4,
        cup: 0.3,
        rows: 7,
        columns: 4,
        widthAt: sepalWidth,
        growFrom: grow,
        growTo: grow + 0.06,
        cross: 3
      })
    }
  }

  part = 0

  addTube(stem, 0.034, 0.016, 6, 60, 0, 0.26)

  for (let hair = 0; hair < 170; hair++) {
    const t = between(0.02, 0.97)
    const point = stem.getPointAt(t)
    const frame = frameOf(stem.getTangentAt(t))
    const outward = around(frame, between(0, Math.PI * 2))
    const root = point.clone().add(outward.clone().multiplyScalar(0.026 - 0.01 * t))
    const tip = root
      .clone()
      .add(outward.clone().multiplyScalar(between(0.03, 0.055)))
      .add(frame.axis.clone().multiplyScalar(between(0.015, 0.04)))
    const grow = t * 0.26

    edges.push(addPoint(root, grow, 0, 0.37), addPoint(tip, grow, 0.2, 0.37))
  }

  const lowFlower = vector(-0.52, -0.22, 0.3)
  const bigFlower = vector(0.47, 0.22, 0.3)
  const midFlower = vector(-0.42, 0.6, 0.12)
  const topFlower = vector(0.33, 0.83, 0.06)
  const lowFacing = vector(-0.55, 0.12, 0.85)
  const bigFacing = vector(0.42, 0.22, 0.9)
  const midFacing = vector(-0.6, 0.35, 0.8)
  const topFacing = vector(0.62, 0.55, 0.55)

  const behind = (center: Vector3, facing: Vector3) =>
    center.clone().sub(facing.clone().normalize().multiplyScalar(0.03))

  addStalk(stemAt(-0.5), behind(lowFlower, lowFacing), 0.06, 0.24)
  addStalk(stemAt(-0.05), behind(bigFlower, bigFacing), 0.06, 0.3)
  addStalk(stemAt(0.42), behind(midFlower, midFacing), 0.05, 0.36)
  addStalk(stemAt(0.66), behind(topFlower, topFacing), 0.05, 0.4)

  addFlower(lowFlower, lowFacing, 0.36, 0.34, 0.1)
  addFlower(bigFlower, bigFacing, 0.4, 0.38, 0)
  addFlower(midFlower, midFacing, 0.32, 0.44, 0.25)
  addFlower(topFlower, topFacing, 0.27, 0.48, 0.55)

  const buds: [Vector3, Vector3, number, boolean][] = [
    [vector(0, 1.47, 0), vector(0.05, 1, 0.05), 0.075, true],
    [vector(-0.12, 1.3, 0.06), vector(-0.5, 1, 0.3), 0.06, false],
    [vector(0.13, 1.27, 0.07), vector(0.5, 1, 0.3), 0.065, false],
    [vector(0.05, 1.16, -0.1), vector(0.2, 0.8, -0.6), 0.055, false],
    [vector(-0.2, 1.06, 0.1), vector(-0.7, 0.8, 0.3), 0.06, false],
    [vector(0.21, 1.03, 0.12), vector(0.7, 0.8, 0.4), 0.06, false],
    [vector(-0.16, 0.86, 0.16), vector(-0.6, 0.9, 0.5), 0.05, false]
  ]

  for (const [center, direction, size, open] of buds) {
    addStalk(stemAt(center.y - 0.07), center.clone(), 0.02, 0.5, 0.008)
    addBud(center, direction, size, 0.52, open)
  }

  addStalk(stemAt(-0.72), vector(0.26, -0.62, 0.16), 0.03, 0.2)
  addSeedHead(vector(0.26, -0.62, 0.16), vector(0.6, 0.3, 0.8), 0.085, 0.24)

  addLeaf(-1, vector(1, 0, -0.5), 0.95, -0.35, 0.08, 0.9, 0.04, true)
  addLeaf(-0.85, vector(-1, 0, 0.4), 0.66, -0.15, 0.12, 0, 0.06, false)
  addLeaf(-0.08, vector(1, 0, 0.3), 0.52, 0.05, 0.1, 0.1, 0.14, false)
  addLeaf(0.3, vector(-1, 0, -0.2), 0.46, 0.15, 0.1, 0.2, 0.2, false)
  addLeaf(0.7, vector(-1, 0, 0.3), 0.3, 0.35, 0.06, 0.85, 0.3, false)
  addLeaf(0.98, vector(1, 0, 0.2), 0.3, 0.35, 0.05, 0.9, 0.36, false)
  addLeaf(1.2, vector(-1, 0, -0.3), 0.24, 0.45, 0.04, 0.95, 0.42, false)

  const box = new Box3()

  for (let index = 0; index < count; index++) {
    box.expandByPoint(vector(positions[3 * index], positions[3 * index + 1], positions[3 * index + 2]))
  }

  const center = box.getCenter(new Vector3())

  for (let index = 0; index < count; index++) {
    positions[3 * index] -= center.x
    positions[3 * index + 1] -= center.y
    positions[3 * index + 2] -= center.z

    if (amounts[index] > 0) {
      pivots[3 * index] -= center.x
      pivots[3 * index + 1] -= center.y
      pivots[3 * index + 2] -= center.z
    }
  }

  return {
    count,
    random,
    hills: new Float32Array(parts.map((value) => ([1, 2, 4, 7, 8].includes(value) ? 1 : 0))),
    rest: new Float32Array(positions),
    grows: new Float32Array(grows),
    spans: new Float32Array(spans),
    seeds: new Float32Array(seeds),
    pulses: new Float32Array(pulses),
    parts: new Float32Array(parts),
    pivots: new Float32Array(pivots),
    axes: new Float32Array(axes),
    amounts: new Float32Array(amounts),
    stages: new Float32Array(stages),
    edges: new Uint32Array(edges),
    pools: [
      {
        center: bigFlower.clone().sub(center),
        radius: 0.5
      },
      {
        center: lowFlower.clone().sub(center),
        radius: 0.45
      }
    ],
    middleFlower: midFlower.clone().sub(center),
    bounds: box.translate(center.clone().negate())
  }
}

export const unfold = (geometry: MallowGeometry, grow: number, target: Float32Array) => {
  const { count, rest, pivots, axes, amounts, stages } = geometry

  for (let index = 0; index < count; index++) {
    if (!amounts[index]) {
      continue
    }

    const offset = 3 * index
    const x = rest[offset] - pivots[offset]
    const y = rest[offset + 1] - pivots[offset + 1]
    const z = rest[offset + 2] - pivots[offset + 2]
    const length = Math.hypot(x, y, z)

    if (length < 1e-6) {
      continue
    }

    const ax = axes[offset]
    const ay = axes[offset + 1]
    const az = axes[offset + 2]
    const along = x * ax + y * ay + z * az
    let foldedX = ax * length * 0.95 + (x - ax * along) * 0.22
    let foldedY = ay * length * 0.95 + (y - ay * along) * 0.22
    let foldedZ = az * length * 0.95 + (z - az * along) * 0.22
    const folded = Math.hypot(foldedX, foldedY, foldedZ) || 1

    foldedX /= folded
    foldedY /= folded
    foldedZ /= folded

    const opened = 1 - amounts[index] * (1 - smoothstep(0, 1, (grow * 1.1 - stages[index] + 0.02) / 0.55))
    const directionX = foldedX + (x / length - foldedX) * opened
    const directionY = foldedY + (y / length - foldedY) * opened
    const directionZ = foldedZ + (z / length - foldedZ) * opened
    const size = Math.hypot(directionX, directionY, directionZ) || 1

    target[offset] = pivots[offset] + (directionX / size) * length
    target[offset + 1] = pivots[offset + 1] + (directionY / size) * length
    target[offset + 2] = pivots[offset + 2] + (directionZ / size) * length
  }
}
