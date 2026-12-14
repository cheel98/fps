import {useGLTF} from '@react-three/drei'
import {useMemo} from 'react'
import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
// Bake static pieces to vertex colors, retaining one transform per animated part.
export function useModel(id:string,red=false){
 const {scene}=useGLTF(`/assets/${id}.glb`)
 return useMemo(()=>{
 const parts=new Map<string,T.BufferGeometry[]>()
 scene.updateMatrixWorld(true)
 scene.traverse(m=>{if(!(m instanceof T.Mesh))return
 const key=m.userData.part||id
 const g=m.geometry.clone().applyMatrix4(m.matrixWorld)
 const color=m.material.color.clone();if(red&&m.material.name==='2460ee')color.set('#ff2452');if(red&&m.material.name==='37ceff')color.set('#ff8851')
 const colors=new Float32Array(g.attributes.position.count*3)
 for(let i=0;i<colors.length;i+=3)color.toArray(colors,i)
 g.setAttribute('color',new T.BufferAttribute(colors,3));if(!parts.has(key))parts.set(key,[]);parts.get(key)!.push(g)
 })
 const root=new T.Group();const mat=new T.MeshToonMaterial({vertexColors:true})
 for(const [key,gs] of parts){const g=mergeGeometries(gs);const pivot=new T.Vector3(0,key.startsWith('arm')?.68:key.startsWith('foot')?.34:0,0);g.translate(0,-pivot.y,0);const m=new T.Mesh(g,mat);m.position.copy(pivot);m.name=key;m.castShadow=m.receiveShadow=true;root.add(m);gs.forEach(g=>g.dispose())}
 return root
 },[scene,id,red])
}
