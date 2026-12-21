#pragma once
// Math value types consumed by the sky pipeline (small PODs that are read
// straight out of remote memory with a raw copy).

#include <cmath>

struct Vec2 {
    float x = 0.0f;
    float y = 0.0f;
};

struct Vec3 {
    float x = 0.0f;
    float y = 0.0f;
    float z = 0.0f;
};
