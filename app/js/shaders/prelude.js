// Metal versions of the GLSL functions, put before every translated shader.
export const PRELUDE = `#include <metal_stdlib>
using namespace metal;
struct tex2D { texture2d<float> t; sampler s; }; struct tex3D { texture3d<float> t; sampler s; }; struct texCube { texturecube<float> t; sampler s; }; struct tex2DA { texture2d_array<float> t; sampler s; }; struct tex2DS { depth2d<float> t; sampler s; };
#define I static inline __attribute__((always_inline))
I float4 tex_(tex2D x, float2 p) { return x.t.sample(x.s, p); } I float4 tex_(tex2D x, float2 p, float b) { return x.t.sample(x.s, p, bias(b)); }
I float4 tex_(tex3D x, float3 p) { return x.t.sample(x.s, p); } I float4 tex_(texCube x, float3 p) { return x.t.sample(x.s, p); } I float4 tex_(tex2DA x, float3 p) { return x.t.sample(x.s, p.xy, uint(p.z + 0.5)); }
I float tex_(tex2DS x, float3 p) { return x.t.sample_compare(x.s, p.xy, p.z); }
I float4 texLod_(tex2D x, float2 p, float l) { return x.t.sample(x.s, p, level(l)); } I float4 texLod_(tex3D x, float3 p, float l) { return x.t.sample(x.s, p, level(l)); } I float4 texLod_(texCube x, float3 p, float l) { return x.t.sample(x.s, p, level(l)); } I float4 texLod_(tex2DA x, float3 p, float l) { return x.t.sample(x.s, p.xy, uint(p.z + 0.5), level(l)); }
I float4 texV_(tex2D x, float2 p) { return texLod_(x, p, 0.0); } I float4 texV_(tex3D x, float3 p) { return texLod_(x, p, 0.0); } I float4 texV_(tex2DA x, float3 p) { return texLod_(x, p, 0.0); }
I float4 texFetch_(tex2D x, int2 p, int l) { return x.t.read(uint2(p), uint(l)); } I float4 texFetch_(tex2DA x, int3 p, int l) { return x.t.read(uint2(p.xy), uint(p.z), uint(l)); } I float4 texFetch_(tex3D x, int3 p, int l) { return x.t.read(uint3(p), uint(l)); }
I int2 texSize_(tex2D x, int l) { return int2(x.t.get_width(l), x.t.get_height(l)); } I int3 texSize_(tex2DA x, int l) { return int3(x.t.get_width(l), x.t.get_height(l), x.t.get_array_size()); }
I float4 texGrad_(tex2D x, float2 p, float2 a, float2 b) { return x.t.sample(x.s, p, gradient2d(a, b)); } I float4 texGrad_(tex2DA x, float3 p, float2 a, float2 b) { return x.t.sample(x.s, p.xy, uint(p.z + 0.5), gradient2d(a, b)); }
template<typename... A> I float2 mk2(A... a) { return float2(a...); } I float2 mk2(float3 a) { return a.xy; } I float2 mk2(float4 a) { return a.xy; } I float2 mk2(float2 a) { return a; }
template<typename... A> I float3 mk3(A... a) { return float3(a...); } I float3 mk3(float4 a) { return a.xyz; } I float3 mk3(float3 a) { return a; }
template<typename... A> I float4 mk4(A... a) { return float4(a...); } I float4 mk4(float4 a) { return a; }
template<typename... A> I int2 mki2(A... a) { return int2(a...); } I int2 mki2(float3 a) { return int2(a.xy); } I int2 mki2(float4 a) { return int2(a.xy); } I int2 mki2(int3 a) { return a.xy; }
template<typename... A> I int3 mki3(A... a) { return int3(a...); } template<typename... A> I int4 mki4(A... a) { return int4(a...); }
template<typename... A> I uint2 mku2(A... a) { return uint2(a...); } template<typename... A> I uint3 mku3(A... a) { return uint3(a...); } template<typename... A> I uint4 mku4(A... a) { return uint4(a...); }
template<typename... A> I bool2 mkb2(A... a) { return bool2(a...); } template<typename... A> I bool3 mkb3(A... a) { return bool3(a...); } template<typename... A> I bool4 mkb4(A... a) { return bool4(a...); }
template<typename... A> I float2x2 mkm2(A... a) { return float2x2(a...); } I float2x2 mkm2(float a) { return float2x2(float2(a, 0), float2(0, a)); }
template<typename... A> I float3x3 mkm3(A... a) { return float3x3(a...); } I float3x3 mkm3(float a) { return float3x3(float3(a, 0, 0), float3(0, a, 0), float3(0, 0, a)); } I float3x3 mkm3(float4x4 m) { return float3x3(m[0].xyz, m[1].xyz, m[2].xyz); }
template<typename... A> I float4x4 mkm4(A... a) { return float4x4(a...); } I float4x4 mkm4(float a) { return float4x4(float4(a, 0, 0, 0), float4(0, a, 0, 0), float4(0, 0, a, 0), float4(0, 0, 0, a)); } I float4x4 mkm4(float3x3 m) { return float4x4(float4(m[0], 0), float4(m[1], 0), float4(m[2], 0), float4(0, 0, 0, 1)); }
template<typename T> I T mod_(T a, T b) { return a - b * floor(a / b); } I float2 mod_(float2 a, float b) { return a - b * floor(a / b); } I float3 mod_(float3 a, float b) { return a - b * floor(a / b); } I float4 mod_(float4 a, float b) { return a - b * floor(a / b); }
template<typename T> I T atan_(T a) { return atan(a); } template<typename T> I T atan_(T a, T b) { return atan2(a, b); }
#define V1(F) I float F##_(float a, float b) { return F(a, b); } I float2 F##_(float2 a, float2 b) { return F(a, b); } I float3 F##_(float3 a, float3 b) { return F(a, b); } I float4 F##_(float4 a, float4 b) { return F(a, b); }
#define V2(F) I float2 F##_(float2 a, float b) { return F(a, float2(b)); } I float3 F##_(float3 a, float b) { return F(a, float3(b)); } I float4 F##_(float4 a, float b) { return F(a, float4(b)); }
#define VI(F) I int F##_(int a, int b) { return F(a, b); } I uint F##_(uint a, uint b) { return F(a, b); } I int2 F##_(int2 a, int2 b) { return F(a, b); }
V1(min) V2(min) VI(min) V1(max) V2(max) VI(max) V1(pow) V1(step)
I float2 step_(float a, float2 b) { return step(float2(a), b); } I float3 step_(float a, float3 b) { return step(float3(a), b); } I float4 step_(float a, float4 b) { return step(float4(a), b); }
#define C1(T) I T clamp_(T x, T a, T b) { return clamp(x, a, b); } 
#define C2(T) I T clamp_(T x, float a, float b) { return clamp(x, T(a), T(b)); } I T smoothstep_(T a, T b, T x) { return smoothstep(a, b, x); } I T smoothstep_(float a, float b, T x) { return smoothstep(T(a), T(b), x); } I T mix_(T a, T b, T k) { return mix(a, b, k); } I T mix_(T a, T b, float k) { return mix(a, b, T(k)); }
C1(float) C1(float2) C1(float3) C1(float4) C1(int) C1(uint) C1(int2) C2(float2) C2(float3) C2(float4)
I int2 clamp_(int2 x, int a, int b) { return clamp(x, int2(a), int2(b)); }
I float smoothstep_(float a, float b, float x) { return smoothstep(a, b, x); } I float mix_(float a, float b, float k) { return mix(a, b, k); }
I float mix_(float a, float b, bool k) { return k ? b : a; } I float2 mix_(float2 a, float2 b, bool2 k) { return select(a, b, k); } I float3 mix_(float3 a, float3 b, bool3 k) { return select(a, b, k); } I float4 mix_(float4 a, float4 b, bool4 k) { return select(a, b, k); }
template<typename T> I auto lt_(T a, T b) { return a < b; } template<typename T> I auto le_(T a, T b) { return a <= b; } template<typename T> I auto gt_(T a, T b) { return a > b; } template<typename T> I auto ge_(T a, T b) { return a >= b; } template<typename T> I auto eq_(T a, T b) { return a == b; } template<typename T> I auto ne_(T a, T b) { return a != b; } template<typename T> I T not_(T a) { return !a; }
template<typename T> I T radians_(T a) { return a * 0.017453292519943295; } template<typename T> I T degrees_(T a) { return a * 57.29577951308232; }
I float3x3 inverse_(float3x3 m) { float3 a = m[0], b = m[1], c = m[2], r0 = cross(b, c), r1 = cross(c, a), r2 = cross(a, b); float d = 1.0 / dot(r2, c); return transpose(float3x3(r0 * d, r1 * d, r2 * d)); }
I float4x4 inverse_(float4x4 m) { float3 a = m[0].xyz, b = m[1].xyz, c = m[2].xyz, d = m[3].xyz; float x = m[0].w, y = m[1].w, z = m[2].w, w = m[3].w; float3 s = cross(a, b), t = cross(c, d), u = a * y - b * x, v = c * w - d * z; float i = 1.0 / (dot(s, v) + dot(t, u)); s *= i; t *= i; u *= i; v *= i; float3 r0 = cross(b, v) + t * y, r1 = cross(v, a) - t * x, r2 = cross(d, u) + s * w, r3 = cross(u, c) - s * z; return float4x4(float4(r0.x, r1.x, r2.x, r3.x), float4(r0.y, r1.y, r2.y, r3.y), float4(r0.z, r1.z, r2.z, r3.z), float4(-dot(b, t), dot(a, t), -dot(d, s), dot(c, s))); }
I float jlRev(float v, float2 nf) { float w = max(exp2(v * log2(nf.y + 1.0)) - 1.0, nf.x); return clamp(nf.x * (nf.y - w) / (w * (nf.y - nf.x)), 0.0, 1.0); } // the game's logarithmic depth -> reversed depth
#undef I
`;
