import {chromium} from 'playwright-core'
import {spawn} from 'node:child_process'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const url=process.argv[2]||'http://host.docker.internal:8095',code=process.argv[3]
const browser=await chromium.launch({...(code?{executablePath:'/usr/bin/chromium',headless:false}:{channel:'chrome'}),args:code?['--use-gl=angle','--use-angle=gl','--ignore-gpu-blocklist']:[]})
const p=await browser.newPage({viewport:{width:960,height:600}})
p.on('pageerror',console.error);p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,200))})
try{
 await p.goto(code?url:'http://127.0.0.1:8095');await p.waitForSelector('.go:enabled');await p.getByLabel('昵称').fill(process.platform)
 let child
 if(!code){await p.getByText('创建房间').click();const room=await p.locator('.roomcode b').innerText();console.log('room',room)
 const job=spawn('docker',['run','--rm','--shm-size=1g','--mount',`type=bind,source=${resolve('tests')},target=/qa/tests,readonly`,'toonstrike-browser',url,room],{stdio:'inherit'})
 child=new Promise(resolve=>job.on('exit',resolve))
 }else{await p.getByText('加入房间').click();await p.getByLabel('房间码').fill(code);await p.getByText('进入对战').click()}
 await p.waitForSelector('text=2 人在线',{timeout:45000});await p.waitForFunction(()=>document.pointerLockElement);await p.keyboard.down(code?'a':'d');await p.waitForTimeout(290);await p.keyboard.up(code?'a':'d');
 await p.waitForFunction(()=>Number(document.querySelector('.radar circle')?.getAttribute('cx'))>1);await p.waitForTimeout(600)
 console.log(process.platform,'enemy x',await p.locator('.radar circle').getAttribute('cx'))
 if(!code){await p.keyboard.press('3');await p.waitForSelector('text=彗星狙击枪');await p.mouse.down();await p.waitForTimeout(120);await p.mouse.up()}else await p.waitForSelector('.died')
 await p.waitForFunction(()=>document.querySelector('.score strong').innerText==='1');await p.waitForSelector('.radar circle');assert.deepEqual(await p.locator('.score strong').allInnerTexts(),['1','0']);console.log(process.platform,'browser score + respawn PASS');await p.waitForTimeout(900);if(child)assert.equal(await child,0)
}finally{await browser.close()}

