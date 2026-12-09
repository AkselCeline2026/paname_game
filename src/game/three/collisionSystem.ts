import { groundHeightAt, isInSeineWater, WORLD_COLLIDERS } from './terrain';

export interface BoxCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export function resolveWorldCollisions(
  nx: number,
  nz: number,
  py: number,
  entityRadius: number,
  prevX: number,
  prevZ: number,
  extraBoxes: BoxCollider[] = []
): { x: number; z: number } {
  let x = nx;
  let z = nz;

  if (isInSeineWater(x, z)) {
    if (!isInSeineWater(prevX, z)) x = prevX;
    else if (!isInSeineWater(x, prevZ)) z = prevZ;
    else {
      x = prevX;
      z = prevZ;
    }
  }

  const prevGround = groundHeightAt(prevX, prevZ);
  const nextGround = groundHeightAt(x, z);
  if (nextGround - prevGround > 1.35 && py < nextGround - 0.8) {
    x = prevX;
    z = prevZ;
  }

  const checkBox = (box: BoxCollider) => {
    const minX = box.minX - entityRadius;
    const maxX = box.maxX + entityRadius;
    const minZ = box.minZ - entityRadius;
    const maxZ = box.maxZ + entityRadius;
    if (x > minX && x < maxX && z > minZ && z < maxZ) {
      const dLeft = Math.abs(x - minX);
      const dRight = Math.abs(maxX - x);
      const dTop = Math.abs(z - minZ);
      const dBottom = Math.abs(maxZ - z);
      const m = Math.min(dLeft, dRight, dTop, dBottom);
      if (m === dLeft) x = minX;
      else if (m === dRight) x = maxX;
      else if (m === dTop) z = minZ;
      else z = maxZ;
    }
  };

  for (const box of WORLD_COLLIDERS.boxes) checkBox(box);
  for (const box of extraBoxes) checkBox(box);

  for (const cyl of WORLD_COLLIDERS.cylinders) {
    const dx = x - cyl.x;
    const dz = z - cyl.z;
    const dist = Math.hypot(dx, dz);
    const minDist = cyl.radius + entityRadius;
    if (dist < minDist && dist > 0.0001) {
      x = cyl.x + (dx / dist) * minDist;
      z = cyl.z + (dz / dist) * minDist;
    }
  }

  return { x, z };
}
