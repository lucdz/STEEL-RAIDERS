// Paint IDs 0–5 are the original finishes. Append new liveries to preserve saved IDs.
(function(){
'use strict';
const skins=[
 {name:'Hellcat',base:0xff7824,dark:0x96351c,accent:0xffaa26,ink:0x241b20,light:0xffedce,
  preview:'repeating-linear-gradient(115deg,#ff8a24 0 24%,#221820 24% 36%,#ffb436 36% 47%,#291e1a 47% 56%,#eb5b1b 56% 70%)'},
 {name:'Frostbite',base:0xd9f4ff,dark:0x466b92,accent:0x53d6ff,ink:0x193552,light:0xf8fdff,
  preview:'linear-gradient(135deg,#f3fdff 0 27%,#7ad7f8 27% 45%,#3f658e 45% 60%,#edfaff 60% 76%,#69b6e2 76%)'},
 {name:'Redline',base:0xf12d3c,dark:0x960d27,accent:0xffb720,ink:0x191c27,light:0xfff4dc,
  preview:'linear-gradient(110deg,#e51b30 0 35%,#fff6dd 35% 47%,#1b1e24 47% 53%,#fff6dd 53% 65%,#e51b30 65%)'},
 {name:'Night Circuit',base:0x692acd,dark:0x311957,accent:0xff39ba,ink:0x15132e,light:0x26f6ff,
  preview:'linear-gradient(140deg,#241442 0 27%,#ff47c4 27% 36%,#7b33ed 36% 63%,#37faff 63% 72%,#231449 72%)'},
 {name:'Jade Serpent',base:0x09886e,dark:0x024f47,accent:0xfcb940,ink:0x092f30,light:0xffe297,
  preview:'repeating-radial-gradient(ellipse at 50% 0,#075345 0 15%,#16a789 16% 29%,#ffcf62 30% 37%,#084c3b 38% 42%)'},
 {name:'Bone Collector',base:0x494449,dark:0x29252b,accent:0xd24a2e,ink:0x191a20,light:0xf0dfb7,
  preview:'repeating-linear-gradient(70deg,#231f25 0 17%,#ead7ad 17% 27%,#43393a 27% 38%,#bd4026 38% 46%)'}
].map(Object.freeze);
if(typeof module!=='undefined'&&module.exports)module.exports=Object.freeze(skins);
else window.TankSkins=Object.freeze(skins);
})();
