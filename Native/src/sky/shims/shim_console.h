#pragma once
// Console sink for the sky shader pipeline. The original host forwarded these
// lines to an in-app console; here they land on the debugger output stream and
// stderr so nothing is lost when running under the injector.

#include <cstdarg>
#include <cstdio>

namespace console {

enum class Color : int {
    White = 0,
    Gray = 1,
    Red = 2,
    Green = 3,
    Yellow = 4,
    Blue = 5
};

namespace detail {

inline void emit(const char* tag, const char* fmt, va_list args) {
    char buffer[1024];
    const int written = std::vsnprintf(buffer, sizeof(buffer), fmt, args);
    if (written <= 0) {
        return;
    }
    char line[1152];
    std::snprintf(line, sizeof(line), "[%s] %s\n", tag, buffer);
    OutputDebugStringA(line);
    std::fputs(line, stderr);
}

} // namespace detail

inline void Log(Color color, const char* fmt, ...) {
    (void)color;
    va_list args;
    va_start(args, fmt);
    detail::emit("sky", fmt, args);
    va_end(args);
}

inline void Crash(const char* fmt, ...) {
    va_list args;
    va_start(args, fmt);
    detail::emit("skydump", fmt, args);
    va_end(args);
}

} // namespace console
