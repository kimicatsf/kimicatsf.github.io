// Offline diffuse visibility baker. Input consists of indexed triangles
// and oriented surface samples in world metres. No native code runs in
// the game. All queries are independent and use the same cosine sequence.
#include <algorithm>
#include <atomic>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <thread>
#include <string_view>
#include <vector>

using std::max;
using std::min;
using std::vector;

struct Vec {
  float x,y,z;
  float axis(int i) const {return i==0?x:i==1?y:z;}
  Vec operator+(Vec b) const {return {x+b.x,y+b.y,z+b.z};}
  Vec operator-(Vec b) const {return {x-b.x,y-b.y,z-b.z};}
  Vec operator*(float t) const {return {x*t,y*t,z*t};}
  float dot(Vec b) const {return x*b.x+y*b.y+z*b.z;}
  Vec cross(Vec b) const {return {y*b.z-z*b.y,z*b.x-x*b.z,x*b.y-y*b.x};}
  Vec unit() const {return *this*(1.0f/std::sqrt(max(1.e-16f,dot(*this))));}
};

struct Sample {Vec pos,n;};
struct Face {uint32_t a,b,c;};
struct Ray {Vec o,v,inv;};
struct Tri {
  Vec a,u,v,mid,lo,hi;
  float intersect(const Ray& ray, float limit) const {
    Vec p=ray.v.cross(v);
    float det=u.dot(p);
    if(std::abs(det)<1.e-8f) return limit;
    float r=1.f/det;
    Vec d=ray.o-a;
    float s=d.dot(p)*r;
    if(s<0||s>1) return limit;
    Vec q=d.cross(u);
    float t=ray.v.dot(q)*r;
    if(t<0||s+t>1) return limit;
    float h=v.dot(q)*r;
    return h>.003f&&h<limit?h:limit;
  }
};
Vec lower(Vec a,Vec b){return {min(a.x,b.x),min(a.y,b.y),min(a.z,b.z)};}
Vec upper(Vec a,Vec b){return {max(a.x,b.x),max(a.y,b.y),max(a.z,b.z)};}

struct Cell {
  Vec lo={1e7,1e7,1e7},hi={-1e7,-1e7,-1e7};
  int start=0,count=0,left=-1,right=-1,axis=0;
  bool hits(const Ray& r,float limit) const {
    float a=0,b=limit;
    for(int i=0;i<3;i++){
      float x=(lo.axis(i)-r.o.axis(i))*r.inv.axis(i);
      float y=(hi.axis(i)-r.o.axis(i))*r.inv.axis(i);
      a=max(a,min(x,y)); b=min(b,max(x,y));
    }
    return a<=b;
  }
};

struct Index {
  vector<Tri> triangles;
  vector<Cell> cells;

  int build(int a,int b){
    int slot=int(cells.size());
    cells.emplace_back();
    Cell box;
    Vec lo=box.lo,hi=box.hi;
    for(int i=a;i<b;i++){
      const auto& face=triangles[i];
      box.lo=lower(box.lo,face.lo);
      box.hi=upper(box.hi,face.hi);
      lo=lower(lo,face.mid);hi=upper(hi,face.mid);
    }
    if(b-a<=6){
      box.start=a;box.count=b-a;
    }else{
      Vec d=hi-lo;
      int axis=d.x>d.y?0:1;
      if(d.z>d.axis(axis))axis=2;
      const int mid=(a+b)/2;
      auto origin=triangles.begin();
      std::nth_element(origin+a,origin+mid,origin+b,[axis](const Tri& x,const Tri& y){
        return x.mid.axis(axis)<y.mid.axis(axis);
      });
      box.axis=axis;
      box.left=build(a,mid);
      box.right=build(mid,b);
    }
    cells[slot]=box;
    return slot;
  }

  float trace(int i,const Ray& ray,float limit) const {
    const Cell& c=cells[i];
    if(!c.hits(ray,limit))return limit;
    if(c.count){
      for(int j=c.start;j<c.start+c.count;j++)limit=triangles[j].intersect(ray,limit);
      return limit;
    }
    bool order=ray.v.axis(c.axis)>=0;
    float first=trace(order?c.left:c.right,ray,limit);
    return trace(order?c.right:c.left,ray,first);
  }
};
float reciprocal(float x) {return std::abs(x)<1.e-8f?std::copysign(1.e8f,x):1.f/x;}

