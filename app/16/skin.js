
const pets=['团团','糯糯','酷酷','芽芽','豚豚','吐司','熊仔','米粒','星眠']
const skins=['红帽','兔耳','耳机','小芽','铃铛','面包','熊猫','眼镜','月亮']
const colors=['#668fde','#efabbc','#5e6189','#83bb92','#8da5df','#eab180','#8e9aab','#9294c5','#bf9fe4']
const accents=['#b74424','#ae3f65','#453c8e','#27745e','#215b9a','#8b4a25','#354f41','#4a4b88','#72509a']
const mood=['开心','害羞','委屈','思考','睡觉']
const esc=x=>String(x??'').replace(/[<>&"']/g,k=>'&#'+k.charCodeAt(0)+';')
function vector(s,m){
 const color=colors[s],ink='#30304a'
 const deco=[
 '<path fill="#e84e34" d="M58 49C58 -8 153 -3 155 50Z"/><path fill="#a32d25" d="M57 46Q6 60 53 62L121 48Z"/><path fill="#ffd878" d="M101 14l4 9h10l-8 6 3 10-9-6-9 6 3-10-8-6h10Z"/>',
 '<g fill="#fff7ef" stroke="#e491a1" stroke-width="4"><ellipse cx="73" cy="37" rx="18" ry="34" transform="rotate(-29 73 37)"/><ellipse cx="138" cy="37" rx="18" ry="34" transform="rotate(29 138 37)"/></g><path fill="none" stroke="#ffc6d4" stroke-width="13" stroke-linecap="round" d="M64 18l12 20m73-20-12 20"/>',
 '<path fill="none" stroke="#383051" stroke-width="12" d="M42 92C42 -4 166 -4 166 92"/><g fill="#a37af3" stroke="#3d3158" stroke-width="4"><rect x="29" y="69" width="23" height="45" rx="11"/><rect x="157" y="69" width="23" height="45" rx="11"/></g>',
 '<path fill="#459569" d="M106 39Q60 31 74 9Q110 9 106 39M106 39Q114 -3 143 8Q139 37 106 39"/><ellipse cx="107" cy="39" rx="42" ry="14" fill="#ffce56"/>',
 '<path d="M58 125Q100 146 150 124L109 159Z" fill="#ed5146"/><circle cx="107" cy="149" r="11" fill="#ffbf3e" stroke="#a66d1f" stroke-width="3"/><path d="M103 150h8m-4 0v6" stroke="#9a5e32" stroke-width="3"/>',
 '<path d="M45 93Q20 71 37 47C63 14 159 16 176 51Q188 79 168 86" stroke="#ca7a36" stroke-width="18" fill="none"/><path d="M45 93Q20 71 37 47C63 14 159 16 176 51Q188 79 168 86" stroke="#ffdfac" stroke-width="10" fill="none"/>',
 '<g fill="#30384e"><circle cx="55" cy="41" r="21"/><circle cx="151" cy="41" r="21"/></g><path d="M40 80C32 0 173 0 165 80Q97 12 40 80" fill="#fffdf8"/>',
 '<g stroke="#33304a" stroke-width="4" fill="#ffffff20"><circle cx="78" cy="89" r="22"/><circle cx="132" cy="89" r="22"/><path d="M100 88h10M56 85l-14 -4m113 4 13-4"/></g><path fill="#314578" d="M82 132l23 11 23-11v23l-23-9-23 9Z"/>',
 '<path fill="#7c6bb3" d="M50 58Q88 -32 181 44L189 75Q167 48 142 55Z"/><path stroke="#fff" stroke-width="14" stroke-linecap="round" d="M50 56Q100 33 152 55" fill="none"/><circle cx="185" cy="74" r="12" fill="#ffca47"/>'
 ]
 const eye=x=>m===4||m===1?`<path d="M${x-9} 89q9 ${m===4?8:-13} 18 0" fill="none" stroke="${ink}" stroke-width="4" stroke-linecap="round"/>`:`<ellipse cx="${x+(m===3?3:0)}" cy="${m===3?83:89}" rx="8" ry="10" fill="${ink}"/><circle cx="${x+2}" cy="${m===3?79:85}" r="3.5" fill="white"/>`
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 210 188" width="840" height="752"><ellipse cx="106" cy="171" rx="67" ry="6" fill="#57373314"/>
 <path fill="${color}" d="M127 123Q174 163 183 121Q150 109 171 96Q182 92 190 110Q210 88 207 113Q205 120 194 125Q189 169 121 160Z"/>
 <path fill="${color}" d="M109 30C26 24 16 137 67 156C98 172 157 171 167 121C177 73 152 31 109 30Z"/>
 <ellipse cx="106" cy="135" rx="49" ry="29" fill="#fff9ed"/><g fill="${color}" stroke="#36244625" stroke-width="2"><ellipse rx="13" ry="26" cx="57" cy="123" transform="rotate(-43 57 123)"/><ellipse rx="13" ry="26" cx="153" cy="123" transform="rotate(43 153 123)"/></g>
 <g fill="#ff917f" opacity="${m===1?1:.72}"><ellipse cx="68" cy="105" rx="11" ry="5"/><ellipse cx="142" cy="105" rx="11" ry="5"/></g>${eye(78)}${eye(132)}
 ${m===2?'<path d="M96 114q9-12 18 0" stroke="#322748" stroke-width="4" fill="none"/><path d="M77 100Q61 119 77 118Q92 119 77 100" fill="#c4f1ff"/>':m===3?'<circle fill="#663552" cx="106" cy="106" r="5"/>':m===0?'<path d="M91 100Q106 106 120 100Q106 131 91 100" fill="#962f41"/>':'<path d="M96 103q9 10 18 0" fill="none" stroke="#4a3752" stroke-width="4" stroke-linecap="round"/>'}
 ${deco[s]}</svg>`
}
const bounds=[[6,7,411,400],[421,8,818,409],[851,13,1248,413],[5,407,410,816],[415,425,820,817],[835,423,1249,814],[5,822,413,1229],[419,828,811,1229],[814,819,1242,1232]]
// Homepage only. Clip to each plush silhouette in the sheet's original coordinates.
// Keep white fur and highlights opaque, including on the night theme.
const homeOutlines=[
 'M101 161C98 105 128 51 182 33Q192 16 209 24C270 10 324 47 337 89L328 87Q366 118 371 185C420 139 422 225 343 249Q296 350 192 368C141 374 96 355 79 327C29 329-13 248 67 273C95 237 122 283 100 310Q134 323 119 259L113 233C50 246 43 202 101 161Z',
 'M445 170C455 104 535 9 582 45Q594 57 596 73Q623 67 650 72C657-24 784 29 805 123Q804 153 767 140L754 153Q791 233 739 283Q753 307 736 325C719 418 532 416 482 358C431 356 394 281 474 307C501 262 533 321 504 343Q526 351 529 307Q465 271 489 184Q446 205 445 170Z',
 'M895 150L890 141L902 111C934 50 1037 19 1117 75Q1129 78 1143 116C1196 132 1190 221 1150 229L1154 238Q1167 270 1138 289L1145 334L1157 340C1141 304 1166 260 1192 305C1248 278 1258 338 1180 355C1142 401 1002 413 949 376Q913 362 907 320Q891 308 898 290Q880 267 901 250C849 248 856 165 891 149Z',
 'M164 455C122 472 87 433 127 428Q150 425 166 443C172 412 208 395 197 424Q194 444 172 453L179 466C247 423 289 456 274 483C339 497 384 571 357 653Q374 699 344 713C320 810 143 823 77 742C20 733-6 661 69 686C88 641 128 695 101 723Q135 741 115 678Q96 639 105 600C43 602 93 506 172 470Z',
 'M451 609C436 515 516 446 586 445C670 440 744 522 733 608C801 593 769 663 715 681Q705 735 731 720C709 683 739 638 766 685C830 659 829 730 754 736C705 798 506 818 470 683C412 661 396 595 451 609Z',
 'M866 609C780 511 948 425 1011 446C1110 404 1196 489 1157 565Q1196 652 1146 688Q1155 704 1145 719Q1150 742 1167 736C1142 715 1156 657 1192 697C1257 668 1252 740 1185 751C1135 808 951 813 915 734Q831 738 864 609Z',
 'M84 942C28 908 93 824 152 865Q200 849 245 857C276 806 346 835 331 896Q374 932 358 1001L353 1024Q378 1010 392 1027L361 1034Q381 1046 383 1065L349 1036L335 1058Q371 1091 331 1122C301 1227 149 1231 77 1172C23 1172-17 1100 65 1120C84 1074 126 1125 98 1151Q140 1168 101 1075Q37 1047 84 942Z',
 'M460 972C497 794 755 821 740 1003Q732 1062 706 1091Q697 1157 720 1150C702 1117 722 1067 756 1117C821 1084 816 1156 743 1170C698 1223 538 1232 485 1180L475 1172L463 1132C421 1137 421 1086 442 1074L441 1065L462 1055L477 1062Q449 1025 459 977L452 975L453 970Z',
 'M879 943Q861 915 921 883C979 790 1135 815 1176 921Q1187 946 1179 951L1186 950L1186 959L1196 973L1208 977L1199 993L1201 1012L1184 1008L1165 1015L1163 996L1153 983L1170 978L1176 950Q1164 933 1121 933Q1151 971 1123 997Q1138 1041 1118 1097Q1125 1143 1148 1133C1120 1095 1155 1050 1180 1099C1244 1065 1252 1140 1173 1151C1132 1206 1078 1208 986 1204C882 1233 817 1120 855 1053Q834 997 879 943Z'
]
function drawSprite(ctx,k,x,y,w,h){
 const [l,t,r,b]=bounds[k],rw=r-l,rh=b-t,z=Math.min(w/rw,h/rh)
 const left=x+(w-rw*z)/2,top=y+(h-rh*z)/2
 if(ctx.canvas?.closest?.('#pet') && typeof Path2D==='function'){
  ctx.clearRect(x,y,w,h)
  ctx.save()
  ctx.translate(left-l*z,top-t*z)
  ctx.scale(z,z)
  ctx.clip(new Path2D(homeOutlines[k]))
  ctx.drawImage(sheet,l,t,rw,rh,l,t,rw,rh)
  ctx.restore()
 }else ctx.drawImage(sheet,l,t,rw,rh,left,top,z*rw,z*rh)
}
function portrait(o,m=0,cl=''){
 return `<span class="portrait ${cl} move${m}" role="img" aria-label="${skins[o.s]}江豚·${mood[m]}">${o.vector?vector(o.s,m):`<canvas data-sprite="${o.s}" width="480" height="480"></canvas>`}</span>`
}
function paintPets(){
 for(const c of document.querySelectorAll('canvas[data-sprite]'))drawSprite(c.getContext('2d'),+c.dataset.sprite,0,0,c.width,c.height)
}
function emblem(m){
const f=['<path d="M21 1l5 14 15 1-12 9 4 15-12-9-13 9 4-15-12-9 15-1Z" fill="#f8b336"/>','<path d="M21 38C-24 9 14 -7 21 12C29 -7 66 9 21 38" fill="#e67085"/>','<path d="M21 1Q-9 39 21 41Q50 39 21 1" fill="#65b9f0"/><path d="M14 22q-4 8 2 10" fill="none" stroke="#fff" stroke-width="3"/>','<g fill="#65749f"><circle cx="7" cy="36" r="3"/><circle cx="14" cy="26" r="5"/><circle cx="27" cy="12" r="11"/></g>','<path d="M30 2A20 20 0 1 0 41 28Q12 34 30 2" fill="#e5ad2b"/>']
return `<svg viewBox="0 0 42 42" class=spark aria-hidden="true">${f[m]}</svg>`
}

