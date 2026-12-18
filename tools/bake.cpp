// Offline diffuse light transport for the fixed room. No native code runs in
// the delivered game. Compile with a C++17 compiler through tools/bake.mjs.
#include <algorithm>
#include <atomic>
#include <cassert>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstdint>
#include <thread>
#include <vector>
#include <chrono>
using namespace std;
struct V {
    float x,y,z;
    V(float f=0):x(f),y(f),z(f){}
    V(float x,float y,float z):x(x),y(y),z(z){}
    float operator[](int i)const{return i==0?x:i==1?y:z;}
    V operator+(V v)const{return {x+v.x,y+v.y,z+v.z};}
    V operator-(V v)const{return {x-v.x,y-v.y,z-v.z};}
    V operator*(V v)const{return {x*v.x,y*v.y,z*v.z};}
    V operator*(float s)const{return {x*s,y*s,z*s};}
    V& operator+=(V v){return *this=*this+v;}
    float peak()const{return max(x,max(y,z));}
};
float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}
V cross(V a,V b){return {a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x};}
V unit(V a){return a*(1.f/sqrtf(max(1e-20f,dot(a,a))));}
V lo(V a,V b){return {min(a.x,b.x),min(a.y,b.y),min(a.z,b.z)};}
V hi(V a,V b){return {max(a.x,b.x),max(a.y,b.y),max(a.z,b.z)};}
struct Light{V c,u,v,power;float radius;};
struct Vertex{V p,n;float u,v;};
struct Face{int a,b,c; V albedo;};
struct Tri{V a,e,f,mid;int face;};
struct Texel{V p,n;};
struct Bounds{
    V l=V(1e8f),h=V(-1e8f);
    void add(V p){l=lo(l,p);h=hi(h,p);}
    void add(Bounds b){l=lo(l,b.l);h=hi(h,b.h);}
    float area()const{V s=h-l;return s.x*s.y+s.x*s.z+s.y*s.z;}
    inline bool test(V p,V inv,float limit)const{
        V a=(l-p)*inv,b=(h-p)*inv;
        V n=lo(a,b),f=hi(a,b);
        return min(limit,min(f.x,min(f.y,f.z)))>=max(0.f,max(n.x,max(n.y,n.z)));
    }
};
struct Node{Bounds box;int start,count,axis;};
struct Hit{float t,u,v;int id=-1;};
vector<Vertex> verts;
vector<Light> lights;
vector<Face> faces;
vector<Tri> tris;
vector<Node> bvh;
vector<Texel> tex;
vector<float> occlusion;
int W,H,split;

void build(int nodeId,int start,int end){
    auto &node=bvh[nodeId];
    Bounds centers;
    for(int i=start;i<end;i++){
        Tri &t=tris[i];centers.add(t.mid);
        node.box.add(t.a);node.box.add(t.a+t.e);node.box.add(t.a+t.f);
    }
    node.start=start;node.count=end-start;
    if(node.count<=4)return;
    // 12-bin surface area heuristic, useful for the thin cabinet shells.
    constexpr int B=12;
    float best=1e30f,cut=0;int axis=0;
    for(int k=0;k<3;k++){
        float l=centers.l[k],r=centers.h[k];
        if(r-l<1e-6f)continue;
        Bounds bins[B],left,right;int counts[B]={0},lc=0,rc=0;
        float costs[B]={0};
        for(int j=start;j<end;j++){
            auto &t=tris[j];int b=clamp(int((t.mid[k]-l)*B/(r-l)),0,B-1);
            counts[b]++;bins[b].add(t.a);bins[b].add(t.a+t.e);bins[b].add(t.a+t.f);
        }
        for(int i=0;i<B-1;i++){
            left.add(bins[i]);lc+=counts[i];costs[i]+=lc*left.area();
            right.add(bins[B-1-i]);rc+=counts[B-1-i];costs[B-2-i]+=rc*right.area();
        }
        for(int i=0;i<B-1;i++)if(costs[i]<best){
            best=costs[i];cut=l+(r-l)*(i+1)/B;axis=k;
        }
    }
    int mid=int(partition(tris.begin()+start,tris.begin()+end,
        [=](const Tri&t){return t.mid[axis]<cut;})-tris.begin());
    if(mid==start||mid==end)mid=(start+end)/2;
    int child=bvh.size();node.count=0;node.axis=axis;node.start=child;
    bvh.resize(child+2);build(child,start,mid);build(child+1,mid,end);
}

