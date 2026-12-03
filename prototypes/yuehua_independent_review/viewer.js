import * as THREE from 'three/webgpu'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { createMoonFairyCeladon } from '../../src/game/moon-fairy-celadon.ts'
const mode=new URLSearchParams(location.search).get('mode')||'glb'
const renderer=new THREE.WebGPURenderer({antialias:true,forceWebGL:new URLSearchParams(location.search).has('webgl')})
renderer.setPixelRatio(1);renderer.setSize(innerWidth,innerHeight);document.body.append(renderer.domElement);await renderer.init()
const scene=new THREE.Scene();scene.background=new THREE.Color('#302b3c');scene.add(new THREE.HemisphereLight(0xffffff,0x787080,2));const light=new THREE.DirectionalLight(0xffffff,2);light.position.set(3,5,6);scene.add(light)
const camera=new THREE.PerspectiveCamera(35,innerWidth/innerHeight,.01,100);const t0=performance.now()
let actor, instance
if(mode==='glb'){actor=(await new GLTFLoader().loadAsync('./yuehua_sample.glb')).scene}else{instance=createMoonFairyCeladon();actor=instance.root}
scene.add(actor);actor.updateMatrixWorld(true);const box=new THREE.Box3().setFromObject(actor),center=box.getCenter(new THREE.Vector3()),size=box.getSize(new THREE.Vector3());let h=Math.max(size.y,size.x*innerHeight/innerWidth);camera.position.set(center.x,center.y,center.z+h*2.9);camera.lookAt(center)
let mesh=0,tri=0;actor.traverse(o=>{if(o.isMesh){mesh++;const g=o.geometry;tri+=(g.index?g.index.count:g.attributes.position?.count||0)/3}})
const frames=[];let last=performance.now(),start=last;const errs=[];window.addEventListener('error',e=>errs.push(e.message));window.metrics={mode,loadMs:last-t0,meshes:mesh,triangles:tri,backend:renderer.backend?.isWebGPUBackend?'WebGPU':'WebGL2',box:{x:size.x,y:size.y,z:size.z},errors:errs}
renderer.setAnimationLoop(async()=>{const now=performance.now(),dt=Math.min((now-last)/1000,.05);if(instance){instance.update(dt,now/1000,0,false);if(renderer.backend?.isWebGPUBackend)for(const c of instance.getGpuComputeNodes(dt)) renderer.compute(c)}await renderer.renderAsync(scene,camera);frames.push(performance.now()-now);last=now;if(now-start>6000){window.metrics.frameCount=frames.length;window.metrics.meanFrameMs=frames.reduce((a,b)=>a+b,0)/frames.length;window.metrics.p95FrameMs=[...frames].sort((a,b)=>a-b)[Math.floor(frames.length*.95)];window.metrics.info={calls:renderer.info.render.calls,triangles:renderer.info.render.triangles};window.metrics.done=true;renderer.setAnimationLoop(null);document.querySelector('#info').textContent=JSON.stringify(window.metrics)}})
