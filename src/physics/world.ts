// 엔진 생성 · 개체 관리 · 포즈 read/write · freeze · 저속반발 훅. §5.4, §5.9.
import * as Matter from 'matter-js';
import { PHYS, BALL, BALL_DRAG_K_PER_PX, CHAIR, CONE, GOAL } from '../core/constants.ts';
import type { Vec2 } from '../core/units.ts';
import { matterVToPxPerS, pxPerSToMatterV } from '../core/units.ts';
import type { ChairPose } from '../model/chair.ts';
import type { ChairId, BallId, ConeId, CastId } from '../core/ids.ts';
import type { Bounds, PoseBuffer } from './types.ts';
import { escapePinned, pushChairIntoBounds, pushChairIntoEither } from './obb.ts';
import { applyStaticSurface, createChairBody, createBallBody, createConeBody, createGoalPostBody, createWalls } from './bodies.ts';

const { Engine, Body, Composite, Events } = Matter;

/** @types/matter-js 는 `Body.setPosition`/`setAngle` 을 2-인자로만 선언하지만 런타임(0.20.0
 *  소스 `body/Body.js`)은 세 번째 `updateVelocity` 를 받는다(§5.4 가 이 인자로 스핀킥을
 *  성립시킨다) — 타입만 넓혀 다시 캐스트한다. `any` 를 쓰지 않기 위해 명시적 함수 타입을 거친다. */
type SetPositionFn = (body: Matter.Body, position: Matter.Vector, updateVelocity?: boolean) => void;
type SetAngleFn = (body: Matter.Body, angle: number, updateVelocity?: boolean) => void;
const setPosition3 = Body.setPosition as unknown as SetPositionFn;
const setAngle3 = Body.setAngle as unknown as SetAngleFn;

export const ENGINE_OPTS: Matter.IEngineDefinition = {
  gravity: { x: 0, y: 0, scale: 0 },
  enableSleeping: false, // ★ 절대 true 금지 — static 휠체어는 sleeping 인 상대와 충돌검사를 안 한다(§5.4 실측)
  positionIterations: PHYS.positionIterations,
  velocityIterations: PHYS.velocityIterations,
  constraintIterations: PHYS.constraintIterations,
};

/** @types/matter-js(0.20 대응 미흡)에는 없지만 런타임에는 존재·쓰기 가능한 필드
 *  (matter-js 0.20.0 소스 body/Body.js 확인). freezeKinematic 안에서만 쓰는 좁은 확장 타입. */
interface MutableMatterBody {
  positionPrev: { x: number; y: number };
  anglePrev: number;
  velocity: { x: number; y: number };
  speed: number;
  angularVelocity: number;
  angularSpeed: number;
}

/** 드래그 종료 시 필수(§5.4 실측: 미실행 시 1초 후 공이 47.3 px/1.30 m/s 이동).
 *  positionPrev/anglePrev 까지 현재값으로 맞춰야 다음 substep 의 Verlet 적분이 0 속도로 시작한다. */
export function freezeKinematic(b: Matter.Body): void {
  const m = b as unknown as MutableMatterBody;
  m.positionPrev.x = b.position.x;
  m.positionPrev.y = b.position.y;
  m.anglePrev = b.angle;
  m.velocity.x = 0;
  m.velocity.y = 0;
  m.speed = 0;
  m.angularVelocity = 0;
  m.angularSpeed = 0;
}

/** matter 속도 단위는 px per 16.667ms(§2.2) — maxMatter 는 반드시 BALL/CONE 의 `maxSpeedMatter`
 *  를 쓴다. `maxSpeedPxPerS` 를 그대로 넘기면 18,000 px/s 가 되어 안전밸브가 통째로 죽는다(실측). */
export function clampBodySpeed(b: Matter.Body, maxMatter: number): void {
  const v = Body.getVelocity(b);
  const s = Math.hypot(v.x, v.y);
  if (s > maxMatter) Body.setVelocity(b, { x: (v.x * maxMatter) / s, y: (v.y * maxMatter) / s });
}