template<bool any> inline bool shoot(V p,V d,Hit &hit) {
    int stack[80],s=0;stack[s++]=0;
    V inv(1.f/(d.x+1e-22f),1.f/(d.y+1e-22f),1.f/(d.z+1e-22f));
    while(s){
        const Node &n=bvh[stack[--s]];
        if(!n.box.test(p,inv,hit.t))continue;
        if(!n.count){
            int near=d[n.axis]<0;
            stack[s++]=n.start+1-near;stack[s++]=n.start+near;
            continue;
        }
        for(int j=n.start;j<n.start+n.count;j++){
            const Tri &tri=tris[j];
            V q=cross(d,tri.f);
            float det=dot(q,tri.e);
            if(fabsf(det)<1e-11f)continue;
            V r=p-tri.a;float a=dot(q,r)/det;
            if(a<0||a>1)continue;
            V b=cross(r,tri.e);
            float c=dot(b,d)/det;
            if(c<0||c+a>1)continue;
            float t=dot(b,tri.f)/det;
            if(t>.00008f&&t<hit.t){
                if constexpr(any)return true;
                hit={t,a,c,tri.face};
            }
        }
    }
    return hit.id>=0;
}
uint32_t hash32(uint32_t a){
    a^=a>>16;a*=0x7feb352d;a^=a>>15;a*=0x846ca68b;a^=a>>16;return a;
}
float noise(uint32_t id){return (hash32(id)>>8)*(1.f/16777216);}
float fract(float x){return x-floorf(x);}
constexpr float tau=6.28318530718f;
V basis(V n){return unit(cross(n,fabsf(n.y)<.9f?V(0,1,0):V(1,0,0)));}
template<typename Fn>void parallelFor(int n,Fn func){
    atomic_int cursor{0};vector<thread>threads;
    const int num=clamp(int(thread::hardware_concurrency())-1,1,8);
    for(int t=0;t<num;t++)threads.emplace_back([&](){
        for(;;){
            int i=cursor.fetch_add(128);if(i>=n)break;
            for(int j=i;j<min(n,i+128);j++)func(j);
        }
    });
    for(auto &t:threads)t.join();
}
int indexOf(const Vertex&a){return int(a.v+.5f)*W+int(fabsf(a.u)+.5f);}
void raster(){
    for(const auto &a:verts)if(a.u<0)tex[indexOf(a)]={a.p,a.n};
    for(const auto&face:faces){
        auto &a=verts[face.a],&b=verts[face.b],&c=verts[face.c];
        if(a.u<0)continue;
        V A(a.u,a.v,0),B(b.u,b.v,0),C(c.u,c.v,0);
        V ab=B-A,ac=C-A;
        float det=ab.x*ac.y-ab.y*ac.x;
        if(fabsf(det)<.00001f)continue;
        V mn=lo(A,lo(B,C)),mx=hi(A,hi(B,C));
        for(int y=int(mn.y);y<=int(mx.y+.005f);y++)
        for(int x=int(mn.x);x<=int(mx.x+.005f);x++){
            float u=((x-A.x)*ac.y-(y-A.y)*ac.x)/det;
            float v=(ab.x*(y-A.y)-ab.y*(x-A.x))/det;
            if(u<-.00015f||v<-.00015f||u+v>1.00015f)continue;
            float w=1-u-v;
            tex[x+y*W]={a.p*w+b.p*u+c.p*v,unit(a.n*w+b.n*u+c.n*v)};
        }
    }
}
V gather(const vector<V>&colors,const Hit &hit){
    const Face &f=faces[hit.id];
    const auto &a=verts[f.a],&b=verts[f.b],&c=verts[f.c];
    float w=1-hit.u-hit.v;
    if(a.u<0)
        return (colors[indexOf(a)]*w+colors[indexOf(b)]*hit.u+colors[indexOf(c)]*hit.v)*f.albedo;
    int x=int(a.u*w+b.u*hit.u+c.u*hit.v+.5f),y=int(a.v*w+b.v*hit.u+c.v*hit.v+.5f);
    return colors[y*W+x]*f.albedo;
}

