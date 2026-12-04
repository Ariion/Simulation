import bpy, numpy as np
bpy.ops.wm.open_mainfile(filepath="/home/claude/homo/anim/femme/femme_jeu.blend")
rig=bpy.data.objects["Squelette"]
for n in ("hips","spine","chest","neck","head","upperarm.L","forearm.L","hand.L"): b=rig.data.bones[n]; print(n,[round(v,3) for v in rig.matrix_world@b.head_local],[round(v,3) for v in rig.matrix_world@b.tail_local])
o=bpy.data.objects["Femme_jeu"]; P=np.array([o.matrix_world@v.co for v in o.data.vertices])
for z in (.95,1.0,1.05,1.1,1.15,1.2,1.25,1.3,1.35,1.4):
    m=(abs(P[:,2]-z)<.012)&(abs(P[:,0])<.06); n=(abs(P[:,2]-z)<.012)&(abs(P[:,0])<.2)
    if m.any(): print(z,"avant",round(P[m,1].min(),3),"dos",round(P[n,1].max(),3))