/** 유한 시간 내 정확히 0 이 되는 쿨롱 구름 감속. frictionAir 만으로는 지수 꼬리가 끝없다(§5.9). */
export function applyRollingDecel(b: Matter.Body, decelPxPerS2: number, dtS: number): void {
  const dec = (decelPxPerS2 / 60) * dtS; // px/s² → matter units(px/16.667ms) per substep
  const v = Body.getVelocity(b);
  const s = Math.hypot(v.x, v.y);
  if (s <= 0) return;
  const ns = Math.max(0, s - dec);
  Body.setVelocity(b, { x: (v.x * ns) / s, y: (v.y * ns) / s });
}

/** 2차 공기저항 a = k·v² (공 물리 스펙 — `BALL_SPEC` 머리말). matter 의 `frictionAir`(선형 감쇠,
 *  지수 꼬리)를 **대신한다** — 공의 frictionAir 는 0 이다. 속도 단위가 matter(px per 16.667 ms)
 *  이므로 px/s 로 올려 가속도를 px/s² 로 얻고(k 가 1/px 이다) 다시 matter 로 내린다 — 두 방향을
 *  다 쓰므로 위 함수처럼 60 을 직접 쓰지 않고 units.ts 의 두 변환을 쓴다.
 *  고속에서 세고 저속에서 약하다 — 공을 세우는 마지막 구간은 쿨롱 구름 감속이 맡는다. */
export function applyAirDrag(b: Matter.Body, kPerPx: number, dtS: number): void {
  const v = Body.getVelocity(b);
  const s = Math.hypot(v.x, v.y);
  if (s <= 0) return;
  const vPxPerS = matterVToPxPerS(s);
  const ns = Math.max(0, s - pxPerSToMatterV(kPerPx * vPxPerS * vPxPerS) * dtS);
  Body.setVelocity(b, { x: (v.x * ns) / s, y: (v.y * ns) / s });
}

export interface WorldHandles {
  readonly engine: Matter.Engine;
  addChair(id: ChairId, pose: ChairPose): void;
  addBall(id: BallId, p: Vec2): void;
  /** 공·콘을 **고정**한다(2026-08-14 '잠김'). static 이면 밀려나지 않지만 **충돌은 그대로**다 —
   *  기현님이 말한 *"이동은 안 되지만 고정되어 상호작용은 하는"* 이 정확히 이 상태다.
   *  휠체어는 원래 static 이라(§5.4) 이 함수가 필요 없다 — 거기서 잠김은 끌기만 막는다. */
  setBodyStatic(id: CastId, on: boolean): void;
  /** 개체의 바디(없으면 undefined). 안전망이 "이 모드에서 손이 옮긴 칩"을 가리는 데 쓴다(escapePinnedAll `handMoved`). */
  bodyOf(id: CastId): Matter.Body | undefined;
  addCone(id: ConeId, p: Vec2): void;
  /** 골대 포스트. cast 가 아니므로 CastId 가 아닌 합성 id(`gp_0` …)를 쓴다 — 드릴 모델에
   *  저장되지 않고 코트 정의에서만 나온다(§5.4 GOAL). */
  addGoalPost(id: string, p: Vec2): void;
  remove(id: CastId): void;
  /** `velScale`(driven 일 때만 뜻이 있다) — 접촉 속도를 **이 걸음의 변위 × velScale** 로 둔다. 자리는 그대로다.
   *  조정 모드(driveStep)가 쓴다: 한 프레임의 변위를 정수 개의 substep 에 나눠 놓으므로, 주사율이 120 Hz 의 약수가 아니면 걸음의
   *  변위가 실제 속도 × dt 와 어긋난다(90 Hz: 한 걸음에 11.1 ms 치 또는 5.6 ms 치). 기본 1 = 변위가 곧 속도(§5.4, 끌기·sweepTo). */
  setChairPose(id: ChairId, pose: ChairPose, driven: boolean, velScale?: number): void;
  /** 드래그 중인 휠체어만 static 으로 바꾼다(§5.4 'push' 모드).
   *
   *  ⚠️ 이 구분이 없으면 §5.4 골든값이 전부 무너진다: **구동 중인 dynamic 바디는 static 처럼
   *  운동량을 전달하지 못하고 반동으로 밀려난다**(실측 — 공 밀기 정상속도 2.78 → 0.64 m/s,
   *  스핀킥 10.06 → 5.34 m/s). 잡은 칩은 손이 쥔 것이므로 권위가 있어야 하고, 대기 중인
   *  칩만 dynamic 이어서 밀린다. */
  setChairDragging(id: ChairId, dragging: boolean): void;
  setPoint(id: CastId, p: Vec2, driven: boolean): void;
  freeze(id: CastId): void;
  chairPose(id: ChairId): ChairPose;
  otherChairPoses(exceptId: ChairId): ChairPose[];
  readPoses(out: PoseBuffer): void;
  /** static 은 항상 rest 로 간주한다. 단위: px per 16.667 ms */
  allAtRest(eps?: number): boolean;
  applySpeedClamps(): void; // 매 substep 후 호출
  applyRollingDecel(dtS: number): void;
  /** 공의 2차 공기저항(공 물리 스펙). 콘·골대는 여전히 matter 의 frictionAir 를 쓴다 — 스펙은
   *  33 cm 공 하나를 재서 나온 값이라 다른 개체에 옮겨 쓸 근거가 없다. */
  applyAirDrag(dtS: number): void;
  destroy(): void;
  /** ★ §5.13 최소 계약(WorldHandles 자체)에는 없는 확장 — drag.ts(§5.11 stepDrag 공·콘)가
   *  매 substep 현재 위치를 읽어야 하는데 WorldHandles 는 원래 pose read 를 휠체어에만
   *  제공한다. WorldHandles 는 physics-world 내부 전용 타입(다른 모듈은 PhysicsWorldApi 만
   *  본다)이라 여기서 넓혀도 §8 조립 계약을 깨지 않는다. */
  pointOf(id: CastId): Vec2;
  /** 개체끼리의 충돌을 켜고 끈다([보드 설정] > '물리·상호작용', 2026-11-13 기현님 지시).
   *  끄면 모든 바디의 충돌 마스크를 0 으로 접는다 — 잡은 개체가 이웃을 밀지도, 이웃에 막히지도
   *  않고 그냥 겹쳐 지나간다. 경계는 드래그 운동학(resolveMotion·clampPointToBounds)이 따로
   *  막으므로 벽과의 충돌이 없어도 판 밖으로 나가지 않는다. 새로 들어오는 바디도 지금 값을 받는다. */
  setInteract(on: boolean): void;
}

