// Offline dust study. Grid units are voxels and simulation steps. One
// independent burst per process. The browser reconstructs the light from
// six directions at any orientation of this little volume.
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <fstream>
#include <stdexcept>
#include <vector>

namespace {
using std::abs;
using std::max;
using std::min;
using std::sqrt;
constexpr int N = 128, Z = 104, ROW = N, LAYER = N * N, TOTAL = Z * LAYER;
constexpr float DT = .781f;
constexpr int FRAMES = 16;
constexpr int STRIDE = 4;
constexpr int indices[3] = {1, ROW, LAYER};

struct Vec {
    float x, y, z, d;
    Vec operator+(Vec q) const { return {x + q.x, y + q.y, z + q.z, d + q.d}; }
    Vec operator-(Vec q) const { return {x - q.x, y - q.y, z - q.z, d - q.d}; }
    Vec operator*(float k) const { return {x * k, y * k, z * k, d * k}; }
    Vec operator/(float k) const { return *this * (1.f / k); }
    void operator+=(Vec q) { *this = *this + q; }
    void operator-=(Vec q) { *this = *this - q; }
    float norm2() const { return x * x + y * y + z * z; }
};
Vec cross(Vec a, Vec b) {
    return {a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x, 0};
}
Vec mix(Vec a, Vec b, float t) {
    return a + (b - a) * t;
}
float clamp(float x, float a = 0, float b = 1) {
    return max(a, min(x, b));
}
float eased(float t) {
    return t * t * (3.f - 2.f * t);
}
float smooth(float a, float b, float x) {
    return eased(clamp((x - a) / (b - a)));
}
uint32_t seed = 48728766u;
float rng() {
    seed = 1664525u * seed + 1013904223u;
    return float(seed >> 8) * (1.f / 16777216.f);
}
float signedR() {
    return 2.f * rng() - 1.f;
}
Vec randomVector() {
    return {signedR(), signedR(), signedR(), signedR()};
}
std::array<Vec, 32 * 32 * 32> table;
Vec noise(Vec p) {
    int x = int(std::floor(p.x)), y = int(std::floor(p.y)), z = int(std::floor(p.z));
    float a = eased(p.x - x), b = eased(p.y - y), c = eased(p.z - z);
    auto row = [&](int j, int k) {
        int i = 32 * (j & 31) + 1024 * (k & 31);
        return mix(table[i + (x & 31)], table[i + ((x + 1) & 31)], a);
    };
    return mix(mix(row(y, z), row(y + 1, z), b), mix(row(y, z + 1), row(y + 1, z + 1), b), c);
}
constexpr int index(int x, int y, int z) {
    return z * LAYER + y * ROW + x;
}
template <class F> void visit(const F &fn, int border = 1) {
    for (int z = border; z < Z - border; z++)
        for (int y = border; y < N - border; y++) {
            int i = index(border, y, z);
            for (int x = border; x < N - border; x++, i++)
                fn(x, y, z, i);
        }
}
Vec centre(int x, int y, int z) {
    return {x - (N - 1) * .5f, y - (N - 1) * .5f, z - (Z - 1) * .5f, 0};
}
struct Grid {
    std::vector<Vec> value;
    Grid() : value(TOTAL) {}
    Vec &operator[](int i) { return value[i]; }
    const Vec &operator[](int i) const { return value[i]; }
    Vec sample(Vec p) const {
        const float x = clamp(p.x, .001f, N - 1.001f), y = clamp(p.y, .001f, N - 1.001f),
                    z = clamp(p.z, .001f, Z - 1.001f);
        int i = index(int(x), int(y), int(z));
        const float a = x - int(x), b = y - int(y), c = z - int(z);
        return mix(mix(mix(value[i], value[i + 1], a), mix(value[i + ROW], value[i + ROW + 1], a), b),
                   mix(mix(value[i + LAYER], value[i + LAYER + 1], a),
                       mix(value[i + ROW + LAYER], value[i + ROW + LAYER + 1], a), b),
                   c);
    }
    Vec curl(int i) const {
        Vec x = value[i + 1] - value[i - 1], y = value[i + ROW] - value[i - ROW],
            z = value[i + LAYER] - value[i - LAYER];
        return Vec{y.z - z.y, z.x - x.z, x.y - y.x, 0} * .5f;
    }
};

struct Medium {
    Grid air, aux, flow;
    std::vector<float> pressure, delta;
    Medium() : pressure(TOTAL), delta(TOTAL) {}
    void seedBurst(int kind) {
        // The curl of a vector potential makes eddies at four scales.
        // A tilted ring carries soil from beneath the wheel up and out.
        Vec axis = randomVector();
        axis.y = (kind == 1 ? .21f : 1.2f);
        axis = axis / sqrt(axis.norm2());
        const float stretch = kind == 2 ? 1.324f : kind == 1 ? .78f : 1.03f;
        const float tilt = signedR() * .45f;
        struct Pocket {
            Vec centre;
            float r2;
            float w;
        };
        std::array<Pocket, 29> pockets;
        for (auto &q : pockets) {
            Vec point = randomVector();
            point = point * (27.f * sqrt(rng()) / sqrt(.00001f + point.norm2()));
            float r = 4 + 10 * rng();
            q = {point, r * r, .23f + .73f * rng()};
        }
        visit([&](int x, int y, int z, int i) {
            Vec p = centre(x, y, z);
            const float radius = sqrt(p.norm2());
            if (radius > 59)
                return;
            Vec bulk = noise(p * (1.f / 24.7f));
            Vec clump = noise(p * (1.f / 11.78f) + bulk * .347f);
            Vec detail = noise(p * (1.f / 5.916f) + clump * .49f);
            Vec grit = noise(p * (1.f / 2.639f) + detail * .21f);
            Vec point = p + bulk * 8.23f + clump * 4.61f + detail * 1.96f + grit * .739f;
            point.y = point.y * stretch + tilt * point.x;
            point.z *= 1.194f;
            float sum = .34f * smooth(37, 9, sqrt(point.norm2()));
            for (auto &q : pockets) {
                float f = clamp(1 - (point - q.centre).norm2() / q.r2);
                sum += q.w * f * f;
            }
            float dust = clamp(.671f + .59f * bulk.d + .52f * clump.d + .397f * detail.d + .191f * grit.d,
                               .012f, 1.46f);
            float mask = smooth(53, 32, radius);
            float rho = mask * smooth(.047f, .87f, sum * dust) * clamp(.62f + sum * dust * .71f);
            Vec perp = cross(axis, p);
            float radial = sqrt(perp.norm2());
            float h = p.x * axis.x + p.y * axis.y + p.z * axis.z;
            float strength = std::exp(-.0041f * ((radial - 17) * (radial - 17) + h * h * .57f)) * .697f;
            Vec potential = bulk * 8.12f + clump * 3.63f + detail * 1.35f + grit * .231f;
            potential = potential + perp * strength;
            aux[i] = potential * smooth(58, 16, radius);
            flow[i].d = rho;
            flow[i].x = mask;
        });
        visit([&](int, int, int, int i) {
            air[i] = aux.curl(i) * .741f;
            air[i].d = flow[i].d;
            aux[i].d = 0;
        });
        std::fill(aux.value.begin(), aux.value.end(), Vec{});
    }
    // Advect velocity and density. Correct the loss introduced by
    // trilinear sampling via a reverse step and a local limiter.
    void advance() {
        visit([&](int x, int y, int z, int i) {
            Vec p{float(x), float(y), float(z), 0};
            const Vec q = air.sample(p - air[i] * (DT * .5f));
            aux[i] = air.sample(p - q * DT);
        });
        visit([&](int x, int y, int z, int i) {
            Vec p{float(x), float(y), float(z), 0};
            const Vec q = air.sample(p + air[i] * (DT * .5f));
            Vec v = aux[i] + (air[i] - aux.sample(p + q * DT)) * .465f;
            float hi = air[i].d, lo = hi;
            for (const int dx : indices) {
                hi = max(hi, max(air[i + dx].d, air[i - dx].d));
                lo = min(lo, min(air[i + dx].d, air[i - dx].d));
            }
            v.d = clamp(v.d, lo, hi);
            flow[i] = v;
        });
        visit([&](int, int, int, int i) {
            Vec q = flow.curl(i);
            aux[i] = q;
            aux[i].d = sqrt(q.norm2());
        });
        visit([&](int x, int y, int z, int i) {
            Vec grad{aux[i + 1].d - aux[i - 1].d, aux[i + ROW].d - aux[i - ROW].d,
                     aux[i + LAYER].d - aux[i - LAYER].d, 0};
            Vec v = flow[i];
            // Vorticity confinement and a small upward drift in the wake.
            v += cross(grad / sqrt(.0001f + grad.norm2()), aux[i]) * (.094f * DT);
            v.y += v.d * .0093f * DT;
            float density = v.d;
            float border = float(min(min(x, N - 1 - x), min(min(y, N - 1 - y), min(z, Z - 1 - z))));
            float taper = smooth(.24f, 7.34f, border);
            air[i] = v * (taper * min(.993f, 1.37f / sqrt(.00001f + v.norm2())));
            air[i].d = density * taper;
        });
        project();
    }
    void project() {
        visit([&](int, int, int, int i) {
            // Pair a backward difference for divergence with the
            // complementary forward gradient on the same faces.
            delta[i] = air[i].x - air[i - 1].x + air[i].y - air[i - ROW].y + air[i].z - air[i - LAYER].z;
        });
        for (int iter = 0; iter < 13; iter++)
            for (int c = 0; c < 2; c++) {
                for (int z = 1; z < Z - 1; z++)
                    for (int y = 1; y < N - 1; y++) {
                        const int first = 1 + ((y + z + c) & 1);
                        for (int x = first, i = index(first, y, z); x < N - 1; x += 2, i += 2) {
                            float u = pressure[i + 1] + pressure[i - 1] + pressure[i + ROW] +
                                      pressure[i - ROW] + pressure[i + LAYER] + pressure[i - LAYER];
                            pressure[i] += 1.523f * ((u - delta[i]) * (1.f / 6.f) - pressure[i]);
                        }
                    }
            }
        visit([&](int, int, int, int i) {
            const float u = pressure[i];
            Vec p = {pressure[i + 1] - u, pressure[i + ROW] - u, pressure[i + LAYER] - u, 0};
            air[i] -= p;
        });
    }
};

// March light along ±X and ±Y at every Z. Integrate along the view ray,
// weighted by absorption toward the camera. The other two axis responses
// can be recovered exactly from optical thickness alone in the shader.
struct Light {
    float x[4]{};
};
using RGB = std::array<uint8_t, 3>;
uint8_t byte(float x) {
    return uint8_t(std::round(255 * clamp(x)));
}
void photograph(const Grid &air, int frame, std::ostream &file) {
    std::vector<Light> light(LAYER);
    std::vector<float> alpha(LAYER), depth(LAYER), thickness(LAYER);
    std::vector<Light> sum(LAYER);
    std::vector<RGB> lr(LAYER), du(LAYER);
    const float age = frame / float(FRAMES - 1);
    for (int z = Z - 1; z >= 0; z--) {
        for (int y = 0; y < N; y++)
            for (int x = 0; x < N; x++) {
                int k = y * N + x;
                Vec p = centre(x, y, z);
                const float r = sqrt(p.norm2());
                float veil = smooth(62.f, 48.f, r);
                float dust = air[k + z * LAYER].d;
                if (dust > .0001f) {
                    Vec n = noise(p * .32f + Vec{0, age * .85f, 0, 0});
                    Vec a = noise(p * .68f + n * .164f);
                    dust *= clamp(1.f + n.d * .36f + a.d * .169f, .51f, 1.54f);
                }
                alpha[k] = dust * .102f * veil;
            }
        // The attenuation to the centre of a voxel includes half of it.
        auto ray = [&](int i, int step, int dir) {
            float t = 0;
            for (int j = 0; j < N; j++, i += step) {
                const float a = alpha[i];
                light[i].x[dir] = std::exp(-t - .5f * a);
                t += a;
            }
        };
        for (int i = 0; i < N; i++) {
            ray(i * N + N - 1, -1, 0);
            ray(i * N, 1, 1);
            ray(i + (N - 1) * ROW, -ROW, 2);
            ray(i, ROW, 3);
        }
        for (int k = 0; k < LAYER; k++) {
            float a = alpha[k];
            if (a <= 0)
                continue;
            float weight = std::exp(-thickness[k] - .5f * a) * a;
            thickness[k] += a;
            depth[k] += weight * (z + .5f) / Z;
            for (int j = 0; j < 4; j++)
                sum[k].x[j] += light[k].x[j] * weight;
        }
    }
    float optical = 0, peak = 0, border = 0, xx = 0, yy = 0;
    for (int i = 0; i < LAYER; i++) {
        const int x = i % N, y = i / N;
        float tau = thickness[i], opacity = 1 - std::exp(-tau);
        optical += opacity;
        xx += x * opacity;
        yy += y * opacity;
        peak = max(peak, tau);
        if (x < 3 || x > N - 4 || y < 3 || y > N - 4)
            border += opacity;
        bool active = opacity > .0008f;
        float inv = 1.f / max(.0008f, opacity);
        auto c = [&](int k) { return byte(active ? sum[i].x[k] * inv : 1.f); };
        lr[i] = {c(0), byte(sqrt(1 - std::exp(-.55f * tau))), c(1)};
        du[i] = {c(2), byte(active ? depth[i] * inv : .5f), c(3)};
    }
    std::printf("%02d area %.4f tau %.2f centre %.1f %.1f edge %.4f\n", frame, optical / LAYER, peak,
                xx / optical, yy / optical, border);
    std::fflush(stdout);
    if (!(optical > 90 && peak < 13 && border < .025f))
        throw std::runtime_error("Invalid plume bounds");
    file.write(reinterpret_cast<char *>(lr.data()), lr.size() * 3);
    file.write(reinterpret_cast<char *>(du.data()), du.size() * 3);
}
} // namespace

int main(int argc, char **argv) {
    if (argc != 3)
        return 1;
    int variant = std::atoi(argv[1]);
    if (variant < 0 || variant >= 4)
        return 1;
    seed += uint32_t(variant) * 9081723u;
    for (auto &v : table)
        v = randomVector();
    Medium medium;
    medium.seedBurst(variant);
    std::ofstream file(argv[2], std::ios::binary);
    for (int k = 0; k < FRAMES; k++) {
        if (k)
            for (int n = 0; n < STRIDE; n++)
                medium.advance();
        photograph(medium.air, k, file);
    }
    return file.good() ? 0 : 2;
}
