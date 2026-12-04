set -e
cd /home/claude/homo
python3 gen_e.py
for s in modele.py export.py modele_f.py export_f.py modele_e.py export_e.py; do python3 $s > log_$s.txt 2>&1 || { tail -5 log_$s.txt; exit 1; }; done
for w in homme femme enfant; do python3 rig.py $w > log_rig_$w.txt 2>&1 || { tail -15 log_rig_$w.txt; exit 1; }; grep -E "^HD|^WEB|^JEU" log_rig_$w.txt; done
for w in homme femme enfant sol; do python3 peaux.py $w > log_peau_$w.txt 2>&1 || { tail -15 log_peau_$w.txt; exit 1; }; grep -E "^cape|^peau" log_peau_$w.txt; done
for w in homme femme enfant; do python3 variantes.py $w > log_var_$w.txt 2>&1 || { tail -15 log_var_$w.txt; exit 1; }; grep -E "^variantes" log_var_$w.txt; done
for w in homme femme enfant; do node_modules/.bin/gltf-transform optimize anim/$w/${w}_jeu.glb /home/claude/decor/web/${w}_jeu.wasm.glb --compress meshopt --texture-compress webp --simplify false --join false --flatten false >/dev/null && mv /home/claude/decor/web/${w}_jeu.wasm.glb /home/claude/decor/web/${w}_jeu.wasm; done
cp anim/peau.glb /home/claude/decor/web/peau.wasm
