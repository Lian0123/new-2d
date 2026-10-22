import { type Parameters, type Point, type Project } from './model';
import { deformPosePoint } from './pose-rig';

export interface PoseDeformationAudit {
  minStretch: number;
  maxStretch: number;
  minAreaRatio: number;
  maxDisplacement: number;
  triangles: number;
  minStretchAt: Point;
  maxStretchAt: Point;
}

/** Principal stretches catch compression/shear that a positive-area check misses. */
export function auditPoseDeformation(project: Project, pose: Parameters, time: number, columns = 32, rows = 40): PoseDeformationAudit {
  const result: PoseDeformationAudit = { minStretch: 1, maxStretch: 1, minAreaRatio: 1, maxDisplacement: 0, triangles: columns * rows * 2, minStretchAt: { x: 0, y: 0 }, maxStretchAt: { x: 0, y: 0 } };
  const original: Point[][] = [], moved: Point[][] = [];
  for (let row = 0; row <= rows; row++) {
    original[row] = []; moved[row] = [];
    for (let col = 0; col <= columns; col++) {
      const p = { x: col / columns, y: row / rows };
      const q = deformPosePoint(p, project, pose, time);
      original[row][col] = p; moved[row][col] = q;
      result.maxDisplacement = Math.max(result.maxDisplacement, Math.hypot(q.x - p.x, q.y - p.y));
    }
  }
  const triangle = (a: Point, b: Point, c: Point, d: Point, e: Point, f: Point) => {
    const ux = b.x - a.x, uy = b.y - a.y, vx = c.x - a.x, vy = c.y - a.y;
    const determinant = ux * vy - uy * vx;
    const px = e.x - d.x, py = e.y - d.y, qx = f.x - d.x, qy = f.y - d.y;
    const j00 = (px * vy - qx * uy) / determinant, j01 = (qx * ux - px * vx) / determinant;
    const j10 = (py * vy - qy * uy) / determinant, j11 = (qy * ux - py * vx) / determinant;
    const area = j00 * j11 - j01 * j10;
    const trace = j00 * j00 + j01 * j01 + j10 * j10 + j11 * j11;
    const discriminant = Math.sqrt(Math.max(0, trace * trace - 4 * area * area));
    const minStretch = Math.sqrt(Math.max(0, (trace - discriminant) / 2));
    const maxStretch = Math.sqrt((trace + discriminant) / 2);
    if (minStretch < result.minStretch) { result.minStretch = minStretch; result.minStretchAt = { x: (a.x + b.x + c.x) / 3, y: (a.y + b.y + c.y) / 3 }; }
    if (maxStretch > result.maxStretch) { result.maxStretch = maxStretch; result.maxStretchAt = { x: (a.x + b.x + c.x) / 3, y: (a.y + b.y + c.y) / 3 }; }
    result.minAreaRatio = Math.min(result.minAreaRatio, area);
  };
  for (let row = 0; row < rows; row++) for (let col = 0; col < columns; col++) {
    triangle(original[row][col], original[row][col + 1], original[row + 1][col], moved[row][col], moved[row][col + 1], moved[row + 1][col]);
    triangle(original[row + 1][col], original[row][col + 1], original[row + 1][col + 1], moved[row + 1][col], moved[row][col + 1], moved[row + 1][col + 1]);
  }
  return result;
}
