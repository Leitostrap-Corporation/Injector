#pragma once
// Global remote-memory handle for the sky pipeline. `g_Memory` lazily attaches
// to the live RobloxPlayerBeta process on first use.

#include "../memory.hpp"

inline Memory g_Memory;
