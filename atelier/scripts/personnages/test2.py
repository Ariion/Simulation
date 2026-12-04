import subprocess, time
from playwright.sync_api import sync_playwright
from PIL import Image
s=subprocess.Popen(["python3","-m","http.server","8766","-d","web2"],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
shots=[]
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/opt/pw-browsers/chromium",args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
    pg=b.new_page(viewport={"width":600,"height":900}); logs=[]
    pg.on("console",lambda m:logs.append(m.text) if "GPU stall" not in m.text else None); pg.on("pageerror",lambda e:logs.append(str(e)))
    pg.route("**/model-viewer.min.js",lambda r:r.fulfill(path="node_modules/model-viewer-x/dist/model-viewer.min.js",content_type="text/javascript"))
    pg.route("**/meshopt_decoder.js",lambda r:r.fulfill(path="node_modules/meshoptimizer/meshopt_decoder.js",content_type="text/javascript",headers={"access-control-allow-origin":"*"}))
    pg.goto("http://localhost:8766/index.html")
    def snap(n):
        time.sleep(2); pg.wait_for_function("document.getElementById('mv').loaded===true",timeout=60000); time.sleep(6)
        pg.screenshot(path=f"s{n}.png"); shots.append(f"s{n}.png")
        print(n, pg.evaluate("(()=>{const m=document.getElementById('mv');return [m.availableAnimations,m.animationName,+m.currentTime.toFixed(2),m.paused]})()"))
    snap(1); pg.click("text=Femme"); snap(2); pg.click("button:text-is('Enfant')"); snap(3); pg.click("text=Version jeu"); snap(4)
    pg.click("button:text-is('Homme')"); pg.click("text=Version jeu"); pg.click("text=Visage"); snap(5)
    print(logs[:5]); b.close()
finally: s.kill()
c=Image.new("RGB",(3000,900)); [c.paste(Image.open(f),(i*600,0)) for i,f in enumerate(shots)]; c.save("w2.png")