V direct(int id,int samples){
    auto [p,n]=tex[id];
    if(dot(n,n)<.01f)return V();
    p+=n*.00047f;
    V result;
    for(int k=0;k<(int)lights.size();k++){
        const auto &l=lights[k];
        V d=l.c-p;
        bool ball=l.radius<0;
        float r=fabsf(l.radius),dist2=dot(d,d);
        V dir=unit(d);
        V u=l.u,v=l.v;
        float angle=1;
        if(ball){
            if(dot(d,n)<-r)continue;
            u=basis(dir)*r;v=cross(dir,u);
        } else {
            angle=dot(unit(cross(v,u)),dir);
            if(angle<.00001f||dot(d,n)<-fabsf(dot(u,n))-fabsf(dot(v,n)))continue;
        }
        float weight=l.power.peak()*angle/(dist2+r*r);
        int count=clamp(int(.5f+samples*min(.65f,weight*.63f+.026f)),1,samples);
        float a=noise(id*97+k),b=noise(id*133+k+37),sum=0;
        for(int i=0;i<count;i++){
            float x=fract(a+(float)i/count),y=fract(b+.61803398875f*i);
            if(ball){
                float rho=sqrtf(x);x=rho*cosf(tau*y);y=rho*sinf(tau*y);
            }else{x=x*2-1;y=y*2-1;}
            V diff=d+u*x+v*y;
            float dd=dot(diff,diff),dist=sqrtf(dd);
            V L=diff*(1.f/max(.001f,dist));
            float cosN=dot(n,L);
            if(cosN<=0)continue;
            Hit hit{dist-(ball?r*.75f:.0005f)};
            if(!shoot<true>(p,L,hit)){
                float side=ball?1:dot(unit(cross(v,u)),L);
                sum+=cosN*max(0.f,side)/(dd+r*r);
            }
        }
        result+=l.power*(sum/count);
    }
    return result;
}
V bounce(int id,int samples,const vector<V>&light,int pass){
    auto [p,n]=tex[id];
    if(dot(n,n)<.01f)return V();
    V t=basis(n),b=cross(n,t),sum;
    p+=n*.00051f;
    float off=noise(id*3+pass),phase=noise(id*9+pass+11);
    float open=0;
    for(int i=0;i<samples;i++){
        float r=fract(off+(float)i/samples),phi=tau*fract(phase+.61803398875f*i);
        V d=n*sqrtf(1-r)+(t*cosf(phi)+b*sinf(phi))*sqrtf(r);
        Hit hit{14};
        bool found=shoot<false>(p,d,hit);
        if(found)sum+=lo(gather(light,hit),V(2.5f));
        if(!pass){
            sum+=V(.054f,.044f,.033f)*(1.f-expf(-hit.t*3.15f));
            open+=1.f-expf(-hit.t*10.5f);
        }
    }
    if(!pass)occlusion[id]=open/samples;
    return sum*(1.f/samples);
}

