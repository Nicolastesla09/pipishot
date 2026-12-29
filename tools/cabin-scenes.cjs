// Bake the cabin interiors once. The wall/floor split and centre crop match paintPicture.
const { chromium } = require('playwright')
const { writeFileSync } = require('node:fs')

function paint(id) {
  const canvas = document.createElement('canvas')
  canvas.width = 2160
  canvas.height = 1200
  const c = canvas.getContext('2d')
  const train = id === 92, lift = id === 93
  let seed = id
  const rnd = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  const mix = (g, colors) => {
    colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v))
    return g
  }
  const grad = (top, bottom, ...colors) => mix(c.createLinearGradient(0, top, 0, bottom), colors)
  const metal = (x, w, ...colors) => mix(c.createLinearGradient(x, 0, x + w, 0), colors)
  function rect(x, y, w, h, col, radius = 0) {
    c.fillStyle = col
    c.beginPath()
    c.roundRect(x, y, w, h, radius)
    c.fill()
  }
  function edge(x, y, w, h, col, line, radius = 0) {
    c.strokeStyle = col
    c.lineWidth = line
    c.beginPath()
    c.roundRect(x, y, w, h, radius)
    c.stroke()
  }
  function disk(x, y, r, fill, line = 0) {
    c.beginPath()
    c.arc(x, y, r, 0, Math.PI * 2)
    if (line) {
      c.lineWidth = line
      c.strokeStyle = fill
      c.stroke()
    } else {
      c.fillStyle = fill
      c.fill()
    }
  }
  function line(x, y, a, b, col, width) {
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(a, b)
    c.lineWidth = width
    c.strokeStyle = col
    c.stroke()
  }
  function glow(x, y, r, col) {
    disk(x, y, r, mix(c.createRadialGradient(x,y,0,x,y,r), [col, col.slice(0,7)+'00']))
  }
  function light(x,y,w,h,col) {
    c.shadowColor = col
    c.shadowBlur = 24
    rect(x,y,w,h,col,h/2)
    c.shadowBlur = 0
    rect(x+3,y+1,w-6,h*0.5,'#ffffffcd',h/2)
  }
  function bolt(x,y) {
    disk(x,y,4,'#0a0d14')
    disk(x,y-1,3,'#98a5b3')
    line(x-2,y-2,x+2,y+1,'#243045',1.5)
  }
  const steel = ['#182939','#8294a4','#dfe3de','#718699','#344659','#132031']
  const trim = train ? '#ffe4af' : lift ? '#ff8b31' : '#54e8ff'
  rect(0,0,2160,1200,grad(0,900,'#080e18','#29354b','#151d29'))
  if (train) {
    // Snow-capped peaks and lakeside villages seen through the express windows.
    rect(0,290,2160,550,grad(290,730,'#214679','#9cb6cd','#ffcea6','#fd8d78'))
    glow(1180,510,330,'#ffd3aada')
    disk(1180,510,58,'#fff6cb')
    for(let i=0;i<60;i++) {
      const x = rnd()*2160, y = 430+rnd()*170
      rect(x,y,25+rnd()*220,1+rnd()*5,'#fff7cf60',8)
    }
    for(let j=0;j<4;j++) {
      const y = 587+j*45
      for (let x=-150;x<2460;x+=100) {
        const h = 38+rnd()*86, a = x+65
        c.fillStyle = ['#916e89','#665b80','#3a4562','#263247'][j]
        c.beginPath()
        c.moveTo(x-182,y+35)
        c.lineTo(x-20,y-h*0.45)
        c.lineTo(a,y-h)
        c.lineTo(x+100,y-h*0.79)
        c.lineTo(x+260,y+50)
        c.lineTo(x-182,y+50)
        c.fill()
        if(j===0) {
          c.fillStyle='#ebc4bd'
          c.beginPath()
          c.moveTo(a,y-h)
          c.lineTo(a-56,y-h*0.63)
          c.lineTo(a-24,y-h*0.79)
          c.lineTo(a-18,y-h*0.68)
          c.fill()
        }
      }
    }
    rect(0,682,2160,70,grad(682,752,'#f8b58f','#626b91'))
    for(let i=0;i<450;i++) rect(rnd()*2160,682+rnd()*60,6+rnd()*55,1.5,'#fff1d339')
    for(let i=0;i<5;i++) {
      const x = 80+i*420
      edge(x,327,320,415,'#0c202e',120,98)
      edge(x,327,320,415,'#a4aaa7',104,98)
      edge(x,327,320,415,metal(x,320,'#807f7e','#e1d9ca','#a7a6a4'),94,98)
      edge(x,327,320,415,'#26303b',30,84)
      edge(x,327,320,415,'#0f1925',18,84)
      edge(x,327,320,415,'#a2c4db88',5,84)
      c.save()
      c.clip()
      for (const u of [35,65,212]) line(x+u,325,x+u-150,745,'#fff1ce20',u===65?13:32)
      c.restore()
    }
    rect(0,774,2160,126,grad(774,900,'#afa38e','#665c5a','#393843'))
    rect(0,800,2160,17,grad(800,817,...steel))
    for(let x=22;x<2160;x+=420) {
      const seat = grad(597,896,'#53908a','#214c55','#142438')
      rect(x-57,596,130,300,'#101f2a',35)
      rect(x-54,590,121,269,seat,36)
      edge(x-44,603,101,217,'#6bafa466',2,30)
      rect(x-44,591,104,58,grad(591,649,'#f3e5d8','#b3a99a'),16)
      rect(x-70,795,160,63,grad(795,858,'#53908a','#172f45'),17)
      rect(x-60,857,146,43,'#172330',9)
      rect(x-75,745,18,145,metal(x-75,18,...steel),8)
    }
    rect(0,0,2160,304,grad(0,304,'#131c2e','#616678','#c9b4a1','#5c5b65'))
    for(let y=32;y<180;y+=18) rect(0,y,2160,5,'#0e1a2a99')
    rect(0,213,2160,42,'#282939')
    for(let x=40;x<2160;x+=420) light(x,226,390,12,trim)
    rect(0,285,2160,15,grad(285,300,...steel))
  } else if (lift) {
    // Industrial shaft doors, recessed seams, amber work lights and twin hydraulic rails.
    for (let x=-35;x<2160;x+=110)
      rect(x,0,106,900,metal(x,110,'#1b2432','#39404d','#242834','#111721'))
    for (let x=0;x<2160;x+=80) {
      line(x,0,x+400,900,'#0a111d',13)
      line(x,0,x-400,900,'#0a111d',13)
    }
    for (const cx of [0,1080,2160]) {
      rect(cx-384,107,768,800,'#111420',22)
      rect(cx-360,154,720,760,grad(154,890,'#897364','#333340','#111721'),15)
      rect(cx-303,265,606,650,'#090f18',8)
      for(const dir of [-1,1]) {
        const x = dir===1?cx+4:cx-298
        rect(x,280,294,620,metal(x,294,'#3b424b','#757678','#464955','#49515b'))
        edge(x+19,296,255,567,'#10141c88',4,8)
        edge(x+22,299,255,567,'#d3cbc536',2,8)
        for(const y of [330,600,812]) for(const dx of [37,255]) bolt(x+dx,y)
        rect(x+43,380,208,170,'#101724',24)
        rect(x+52,390,190,150,grad(390,540,'#663724','#1e232d'),20)
        for (let u=0;u<5;u++) rect(x+56+u*41,390,8,150,'#131a23')
        for (let y=403;y<540;y+=22) rect(x+52,y,190,5,'#161d29')
        const post = cx+dir*379
        rect(post-47,0,94,900,metal(post-47,94,...steel))
        rect(post-23,0,46,900,'#171b26')
        for(let y=12;y<900;y+=93) light(post-7,y,14,65,trim)
        for(const y of [100,570,785]) {
          rect(post-62,y,124,66,grad(y,y+66,'#999595','#464957','#262837'),5)
          for (const dx of [-44,44]) bolt(post+dx,y+34)
        }
      }
      for (const y of [237,831]) {
        rect(cx-314,y,628,24,'#201c22')
        for(let x=cx-286;x<cx+306;x+=49) line(x,y,x-18,y+24,'#eca73f',18)
      }
      rect(cx-112,155,224,66,'#140f13',9)
      for(const y of [168,184]) for(const x of [cx-42,cx,cx+42]) {
        line(x-13,y,x,y+11,'#ffa845',6)
        line(x,y+11,x+13,y,'#ffa845',6)
      }
      light(cx-226,264,452,8,trim)
      glow(cx,265,350,'#ffae5a4a')
      rect(cx-8,280,16,620,'#060b1499')
    }
    rect(0,54,2160,40,grad(54,94,...steel))
    for(let x=40;x<2160;x+=440) light(x,62,360,13,'#fff8ca')
  } else {
    // A giant blue planet behind the glazed rotating habitat.
    rect(0,0,2160,900,grad(0,900,'#050826','#372763','#151738'))
    for(let i=0;i<2100;i++) disk(rnd()*2160,rnd()*900,0.3+rnd()*1.4,'#cfe7ffb0')
    glow(1220,404,550,'#6ed8ff77')
    const x=1168, y=1030, r=670
    c.shadowColor='#5fdbff'
    c.shadowBlur=50
    disk(x,y,r+5,'#d2fbff')
    c.shadowBlur=0
    disk(x,y,r,mix(c.createRadialGradient(x-83,y-572,5,x,y,r),['#64e2e7','#297abe','#172755','#061334']))
    c.save()
    c.clip()
    for(let i=0;i<640;i++) {
      const px=430+rnd()*1440, py=350+rnd()*470
      c.beginPath()
      c.ellipse(px,py,5+rnd()*100,0.5+rnd()*5,Math.atan((px-x)/570)-0.13,0,2*Math.PI)
      c.fillStyle=i%3?'#def7ff1e':'#05143b36'
      c.fill()
    }
    c.restore()
    for(const cx of [0,1080,2160]) {
      for (const [r,w,col] of [[494,94,'#080e23'],[496,69,'#353e5a'],[470,9,trim],[481,6,'#090e1e'],[522,4,'#adc7d4']])
        disk(cx,532,r,col,w)
      for(let i=0;i<40;i++){
        c.save()
        c.translate(cx,532)
        c.rotate(i*Math.PI/20)
        rect(-19,-536,38,83,grad(-536,-453,'#8191a3','#2d415d','#0c1427'),4)
        bolt(0,-480)
        if(i%2===0) light(-13,-512,26,6,trim)
        c.restore()
      }
    }
    rect(0,767,2160,140,grad(767,907,'#121e38','#516481','#121d30'))
    for(let x=0;x<2160;x+=216) {
      rect(x+4,778,208,118,grad(778,896,'#a8c4cd','#536682','#1a2b44'),9)
      rect(x+17,795,182,50,'#0c1932',7)
      light(x+27,807,100,5,trim)
      for(let i=0;i<12;i++) rect(x+26+i*14,823,8,6,rnd()>0.4?'#5380a5':'#ffbf50')
    }
    for(const x of [523,1603]) {
      rect(x-66,0,132,900,metal(x-66,132,...steel))
      rect(x-31,0,62,900,'#142036')
      for(let y=35;y<900;y+=190) light(x-7,y,14,160,trim)
    }
  }
  rect(0,881,2160,20,grad(881,901,'#8996a9','#242831','#090f1b'))
  rect(0,900,2160,300,grad(900,1200,'#10131d',train?'#736262':lift?'#55545b':'#324868','#121722'))
  for(let x=-720;x<3000;x+=180) {
    line(x,900,x+(x-1080)*0.52,1200,'#090d2090',4)
    line(x+4,900,x+(x-1080)*0.52+4,1200,'#ffffff33',2)
  }
  for(const y of [925,963,1019,1100]) {
    rect(0,y,2160,3,'#060b1999')
    rect(0,y+3,2160,2,'#ffffff24')
  }
  for(let x=70;x<2160;x+=340) {
    light(x,907,290,5,trim)
    glow(x+145,912,195,trim+'36')
  }
  // Restrained material grain and vignette.
  const im=c.getImageData(0,0,2160,1200)
  for(let i=0;i<im.data.length;i+=4) {
    const d=(rnd()-0.5)*4
    const a=1-0.31*((i/4%2160-1080)/1080)**2-0.16*((i/8640-600)/600)**2
    for(let j=i;j<i+3;j++) im.data[j]=im.data[j]*a+d
  }
  c.putImageData(im,0,0)
  return canvas.toDataURL('image/webp',0.88).split(',')[1]
}

async function run() {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN || '/usr/bin/chromium' })
  try {
    const p = await browser.newPage()
    for (const id of [92,93,94]) {
      const data = await p.evaluate(paint, id)
      writeFileSync('art/scenes/room-' + id + '.webp', Buffer.from(data,'base64'))
    }
  } finally {
    await browser.close()
  }
}
run().catch(e => { console.error(e); process.exitCode = 1 })
