import * as THREE from 'three';

const TAU = Math.PI * 2;
const polar = (a, r) => [500 + Math.sin(a) * r, 500 - Math.cos(a) * r];

// 以千分之一币径为图纸单位。金线、山体和松林共用同一套模具，翻转后才看见逐日的记录。
export function drawFace(c, book, back = false, landscape = book.enamel) {
  c.save();
  c.scale(.001, .001);
  c.lineJoin = c.lineCap = 'round';
  function gradient(g, inks) {
    inks.forEach((ink, i) => g.addColorStop(i / (inks.length - 1), ink));
    return g;
  }
  const gold = gradient(c.createLinearGradient(55, 220, 945, 780),
    ['#a3672a','#f4cf83','#ffe9aa','#dea052','#f8d991','#ad6c20','#f8d487']);
  const ink = '#091d2c';
  const enamel = gradient(c.createLinearGradient(145, 150, 505, 955), ['#154045','#0d3040','#031829']);
  function paint(p, fill, edge, width) {
    if (fill) { c.fillStyle = fill; c.fill(p); }
    if (edge) { c.strokeStyle = edge; c.lineWidth = width; c.stroke(p); }
    return p;
  }
  function circle(r, fill, edge, width, x = 500, y = 500) {
    const p = new Path2D();
    p.arc(x, y, r, 0, TAU);
    return paint(p, fill, edge, width);
  }
  function path(d, fill, edge, width = 2) {
    return paint(new Path2D(d), fill, edge, width);
  }
  function mark(x, y, radius, color = gold) {
    c.save();
    c.translate(x, y);
    c.scale(radius / 10, radius / 10);
    path('M0 -12 Q1 -1 9 0 Q1 1 0 12 Q-1 1 -9 0 Q-1 -1 0 -12Z',color);
    c.restore();
  }
  function line(a, b, color = gold, weight = 2) {
    c.beginPath();
    c.moveTo(...a); c.lineTo(...b);
    c.lineWidth = weight; c.strokeStyle = color; c.stroke();
  }
  function label(s, size, x, y, color, letter = 0) {
    c.fillStyle = color;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = size + 'px Baskerville, Georgia, "Times New Roman", serif';
    c.letterSpacing = letter + 'px';
    c.fillText(s, x + letter / 2, y);
  }
  function annual() {
    const days = book.days;
    const step = TAU / days.length;
    const peak = Math.max(1,...days.map(d => d.weight));
    circle(435, enamel);
    for (const r of [204,210,296,318,365,386]) circle(r,null,gold,r===204 ? 3 : 1);
    // 星环中的章落在对应日期的内环。
    const stars=new Map();
    for(const {date} of book.badges)stars.set(date,(stars.get(date)||0)+1);
    days.forEach((day,i) => {
      const a = (i+.5)*step, level = Math.sqrt(day.weight/peak);
      line(polar(a,321),polar(a,day.observed?330+level*51:325),day.observed ? gold:'#6c746c',day.observed?2.8:1.75);
      const count=stars.get(day.date)||0;
      if(count)mark(...polar(a,308),Math.min(7,3.5+count),'#ffde97');
      else if (day.both) circle(2,'#a4e1cc',null,0,...polar(a,308));
      if (day.day !== 1) return;
      const start = i*step;
      line(polar(start,389),polar(start,426),gold,3);
      c.save();
      const b = start + days.filter(d => d.month===day.month).length * step / 2;
      c.translate(...polar(b,408)); c.rotate(b);
      label(String(day.month).padStart(2,'0'),30,0,1,'#ffdc92',2);
      c.restore();
    });
    for (let j=0; j<22; j++) {
      const p = new Path2D();
      for (let i=0; i<=500; i++) {
        const a = TAU*i/500;
        p.lineTo(...polar(a,253 + 34*Math.sin(a*18+j*TAU/22) + 4*Math.cos(a*6)));
      }
      paint(p,null,gold,1.15);
    }
    mark(500,385,33,'#efbd75');
    mark(435,391,10,'#efbd75');
    mark(565,391,10,'#efbd75');
    label(book.year,133,500,489,gold,-4);
    label(book.totals.observedDays + (book.totals.observedDays===1?' DAY':' DAYS'),29,500,592,gold,5);
    path('M393 554 H607 M428 625 H572', null, gold, 2);
    mark(500,652,11,'#efbd75');
  }
  const alloy = gradient(c.createConicGradient(-.1,500,500),
    ['#b27c30','#f5d999','#fff4db','#dfa042','#744218','#c1852e','#ffe292','#fff9e4','#dc9a45','#8b5626','#fbd88f','#b27c30']);
  circle(499,alloy);
  circle(495,null,'#58300e',2);
  circle(490,null,'#fff4d3',2);
  circle(486,null,'#7f4716',2);
  circle(481,enamel,gold,7);
  c.save();
  c.clip(circle(437));
  if (back) annual();
  else landscape(c);
  c.restore();
  for (const r of [433,441,473,479,494]) circle(r,null,gold,r===433 ? 6:2);
  for (let i=0; i<144; i++) {
    const a = i * TAU/144;
    if (i % 12 === 0) mark(...polar(a,457),12,'#ffdc92');
    else if (i%12!==1 && i%12!==11) circle(3.7,gold,null,0,...polar(a,457));
  }
  // 沿外缘加细密扭索，映出两侧的高光。
  for (let i=0; i<240; i++) {
    const a = i * TAU / 240;
    line(polar(a,482),polar(a+.014,489),'#552c16',3);
    line(polar(a+.007,482),polar(a+.021,489),alloy,3);
  }
  circle(479,null,alloy,5);
  circle(437,null,'#633916',2);
  circle(440,null,alloy,4);
  // 透明釉层的漫反光和圆边遮蔽也留在平面压印中。
  c.clip(circle(433));
  const dome = gradient(c.createRadialGradient(500,500,368,500,500,434),
    ['#000f1c00','#000f1c12','#000f1c28','#000f1c72']);
  circle(437,dome);
  const glaze = gradient(c.createLinearGradient(156,226,812,798),
    ['#ffffe500','#ffedc229','#ffffe500','#afffff08','#efffff00','#fff3c61c','#fff3c600']);
  circle(437,glaze);
  c.restore();
}
// 旋压的币边由多道同心圆和 200 个凹齿构成，截面法向随转动反射两侧柔光箱。
function turnedEdge() {
  const profile = [[.957,.063],[.962,.069],[.985,.071],[.996,.063],[1,.055],[1,.049],[.995,.045],[.994,.039]];
  profile.push(...profile.slice().reverse().map(([r,z])=>[r,-z]));
  const vertices = [], indices = [];
  const n = 800;
  for (const [j,[r,z]] of profile.entries()) {
    for (let i=0; i<n; i++) {
      const radius = r - (Math.abs(z)<.04 && i%4===0 ? .007:0);
      const a = TAU*i/n;
      vertices.push(Math.cos(a)*radius,Math.sin(a)*radius,z);
      if (!j) continue;
      const p = (j-1)*n+i, q = (j-1)*n+(i+1)%n;
      indices.push(p,p+n,q, q,p+n,q+n);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

const vertexShader = `
varying vec3 n, t, b;
varying vec2 p;
void main(){
  n = normalMatrix*normal;
  t = normalMatrix[0];
  b = normalMatrix[1];
  p = position.xy * .5 + .5;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
}`;

// 金属填线微微高于釉面。根据附近四点的色差重建浮雕的法向，兼顾釉面与金属的反射。
const fragmentShader = `
varying vec3 n, t, b;
varying vec2 p;
uniform float glow;
uniform sampler2D plate;
float brass(vec3 c) { return smoothstep(.04,.2,c.r-c.b); }
float sampleHeight(vec2 uv) { return brass(texture2D(plate,uv).rgb); }
void main() {
  vec3 normal = normalize(n);
  vec3 base = vec3(.98,.77,.43);
  float metal = 1.;
  #ifdef COLOURED
    base = texture2D(plate,p).rgb;
    metal = brass(base);
    vec2 d = vec2(.00115,0.);
    vec2 slope = vec2(sampleHeight(p-d)-sampleHeight(p+d),sampleHeight(p-d.yx)-sampleHeight(p+d.yx));
    normal = normalize(normal + t*(.38*slope.x + .15*(p.x-.5)) + b*(.38*slope.y + .15*(p.y-.5)));
  #endif
  vec3 ray = reflect(vec3(0.,0.,-1.),normal);
  float light = dot(ray,vec3(.79,-.46,.12)) + glow*.21;
  float line = exp(-30.*pow(abs(light+.35),2.)) + exp(-54.*pow(abs(light-.52),2.));
  float side = smoothstep(.48,.97,abs(ray.y));
  float spec = pow(max(0.,dot(ray,normalize(vec3(-.56,.41,.76)))),18.);
  float v = .91 + .09*ray.z + .23*side + .36*line - .2*exp(-88.*light*light);
  vec3 color = base * mix(.97+.025*line,v,metal);
  color += vec3(1.,.96,.81) * ((.04 + metal*.19)*spec + (.02 + .12*metal)*line);
  #ifndef COLOURED
    float angular = dot(t.xy,p-.5) - .42*dot(b.xy,p-.5);
    float stipple = .66 + .38*line + .38*side + .16*sin(angular*17.) + .15*sin(angular*5.);
    float band = .6 + .4*smoothstep(0.,.65,normal.z);
    color = vec3(.97,.66,.29)*stipple*band + vec3(1.,.96,.83)*(.26*line+.45*spec+.27*side);
    color += vec3(.99,.86,.62)*.3*max(.0,normal.z);
  #endif
  gl_FragColor = vec4(color,1.);
}`;

export function createCoin(canvas, book, landscape = book.enamel) {
  const renderer = new THREE.WebGLRenderer({canvas, antialias:true, alpha:true});
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1.06,1.06,1.06,-1.06,.1,10);
  camera.position.z = 4;
  const coin = new THREE.Group();
  const glow = { value:0 };
  scene.add(coin);
  const face = new THREE.CircleGeometry(.96,240);
  const edge = turnedEdge();
  const rim = new THREE.Mesh(edge, new THREE.ShaderMaterial({vertexShader,fragmentShader,uniforms:{glow}}));
  coin.add(rim);
  for (const reverse of [false,true]) {
    const matrix = document.createElement('canvas');
    matrix.width = matrix.height = 1536;
    const ctx = matrix.getContext('2d');
    ctx.scale(matrix.width,matrix.height);
    drawFace(ctx,book,reverse,landscape);
    const plate = new THREE.CanvasTexture(matrix);
    plate.anisotropy = Math.min(4,renderer.capabilities.getMaxAnisotropy());
    const pane = new THREE.Mesh(face,new THREE.ShaderMaterial({
      vertexShader, fragmentShader, defines:{COLOURED:1}, uniforms:{plate:{value:plate},glow},
    }));
    pane.position.z = reverse ? -.064:.064;
    pane.rotation.y = reverse ? Math.PI:0;
    coin.add(pane);
  }
  function render(y=0,x=0,value=0) {
    const size = Math.min(1024,Math.round((canvas.clientWidth || 384) * Math.max(2,window.devicePixelRatio)));
    if (canvas.width!==size || canvas.height!==size) renderer.setSize(size,size,false);
    coin.rotation.set(x,y,0,'YXZ');
    glow.value = value;
    renderer.render(scene,camera);
  }
  function dispose() {
    for (const {material} of coin.children) {
      material.uniforms.plate?.value.dispose();
      material.dispose();
    }
    face.dispose();
    edge.dispose();
    renderer.dispose();
  }
  return {render,dispose};
}
