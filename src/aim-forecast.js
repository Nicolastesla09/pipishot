import { isMoving, predict, weatherOf } from './physics.js'
import { bodyCollider } from './rig.js'

function steady(level) {
  const weather = weatherOf(level)
  return !level.inertia && !level.move && !level.gust && !weather.swayAmp && !weather.gustAdd &&
    !level.rope && !level.drunk && !level.quake && !level.ash && !level.wetGround &&
    !level.slick && !level.encounter && !level.stagger && !level.shake && !level.brew &&
    !level.events && !level.devices && !level.bidet && !level.lid && !level.fright &&
    !level.club && !level.gossip && !level.snake && !level.boss && !level.nerves &&
    level.tremble == null && !level.bumpers?.some(isMoving)
}

export function aimForecaster() {
  let saved
  return function forecast(g) {
    const { level, time, angle, power, stamina, aspect } = g
    const sway = g.activeSwayScale ?? g.evolution?.swayScale ?? 1
    const speed = g.activeSpeedBuff ?? 1
    const shield = g.activeWindShield ?? 1
    const canCache = steady(level)
    if (canCache && saved?.game === g && saved.level === level &&
      saved.angle === angle && saved.power === power && saved.stamina === stamina &&
      saved.aspect === aspect && saved.scale === level.scale && saved.weather === level.weather &&
      saved.windShift === level.windShift && saved.xShift === level.xShift &&
      saved.sway === sway && saved.speed === speed && saved.shield === shield) return saved.result

    // The body collider ignores forward, rising steps. If the forecast ever needs
    // a real body test, use this tick's pose and do not carry its result across ticks.
    let player
    const result = predict(level, time, angle, power, stamina, (x, y, dx, dy) => {
      if (dx >= 0 && dy >= 0) return
      player ??= bodyCollider(g)
      return player(x, y, dx, dy)
    }, sway, speed, shield)
    saved = canCache && !player ? {
      game: g, level, angle, power, stamina, aspect, scale: level.scale, weather: level.weather,
      windShift: level.windShift, xShift: level.xShift, sway, speed, shield, result,
    } : undefined
    return result
  }
}