export function createWorld(courtW: number, courtH: number): WorldHandles {
  const engine = Engine.create(ENGINE_OPTS);
  const bodies = new Map<CastId, Matter.Body>();
  /** 바디가 태어날 때의 충돌 마스크. setInteract(false) 가 0 으로 접었다가 되돌릴 원본이다. */
  const ownMask = new Map<Matter.Body, number>();
  let interact = true;
  const track = (id: CastId, b: Matter.Body): void => {
    ownMask.set(b, b.collisionFilter.mask ?? 0);
    if (!interact) b.collisionFilter.mask = 0;
    bodies.set(id, b);
    Composite.add(engine.world, b);
  };
  const walls = createWalls(courtW, courtH);
  Composite.add(engine.world, walls);

  // §5.9 저속 반발 훅. Resolver._restingThresh(=2.0 matter units=120 px/s=4.8 m/s, dt 무관)
  // 미만의 접근속도는 restitution 이 무시된다(실측) — lowSpeedBounceMinMatter 이상 구간만 보정한다.
  Events.on(engine, 'collisionStart', ({ pairs }) => {
    for (const p of pairs) {
      const ball = p.bodyA.label === 'ball' ? p.bodyA : p.bodyB.label === 'ball' ? p.bodyB : null;
      if (!ball) continue;
      const other = ball === p.bodyA ? p.bodyB : p.bodyA;
      if (other.label === 'ball') continue;
      let n = p.collision.normal;
      if (p.collision.bodyA !== ball) n = { x: -n.x, y: -n.y };
      // 쌍별 반발(2026-11-22 공 물리 스펙): 가드–공 0.7 · 그 밖(벽·콘·골대·공끼리) 0.6.
      // `CHAIR.restitution` 을 올리면 휠체어끼리도 튀어 "묵직하게 밀린다" 가 깨지므로 **이 쌍만** 올린다.
      // collisionStart 는 리졸버보다 **먼저** 돌므로(실측: 이 대입만으로 e_eff 0.7000) 이 걸음의 충돌에
      // 그대로 먹고, Pair.update 가 다음 걸음에 다시 max 로 계산한다 — 반발이 걸리는 걸음은 첫 접촉이다.
      if (other.label === 'chair') p.restitution = BALL.restitutionGuard;
      const v = Body.getVelocity(ball);
      const vn = v.x * n.x + v.y * n.y;
      if (vn < -PHYS.lowSpeedBounceMinMatter && vn >= -PHYS.restingThreshMatter) {
        // 리졸버가 쓸 값과 **같은** 쌍별 반발을 쓴다(위에서 가드면 0.7 로 바뀌어 있다).
        const j = -(1 + p.restitution) * vn;
        Body.setVelocity(ball, { x: v.x + n.x * j, y: v.y + n.y * j });
      }
    }
  });

  const requireChair = (id: ChairId): Matter.Body => {
    const b = bodies.get(id);
    if (!b) throw new Error(`unknown chair id: ${id}`);
    return b;
  };

  const handles: WorldHandles = {
    engine,
    addChair(id, pose) {
      track(id, createChairBody(pose));
    },
    addBall(id, p) {
      track(id, createBallBody(p));
    },
    addCone(id, p) {
      track(id, createConeBody(p));
    },
    addGoalPost(id, p) {
      track(id as CastId, createGoalPostBody(p));
    },
    remove(id) {
      const b = bodies.get(id);
      if (!b) return;
      Composite.remove(engine.world, b);
      bodies.delete(id);
      ownMask.delete(b);
    },
    bodyOf(id) {
      return bodies.get(id);
    },

    setBodyStatic(id, on) {
      const b = bodies.get(id);
      if (!b || b.isStatic === on) return;
      Body.setStatic(b, on);
      // setStatic 은 어느 방향이든 표면 물성을 덮어쓴다(§5.3) — 되돌릴 때 원래 값을 다시 준다.
      if (!on) Body.setVelocity(b, { x: 0, y: 0 });
    },
    setChairDragging(id, dragging) {
      const b = bodies.get(id);
      if (!b || b.isStatic === dragging) return;
      Body.setStatic(b, dragging);
      if (!dragging) {
        // setStatic(false) 는 _original 에서 되살리지만, 우리가 준 질량·관성은 거기 없다.
        Body.setMass(b, CHAIR.massKg);
        Body.setInertia(b, Infinity);
        Body.setVelocity(b, { x: 0, y: 0 });
        Body.setAngularVelocity(b, 0);
      }
      // setStatic 은 어느 방향이든 restitution=0/friction=1 로 덮어쓴다(§5.3).
      applyStaticSurface(b, CHAIR.restitution, CHAIR.friction, CHAIR.frictionStatic);
    },
    setChairPose(id, pose, driven, velScale = 1) {
      const b = requireChair(id);
      // §5.4: Engine.update 직전에 이 순서로 호출해야 Resolver.solveVelocity 가 position−positionPrev
      // 로 계산하는 접촉점 속도(스핀킥)가 물리적으로 맞게 나온다. θ 는 연속값을 그대로 넘긴다(seam 튐 방지).
      setPosition3(b, { x: pose.x, y: pose.y }, driven);
      setAngle3(b, pose.theta, driven);
      if (driven && velScale !== 1) {
        // 자리는 두고 prev 만 옮긴다 — 리졸버가 읽는 속도(position − positionPrev, angle − anglePrev)가 변위 × velScale 이 된다.
        // setPosition/setAngle(updateVelocity) 이 방금 velocity·angularVelocity 에 이 걸음의 변위를 적어 두었다 — 같은 단위(걸음당)로 고친다.
        // Body.setVelocity 는 쓰지 않는다: deltaTime/기준 dt 로 한 번 더 나눠 단위가 달라진다.
        // (타입 선언은 이 필드들을 읽기 전용·비공개로 가린다 — Matter 자신이 setPosition 에서 쓰는 그 필드들이다.)
        const m = b as unknown as { speed: number; angularVelocity: number; angularSpeed: number; positionPrev: Vec2; anglePrev: number };
        b.velocity.x *= velScale;
        b.velocity.y *= velScale;
        m.speed *= Math.abs(velScale);
        m.angularVelocity *= velScale;
        m.angularSpeed *= Math.abs(velScale);
        m.positionPrev.x = b.position.x - b.velocity.x;
        m.positionPrev.y = b.position.y - b.velocity.y;
        m.anglePrev = b.angle - m.angularVelocity;
      }
    },
    setPoint(id, p, driven) {
      const b = bodies.get(id);
      if (!b) return;
      setPosition3(b, p, driven);
      // driven=false(드래그 중 갱신)는 §5.11 실측대로 setPosition(false) 뒤에도 반드시
      // setVelocity({0,0}) 을 이어서 호출해야 한다 — setPosition(false) 는 새 임펄스를 주입하지
      // 않을 뿐 기존 잔여 속도를 지우지는 않는다(positionPrev 를 같은 델타로만 이동시킨다).
      if (!driven) Body.setVelocity(b, { x: 0, y: 0 });
    },
    freeze(id) {
      const b = bodies.get(id);
      if (b) freezeKinematic(b);
    },
    chairPose(id) {
      const b = requireChair(id);
      return { x: b.position.x, y: b.position.y, theta: b.angle };
    },
    otherChairPoses(exceptId) {
      const out: ChairPose[] = [];
      for (const [id, b] of bodies) {
        if (id === exceptId || b.label !== 'chair') continue;
        out.push({ x: b.position.x, y: b.position.y, theta: b.angle });
      }
      return out;
    },
    readPoses(out) {
      const { ids, data } = out;
      for (let i = 0; i < ids.length; i++) {
        const b = bodies.get(ids[i] as CastId);
        if (!b) continue;
        data[i * 3] = b.position.x;
        data[i * 3 + 1] = b.position.y;
        data[i * 3 + 2] = b.angle;
      }
    },
    allAtRest(eps = PHYS.restSpeedMatter) {
      // static(휠체어·벽) 은 항상 rest — deltaTime 이 16.667 로 고정돼 getSpeed 가 dynamic 의
      // 2배로 나온다(실측). Composite.allBodies 로 벽까지 포함해 순회해도 static 은 항상 통과한다.
      return Composite.allBodies(engine.world).every((b) => b.isStatic || Body.getSpeed(b) < eps);
    },
    applySpeedClamps() {
      for (const b of bodies.values()) {
        if (b.isStatic) continue;
        const max = b.label === 'ball' ? BALL.maxSpeedMatter : b.label === 'cone' ? CONE.maxSpeedMatter : undefined;
        if (max !== undefined) clampBodySpeed(b, max);
      }
    },
    applyRollingDecel(dtS) {
      for (const b of bodies.values()) {
        if (b.isStatic) continue;
        const decel =
          b.label === 'ball' ? BALL.rollDecelPxPerS2 : b.label === 'cone' ? CONE.rollDecelPxPerS2 : undefined;
        if (decel !== undefined) applyRollingDecel(b, decel, dtS);
      }
    },
    applyAirDrag(dtS) {
      for (const b of bodies.values()) {
        if (b.isStatic || b.label !== 'ball') continue;
        applyAirDrag(b, BALL_DRAG_K_PER_PX, dtS);
      }
    },
    destroy() {
      Composite.clear(engine.world, false);
      Events.off(engine, 'collisionStart');
    },
    pointOf(id) {
      const b = bodies.get(id);
      if (!b) throw new Error(`unknown body id: ${id}`);
      return { x: b.position.x, y: b.position.y };
    },
    setInteract(on) {
      interact = on;
      for (const b of bodies.values()) b.collisionFilter.mask = on ? (ownMask.get(b) ?? 0) : 0;
    },
  };

  return handles;
}

