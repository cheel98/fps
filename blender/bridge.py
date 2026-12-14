"""Inspect the Blender MCP extension, or launch an isolated background build."""
import socket,json,sys,pathlib
root=pathlib.Path(__file__).resolve().parents[1]
code='import bpy\nresult=dict(scene=bpy.context.scene.name, mode=bpy.context.mode, dirty=bpy.data.is_dirty, objects=list(bpy.context.scene.objects.keys())[:10],version=bpy.app.version_string)'
if '--build' in sys.argv:
    code+=f'''\nimport subprocess
with open({str(root/'blender/build.log')!r},'w') as log:
    result['exit']=subprocess.run([bpy.app.binary_path,'-b','--factory-startup','--python-exit-code','1','-P',{str(root/'blender/build.py')!r}],stdout=log,stderr=log).returncode'''
with socket.create_connection(('127.0.0.1',9876),timeout=90) as s:
    s.sendall(json.dumps(dict(type='execute',code=code,strict_json=True)).encode()+b'\0')
    data=b''
    while not data.endswith(b'\0'):
        chunk=s.recv(65536)
        if not chunk:break
        data+=chunk
    print(data.rstrip(b'\0').decode())
