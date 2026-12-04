const t=require('/tmp/npmw/node_modules/topojson-client'),fs=require('fs');
for(const r of ['50m','10m']){const d=require(`/tmp/npmw/node_modules/world-atlas/land-${r}.json`);fs.writeFileSync(`land_${r}.json`,JSON.stringify(t.feature(d,d.objects.land)))}
