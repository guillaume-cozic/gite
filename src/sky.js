import * as B from './babylon.js';
import { IMAGES } from './materials.js';
import { PROFILE } from './profile.js';

// Ciel photographique (panorama « Kloofendal 48d partly cloudy », Poly Haven, licence CC0), en deux fichiers :
// - sky_8k.jpg : la moitié haute du panorama, affichée sur un dôme autour de la scène ;
// - env_1k.hdr : le même ciel en haute dynamique, disque solaire retiré. Il éclaire la scène de toutes parts
//   et se reflète dans les vitres et l'eau. Le soleil est une lumière à part (main.js), qui porte les ombres.
const SUN_U = 0.5947; // position du soleil dans le panorama, en fraction de la largeur
const HORIZON = [0x98 / 255, 0x9c / 255, 0xab / 255]; // teinte du panorama à l'horizon : la brume lointaine s'y fond

export function createSky(scene) {
  const env = new B.HDRCubeTexture(IMAGES + 'sky/env_1k.hdr', scene, PROFILE.envSize, false, true, false, PROFILE.effects); // sans effets, reflets simplifiés
  scene.environmentTexture = env;

  // Dôme : de 8° sous l'horizon jusqu'au zénith. Sous l'horizon, il prolonge la teinte de l'horizon.
  const nu = 48, nv = 16, R = 5000, lowest = -0.14;
  const positions = [], uvs = [], indices = [];
  for (let j = 0; j <= nv; j++) {
    const el = lowest + (Math.PI / 2 - lowest) * (j / nv);
    for (let i = 0; i <= nu; i++) {
      const az = (i / nu) * Math.PI * 2;
      positions.push(R * Math.cos(el) * Math.cos(az), R * Math.sin(el), R * Math.cos(el) * Math.sin(az));
      uvs.push(i / nu, Math.max(0.003, el / (Math.PI / 2)));
    }
  }
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      const a = j * (nu + 1) + i, b = a + nu + 1;
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const dome = new B.Mesh('sky', scene);
  const vd = new B.VertexData();
  vd.positions = positions;
  vd.indices = indices;
  vd.uvs = uvs;
  vd.applyToMesh(dome);

  // Sans versions réduites (mipmaps) : le ciel est toujours vu agrandi, elles ne serviraient jamais.
  const tex = new B.Texture(IMAGES + 'sky/sky_8k.jpg', scene, true);
  tex.wrapU = B.Texture.WRAP_ADDRESSMODE;
  tex.wrapV = B.Texture.CLAMP_ADDRESSMODE;
  tex.anisotropicFilteringLevel = 4;
  const mat = new B.StandardMaterial('skyMat', scene);
  mat.disableLighting = true;
  mat.diffuseTexture = tex;
  mat.emissiveColor = new B.Color3(1, 1, 1);
  mat.backFaceCulling = false;
  mat.fogEnabled = false;
  dome.material = mat;
  dome.infiniteDistance = true;
  dome.isPickable = false;
  dome.applyFog = false;

  return {
    dome,
    env,
    // Tourne le ciel pour que son soleil soit dans la direction de la lumière, et le réchauffe quand le soleil est bas.
    // dir = direction vers le soleil ; low = 0 en journée, 1 au lever et au coucher ; gain = luminosité du ciel affiché.
    setSun(dir, low, gain) {
      const az = Math.atan2(dir.z, dir.x);
      tex.uOffset = SUN_U - az / (2 * Math.PI);
      env.rotationY = az - (0.5 - SUN_U) * 2 * Math.PI;
      const warm = B.Color3.Lerp(new B.Color3(1, 1, 1), B.Color3.FromHexString('#FFC59A'), low * 0.85);
      mat.emissiveColor = warm;
      tex.level = gain;
      // La brume prend la teinte de l'horizon, pour que le lagon lointain se fonde dans le ciel.
      const c = new B.Color3(Math.min(1, HORIZON[0] * gain * warm.r), Math.min(1, HORIZON[1] * gain * warm.g), Math.min(1, HORIZON[2] * gain * warm.b));
      scene.fogColor = c.toLinearSpace();
      scene.clearColor = new B.Color4(c.r, c.g, c.b, 1);
    },
  };
}
