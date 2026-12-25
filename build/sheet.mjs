import sharp from 'sharp';import fs from 'fs';
const f=fs.readdirSync('out/tex').filter(x=>x.endsWith('_c.jpg'));const S=300;
const c=await Promise.all(f.map(async(n,i)=>({input:await sharp('out/tex/'+n).resize(S,S,{fit:'cover'}).toBuffer(),left:(i%6)*S,top:(i/6|0)*S})));
await sharp({create:{width:S*6,height:S*Math.ceil(f.length/6),channels:3,background:'#000'}}).composite(c).jpeg().toFile('out/sheet.jpg');console.log(f.join(' '))
