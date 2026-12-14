// Release only the resources owned by a departing scene. Textures are cached
// by TextureBank, and Three.js shares its sprite geometry across scenes.
export function clearStage(stage, shared = []) {
  const geometry = new Set(), materials = new Set();
  stage.traverse(node => {
    if (node.isInstancedMesh) node.dispose();
    if (node.geometry && !node.isSprite) geometry.add(node.geometry);
    if (node.material && !shared.includes(node.material)) materials.add(node.material);
  });
  stage.clear();
  geometry.forEach(item => item.dispose());
  materials.forEach(item => item.dispose());
}
