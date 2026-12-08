// Design space is 360x640. The canvas is rendered at RES x for crisp lines on phones.
export const W = 360;
export const H = 640;
export const RES = 2;

export const COLOR = {
  white: 0xffffff,
  black: 0x111111,
  gray: 0xbbbbbb,
  darkGray: 0x2b2b2b,
  red: 0xe63946,
  blue: 0x3a86ff,
  green: 0x2ec47a,
  purple: 0x9b5de5,
} as const;

// The room: outer rectangle (walls included) and wall thickness.
export const ROOM = { x: 24, y: 100, w: 312, h: 430, wall: 8 } as const;
export const INNER = {
  x: ROOM.x + ROOM.wall,
  y: ROOM.y + ROOM.wall,
  w: ROOM.w - ROOM.wall * 2,
  h: ROOM.h - ROOM.wall * 2,
} as const;

export const DOOR_X = { left: 108, right: 252, center: 180 } as const;
export const FINAL_ROOM = 10; // after this room comes the boss door

export const PLAYER_SPEED = 140;
export const PLAYER_RADIUS = 10;