/** §5.6 최종 안전망(escapePinned)을 월드 전체 dynamic body 에 적용한다. 매 substep 의
 *  `Engine.update` 직후 호출한다(§5.8 loop 의사코드 `escapePinnedAll()`). WorldHandles 가
 *  otherChairPoses 를 특정 id 기준으로만 주므로, 여기서는 engine 을 직접 순회해 "모든" 휠체어
 *  포즈를 모은다.
 *
 *  §4.2 P0-3: **휠체어도 대상이다.** 잡은 칩은 drag.ts 의 resolveMotion 이 판 안에서만
 *  움직이게 하지만 **밀려나는 쪽** 칩에는 그 보장이 없었다 — 잡은 칩(static)과 벽(static)
 *  사이에 끼면 Resolver 가 넘치는 만큼을 양쪽에 반씩 나눠 주고, 그 절반이 곧 벽 너머다
 *  (실측: 825×525 코트에서 밀린 칩이 피벗 x=-5, 차체 뒤끝 -12.5 로 나가 그대로 굳었다). */
export function escapePinnedAll(
  w: WorldHandles,
  bounds: Bounds,
  interact = true,
  handMoved: (b: Matter.Body) => boolean = () => false,
): void {
  // 상호작용이 꺼져 있으면 휠체어를 판 밖으로 미는 것이 **없다**(충돌 마스크 0 — 이웃도 Matter 벽도 안 닿는다). 그때 판 밖인
  // 칩은 다른 모드(심플 ↔ 평소)의 벽에 붙여 둔 칩뿐이라, 지금 모드의 규칙으로 밀면 표시 설정이 손대지 않은 칩을 옮긴다 —
  // 원·차체 중 하나라도 판 안이면 둔다(obb.ts pushChairIntoEither, 2026-11-19 「기본, 심플 모드 완전 분리」).
  // 단 **이 모드에서 손이 옮긴 칩**(`handMoved`)은 지금 모드의 규칙 그대로다 — 다른 모드의 벽에 붙어 있던 칩을 잡아 벽을 따라
  // 끌면 끌기 경계는 "더 나가지 않게"만 막아(이미 판 밖인 출발 자세) 차체가 13.5 px 밖인 채 놓였다(2026-11-19 검수 실측).
  // 켜져 있으면 옛 규칙 그대로(§4.2 P0-3 — 밀려난 칩을 되민다).
  const lenientChairs = !interact;
  const allChairs: ChairPose[] = [];
  for (const b of Composite.allBodies(w.engine.world)) {
    if (b.label !== 'chair') continue;
    const pose: ChairPose = { x: b.position.x, y: b.position.y, theta: b.angle };
    allChairs.push(pose);
    // 잡은 칩은 static 이고 drag.ts 가 이미 막는다 — 손이 쥔 것을 안전망이 옮기지 않는다.
    if (b.isStatic) continue;
    const out = lenientChairs && !handMoved(b) ? pushChairIntoEither(pose, bounds) : pushChairIntoBounds(pose, bounds);
    if (out.x === pose.x && out.y === pose.y) continue;
    setPosition3(b, out, false);
    // 아래 원(공·콘·골대) 탈출이 **되돌린 뒤의** 차체를 보게 같은 배열을 갱신한다.
    pose.x = out.x;
    pose.y = out.y;
  }

  for (const b of Composite.allBodies(w.engine.world)) {
    if (b.isStatic) continue;
    // 골대도 포함한다(§5.4): dynamic 이 된 이상 휠체어와 벽 사이에 낄 수 있는데, 그러면
    // Resolver 가 양쪽에서 반대 임펄스를 받아 상쇄되어 스스로 못 빠져나온다 — 공·콘과 같은 사정이다.
    const radius =
      b.label === 'ball' ? BALL.radiusPx : b.label === 'cone' ? CONE.radiusPx : b.label === 'goal' ? GOAL.radiusPx : undefined;
    if (radius === undefined) continue;
    const p = { x: b.position.x, y: b.position.y };
    // 상호작용이 꺼져 있으면 휠체어와 겹친 공·콘은 **겹친 채로 둔다** — 여기서 빼내면 안전망이
    // 꺼 둔 '밀기' 를 몰래 되살린다. 판 밖으로 나가지 않게 하는 경계만 남긴다.
    const out = escapePinned(p, radius, interact ? allChairs : [], { w: bounds.w, h: bounds.h }); // 원(공·콘·골대) 경계는 모드와 무관
    if (out.x !== p.x || out.y !== p.y) setPosition3(b, out, false);
  }
}
