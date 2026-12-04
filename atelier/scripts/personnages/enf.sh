set -e
cd /home/claude/homo
w=enfant
python3 rig.py $w > log_rig_$w.txt 2>&1 || { tail -15 log_rig_$w.txt; exit 1; }
python3 peaux.py $w > log_peau_$w.txt 2>&1 || { tail -15 log_peau_$w.txt; exit 1; }
python3 variantes.py $w > log_var_$w.txt 2>&1 || { tail -15 log_var_$w.txt; exit 1; }
node_modules/.bin/gltf-transform optimize anim/$w/${w}_jeu.glb /home/claude/decor/web/${w}_jeu.wasm.glb --compress meshopt --texture-compress webp --simplify false --join false --flatten false >/dev/null && mv /home/claude/decor/web/${w}_jeu.wasm.glb /home/claude/decor/web/${w}_jeu.wasm
ls -la /home/claude/decor/web/${w}_jeu.wasm
