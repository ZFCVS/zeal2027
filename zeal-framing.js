// Screen composition shared by the live selfie filter.
// Keep the course confined to a separate lower viewport so it cannot cover
// the upper face area, even as the vehicle moves over ramps or bridges.
export const SELFIE_CAMERA={fov:42,back:4.2,height:5.3,side:8.6,ahead:2.4,targetY:.3};
// Widen the lens only on very narrow screens, keeping the truck inside the frame.
export function selfieFov(aspect){return 2*Math.atan(Math.tan(SELFIE_CAMERA.fov*Math.PI/360)*Math.max(1,1/Math.max(.45,aspect)))*180/Math.PI;}
