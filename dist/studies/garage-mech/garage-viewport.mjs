export function garageViewport(canvas, frame) {
  const {width, height, left, top} = canvas.getBoundingClientRect();
  const box = frame.getBoundingClientRect();
  return {width, height, frameWidth:box.width, frameHeight:box.height, x:box.left-left, y:box.top-top};
}

// Expand the frustum past the old vehicle slot, keeping its perspective and screen position.
export function fitGarageViewport(camera, {width,height,frameWidth,frameHeight,x,y}, zoom = {s:1,x:0,y:0}) {
  const {s} = zoom;
  camera.setViewOffset(frameWidth*s,frameHeight*s,-x-(1-s)*frameWidth/2-zoom.x,-y-(1-s)*frameHeight/2-zoom.y,width,height);
}

// As sharp as a race. The garage is drawn only when something moves, so the whole screen costs less than one race does.
export function garagePixels({width,height}, ratio, maxWidth, maxHeight) {
  const scale = Math.min(ratio, maxWidth / width, maxHeight / height);
  return {width: Math.max(1,Math.floor(width * scale)), height: Math.max(1,Math.floor(height * scale))};
}
