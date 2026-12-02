import {build} from 'esbuild';
import {spawn} from 'node:child_process';
import {access,mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';

const gameModules=fileURLToPath(new URL('../../node_modules',import.meta.url));

// The production portrait and GLB exporters use the same offline renderer.
export async function withArtStudio(entry,readyExpression,produce){
  const candidates=[process.env.PORTRAIT_CHROME,'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/chromium','/usr/bin/google-chrome'].filter(Boolean);
  let executable;
  for(const candidate of candidates){try{await access(candidate);executable=candidate;break;}catch{}}
  if(!executable)throw Error('请设置 PORTRAIT_CHROME 指向 Chromium 可执行文件。');
  const temp=await mkdtemp(path.join(tmpdir(),'shuangbu-art-'));
  let browser;
  try{
    const bundle=await build({entryPoints:[entry],nodePaths:[gameModules],bundle:true,
      format:'iife',minify:true,write:false});
    const file=path.join(temp,'studio.html');
    await writeFile(file,'<!doctype html><meta charset="utf-8"><script>'+bundle.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')+'</script>');
    browser=spawn(executable,['--headless','--no-first-run','--disable-background-networking','--disable-breakpad',
      '--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--remote-debugging-pipe',
      '--user-data-dir='+path.join(temp,'profile'),'about:blank'],{stdio:['ignore','ignore','ignore','pipe','pipe']});
    const pending=new Map();
    let seq=0,data='',exception='';
    function rejectWaiting(error){exception=error.message;for(const request of pending.values())request.reject(error);pending.clear();}
    browser.once('error',rejectWaiting);
    browser.once('exit',()=>rejectWaiting(Error('制图浏览器已退出')));
    browser.stdio[4].setEncoding('utf8');
    browser.stdio[4].on('data',chunk=>{
      data+=chunk;let cut;
      while((cut=data.indexOf('\0'))>=0){
        const message=JSON.parse(data.slice(0,cut));data=data.slice(cut+1);
        if(message.method==='Runtime.exceptionThrown')exception=message.params?.exceptionDetails?.exception?.description||'制图页加载失败';
        const request=pending.get(message.id);if(!request)continue;pending.delete(message.id);
        if(message.error)request.reject(Error(message.error.message));else request.resolve(message.result);
      }
    });
    function command(method,params={},sessionId){
      if(exception)return Promise.reject(Error(exception));
      return new Promise((resolve,reject)=>{
        const id=++seq;pending.set(id,{resolve,reject});
        browser.stdio[3].write(JSON.stringify({id,method,params,sessionId})+'\0');
      });
    }
    const {targetId}=await command('Target.createTarget',{url:'about:blank'});
    const {sessionId}=await command('Target.attachToTarget',{targetId,flatten:true});
    async function evaluate(expression){
      const result=await command('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true},sessionId);
      if(result.exceptionDetails)throw Error(result.exceptionDetails.exception?.description||result.exceptionDetails.text);
      return result.result.value;
    }
    await command('Runtime.enable',{},sessionId);await command('Page.enable',{},sessionId);
    await command('Page.navigate',{url:pathToFileURL(file).href},sessionId);
    let ready;
    for(let i=0;i<150&&!ready;i++){
      ready=await evaluate(readyExpression);
      if(!ready)await new Promise(resolve=>setTimeout(resolve,200));
    }
    if(!ready)throw Error('无法装入人物制图页');
    return await produce(evaluate,ready);
  }finally{
    if(browser?.pid&&browser.exitCode==null&&browser.signalCode==null){
      const ended=new Promise(resolve=>browser.once('exit',resolve));browser.kill();await ended;
    }
    await rm(temp,{recursive:true,force:true,maxRetries:3});
  }
}
