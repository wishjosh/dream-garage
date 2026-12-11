export function disposeDress(model){const assets=model?.userData.dreamOwned;if(assets){assets.materials.forEach(m=>m.dispose());assets.geometry.forEach(g=>g.dispose());}}