// One square octahedral distance map per light. The centre points down
// and every direction around a lamp is stored once. No singularity at
// its nadir. The configured inner gap steps out of the source housing.
int lamps(const Index& index, const vector<Sample>& sources){
  vector<size_t> offsets;
  size_t total=0;
  for(auto src:sources){
    const int side=int(src.n.z);
    if(side!=32&&side!=64&&side!=128)return 7;
    offsets.push_back(total);
    total+=side*side;
  }
  vector<uint8_t> data(total);
  std::atomic<size_t> next{0};
  auto run=[&](){
    for(;;){
      const size_t j=next.fetch_add(1);
      if(j>=sources.size())break;
      const Vec s=sources[j].n;
      const int side=int(s.z);
      for(int v=0;v<side;v++)for(int u=0;u<side;u++){
        float x=(2*u+1.f)/side-1.f,z=(2*v+1.f)/side-1.f;
        float y=std::abs(x)+std::abs(z)-1.f;
        if(y>0){
          x-=std::copysign(y,x);
          z-=std::copysign(y,z);
        }
        Vec d=Vec{x,y,z}.unit();
        Ray ray={sources[j].pos+d*s.y,d,{reciprocal(d.x),reciprocal(d.y),reciprocal(d.z)}};
        float dist=s.y+index.trace(0,ray,s.x-s.y);
        data[offsets[j]+v*side+u]=uint8_t(std::round(255*std::clamp(dist/s.x,0.f,1.f)));
      }
    }
  };
  vector<std::thread> pool;
  int workers=std::clamp(int(std::thread::hardware_concurrency())-2,1,12);
  for(int i=1;i<workers;i++)pool.emplace_back(run);
  run();
  for(auto& t:pool)t.join();
  return std::fwrite(data.data(),1,total,stdout)==total?0:6;
}

int main(int argc,char** argv){
  if(argc!=2)return 2;
  bool lightMaps=std::string_view(argv[1])=="lamps";
  int rays=std::atoi(argv[1]);
  uint32_t header[3];
  if((!lightMaps&&(rays<=0||rays>4096))||std::fread(header,sizeof(uint32_t),3,stdin)!=3)return 3;
  uint32_t np=header[0],nf=header[1],ns=header[2];
  vector<Vec> p(np);
  vector<Face> f(nf);
  vector<Sample> samples(ns);
  if(std::fread(p.data(),sizeof(Vec),np,stdin)!=np||
     std::fread(f.data(),sizeof(Face),nf,stdin)!=nf||
     std::fread(samples.data(),sizeof(Sample),ns,stdin)!=ns)return 4;
  Index index;
  index.triangles.reserve(nf);
  for(auto face:f){
    if(face.a>=np||face.b>=np||face.c>=np)return 5;
    Vec a=p[face.a],b=p[face.b],c=p[face.c];
    index.triangles.push_back({a,b-a,c-a,(a+b+c)*(1.f/3),lower(a,lower(b,c)),upper(a,upper(b,c))});
  }
  if(!nf)return 5;
  index.build(0,nf);
  if(lightMaps)return lamps(index,samples);
  vector<Vec> hemi;
  for(int i=0;i<rays;i++){
    double a=2.399963229728653*i;
    float r=(i+.5f)/rays;
    hemi.push_back({float(std::cos(a)*std::sqrt(r)),float(std::sin(a)*std::sqrt(r)),std::sqrt(1-r)});
  }
  vector<uint8_t> data(ns);
  std::atomic<uint32_t> next{0};
  auto run=[&](){
    for(;;){
      const uint32_t first=next.fetch_add(128);
      if(first>=ns)break;
      for(uint32_t j=first;j<min(ns,first+128);j++){
        auto& sample=samples[j];
        Vec n=sample.n;
        Vec axis=std::abs(n.y)>.96?Vec{1,0,0}:Vec{0,1,0};
        Vec f=n.cross(axis).unit(),g=n.cross(f);
        Vec origin=sample.pos+n*.018f;
        float blocked=0;
        constexpr float radius=15.f;
        for(Vec d:hemi){
          Vec dir=f*d.x+g*d.y+n*d.z;
          Ray r={origin,dir,{reciprocal(dir.x),reciprocal(dir.y),reciprocal(dir.z)}};
          const float gap=index.trace(0,r,radius);
          if(gap<radius)blocked+=(1-gap/radius)/(1+.46f*gap);
        }
        data[j]=uint8_t(std::round(255*std::clamp(1-blocked/rays,0.f,1.f)));
      }
    }
  };
  int workers=std::clamp(int(std::thread::hardware_concurrency())-2,1,12);
  vector<std::thread> pool;
  for(int i=1;i<workers;i++)pool.emplace_back(run);
  run();
  for(auto& t:pool)t.join();
  return std::fwrite(data.data(),1,ns,stdout)==ns?0:6;
}
