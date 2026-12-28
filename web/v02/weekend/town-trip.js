import { drivePose, layoutOf } from "./road-layout.js";
import { parkedPose, parkedSide } from "./arrival.js";
export const TRIP_DURATION = 55;
export const DRIVE_DURATION = 18;
export function carDoor(index, road = layoutOf()) {
  const parked = parkedPose(index, road);
  return { x: (index ? 34.75 : 30.25) + road.park[0], z: (parked.z + 0.3) / 2 + 32 };
}
export function townCarPose(trip, index, road = layoutOf()) {
  const parked = parkedPose(index, road);
  if (
    !trip ||
    trip.vehicle !== index ||
    ["boarding", "unloading"].includes(trip.phase)
  )
    return { ...parked, visible: true };
  if (trip.phase === "away") return { ...parked, visible: false };
  const outgoing = trip.phase === "outbound";
  const elapsed = outgoing
    ? (trip.duration||TRIP_DURATION) - trip.left
    : DRIVE_DURATION - trip.left;
  const t = Math.max(0, Math.min(1, elapsed / DRIVE_DURATION));
  const smooth = t * t * (3 - 2 * t);
  const fraction = outgoing ? smooth : 1 - smooth;
  const pose = drivePose(road, road.length - (road.length + 8) * fraction, parkedSide(index), outgoing);
  // Turn out of the parking space before heading towards the road exit.
  const turn = outgoing ? Math.min(1, t * 10) : 1;
  return { ...pose, yaw: pose.yaw * turn, visible: true };
}
