import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'

window.fairyTest = async () => {
  const game = window.__game.sceneManager.current
  const scene = game.world.scene
  const standee = game.world.courtyard.fairyMesh
  const start = performance.now()
  const gltf = await new GLTFLoader().loadAsync('/prototypes/fairy_glb_review/tianxin-fairy.glb')
  const model = gltf.scene
  const box = new THREE.Box3().setFromObject(model)
  const scale = 1.45 / box.getSize(new THREE.Vector3()).y
  model.scale.setScalar(scale)
  box.setFromObject(model)
  const center = box.getCenter(new THREE.Vector3())
  model.position.set(standee.position.x - center.x, 0.28 - box.min.y, standee.position.z - center.z)
  model.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true } })
  scene.add(model)
  const camera = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, 0.1, 200)
  camera.position.set(-7.9, 1.7, 30)
  camera.lookAt(-12.95, 1.08, 30)
  standee.visible = false
  game.render = () => game.renderer.gl.render(scene, camera)
  const renderer = game.renderer.gl
  const modelStats = { loadMs: performance.now()-start, meshes: 0, triangles: 0 }
  model.traverse(o => { if (o.isMesh) { modelStats.meshes++; modelStats.triangles += o.geometry.index ? o.geometry.index.count / 3 : o.geometry.attributes.position.count / 3 } })
  window.fairyBench = { game, model, standee, renderer, scene, camera, modelStats }
  return modelStats
}
