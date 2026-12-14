import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import fs from 'node:fs'
fs.mkdirSync('.test-artifacts',{recursive:true})
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const p=await browser.newPage({viewport:{width:1100,height:680}})
 p.on('pageerror',e=>console.error(e));p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,500))})
 await p.goto('http://localhost:5173');await p.waitForFunction(()=>window.pose,undefined,{timeout:60000});await p.waitForTimeout(900)
 const snap=n=>p.screenshot({path:`.test-artifacts/${n}.jpg`,quality:90,timeout:30000})
 await snap('home');await p.locator('.go').click();await p.waitForFunction(()=>document.pointerLockElement)
 await p.keyboard.down('w');await p.waitForFunction(()=>window.pose[2]<11.5);await p.keyboard.up('w');await p.mouse.move(584,343);await p.waitForTimeout(350);console.log(await p.evaluate(()=>window.pose));await snap('play')
}finally{await browser.close()}