// Cross-bilateral filter takes depth and normal discontinuities into account.
// We never smooth small parts across neighbouring, unrelated vertex samples.
void filter(vector<V>&colors,float limit,int radius){
    vector<V>out=colors;
    parallelFor(W*split,[&](int i){
        auto [p,n]=tex[i]; if(dot(n,n)<.1f)return;
        V sum;float weight=0;
        for(int y=-radius;y<=radius;y++)for(int x=-radius;x<=radius;x++){
            int j=i+W*y+x;if(j<0||j>=W*split)continue;
            float c=dot(n,tex[j].n);
            if(c<.92f)continue;
            V d=p-tex[j].p;
            float d2=dot(d,d);
            if(d2>.0036f||fabsf(dot(n,d))>.0025f)continue;
            V diff=colors[i]-colors[j];
            float w=(1.f/(1.f+(x*x+y*y)*.33f))/(1.f+dot(diff,diff)*limit);
            sum+=colors[j]*w;weight+=w;
        }
        if(weight>0)out[i]=sum*(1.f/weight);
    });
    swap(colors,out);
}
void dilate(vector<V>&c){
    vector<uint8_t>valid(W*split);
    for(int i=0;i<W*split;i++)valid[i]=dot(tex[i].n,tex[i].n)>.1f;
    for(int pass=0;pass<2;pass++){
        auto next=valid;
        for(int i=W;i<W*(split-1);i++)if(!valid[i]){
            V a;int k=0;
            for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
                int j=i+W*y+x;if(j>=0&&j<W*split&&valid[j]){a+=c[j];k++;}
            }
            if(k){next[i]=1;c[i]=a*(1.f/k);}
        }
        swap(next,valid);
    }
}
int main(int argc,char**argv){
    auto start=chrono::steady_clock::now();
    auto log=[&](const char*name){
        fprintf(stderr,"%s %.2fs\n",name,chrono::duration<double>(chrono::steady_clock::now()-start).count());
    };
    int samples=argc>1?atoi(argv[1]):64;
    FILE*f=fopen(".build/room.bin","rb");if(!f)return 1;
    float meta[6];if(fread(meta,4,6,f)!=6)return 2;
    W=meta[0];H=meta[1];split=meta[2];
    lights.resize(meta[3]);verts.resize(meta[4]);
    if(fread(lights.data(),sizeof(Light),lights.size(),f)!=lights.size())return 3;
    if(fread(verts.data(),sizeof(Vertex),verts.size(),f)!=verts.size())return 4;
    for(auto&v:verts){v.u=v.u<0?v.u*W+.499f:v.u*W-.5f;v.v=v.v*H-.5f;}
    for(int i=0;i<meta[5];i++){
        float tri[7];if(fread(tri,4,7,f)!=7)return 5;
        int a=tri[0],b=tri[1],c=tri[2];
        faces.push_back({a,b,c,V(tri[3],tri[4],tri[5])});
        if(!tri[6])continue;
        V A=verts[a].p,B=verts[b].p,C=verts[c].p;
        tris.push_back({A,B-A,C-A,(A+B+C)*(1.f/3.f),i});
    }
    fclose(f);
    bvh.reserve(tris.size()*2);bvh.resize(1);build(0,0,tris.size());
    int n=W*H;
    tex.resize(n);raster();log("BVH + raster");
    vector<V> total(n),energy(n),next(n);
    occlusion.resize(n,1.f);
    parallelFor(n,[&](int i){energy[i]=direct(i,samples);});
    filter(energy,38,1);
    total=energy;log("Area lights");
    for(int pass=0;pass<(samples<12?1:2);pass++){
        parallelFor(n,[&](int i){next[i]=bounce(i,max(3,samples/(1+pass)),energy,pass);});
        filter(next,4,2);filter(next,10,1);
        for(int i=0;i<n;i++)total[i]+=next[i];
        swap(next,energy);log("Diffuse bounce");
    }
    // Contact shading preserves millimetre-scale crevices after filtering.
    parallelFor(n,[&](int i){
        float openness=occlusion[i],w=1;
        if(i<W*split)for(int off:{-1,1,-W,W}){
            int j=i+off;
            if(j<0||j>=W*split||dot(tex[i].n,tex[j].n)<.92f)continue;
            V d=tex[i].p-tex[j].p;
            if(dot(d,d)>.00044f)continue;
            openness+=occlusion[j]*.45f;w+=.45f;
        }
        float contact=openness/w;
        total[i]=total[i]*(.19f+.81f*contact);
    });
    dilate(total);
    vector<uint8_t>rgb(n*3);
    // Store an HDR light multiplier in square root space, max irradiance 6.
    for(int i=0;i<n;i++)for(int k=0;k<3;k++)
        rgb[3*i+k]=uint8_t(min(255.f,sqrtf(max(0.f,total[i][k])/6.f)*255+.5f));
    f=fopen(".build/irradiance.raw","wb");if(!f)return 6;
    fwrite(rgb.data(),1,rgb.size(),f);fclose(f);log("Saved");
}
