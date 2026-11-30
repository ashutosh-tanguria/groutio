export const secrets = {
  goldenTool: { name: 'Golden Trowel', hint: 'Check the road behind Chai Stop.', x: 4.5, z: 10.5, color: 0xffcc44 },
  lab: { name: 'Grout Research Lab', hint: 'Follow the drain to the south end.', x: 20.5, z: 22.5, color: 0x6ae4d3 },
  potato: { name: 'Aloo Baba', hint: 'Look at the west side of the park.', x: 21.5, z: 15.5, color: 0xdca257 },
  moon: { name: 'Grout Moon Portal', hint: 'Search the north-east street corner.', x: 26.5, z: 4.5, color: 0xa58bff },
} as const

export type SecretId = keyof typeof secrets
export const secretIds = Object.keys(secrets) as SecretId[]
