import subprocess, time
from playwright.sync_api import sync_playwright
s=subprocess.Popen(["python3","-m","http.server","8765","-d","web"],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/opt/pw-browsers/chromium",args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
    pg=b.new_page(viewport={"width":900,"height":900}); logs=[]
    pg.on("console",lambda m:logs.append(m.text)); pg.on("pageerror",lambda e:logs.append(str(e)))
    pg.route("**/model-viewer.min.js",lambda r:r.fulfill(path="node_modules/model-viewer-x/dist/model-viewer.min.js",content_type="text/javascript"))
    pg.route("**/meshopt_decoder.js",lambda r:r.fulfill(path="node_modules/meshoptimizer/meshopt_decoder.js",content_type="text/javascript",headers={"access-control-allow-origin":"*"}))
    pg.goto("http://localhost:8765/index.html")
    pg.wait_for_function("document.getElementById('mv').loaded===true",timeout=90000); time.sleep(4); pg.screenshot(path="w1.png")
    pg.click("text=Visage"); time.sleep(8); pg.screenshot(path="w2.png"); pg.click("text=Homme"); time.sleep(8); pg.wait_for_function("document.getElementById('mv').loaded===true",timeout=60000); pg.click("text=En entier"); time.sleep(8); pg.screenshot(path="w3.png"); print(logs[:6]); b.close()
finally: s.kill()
from PIL import Image
c=Image.new("RGB",(2700,900)); [c.paste(Image.open(f"w{i}.png"),((i-1)*900,0)) for i in (1,2,3)]; c.save("w.png")
