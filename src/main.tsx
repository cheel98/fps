import {createRoot} from 'react-dom/client'
import {Canvas,useFrame} from '@react-three/fiber'
import {Suspense,useRef,useState,useEffect} from 'react'
import * as T from 'three'
import {useModel} from './models'
import {arena,input,lock,pos,start,ui} from './game'
import {dt} from '../shared/motion'
import {Play,MapPin,Settings,Maximize,Rotate3d,ChevronRight,Gamepad2} from 'lucide-react'
import '@fontsource/lilita-one/latin.css'
import './style.css'
function World({loaded}:{loaded:()=>void}){
 const map=useModel('town'),hero=useModel('mochi'),gun=useModel('soda'),hand=useModel('soda');const fp=useRef<T.Group>(null!),player=useRef<T.Group>(null!),acc=useRef(0)
 useEffect(loaded,[])
 useFrame(({camera,clock,size},delta)=>{
 const t=clock.elapsedTime,play=ui.getState().page==='play',ratio=size.width/size.height
 player.current.visible=!play;fp.current.visible=play
 if(play){
 if(ui.getState().locked){acc.current+=Math.min(delta,.12);while(acc.current>=dt){arena.move(pos,input);acc.current-=dt}}
 camera.position.set(pos.x,pos.y+1.47,pos.z);camera.rotation.set(input.pitch,input.yaw,0,'YXZ');fp.current.position.copy(camera.position);fp.current.quaternion.copy(camera.quaternion);hand.position.set(.259,-.246+.006*Math.sin(t*3),-.52);hand.rotation.set(.09,.145,0)
 }else{
 const d=ratio<1?4:2.7;camera.position.set(0,1.22,12);camera.rotation.set(-.066,.02*Math.sin(t*.33),0,'YXZ');player.current.position.set(Math.min(1.3,ratio*.39),.012,12-d);player.current.rotation.y=-.39+.09*Math.sin(t*1.5)+turn;player.current.scale.y=1+.009*Math.sin(t*3);gun.position.set(-.03,.55,.429);gun.rotation.set(.22,1.16,-.1);gun.scale.setScalar(1.12)
 }
 const cam=camera as T.PerspectiveCamera;cam.fov=play?73:54;cam.updateProjectionMatrix()
 if(import.meta.env.DEV)Object.assign(window,{pose:[pos.x,pos.y,pos.z,input.yaw]})
 })
 return <><color attach="background" args={['#61ccff']}/><fog attach="fog" args={['#ffecfa',14,52]}/><hemisphereLight args={['#fff5fc','#ffe1f6',1.63]}/><directionalLight position={[9,16,8]} intensity={1.8} castShadow shadow-mapSize={[2048,2048]} shadow-camera-left={-28} shadow-camera-right={28} shadow-camera-top={28} shadow-camera-bottom={-28} shadow-normalBias={.024}/><primitive object={map}/><group ref={player}><primitive object={hero}/><primitive object={gun}/><mesh rotation-x={-Math.PI/2} position-y={.008}><circleGeometry args={[.48,32]}/><meshBasicMaterial color="#6c3468" transparent opacity={.22}/></mesh></group><group ref={fp}><primitive object={hand}/></group></>
}
let turn=0
function App(){const {page,locked,ready}=ui();const [loaded,set]=useState(false);return <main><Canvas shadows dpr={[1,1.5]} camera={{near:.025,far:90}} gl={{toneMapping:T.NoToneMapping}}><Suspense fallback={null}><World loaded={()=>set(true)}/></Suspense></Canvas>
{page==='home'?<><div className="title"><div>TOON</div><div>STRIKE</div></div><div className="actions"><button className="go" disabled={!ready||!loaded} onClick={start}><Play fill="currentColor"/> {loaded?'开始游戏':'加载中…'} <ChevronRight/></button></div><button className="rotate" onClick={()=>turn+=Math.PI/2}><Rotate3d/> 查看角色</button><div className="location"><MapPin/>糖果小镇</div></>:locked?<div className="cross">+</div>:<section><button onClick={lock}>继续游戏</button><button onClick={()=>ui.setState({page:'home'})}>返回大厅</button></section>}</main>}
createRoot(document.getElementById('root')!).render(<App/>)
