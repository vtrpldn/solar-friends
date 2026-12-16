// The wheel runs on the same visual clock as the river and tidal rotor.
// Integrate exponential spin-up/coasting so a slow frame covers the same arc.
export function turnWaterwheel(wheel, node, elapsed) {
  if (!elapsed) return;
  const target = node?.enabled && node.generation > 0
    ? Math.min(1.65, Math.sqrt(node.generation) * 1.1) : 0;
  const previous = wheel.userData.speed ?? 0;
  const change = (target - previous) * -Math.expm1(-elapsed * 3);
  wheel.userData.speed = previous + change;
  wheel.rotation.z = (wheel.rotation.z - (target * elapsed - change / 3)) % (2 * Math.PI);
}
