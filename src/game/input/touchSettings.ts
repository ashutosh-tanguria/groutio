export const touchDefaults = {
  floating: false, leftHanded: false, stickSize: 84, sensitivity: 1, deadZone: .09,
  aimAssist: .35, cameraSensitivity: 1, haptics: false,
}
export type TouchSettings = typeof touchDefaults

export function decodeTouch(raw: unknown): TouchSettings {
  const value: Partial<TouchSettings> = raw && typeof raw === 'object' ? raw : {}
  const range = (key: keyof TouchSettings, min: number, max: number) => {
    const number = value[key]
    return typeof number === 'number' && Number.isFinite(number)
      ? Math.max(min, Math.min(max, number)) : Number(touchDefaults[key])
  }
  return {
    floating: value.floating === true, leftHanded: value.leftHanded === true, haptics: value.haptics === true,
    stickSize: range('stickSize', 72, 112), sensitivity: range('sensitivity', .65, 1.6),
    deadZone: range('deadZone', .04, .3), aimAssist: range('aimAssist', 0, 1),
    cameraSensitivity: range('cameraSensitivity', .5, 2),
  }
}

export function stickMagnitude(length: number, { deadZone, sensitivity }: TouchSettings) {
  return Math.min(1, Math.max(0, (length - deadZone) / (1 - deadZone) * sensitivity))
}
