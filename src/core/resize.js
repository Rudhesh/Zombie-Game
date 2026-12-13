// Core resize handling module - keeps WebGL renderer and camera aspect synced to viewport

export function setupResize(renderer, camera) {
  const onResize = () => {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / Math.max(1, innerHeight);
    camera.updateProjectionMatrix();
  };
  addEventListener('resize', onResize);
  onResize();
  return onResize;
}
