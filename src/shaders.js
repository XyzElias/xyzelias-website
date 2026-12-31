export const COMMON = /* glsl */ `
precision highp float;
uniform float uNight,uTime,uFar; uniform int uLn; uniform vec4 uL[8]; uniform vec3 uLc[8]; uniform vec4 uDisc; uniform vec3 uSk[6],uSn[3],uTint;
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
vec3 skyBase(float y){
  float h=clamp(y,0.,1.);
  vec3 d=mix(uSk[0],uSk[1],smoothstep(0.,.20,h));d=mix(d,uSk[2],smoothstep(.12,.48,h));d=mix(d,uSk[3],smoothstep(.40,.85,h));
  vec3 n=mix(uSk[4],uSk[5],smoothstep(0.,.55,h));
  return mix(d,n,uNight);
}
vec3 haze(vec3 c,vec3 wp){float l=length(wp-cameraPosition);vec3 d=(wp-cameraPosition)/l;float f=1.-exp(-pow(l/uFar,2.));f=max(f,smoothstep(-74.,-92.,wp.y)*.9);return mix(c,skyBase(d.y+.02),f);}
vec3 lamps(vec3 wp,vec3 N){vec3 a=vec3(0);for(int i=0;i<8;i++){if(i>=uLn)break;vec3 r=uL[i].xyz-wp;float d2=dot(r,r);a+=uLc[i]*uL[i].w*(.35+.65*max(dot(N,r*inversesqrt(d2+.01)),0.))/(1.+d2*.22);}return a;}
`;
export const boxVS = /* glsl */ `
attribute vec3 iP,iS,iC; attribute vec4 iA,iM; attribute vec2 iL; uniform float uTime,uCx,uAny; uniform vec4 uPtr,uRip[3]; varying vec3 vN,vW,vC,vQ,vS,vF; varying vec4 vA; varying float vE;
// iM.xy = anchor of the whole object, iL = (amount, surface): everything sharing an anchor moves as one rigid piece
float lift(vec2 b){
  if(uAny<.5||iL.x<.001)return 0.;
  float d=length(b-uPtr.xz),v=uPtr.w*.55*exp(-d*d*.06)*step(abs(iL.y-uPtr.y),.5);
  for(int i=0;i<3;i++){float t=uRip[i].w,r=length(b-uRip[i].xz)-t*15.;v+=step(abs(iL.y-uRip[i].y),.5)*cos(r*.55)*exp(-r*r*.05)*.6*exp(-t*1.25);}
  return v*iL.x;
}
void main(){
  vec3 s=iS,p=iP; if(iM.w>.5&&iM.w<1.5){p.y+=lift(iM.xy)+iL.x*.14*sin(uTime*.55+iM.x*.13+iM.y*.21)*smoothstep(104.,92.,iM.y);p.y-=24.*pow(smoothstep(36.,84.,abs(iM.x-uCx)),1.6);}
  else if(iM.w>2.5)p.y+=lift(iM.xy);
  else if(iM.w>1.5)p.y+=sin(uTime*.6+iP.x*1.7+iP.z)*.35;
  vec4 w=modelMatrix*vec4(p+position*s,1.); vW=w.xyz; vN=mat3(modelMatrix)*normal; vF=normal; vC=iC; vQ=position; vS=s; vA=iA; vE=iM.z; gl_Position=projectionMatrix*viewMatrix*w;
}`;
export const depthFS = 'void main(){gl_FragColor=vec4(1.);}';
export const boxFS =
  COMMON +
  /* glsl */ `
uniform sampler2DShadow uSh,uSd; uniform mat4 uShM,uSdM; uniform float uDx; uniform vec4 uDy; uniform vec3 uKey; uniform float uTx,uRecv; varying vec3 vN,vW,vC,vQ,vS,vF; varying vec4 vA; varying float vE;
float tap(sampler2DShadow m,mat4 M,float x,vec3 N){
  vec4 q=M*vec4(vW+N*.07,1.);vec3 c=q.xyz*.5+.5;vec2 e=abs(q.xy);float f=smoothstep(1.,.85,max(e.x,e.y));if(f<=0.)return 1.;c.z-=.0008;
  float s=texture(m,c+vec3(-.7,-.3,0)*x)+texture(m,c+vec3(.7,.3,0)*x)+texture(m,c+vec3(-.3,.7,0)*x)+texture(m,c+vec3(.3,-.7,0)*x);return mix(1.,s*.25,f);
}
float tap2(vec3 N){
  vec3 c=(uSdM*vec4(vW+N*.07,1.)).xyz*.5+.5;if(any(lessThan(c.xy,vec2(0.)))||any(greaterThan(c.xy,vec2(1.))))return 1.;c.z-=.0008;
  return .5*(texture(uSd,c+vec3(-.6,-.3,0)*uDx)+texture(uSd,c+vec3(.6,.3,0)*uDx));
}
float shade(vec3 N,float nl){if(nl<=0.||uRecv<.5)return 1.;float s=tap(uSh,uShM,uTx,N);if(s<.01)return s;vec2 q=(uSdM*vec4(vW,1.)).xy;return any(lessThan(q,uDy.xy))||any(greaterThan(q,uDy.zw))?s:min(s,tap2(N));}
void main(){
  vec3 N=normalize(vN),a=abs(vF),Q=vQ+vec3(0,.5,0); float far=length(vW-cameraPosition);
  // A soft, bright bevel instead of textures
  vec3 D=(.5-abs(Q))*vS; float e=a.y>.5?min(D.x,D.z):a.x>.5?min(D.y,D.z):min(D.x,D.y); float aa=fwidth(e)+.0001,bev=(1.-smoothstep(.03,.03+max(aa,.035),e))*smoothstep(60.,14.,far);
  float nl=max(dot(N,uKey),0.),sh=nl>0.?shade(N,nl):0.;
  float ao=1.; if(vF.y>.5){vec4 g=vec4((.5-Q.x)*vS.x,(.5+Q.x)*vS.x,(.5-Q.z)*vS.z,(.5+Q.z)*vS.z);vec4 k=clamp(vA,0.,1.5)*exp(-g*1.5)*.34;ao=(1.-k.x)*(1.-k.y)*(1.-k.z)*(1.-k.w);}
  else ao=mix(.58,1.,exp(vQ.y*vS.y*.30)); if(uRecv<.5)ao=1.;
  vec3 up=mix(vec3(.60,.57,.70),vec3(.36,.39,.60),uNight),sd=mix(vec3(.74,.62,.72),vec3(.43,.43,.62),uNight),key=mix(vec3(.46,.38,.26),vec3(.13,.17,.28),uNight);
  vec3 amb=mix(mix(sd,sd*1.12,abs(N.x)),N.y>0.?up:sd*.62,N.y*N.y); vec3 l=(amb*ao+key*nl*1.35*sh)*uTint+lamps(vW,N)*ao;
  vec3 base=mix(vC,vec3(.68,.66,1.)*dot(vC,vec3(.33,.45,.22)),.42*uNight);vec3 c=base*l; c+=bev*(.03+.06*c); c=mix(c,vC*(1.02+.06*N.y),vE); gl_FragColor=vec4(haze(c,vW),1.);
}`;
export const skyFS =
  COMMON +
  /* glsl */ `
uniform float uAur; varying vec3 vD;
void main(){
  vec3 d=normalize(vD),c=skyBase(d.y); vec2 q=d.xy/max(-d.z,.12);
  // One clean sun, and the moon at night
  float r=length(q-uDisc.xy)/uDisc.z,px=fwidth(r); vec3 sun=mix(uSn[0],uSn[1],smoothstep(-1.,1.,(q.y-uDisc.y)/uDisc.z));
  float day=1.-smoothstep(.15,.6,uNight); c+=uSn[2]*exp(-r*1.15)*day*step(1.,r)*.9; c=mix(c,sun,(1.-smoothstep(1.-px,1.+px,r))*day);
  if(uNight>.02){
    vec2 g=q*30.,i=floor(g),f=fract(g)-.5;float k=h1(i);vec2 o=(vec2(h1(i+3.1),h1(i+7.7))-.5)*.7;float s=step(.80,k)*smoothstep(.055+.06*(k-.8)*4.,.02,length(f-o));c+=s*vec3(.80,.86,1.)*uNight*(.55+.3*sin(uTime*(.5+k*2.)+k*90.))*smoothstep(-.02,.22,d.y);
    if(uAur>.01){float a=0.;for(int n=0;n<2;n++){float fk=float(n),x=q.x*1.3+fk*1.9,y=q.y-(.20+.17*fk+.09*sin(x*1.9+uTime*.10+fk)+.05*sin(x*4.3-uTime*.07));a+=smoothstep(-.03,.05,y)*exp(-max(y,0.)*(4.2+2.*fk))*(.6+.4*vn(vec2(x*5.+uTime*.10,fk*9.)))*(1.-.35*fk);}c+=a*uAur*mix(vec3(.10,.60,.54),vec3(.36,.30,.62),clamp(q.y*1.2,0.,1.))*.5;}
    vec2 m=(q-vec2(uDisc.x>.01?.10:-.46,.33))/.055;float mr=length(m),mp=fwidth(mr);c=mix(c,vec3(.93,.93,1.),(1.-smoothstep(1.-mp,1.+mp,mr))*uNight);c+=vec3(.10,.11,.18)*exp(-mr*.8)*uNight*step(1.,mr);
  }
  gl_FragColor=vec4(c+(h1(gl_FragCoord.xy)-.5)/190.,1.);
}`;
export const plainVS = 'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
