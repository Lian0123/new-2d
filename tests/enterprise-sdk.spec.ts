import { expect, test } from '@playwright/test';
import { existsSync } from 'node:fs';

test('installed npm artifact: motion control, transparent PNG, disposal and embeddable editor', async ({ page }, info) => {
  expect(existsSync('output/npm/consumer-fixture.js'), 'Run npm run audit:sdk before browser audits').toBe(true);
  const errors: string[]=[];
  page.on('pageerror',error=>errors.push(error.message));
  // A static fixture has no Vite HMR client; dependency optimization cannot
  // navigate away while an isolated renderer is capturing its pixels.
  await page.route('**/__enterprise_fixture', route => route.fulfill({ body: '<!doctype html><html><head></head><body></body></html>', contentType: 'text/html' }));
  await page.route('**/__installed-sdk.js', route=>route.fulfill({ path: 'output/npm/consumer-fixture.js', contentType: 'text/javascript' }));
  await page.route('**/__installed-sdk.css', route=>route.fulfill({ path: 'output/npm/consumer-fixture.css', contentType: 'text/css' }));
  await page.goto('/__enterprise_fixture');
  await page.evaluate(async()=>{
    document.body.innerHTML='<canvas id="sdk-character" style="width:500px;height:600px"></canvas>';
    const link=document.createElement('link');link.rel='stylesheet';link.href='/__installed-sdk.css';document.head.append(link);
    await import('/__installed-sdk.js' as string);
    const state=window as any,{MotionController,createDefaultProject}=state.sdkFixture;
    state.controller=await MotionController.create(document.querySelector('canvas'),createDefaultProject(),{assetBaseUrl:'/output/npm/package/assets/',playing:false,idleMotion:false,autoBlink:false,pointerTracking:false});
  });
  const motion=await page.evaluate(async()=>{
    const {controller,sdkFixture}=window as any;
    controller.setMotion(sdkFixture.motionNames[1]);controller.play();controller.pause();
    controller.setParameters({eyeOpenLeft:0,angleZ:5});controller.seek(.5);
    const frame=controller.getFrame(),blob=await controller.capture(),bitmap=await createImageBitmap(blob);
    const c=document.createElement('canvas');c.width=bitmap.width;c.height=bitmap.height;c.getContext('2d')!.drawImage(bitmap,0,0);bitmap.close();
    const data=c.getContext('2d')!.getImageData(0,0,c.width,c.height).data;
    let invalid=false;try{controller.setParameters({eyeOpenLeft:4});}catch{invalid=true;}
    controller.clearParameters();controller.seek(0);
    const cleared=controller.getFrame().parameters.eyeOpenLeft;
    controller.dispose();controller.dispose();let disposed=false;try{controller.play();}catch{disposed=true;}
    return {frame,width:c.width,height:c.height,mime:blob.type,alphaCorner:data[3],invalid,disposed,cleared};
  });
  expect(motion.frame.parameters.eyeOpenLeft).toBe(0);
  expect(motion.frame.parameters.angleZ).toBe(5);
  expect(motion.frame.time).toBe(.5);
  expect(motion.mime).toBe('image/png');expect(motion.width).toBeGreaterThan(1000);
  expect(motion.alphaCorner).toBe(0);expect(motion.invalid).toBe(true);expect(motion.disposed).toBe(true);expect(motion.cleared).toBe(1);
  await page.evaluate(()=>{
    const state=window as any,{React,createRoot,MioEditor,createDefaultProject}=state.sdkFixture;
    document.body.innerHTML='<div id="embedded"></div>';
    state.editorRoot=createRoot(document.getElementById('embedded'));
    const initialProject=createDefaultProject();
    function Host(){
      const [,setSavedProject]=React.useState(null);
      state.hostRenderCount=(state.hostRenderCount??0)+1;
      return React.createElement(MioEditor,{initialProject,assetBaseUrl:'/output/npm/package/assets/',storage:false,exportEndpoint:null,onProjectChange:(project:unknown)=>{state.changedProject=project;setSavedProject(project);}});
    }
    state.editorRoot.render(React.createElement(Host));
  });
  await expect(page.locator('.canvas-loading')).toHaveCount(0);
  await expect(page.locator('.canvas-error')).toHaveCount(0);
  await expect(page.getByRole('button',{name:'匯出網頁',exact:true})).toBeDisabled();
  await expect(page.getByText('由主程式儲存')).toBeVisible();
  await page.getByRole('textbox',{name:'專案名稱',exact:true}).fill('Installed SDK workspace');
  await expect.poll(()=>page.evaluate(()=>(window as any).changedProject?.name)).toBe('Installed SDK workspace');
  expect(await page.evaluate(()=>(window as any).hostRenderCount)).toBeLessThan(8);
  await page.screenshot({path:info.outputPath('installed-editor.png'),fullPage:true});
  await page.evaluate(()=>(window as any).editorRoot.unmount());
  expect(errors).toEqual([]);
});

test('local workbench Node API is available for ZIP export',async({request})=>{
  const response=await request.get('http://127.0.0.1:4311/api/health');expect(response.ok()).toBe(true);expect(await response.json()).toMatchObject({ok:true,app:'mio-2d'});
  const guide = await request.get('http://127.0.0.1:4311/guide/');
  expect(guide.ok()).toBe(true);
  const html=await guide.text();expect(html).toContain('application/ld+json');expect(html).not.toContain('<!-- mio:seo -->');
});
