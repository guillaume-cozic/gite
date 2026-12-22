// Les seuls morceaux du moteur dont la visite se sert. Importer « @babylonjs/core » en entier ferait charger et
// garder en mémoire plus de 5 Mo de code, ce qui compte sur un téléphone.
// Une classe manquante ici donne « B.X is undefined » : ajouter la ligne correspondante.
export { Engine } from '@babylonjs/core/Engines/engine.js';
export { NullEngine } from '@babylonjs/core/Engines/nullEngine.js';
export { EngineStore } from '@babylonjs/core/Engines/engineStore.js';
export { Constants } from '@babylonjs/core/Engines/constants.js';
export { Scene } from '@babylonjs/core/scene.js';
export { Vector3, Matrix } from '@babylonjs/core/Maths/math.vector.js';
export { Color3, Color4 } from '@babylonjs/core/Maths/math.color.js';
export { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera.js';
export { UniversalCamera } from '@babylonjs/core/Cameras/universalCamera.js';
export { DirectionalLight } from '@babylonjs/core/Lights/directionalLight.js';
export { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator.js';
export { CascadedShadowGenerator } from '@babylonjs/core/Lights/Shadows/cascadedShadowGenerator.js';
export { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js';
export { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial.js';
export { ImageProcessingConfiguration } from '@babylonjs/core/Materials/imageProcessingConfiguration.js';
export { Texture } from '@babylonjs/core/Materials/Textures/texture.js';
export { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture.js';
export { HDRCubeTexture } from '@babylonjs/core/Materials/Textures/hdrCubeTexture.js';
export { Mesh } from '@babylonjs/core/Meshes/mesh.js';
export { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder.js';
export { VertexBuffer } from '@babylonjs/core/Buffers/buffer.js';
export { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';
export { Ray } from '@babylonjs/core/Culling/ray.js';
export { SceneLoader } from '@babylonjs/core/Loading/sceneLoader.js';
export { GeometryBufferRenderer } from '@babylonjs/core/Rendering/geometryBufferRenderer.js';
export { SSAO2RenderingPipeline } from '@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/ssao2RenderingPipeline.js';
export { DefaultRenderingPipeline } from '@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/defaultRenderingPipeline.js';

// Modules sans nom à importer : ils ajoutent une capacité au moteur au moment de leur chargement.
import '@babylonjs/core/Meshes/instancedMesh.js';
import '@babylonjs/core/Collisions/collisionCoordinator.js';
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent.js';
import '@babylonjs/core/Rendering/geometryBufferRendererSceneComponent.js';
import '@babylonjs/core/Rendering/prePassRendererSceneComponent.js';
import '@babylonjs/core/PostProcesses/RenderPipeline/postProcessRenderPipelineManagerSceneComponent.js';
import '@babylonjs/core/Materials/Textures/Loaders/hdrTextureLoader.js';
